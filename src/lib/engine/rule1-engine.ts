/**
 * Deterministic Rule 1 Engine for Amazon PPC bulk sheet optimization.
 *
 * Scans a Sponsored Products bulk sheet and produces guaranteed Rule 1 patches:
 *   1. Sales Winner: bid + $0.05
 *   2. Waste Bid Decrease: bid × 0.75 (25% down)
 *   3. Auto/Discovery Negative: create negative exact or negative product targeting
 *   4. Winner mining candidates (flagged, not auto-applied)
 *
 * This engine runs BEFORE the LLM phase so that Rule 1 actions are never
 * missed regardless of LLM behavior.
 *
 * @module engine/rule1-engine
 */
import * as XLSX from 'xlsx';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/** Standard Rule 1 bid increase for sales winners ($) */
export const SALES_WINNER_INCREMENT = 0.05;

/** Default waste bid decrease multiplier (25% reduction) */
export const WASTE_DECREASE_MULTIPLIER = 0.75;

/** High-confidence waste decrease multiplier (50% reduction) — only with explicit flag */
export const AGGRESSIVE_WASTE_DECREASE_MULTIPLIER = 0.50;

/** Minimum clicks threshold for Rule 1 waste actions */
export const MIN_WASTE_CLICKS = 10;

/** Minimum spend ($) threshold for Rule 1 waste actions */
export const MIN_WASTE_SPEND = 10;

/** Amazon minimum bid floor */
export const BID_FLOOR = 0.02;

/** Amazon maximum bid ceiling */
export const BID_CEILING = 50.00;

/** Maximum allowed single-run bid decrease ratio (25%) */
export const MAX_DECREASE_RATIO = 0.25;

/** Maximum allowed single-run bid increase ratio (15%) — for non-sales-winner adjustments */
export const MAX_INCREASE_RATIO = 0.15;

/** Auto-campaign name patterns (case-insensitive) */
const AUTO_CAMPAIGN_PATTERNS = [
  /auto/i,
  /discovery/i,
  /loose[_-]?match/i,
  /close[_-]?match/i,
  /substitutes?/i,
  /complements?/i,
];

/**
 * Amazon's built-in auto-targeting expression types.
 * These are NOT real search terms — they are structural labels that Amazon
 * uses for automatic targeting modes. Negating these as keywords is
 * semantically wrong. The correct action for waste on these is bid decrease.
 */
const AMAZON_AUTO_TARGETING_EXPRESSIONS = new Set([
  'loose-match',
  'close-match',
  'substitutes',
  'complements',
]);

/** Minimum orders required for safe winner mining promotion */
const MIN_MINING_ORDERS = 1;

/** Minimum clicks required for winner mining (thin data filter) */
const MIN_MINING_CLICKS = 1;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A single deterministic Rule 1 action (same shape as pipeline's mapped actions). */
export interface Rule1Action {
  entity: string;
  operation: 'Update' | 'Create';
  campaignName: string;
  adGroupName: string;
  keywordText: string;
  matchType: string;
  bid?: number;
  state?: string;
  rule: string;
  currentBid?: number;
  reason: string;
}

// ---------------------------------------------------------------------------
// Bid Clamping
// ---------------------------------------------------------------------------

/**
 * Clamps a proposed bid change to safe Rule 1 boundaries.
 *
 * For decreases: maximum 25% reduction (or 50% with aggressive flag).
 * For increases: sales winner gets a flat +$0.05 regardless of percentage.
 * All bids are clamped to [$0.02, $50.00].
 *
 * @param currentBid - The entity's current bid value.
 * @param proposedBid - The LLM's or engine's proposed new bid.
 * @param options - Optional flags for aggressive decrease or sales winner.
 * @returns The clamped bid value, or null if the change is invalid.
 */
export function clampBidDelta(
  currentBid: number,
  proposedBid: number,
  options: { allowAggressiveDecrease?: boolean; isSalesWinner?: boolean } = {},
): number | null {
  if (isNaN(currentBid) || isNaN(proposedBid) || currentBid <= 0) {
    return null;
  }

  let clamped = proposedBid;

  if (proposedBid < currentBid) {
    // Decrease path
    const maxDecrease = options.allowAggressiveDecrease
      ? currentBid * AGGRESSIVE_WASTE_DECREASE_MULTIPLIER
      : currentBid * WASTE_DECREASE_MULTIPLIER;

    // Don't allow bid to drop below the safe floor
    clamped = Math.max(clamped, maxDecrease);
  }
  // For increases, sales winner flat +$0.05 is always valid.
  // Non-sales-winner increases are capped at 15%.
  else if (proposedBid > currentBid && !options.isSalesWinner) {
    const maxIncrease = currentBid * (1 + MAX_INCREASE_RATIO);
    clamped = Math.min(clamped, maxIncrease);
  }

  // Enforce Amazon's hard bid boundaries
  clamped = Math.max(clamped, BID_FLOOR);
  clamped = Math.min(clamped, BID_CEILING);

  return Number(clamped.toFixed(2));
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Safely parses a numeric value from a cell, stripping currency symbols.
 *
 * @param val - The raw cell value.
 * @returns The numeric value, or 0 if unparseable.
 */
function parseNum(val: unknown): number {
  if (val === undefined || val === null || val === '') return 0;
  const clean = String(val).replace(/[^0-9.\-]+/g, '');
  return parseFloat(clean) || 0;
}

/**
 * Gets a column value from a row, trying multiple possible header names.
 *
 * @param row - The row object.
 * @param names - Possible column names in priority order.
 * @returns The column value or empty string.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getCol(row: any, ...names: string[]): string {
  for (const name of names) {
    if (row[name] !== undefined && row[name] !== null && String(row[name]).trim() !== '') {
      return String(row[name]);
    }
  }
  // Case-insensitive fallback
  const keys = Object.keys(row);
  for (const name of names) {
    const match = keys.find((k) => k.toLowerCase().trim() === name.toLowerCase());
    if (match && row[match] !== undefined && row[match] !== null && String(row[match]).trim() !== '') {
      return String(row[match]);
    }
  }
  return '';
}

/**
 * Determines whether a campaign name looks like an auto/discovery campaign.
 *
 * @param campaignName - The campaign name to check.
 * @returns True if the campaign matches auto/discovery patterns.
 */
function isAutoCampaign(campaignName: string): boolean {
  return AUTO_CAMPAIGN_PATTERNS.some((pattern) => pattern.test(campaignName));
}

/**
 * Determines whether a targeting expression looks like an ASIN (starts with B0).
 *
 * @param term - The keyword or targeting expression text.
 * @returns True if the term looks like a product ASIN.
 */
function looksLikeAsin(term: string): boolean {
  return /^b0[a-z0-9]+$/i.test(term.trim());
}

/**
 * Determines whether a keyword/targeting text is an Amazon auto-targeting
 * expression type (e.g., loose-match, close-match, substitutes, complements).
 * These are structural labels, NOT real customer search terms.
 *
 * @param text - The keyword text or targeting expression.
 * @returns True if the text is a built-in auto-targeting expression.
 */
function isAutoTargetingExpression(text: string): boolean {
  return AMAZON_AUTO_TARGETING_EXPRESSIONS.has(text.toLowerCase().trim());
}

// ---------------------------------------------------------------------------
// Core Scanning Engine
// ---------------------------------------------------------------------------

/**
 * Scans a Sponsored Products bulk sheet buffer and returns deterministic
 * Rule 1 actions for every qualifying entity.
 *
 * Rule 1 actions:
 *   1. Sales Winner (+$0.05): entity has sales > 0
 *   2. Waste Bid Decrease (×0.75): entity has 0 sales, 10+ clicks, $10+ spend
 *   3. Auto/Discovery Negative: auto campaign entity with 0 sales and
 *      (10+ clicks OR $10+ spend) — add negative exact or negative product target
 *
 * @param bulkBuffer - The raw XLSX buffer of the bulk operations file.
 * @returns An array of Rule1Action objects.
 */
export function scanBulkForRule1Actions(bulkBuffer: Buffer): Rule1Action[] {
  const workbook = XLSX.read(bulkBuffer, { type: 'buffer' });
  const sheetName = 'Sponsored Products Campaigns';
  const worksheet = workbook.Sheets[sheetName];

  if (!worksheet) {
    console.warn('[rule1-engine] Sheet "Sponsored Products Campaigns" not found.');
    return [];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = XLSX.utils.sheet_to_json(worksheet) as any[];
  const actions: Rule1Action[] = [];

  // Build a set of existing negatives for dedup checking
  const existingNegatives = new Set<string>();
  for (const row of rows) {
    const entity = getCol(row, 'Entity').toLowerCase().trim();
    if (entity === 'negative keyword' || entity === 'negative product targeting') {
      const campaignName = getCol(
        row,
        'Campaign Name',
        'Campaign Name (Informational only)',
        'Campaign Name (Informational)',
      );
      const kwText = getCol(row, 'Keyword Text', 'Product Targeting Expression')
        .toLowerCase()
        .trim();
      const matchType = getCol(row, 'Match Type').toLowerCase().trim();
      const state = getCol(row, 'State').toLowerCase().trim();

      // Only count active negatives (not archived/paused)
      if (state !== 'archived') {
        existingNegatives.add(
          `${entity}::${campaignName.toLowerCase().trim()}::${kwText}::${matchType}`,
        );
      }
    }
  }

  // Scan every keyword and product targeting entity
  for (const row of rows) {
    const entity = getCol(row, 'Entity').toLowerCase().trim();

    // Only process actionable entity types
    if (entity !== 'keyword' && entity !== 'product targeting') {
      continue;
    }

    const state = getCol(row, 'State').toLowerCase().trim();
    if (state === 'archived' || state === 'paused') continue;

    const campaignName = getCol(
      row,
      'Campaign Name',
      'Campaign Name (Informational only)',
      'Campaign Name (Informational)',
    );
    const adGroupName = getCol(
      row,
      'Ad Group Name',
      'Ad Group Name (Informational only)',
      'Ad Group Name (Informational)',
    );

    const keywordText =
      entity === 'keyword'
        ? getCol(row, 'Keyword Text')
        : getCol(row, 'Product Targeting Expression');
    const matchType = getCol(row, 'Match Type');

    const bid = parseNum(getCol(row, 'Bid', 'Max Bid', 'Ad Group Default Bid'));
    const clicks = parseNum(getCol(row, 'Clicks'));
    const spend = parseNum(getCol(row, 'Spend'));

    // Grab sales from any known column variant
    const sales = parseNum(
      getCol(
        row,
        '7 Day Total Sales ',
        '7 Day Total Sales',
        '14 Day Total Sales',
        'Total Sales',
        'Sales',
      ),
    );
    const orders = parseNum(
      getCol(
        row,
        '7 Day Total Orders',
        '14 Day Total Orders',
        'Total Orders',
        'Orders',
      ),
    );

    if (!campaignName || !keywordText) continue;

    // ---------------------------------------------------------------
    // Rule 1.1: Sales Winner — bid + $0.05
    // ---------------------------------------------------------------
    if (sales > 0 || orders > 0) {
      if (bid > 0) {
        const newBid = clampBidDelta(bid, bid + SALES_WINNER_INCREMENT, {
          isSalesWinner: true,
        });
        if (newBid !== null && newBid !== bid) {
          actions.push({
            entity: entity === 'keyword' ? 'Keyword' : 'Product Targeting',
            operation: 'Update',
            campaignName,
            adGroupName,
            keywordText,
            matchType,
            bid: newBid,
            currentBid: bid,
            rule: 'Rule1_SalesWinner',
            reason: `Sales winner: $${sales.toFixed(2)} sales, ${orders} orders. Bid +$${SALES_WINNER_INCREMENT} from $${bid.toFixed(2)} to $${newBid.toFixed(2)}.`,
          });
        }
      }
      // Sales winner fires — skip waste rules for this entity
      continue;
    }

    // ---------------------------------------------------------------
    // Rule 1.2: Waste Bid Decrease — bid × 0.75
    // ---------------------------------------------------------------
    if (sales === 0 && clicks >= MIN_WASTE_CLICKS && spend >= MIN_WASTE_SPEND) {
      if (bid > 0) {
        const newBid = clampBidDelta(bid, bid * WASTE_DECREASE_MULTIPLIER);
        if (newBid !== null && newBid !== bid) {
          actions.push({
            entity: entity === 'keyword' ? 'Keyword' : 'Product Targeting',
            operation: 'Update',
            campaignName,
            adGroupName,
            keywordText,
            matchType,
            bid: newBid,
            currentBid: bid,
            rule: 'Rule1_WasteBidDecrease',
            reason: `Waste: $${spend.toFixed(2)} spend, ${clicks} clicks, 0 sales. Bid −25% from $${bid.toFixed(2)} to $${newBid.toFixed(2)}.`,
          });
        }
      }
    }

    // ---------------------------------------------------------------
    // Rule 1.3: Auto/Discovery Negative
    // ---------------------------------------------------------------
    // IMPORTANT: Do NOT negate Amazon's built-in auto-targeting expressions
    // (loose-match, close-match, substitutes, complements). These are
    // structural labels, not real search terms. The waste bid decrease
    // (Rule 1.2 above) is the correct action for these entities.
    if (
      sales === 0 &&
      (clicks >= MIN_WASTE_CLICKS || spend >= MIN_WASTE_SPEND) &&
      isAutoCampaign(campaignName) &&
      !isAutoTargetingExpression(keywordText)
    ) {
      const isAsin = looksLikeAsin(keywordText);
      const negEntity = isAsin ? 'negative product targeting' : 'negative keyword';
      const negMatchType = isAsin ? '' : 'Negative Exact';
      const dedupKey = `${negEntity}::${campaignName.toLowerCase().trim()}::${keywordText.toLowerCase().trim()}::${negMatchType.toLowerCase().trim()}`;

      if (!existingNegatives.has(dedupKey)) {
        actions.push({
          entity: isAsin ? 'Negative Product Targeting' : 'Negative Keyword',
          operation: 'Create',
          campaignName,
          adGroupName,
          keywordText,
          matchType: negMatchType,
          state: 'enabled',
          rule: 'Rule1_AutoNegative',
          reason: `Auto/discovery waste: $${spend.toFixed(2)} spend, ${clicks} clicks, 0 sales in "${campaignName}". Adding ${isAsin ? 'negative product target' : 'negative exact'}.`,
        });
        // Mark as added to prevent duplicates within this run
        existingNegatives.add(dedupKey);
      }
    }
  }

  // ---------------------------------------------------------------
  // Rule 1.6: Winner Mining — Search Term → Exact promotion
  // ---------------------------------------------------------------
  const strSheet = workbook.Sheets['SP Search Term Report'];
  if (strSheet) {
    const miningActions = scanForWinnerMining(strSheet, rows, existingNegatives);
    actions.push(...miningActions);
  }

  console.log(`[rule1-engine] Scan complete: ${actions.length} deterministic Rule 1 actions found.`);
  return actions;
}

/**
 * Scans the SP Search Term Report for winner mining candidates.
 *
 * A mining candidate is a search term that:
 * - Has at least 1 order
 * - Comes from a Broad, Phrase, or Auto source (not Exact)
 * - Does NOT already have exact keyword coverage in the bulk sheet
 * - Is not an ASIN (product targeting terms are handled separately)
 *
 * For each candidate, the engine:
 * 1. Creates a new Exact keyword in an appropriate campaign
 * 2. Creates a negative exact in the source discovery campaign to prevent double-serving
 *
 * @param strSheet - The SP Search Term Report worksheet.
 * @param spRows - All rows from the Sponsored Products Campaigns sheet.
 * @param existingNegatives - Set of existing negatives for dedup.
 * @returns Array of Rule1Action objects for mining.
 */
function scanForWinnerMining(
  strSheet: XLSX.WorkSheet,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  spRows: any[],
  existingNegatives: Set<string>,
): Rule1Action[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const strRows = XLSX.utils.sheet_to_json(strSheet) as any[];
  const miningActions: Rule1Action[] = [];

  // Build set of existing exact keywords (case-insensitive)
  const existingExactKeywords = new Set<string>();
  for (const row of spRows) {
    const entity = getCol(row, 'Entity').toLowerCase().trim();
    if (entity !== 'keyword') continue;
    const matchType = getCol(row, 'Match Type').toLowerCase().trim();
    if (matchType !== 'exact') continue;
    const state = getCol(row, 'State').toLowerCase().trim();
    if (state === 'archived') continue;
    const kwText = getCol(row, 'Keyword Text').toLowerCase().trim();
    if (kwText) existingExactKeywords.add(kwText);
  }

  // Track already-mined terms in this run to avoid duplicates
  const minedTerms = new Set<string>();

  for (const strRow of strRows) {
    const searchTerm = getCol(strRow, 'Customer Search Term', 'Search Term').trim();
    const matchType = getCol(strRow, 'Match Type').toLowerCase().trim();
    const orders = parseNum(getCol(strRow, 'Orders', '7 Day Total Orders', '14 Day Total Orders'));
    const clicks = parseNum(getCol(strRow, 'Clicks'));
    const sales = parseNum(getCol(strRow, 'Sales', '7 Day Total Sales ', '7 Day Total Sales', '14 Day Total Sales'));
    const spend = parseNum(getCol(strRow, 'Spend'));
    const sourceCampaign = getCol(
      strRow,
      'Campaign Name',
      'Campaign Name (Informational only)',
      'Campaign Name (Informational)',
    );
    const sourceAdGroup = getCol(
      strRow,
      'Ad Group Name',
      'Ad Group Name (Informational only)',
      'Ad Group Name (Informational)',
    );

    if (!searchTerm || orders < MIN_MINING_ORDERS || clicks < MIN_MINING_CLICKS) continue;

    // Only mine from discovery sources (Broad, Phrase, Auto), not Exact
    if (matchType === 'exact') continue;

    // Skip ASINs — those are product targeting, not keyword mining
    if (looksLikeAsin(searchTerm)) continue;

    // Skip if exact coverage already exists
    const termLower = searchTerm.toLowerCase().trim();
    if (existingExactKeywords.has(termLower)) continue;

    // Skip if already mined in this run
    if (minedTerms.has(termLower)) continue;
    minedTerms.add(termLower);

    // Calculate a conservative initial bid from observed CPC
    const observedCpc = clicks > 0 ? spend / clicks : 0;
    const initialBid = observedCpc > 0
      ? Number(Math.min(observedCpc, BID_CEILING).toFixed(2))
      : undefined;

    // Create exact keyword in the source campaign's ad group
    // (This is the safest placement — same campaign structure)
    miningActions.push({
      entity: 'Keyword',
      operation: 'Create',
      campaignName: sourceCampaign,
      adGroupName: sourceAdGroup,
      keywordText: searchTerm,
      matchType: 'Exact',
      state: 'enabled',
      bid: initialBid,
      rule: 'Rule1_WinnerMining',
      reason: `Winner mining: "${searchTerm}" converted ${orders} order(s) / $${sales.toFixed(2)} sales from ${matchType} source. Promoting to Exact with $${initialBid?.toFixed(2) || 'default'} bid.`,
    });

    // Add negative exact in the source discovery campaign to prevent double-serving
    const negDedupKey = `negative keyword::${sourceCampaign.toLowerCase().trim()}::${termLower}::negative exact`;
    if (!existingNegatives.has(negDedupKey)) {
      miningActions.push({
        entity: 'Negative Keyword',
        operation: 'Create',
        campaignName: sourceCampaign,
        adGroupName: sourceAdGroup,
        keywordText: searchTerm,
        matchType: 'Negative Exact',
        state: 'enabled',
        rule: 'Rule1_WinnerMining_Negative',
        reason: `Negative for mined winner: preventing double-serving of "${searchTerm}" in discovery source "${sourceCampaign}".`,
      });
      existingNegatives.add(negDedupKey);
    }

    // Mark as covered so future scans don't re-mine
    existingExactKeywords.add(termLower);
  }

  console.log(`[rule1-engine] Winner mining: ${miningActions.length} actions from ${minedTerms.size} unique terms.`);
  return miningActions;
}

// ---------------------------------------------------------------------------
// Merge & Deduplication
// ---------------------------------------------------------------------------

/**
 * Builds a unique key for an action based on its entity, campaign, ad group,
 * keyword, and match type. Used for deduplication.
 */
function actionKey(action: Rule1Action): string {
  return [
    action.entity.toLowerCase().trim(),
    action.campaignName.toLowerCase().trim(),
    action.adGroupName.toLowerCase().trim(),
    action.keywordText.toLowerCase().trim(),
    action.matchType.toLowerCase().trim(),
  ].join('::');
}

/**
 * Merges deterministic Rule 1 actions with LLM-generated actions.
 *
 * Deterministic actions take precedence on conflict (same entity key).
 * LLM actions that target entities not covered by Rule 1 are preserved.
 *
 * @param deterministicActions - Actions from `scanBulkForRule1Actions()`.
 * @param llmActions - Actions from `translateOpenAiActionsToExcelActions()`.
 * @returns The merged, deduplicated action list.
 */
export function mergeAndDeduplicateActions(
  deterministicActions: Rule1Action[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  llmActions: any[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any[] {
  const seen = new Set<string>();

  // Deterministic actions are authoritative — add them first
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const merged: any[] = [];
  for (const action of deterministicActions) {
    const key = actionKey(action);
    seen.add(key);
    merged.push({
      entity: action.entity,
      operation: action.operation,
      campaignName: action.campaignName,
      adGroupName: action.adGroupName,
      keywordText: action.keywordText,
      matchType: action.matchType,
      bid: action.bid,
      state: action.state,
    });
  }

  // LLM actions are added only if they don't conflict with deterministic actions
  for (const llmAction of llmActions) {
    const key = [
      (llmAction.entity || '').toLowerCase().trim(),
      (llmAction.campaignName || '').toLowerCase().trim(),
      (llmAction.adGroupName || '').toLowerCase().trim(),
      (llmAction.keywordText || '').toLowerCase().trim(),
      (llmAction.matchType || '').toLowerCase().trim(),
    ].join('::');

    if (!seen.has(key)) {
      seen.add(key);
      merged.push(llmAction);
    }
  }

  console.log(
    `[rule1-engine] Merge complete: ${deterministicActions.length} deterministic + ` +
      `${llmActions.length} LLM → ${merged.length} merged (${deterministicActions.length + llmActions.length - merged.length} deduped).`,
  );

  return merged;
}

// ---------------------------------------------------------------------------
// LLM Action Validation
// ---------------------------------------------------------------------------

/**
 * Validates and clamps LLM-proposed actions against Rule 1 safety constraints.
 *
 * - Rejects `pause_entity` actions where the entity has fewer than 10 clicks
 *   and less than $10 spend.
 * - Clamps bid deltas to safe boundaries.
 *
 * @param llmActions - Actions from `translateOpenAiActionsToExcelActions()`.
 * @param bulkBuffer - The raw XLSX buffer for current bid lookup.
 * @returns The validated and clamped action list.
 */
export function validateAndClampLlmActions(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  llmActions: any[],
  bulkBuffer: Buffer,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): any[] {
  const workbook = XLSX.read(bulkBuffer, { type: 'buffer' });
  const worksheet = workbook.Sheets['Sponsored Products Campaigns'];
  if (!worksheet) return llmActions;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = XLSX.utils.sheet_to_json(worksheet) as any[];

  // Build a lookup map for current bids and performance data
  const entityDataMap = new Map<
    string,
    { bid: number; clicks: number; spend: number; sales: number }
  >();

  for (const row of rows) {
    const entity = getCol(row, 'Entity').toLowerCase().trim();
    if (entity !== 'keyword' && entity !== 'product targeting') continue;

    const campaignName = getCol(
      row,
      'Campaign Name',
      'Campaign Name (Informational only)',
      'Campaign Name (Informational)',
    )
      .toLowerCase()
      .trim();
    const adGroupName = getCol(
      row,
      'Ad Group Name',
      'Ad Group Name (Informational only)',
      'Ad Group Name (Informational)',
    )
      .toLowerCase()
      .trim();
    const keywordText = (
      entity === 'keyword'
        ? getCol(row, 'Keyword Text')
        : getCol(row, 'Product Targeting Expression')
    )
      .toLowerCase()
      .trim();
    const matchType = getCol(row, 'Match Type').toLowerCase().trim();

    const key = `${entity}::${campaignName}::${adGroupName}::${keywordText}::${matchType}`;
    entityDataMap.set(key, {
      bid: parseNum(getCol(row, 'Bid', 'Max Bid', 'Ad Group Default Bid')),
      clicks: parseNum(getCol(row, 'Clicks')),
      spend: parseNum(getCol(row, 'Spend')),
      sales: parseNum(
        getCol(
          row,
          '7 Day Total Sales ',
          '7 Day Total Sales',
          '14 Day Total Sales',
          'Total Sales',
          'Sales',
        ),
      ),
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const validated: any[] = [];

  for (const action of llmActions) {
    const entityType = (action.entity || '').toLowerCase().trim();
    const lookupKey = [
      entityType,
      (action.campaignName || '').toLowerCase().trim(),
      (action.adGroupName || '').toLowerCase().trim(),
      (action.keywordText || '').toLowerCase().trim(),
      (action.matchType || '').toLowerCase().trim(),
    ].join('::');

    const entityData = entityDataMap.get(lookupKey);

    // Gate 1: Reject pause actions below minimum thresholds
    if (action.state === 'paused' && entityData) {
      if (entityData.clicks < MIN_WASTE_CLICKS && entityData.spend < MIN_WASTE_SPEND) {
        console.warn(
          `[rule1-engine] Rejected pause action for "${action.keywordText}" — ` +
            `only ${entityData.clicks} clicks / $${entityData.spend.toFixed(2)} spend (below threshold).`,
        );
        continue;
      }
    }

    // Gate 2: Clamp bid deltas
    if (action.bid !== undefined && action.bid !== null && action.bid !== '' && entityData) {
      const proposedBid = Number(action.bid);
      const currentBid = entityData.bid;

      if (currentBid > 0 && !isNaN(proposedBid)) {
        const isSalesWinner = entityData.sales > 0;
        const clamped = clampBidDelta(currentBid, proposedBid, { isSalesWinner });

        if (clamped === null) {
          console.warn(
            `[rule1-engine] Rejected invalid bid for "${action.keywordText}" — ` +
              `current: $${currentBid.toFixed(2)}, proposed: $${proposedBid.toFixed(2)}.`,
          );
          continue;
        }

        if (clamped !== proposedBid) {
          console.warn(
            `[rule1-engine] Clamped bid for "${action.keywordText}" — ` +
              `$${proposedBid.toFixed(2)} → $${clamped.toFixed(2)} (current: $${currentBid.toFixed(2)}).`,
          );
        }

        action.bid = clamped;
      }
    }

    validated.push(action);
  }

  console.log(
    `[rule1-engine] Validation complete: ${llmActions.length} LLM actions → ${validated.length} validated (${llmActions.length - validated.length} rejected).`,
  );

  return validated;
}
