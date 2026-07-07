/**
 * Shared Amazon PPC analysis pipeline logic.
 *
 * Extracted from `/api/shred/route.ts` and `/api/shred/refine/route.ts`
 * to eliminate duplication and enable reuse by the MCP server.
 *
 * @module engine/pipeline
 */
import OpenAI from 'openai';
import { promises as fs } from 'fs';
import { join } from 'path';
import * as XLSX from 'xlsx';
import {
  scanBulkForRule1Actions,
  validateAndClampLlmActions,
  mergeAndDeduplicateActions,
} from './rule1-engine';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

/**
 * Whitelist of key column names to keep for LLM context,
 * preventing context bloat from empty/informational columns.
 */
export const KEY_COLUMNS = new Set([
  'entity',
  'campaign name',
  'campaign name (informational only)',
  'campaign name (informational)',
  'ad group name',
  'ad group name (informational only)',
  'ad group name (informational)',
  'portfolio name',
  'keyword text',
  'product targeting expression',
  'customer search term',
  'search term',
  'targeting',
  'sku',
  'advertised sku',
  'asin',
  'advertised asin',
  'match type',
  'bid',
  'max bid',
  'ad group default bid',
  'state',
  'status',
  'impressions',
  'clicks',
  'spend',
  'orders',
  '7 day total orders',
  '14 day total orders',
  'total orders',
  'sales',
  '7 day total sales',
  '14 day total sales',
  'total sales',
  '7 day total sales ',
  'placement',
  'page views',
  'sessions',
  'buy box percentage',
  'unit session percentage',
  'cogs',
  'cost of goods sold',
]);

// ---------------------------------------------------------------------------
// XLSX Generation & Validation
// ---------------------------------------------------------------------------

/**
 * Programmatically generates a fully compliant Bulk Operations V3 XLSX
 * from parsed JSON actions and lookup maps.
 *
 * @param actions - The parsed structured campaign optimization actions.
 * @param bulkBuffer - The original bulk spreadsheet file buffer.
 * @returns An updated Excel workbook buffer.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function generateActionPackXlsx(actions: any[], bulkBuffer: Buffer): Buffer {
  const workbook = XLSX.read(bulkBuffer, { type: 'buffer' });
  const sheetName = 'Sponsored Products Campaigns';
  const worksheet = workbook.Sheets[sheetName];
  if (!worksheet) {
    throw new Error(`Sheet "${sheetName}" not found in bulk operations workbook.`);
  }

  // Get headers in original order to preserve column formatting
  const headers: string[] = [];
  const range = XLSX.utils.decode_range(worksheet['!ref']!);
  for (let col = range.s.c; col <= range.e.c; col++) {
    const cellRef = XLSX.utils.encode_cell({ r: range.s.r, c: col });
    const cell = worksheet[cellRef];
    headers.push(cell ? String(cell.v) : '');
  }

  // Convert worksheet to JSON rows
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = XLSX.utils.sheet_to_json(worksheet) as any[];

  // Build ID-to-name resolvers from existing rows
  const campIdToName = new Map<string, string>();
  const adGroupIdToName = new Map<string, string>();
  rows.forEach((r) => {
    const cName =
      r['Campaign Name'] || r['Campaign Name (Informational)'] || r['Campaign Name (Informational only)'];
    const cId = r['Campaign ID'] || r['Campaign Id'];
    if (cId && cName) campIdToName.set(String(cId).trim(), String(cName).trim());

    const agName =
      r['Ad Group Name'] || r['Ad Group Name (Informational)'] || r['Ad Group Name (Informational only)'];
    const agId = r['Ad Group ID'] || r['Ad Group Id'];
    if (agId && agName) adGroupIdToName.set(String(agId).trim(), String(agName).trim());
  });

  // Build lookup helper mapping
  const rowIndexMap = new Map<string, number>();
  rows.forEach((r, idx) => {
    const entity = (r.Entity || '').toString().trim().toLowerCase();
    const cId = r['Campaign ID'] ? String(r['Campaign ID']).trim() : '';
    const agId = r['Ad Group ID'] ? String(r['Ad Group ID']).trim() : '';

    const cName = (r['Campaign Name'] || campIdToName.get(cId) || '').toString().trim().toLowerCase();
    const agName = (r['Ad Group Name'] || adGroupIdToName.get(agId) || '').toString().trim().toLowerCase();

    const cKey = cName || cId;
    const agKey = agName || agId;

    if (entity === 'keyword' || entity === 'negative keyword') {
      const kwText = (r['Keyword Text'] || '').toString().trim().toLowerCase();
      const mType = (r['Match Type'] || '').toString().trim().toLowerCase();
      rowIndexMap.set(`${entity}::${cKey}::${agKey}::${kwText}::${mType}`, idx);
    } else if (entity === 'product targeting' || entity === 'negative product targeting') {
      const expr = (r['Product Targeting Expression'] || '').toString().trim().toLowerCase();
      rowIndexMap.set(`${entity}::${cKey}::${agKey}::${expr}`, idx);
    } else if (entity === 'product ad') {
      const sku = (r['SKU'] || '').toString().trim().toLowerCase();
      const asin = (r['ASIN'] || '').toString().trim().toLowerCase();
      if (sku) rowIndexMap.set(`${entity}::${cKey}::${agKey}::${sku}`, idx);
      if (asin) rowIndexMap.set(`${entity}::${cKey}::${agKey}::${asin}`, idx);
    }
  });

  // Process actions
  for (const act of actions) {
    const entityAct = (act.entity || '').toString().trim().toLowerCase();
    const cNameAct = (act.campaignName || '').toString().trim().toLowerCase();
    const agNameAct = (act.adGroupName || '').toString().trim().toLowerCase();
    const kwTextAct = (act.keywordText || '').toString().trim().toLowerCase();
    const mTypeAct = (act.matchType || '').toString().trim().toLowerCase();

    if (act.operation === 'Update' || act.operation === 'update') {
      let idx = -1;
      if (entityAct === 'keyword' || entityAct === 'negative keyword') {
        // Primary lookup: exact match including match type
        idx = rowIndexMap.get(`${entityAct}::${cNameAct}::${agNameAct}::${kwTextAct}::${mTypeAct}`) ?? -1;
        // Fallback: try without match type if primary lookup fails
        if (idx === -1 && kwTextAct) {
          for (const [key, mapIdx] of rowIndexMap.entries()) {
            if (key.startsWith(`${entityAct}::${cNameAct}::${agNameAct}::${kwTextAct}::`)) {
              idx = mapIdx;
              break;
            }
          }
        }
      } else if (entityAct === 'product targeting' || entityAct === 'negative product targeting') {
        idx = rowIndexMap.get(`${entityAct}::${cNameAct}::${agNameAct}::${kwTextAct}`) ?? -1;
      } else if (entityAct === 'product ad') {
        idx = rowIndexMap.get(`${entityAct}::${cNameAct}::${agNameAct}::${kwTextAct}`) ?? -1;
      }

      if (idx !== -1) {
        rows[idx].Operation = 'Update';
        if (act.bid !== undefined && act.bid !== null && act.bid !== '') {
          rows[idx].Bid = Number(Number(act.bid).toFixed(2));
        }
        if (act.state) {
          rows[idx].State = act.state.toLowerCase();
        }
      } else {
        console.warn(`[generateActionPackXlsx] Row not found for update action:`, act);
      }
    } else if (act.operation === 'Create' || act.operation === 'create') {
      let campaignId = '';
      for (const [id, name] of campIdToName.entries()) {
        if (name.toLowerCase() === cNameAct) {
          campaignId = id;
          break;
        }
      }

      let adGroupId = '';
      for (const [id, name] of adGroupIdToName.entries()) {
        if (name.toLowerCase() === agNameAct) {
          adGroupId = id;
          break;
        }
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newRow: any = {
        Product: 'Sponsored Products',
        Entity: act.entity,
        Operation: 'Create',
        'Campaign ID': campaignId,
        'Ad Group ID': adGroupId,
        'Campaign Name (Informational only)': campIdToName.get(campaignId) || act.campaignName,
        'Ad Group Name (Informational only)': adGroupIdToName.get(adGroupId) || act.adGroupName,
        State: act.state ? act.state.toLowerCase() : 'enabled',
      };

      if (entityAct === 'negative keyword' || entityAct === 'keyword') {
        newRow['Keyword Text'] = act.keywordText;
        newRow['Match Type'] = act.matchType;
      } else if (entityAct === 'product targeting' || entityAct === 'negative product targeting') {
        newRow['Product Targeting Expression'] = act.keywordText;
      } else if (entityAct === 'product ad') {
        newRow['SKU'] = act.keywordText;
      }

      rows.push(newRow);
    }
  }

  // Convert updated rows back to worksheet and write back to workbook
  const updatedWorksheet = XLSX.utils.json_to_sheet(rows, { header: headers });
  workbook.Sheets[sheetName] = updatedWorksheet;

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

/**
 * Validates the modified workbook sheet structure and campaign row integrity constraints.
 *
 * @param originalBuffer - Original bulk sheet buffer.
 * @param modifiedBuffer - Modified action pack Excel sheet buffer.
 * @returns An object with validation success status and errors list.
 */
export function validateActionPackWorkbook(
  originalBuffer: Buffer,
  modifiedBuffer: Buffer,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  try {
    const wbOrig = XLSX.read(originalBuffer, { type: 'buffer' });
    const wbMod = XLSX.read(modifiedBuffer, { type: 'buffer' });

    // 1. Validate Sheet Names and Order
    if (wbOrig.SheetNames.length !== wbMod.SheetNames.length) {
      errors.push(
        `Workbook sheets count mismatch: original has ${wbOrig.SheetNames.length}, modified has ${wbMod.SheetNames.length}`,
      );
    } else {
      for (let i = 0; i < wbOrig.SheetNames.length; i++) {
        if (wbOrig.SheetNames[i] !== wbMod.SheetNames[i]) {
          errors.push(
            `Workbook sheet tab at index ${i} changed from "${wbOrig.SheetNames[i]}" to "${wbMod.SheetNames[i]}"`,
          );
        }
      }
    }

    // 2. Validate Column Headers on Sponsored Products Campaigns sheet
    const sheetName = 'Sponsored Products Campaigns';
    const wsOrig = wbOrig.Sheets[sheetName];
    const wsMod = wbMod.Sheets[sheetName];

    if (!wsOrig) {
      errors.push(`Original workbook is missing "${sheetName}" sheet.`);
      return { valid: false, errors };
    }
    if (!wsMod) {
      errors.push(`Modified workbook is missing "${sheetName}" sheet.`);
      return { valid: false, errors };
    }

    const getHeaders = (ws: XLSX.WorkSheet): string[] => {
      const headersList: string[] = [];
      const ref = ws['!ref'];
      if (!ref) return headersList;
      const r = XLSX.utils.decode_range(ref);
      for (let col = r.s.c; col <= r.e.c; col++) {
        const cell = ws[XLSX.utils.encode_cell({ r: r.s.r, c: col })];
        headersList.push(cell ? String(cell.v).trim() : '');
      }
      return headersList;
    };

    const origHeaders = getHeaders(wsOrig);
    const modHeaders = getHeaders(wsMod);

    if (origHeaders.length !== modHeaders.length) {
      errors.push(
        `Column count mismatch on "${sheetName}" sheet: original has ${origHeaders.length}, modified has ${modHeaders.length}`,
      );
    } else {
      for (let i = 0; i < origHeaders.length; i++) {
        if (origHeaders[i] !== modHeaders[i]) {
          errors.push(`Column header at index ${i} changed from "${origHeaders[i]}" to "${modHeaders[i]}"`);
        }
      }
    }

    // 3. Validate Modified/Created Rows
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const modRows = XLSX.utils.sheet_to_json(wsMod) as any[];
    modRows.forEach((row, idx) => {
      const operation = (row.Operation || '').toString().trim();
      const entity = (row.Entity || '').toString().trim();
      const state = (row.State || '').toString().trim();

      const opLower = operation.toLowerCase();
      if (!opLower) return; // Unchanged rows should have empty Operation column

      const rowNum = idx + 2; // 1-indexed Excel row (row 1 is headers)

      if (!['update', 'create'].includes(opLower)) {
        errors.push(`Row ${rowNum}: Invalid Operation value "${operation}". Expected "Update" or "Create".`);
      }

      const validEntities = [
        'keyword',
        'negative keyword',
        'product targeting',
        'negative product targeting',
        'product ad',
      ];
      if (!validEntities.includes(entity.toLowerCase())) {
        errors.push(`Row ${rowNum}: Invalid Entity "${entity}". Expected one of: ${validEntities.join(', ')}.`);
      }

      const cName =
        row['Campaign Name (Informational only)'] ||
        row['Campaign Name (Informational)'] ||
        row['Campaign Name'];
      const cId = row['Campaign ID'] || row['Campaign Id'];
      if (!cName && !cId) {
        errors.push(`Row ${rowNum}: Both Campaign Name and Campaign ID are missing.`);
      }

      const agName =
        row['Ad Group Name (Informational only)'] ||
        row['Ad Group Name (Informational)'] ||
        row['Ad Group Name'];
      const agId = row['Ad Group ID'] || row['Ad Group Id'];
      if (entity.toLowerCase() !== 'campaign' && !agName && !agId) {
        errors.push(`Row ${rowNum}: Both Ad Group Name and Ad Group ID are missing.`);
      }

      if (entity.toLowerCase() === 'keyword' || entity.toLowerCase() === 'negative keyword') {
        const kwText = row['Keyword Text'];
        const mType = row['Match Type'];
        if (!kwText || !kwText.toString().trim()) {
          errors.push(`Row ${rowNum}: Keyword Text is empty.`);
        }
        if (!mType || !mType.toString().trim()) {
          errors.push(`Row ${rowNum}: Match Type is empty.`);
        }
      } else if (
        entity.toLowerCase() === 'product targeting' ||
        entity.toLowerCase() === 'negative product targeting'
      ) {
        const expr = row['Product Targeting Expression'];
        if (!expr || !expr.toString().trim()) {
          errors.push(`Row ${rowNum}: Product Targeting Expression is empty.`);
        }
      } else if (entity.toLowerCase() === 'product ad') {
        const sku = row['SKU'];
        const asin = row['ASIN'];
        if ((!sku || !sku.toString().trim()) && (!asin || !asin.toString().trim())) {
          errors.push(`Row ${rowNum}: SKU/ASIN is empty for Product Ad.`);
        }
      }

      if (row.Bid !== undefined && row.Bid !== null && row.Bid !== '') {
        const bidNum = Number(row.Bid);
        if (isNaN(bidNum)) {
          errors.push(`Row ${rowNum}: Bid "${row.Bid}" is not a valid number.`);
        } else if (bidNum < 0.02 || bidNum > 50.0) {
          errors.push(`Row ${rowNum}: Bid $${bidNum.toFixed(2)} is outside compliant bounds ($0.02 to $50.00).`);
        }
      }

      if (state) {
        if (!['enabled', 'paused', 'archived'].includes(state.toLowerCase())) {
          errors.push(`Row ${rowNum}: Invalid State "${state}". Expected "enabled", "paused", or "archived".`);
        }
      }
    });
  } catch (err) {
    errors.push(`Workbook parsing/read failure: ${err instanceof Error ? err.message : String(err)}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ---------------------------------------------------------------------------
// OpenAI Action Translation
// ---------------------------------------------------------------------------

/**
 * Translates the standardized OpenAI JSON patch/build structure into
 * the sheet action format expected by `generateActionPackXlsx`.
 *
 * @param patches - Array of optimization patches from OpenAI.
 * @param launchBuild - Array of launch build objects from OpenAI.
 * @returns A list of translated Excel campaign row actions.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function translateOpenAiActionsToExcelActions(patches: any[] = [], launchBuild: any[] = []): any[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mappedActions: any[] = [];

  // Handle Optimization Patches
  for (const patch of patches) {
    if (patch.confidence < 0.75) continue;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const baseAction: any = {
      campaignName: patch.campaign_name,
      adGroupName: patch.ad_group_name,
      keywordText: patch.identifier,
      matchType: patch.match_type || '',
    };

    if (patch.entity_type === 'keyword') baseAction.entity = 'Keyword';
    else if (patch.entity_type === 'product_target') baseAction.entity = 'Product Targeting';
    else if (patch.entity_type === 'campaign') baseAction.entity = 'Campaign';
    else if (patch.entity_type === 'ad_group') baseAction.entity = 'Ad Group';

    if (patch.action === 'update_bid') {
      baseAction.operation = 'Update';
      baseAction.bid = patch.new_value;
    } else if (patch.action === 'pause_entity') {
      baseAction.operation = 'Update';
      baseAction.state = 'paused';
    } else if (patch.action === 'enable_entity') {
      baseAction.operation = 'Update';
      baseAction.state = 'enabled';
    } else if (patch.action === 'add_negative_keyword') {
      baseAction.operation = 'Create';
      baseAction.entity = 'Negative Keyword';
      baseAction.matchType = 'Negative Exact';
    } else if (patch.action === 'add_negative_product_target') {
      baseAction.operation = 'Create';
      baseAction.entity = 'Negative Product Targeting';
    }

    mappedActions.push(baseAction);
  }

  // Handle Launch Build Actions
  for (const item of launchBuild) {
    if (item.confidence < 0.75) continue;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const baseAction: any = {
      campaignName: item.campaign_name,
      adGroupName: item.ad_group_name,
      keywordText: item.identifier,
    };

    if (item.action === 'create_campaign') {
      baseAction.entity = 'Campaign';
      baseAction.operation = 'Create';
      baseAction.state = 'enabled';
    } else if (item.action === 'create_ad_group') {
      baseAction.entity = 'Ad Group';
      baseAction.operation = 'Create';
      baseAction.state = 'enabled';
    } else if (item.action === 'create_keyword') {
      baseAction.entity = 'Keyword';
      baseAction.operation = 'Create';
      baseAction.matchType = item.value;
      baseAction.state = 'enabled';
    } else if (item.action === 'create_product_target') {
      baseAction.entity = 'Product Targeting';
      baseAction.operation = 'Create';
      baseAction.state = 'enabled';
    } else if (item.action === 'create_negative_keyword') {
      baseAction.entity = 'Negative Keyword';
      baseAction.operation = 'Create';
      baseAction.matchType = item.value || 'Negative Exact';
      baseAction.state = 'enabled';
    } else if (item.action === 'create_negative_product_target') {
      baseAction.entity = 'Negative Product Targeting';
      baseAction.operation = 'Create';
      baseAction.state = 'enabled';
    } else if (item.action === 'set_initial_bid' || item.action === 'set_campaign_budget') {
      baseAction.operation = 'Update';
      baseAction.bid = item.value;
    }

    mappedActions.push(baseAction);
  }

  return mappedActions;
}

// ---------------------------------------------------------------------------
// Knowledge Base
// ---------------------------------------------------------------------------

/**
 * Dynamically aggregates the knowledge base contents from the `GPT details` folder.
 *
 * @returns A promise resolving to the concatenated text of the knowledge base documents.
 */
export async function getKnowledgeBaseContent(): Promise<string> {
  const dirPath = join(process.cwd(), 'GPT details');
  try {
    const files = await fs.readdir(dirPath);
    let aggregatedContent = '';
    for (const file of files) {
      if (file.endsWith('.txt') || file.endsWith('.md') || file.endsWith('.yaml')) {
        const filePath = join(dirPath, file);
        const content = await fs.readFile(filePath, 'utf-8');
        aggregatedContent += `\n\n=== KNOWLEDGE SOURCE: ${file} ===\n${content}\n=== END KNOWLEDGE SOURCE ===\n`;
      }
    }
    return aggregatedContent;
  } catch (err) {
    console.error('Failed to load GPT details knowledge base:', err);
    return '';
  }
}

// ---------------------------------------------------------------------------
// Row Optimization & File Conversion
// ---------------------------------------------------------------------------

/**
 * Filters the sheet columns to whitelisted keys, optimizes rows, and caps total rows.
 *
 * @param rows - Original list of row objects.
 * @param sheetName - Name of the sheet.
 * @param fileName - Name of the uploaded file.
 * @returns An optimized and capped list of row objects.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function optimizeAndLimitRows(rows: any[], sheetName: string, fileName: string): any[] {
  const sName = sheetName.toLowerCase();
  const fName = fileName.toLowerCase();

  const isCampaign = sName.includes('campaign');
  const isSearchTerm =
    sName.includes('search term') ||
    sName.includes('searchterm') ||
    fName.includes('search term') ||
    fName.includes('searchterm');

  let filteredRows = rows;

  if (isCampaign && filteredRows.length > 50) {
    const activeCampaigns = new Set<string>();
    const activeAdGroups = new Set<string>();
    for (const row of filteredRows) {
      const clicks = Number(row['Clicks'] || 0);
      const spend = Number(row['Spend'] || 0);
      const impressions = Number(row['Impressions'] || 0);
      if (clicks > 0 || spend > 0 || impressions > 0) {
        const campaignName =
          row['Campaign Name'] || row['Campaign Name (Informational)'] || row['Campaign Name (Informational only)'];
        const adGroupName =
          row['Ad Group Name'] || row['Ad Group Name (Informational)'] || row['Ad Group Name (Informational only)'];
        if (campaignName) activeCampaigns.add(String(campaignName).trim());
        if (adGroupName) activeAdGroups.add(String(adGroupName).trim());
      }
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    filteredRows = filteredRows.filter((row: any) => {
      const entity = (row['Entity'] || '').toLowerCase();
      const campaignName =
        row['Campaign Name'] || row['Campaign Name (Informational)'] || row['Campaign Name (Informational only)'];
      const adGroupName =
        row['Ad Group Name'] || row['Ad Group Name (Informational)'] || row['Ad Group Name (Informational only)'];
      if (entity === 'campaign') return activeCampaigns.has(String(campaignName).trim());
      if (entity === 'ad group')
        return (
          activeCampaigns.has(String(campaignName).trim()) && activeAdGroups.has(String(adGroupName).trim())
        );
      const clicks = Number(row['Clicks'] || 0);
      const spend = Number(row['Spend'] || 0);
      const impressions = Number(row['Impressions'] || 0);
      return clicks > 0 || spend > 0 || impressions > 0;
    });
  } else if (isSearchTerm && filteredRows.length > 50) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    filteredRows = filteredRows.filter((row: any) => {
      const clicks = Number(row['Clicks'] || 0);
      const spend = Number(row['Spend'] || 0);
      const impressions = Number(row['Impressions'] || 0);
      return clicks > 0 || spend > 0 || impressions > 50;
    });
  }

  // Filter columns
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  filteredRows = filteredRows.map((row: any) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filtered: any = {};
    for (const key of Object.keys(row)) {
      const normKey = key.toLowerCase().trim();
      if (KEY_COLUMNS.has(normKey)) {
        filtered[key] = row[key];
      }
    }
    return filtered;
  });

  // Limit total rows (max 500 rows per sheet)
  if (filteredRows.length > 500) {
    console.log(
      `[optimizeAndLimitRows] Sheet "${sheetName}" has ${filteredRows.length} rows. Truncating to top 500 rows.`,
    );
    filteredRows.sort((a, b) => {
      const spendA = Number(a['Spend'] || 0);
      const spendB = Number(b['Spend'] || 0);
      if (spendA !== spendB) return spendB - spendA;
      const clicksA = Number(a['Clicks'] || 0);
      const clicksB = Number(b['Clicks'] || 0);
      return clicksB - clicksA;
    });
    filteredRows = filteredRows.slice(0, 500);
  }

  return filteredRows;
}

/**
 * Programmatically extracts spreadsheets/CSV sheets and converts them to
 * descriptive text formats for LLM context.
 *
 * @param file - The file object received from the frontend request form.
 * @param description - Brief label description of the sheet.
 * @returns A formatted string ready to be embedded inside the model context.
 */
export async function convertFileToText(file: File, description: string): Promise<string> {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);
  const mimeType = file.type || '';

  if (
    file.name.toLowerCase().endsWith('.xlsx') ||
    file.name.toLowerCase().endsWith('.csv') ||
    mimeType.includes('spreadsheet') ||
    mimeType.includes('csv')
  ) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    let textParts = '';
    for (const sn of workbook.SheetNames) {
      if (sn === 'Config' || sn === 'Portfolios') continue;
      const worksheet = workbook.Sheets[sn];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let rows = XLSX.utils.sheet_to_json(worksheet) as any[];

      // Optimize, filter columns, and cap rows
      rows = optimizeAndLimitRows(rows, sn, file.name);

      const optimizedSheet = XLSX.utils.json_to_sheet(rows);
      const csvString = XLSX.utils.sheet_to_csv(optimizedSheet);
      const lineCount = csvString.split('\n').filter((line) => line.trim().length > 0).length;
      if (lineCount < 2) continue;

      textParts += `\n--- BEGIN FILE (${description} — Sheet: "${sn}") ---\n${csvString}\n--- END FILE ---\n`;
    }
    return textParts;
  }

  return `\n--- BEGIN FILE (${description}) ---\n${buffer.toString('utf-8')}\n--- END FILE ---\n`;
}

/**
 * Converts a base64-encoded file string into a text representation for LLM context.
 * Used by the MCP server where files arrive as base64 instead of File objects.
 *
 * @param base64Content - The base64-encoded file content.
 * @param fileName - The filename (used to determine format).
 * @param description - Brief label description of the sheet.
 * @returns A formatted string ready to be embedded inside the model context.
 */
export function convertBufferToText(buffer: Buffer, fileName: string, description: string): string {
  if (
    fileName.toLowerCase().endsWith('.xlsx') ||
    fileName.toLowerCase().endsWith('.csv')
  ) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    let textParts = '';
    for (const sn of workbook.SheetNames) {
      if (sn === 'Config' || sn === 'Portfolios') continue;
      const worksheet = workbook.Sheets[sn];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let rows = XLSX.utils.sheet_to_json(worksheet) as any[];
      rows = optimizeAndLimitRows(rows, sn, fileName);
      const optimizedSheet = XLSX.utils.json_to_sheet(rows);
      const csvString = XLSX.utils.sheet_to_csv(optimizedSheet);
      const lineCount = csvString.split('\n').filter((line) => line.trim().length > 0).length;
      if (lineCount < 2) continue;
      textParts += `\n--- BEGIN FILE (${description} — Sheet: "${sn}") ---\n${csvString}\n--- END FILE ---\n`;
    }
    return textParts;
  }

  return `\n--- BEGIN FILE (${description}) ---\n${buffer.toString('utf-8')}\n--- END FILE ---\n`;
}

// ---------------------------------------------------------------------------
// Bulk Sheet Parsing Helpers
// ---------------------------------------------------------------------------

/**
 * Parses a bulk operations workbook buffer and extracts:
 * - All rows across all relevant sheets
 * - Campaign ID-to-Name and Ad Group ID-to-Name maps
 * - Campaign-to-AdGroups hierarchy text
 */
export function parseBulkWorkbook(bulkBuffer: Buffer): {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  allBulkRows: any[];
  campIdToName: Map<string, string>;
  adGroupIdToName: Map<string, string>;
  campaignHierarchyText: string;
} {
  const bulkWorkbook = XLSX.read(bulkBuffer, { type: 'buffer' });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const allBulkRows: any[] = [];
  for (const sheetName of bulkWorkbook.SheetNames) {
    if (sheetName === 'Config' || sheetName === 'Portfolios') continue;
    const worksheet = bulkWorkbook.Sheets[sheetName];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = XLSX.utils.sheet_to_json(worksheet) as any[];
    allBulkRows.push(...rows);
  }

  // Build ID lookup maps
  const campIdToName = new Map<string, string>();
  const adGroupIdToName = new Map<string, string>();

  for (const row of allBulkRows) {
    const campaignName = (
      row['Campaign Name'] ||
      row['Campaign Name (Informational)'] ||
      row['Campaign Name (Informational only)'] ||
      ''
    )
      .toString()
      .trim();
    const campaignId = (row['Campaign ID'] || row['Campaign Id'] || '').toString().trim();
    if (campaignName && campaignId) {
      campIdToName.set(campaignId, campaignName);
    }

    const adGroupName = (
      row['Ad Group Name'] ||
      row['Ad Group Name (Informational)'] ||
      row['Ad Group Name (Informational only)'] ||
      ''
    )
      .toString()
      .trim();
    const adGroupId = (row['Ad Group ID'] || row['Ad Group Id'] || '').toString().trim();
    if (adGroupName && adGroupId) {
      adGroupIdToName.set(adGroupId, adGroupName);
    }
  }

  // Build campaign hierarchy text summary
  const campaignToAdGroups = new Map<string, Set<string>>();
  for (const row of allBulkRows) {
    const cNameRaw = row['Campaign Name'] || row['Campaign Name (Informational)'];
    const cId = row['Campaign ID'] || row['Campaign Id'];
    const cName = cNameRaw || (cId ? campIdToName.get(cId) : null);

    const agName = row['Ad Group Name'] || row['Ad Group Name (Informational)'];

    if (cName) {
      if (!campaignToAdGroups.has(cName)) {
        campaignToAdGroups.set(cName, new Set());
      }
      if (agName) {
        campaignToAdGroups.get(cName)!.add(agName);
      }
    }
  }

  const campaignHierarchyText = Array.from(campaignToAdGroups.entries())
    .map(([cName, ags]) => {
      const agList = ags.size > 0 ? Array.from(ags).join(', ') : 'No ad groups';
      return `- Campaign: "${cName}" (Ad Groups: ${agList})`;
    })
    .join('\n');

  return { allBulkRows, campIdToName, adGroupIdToName, campaignHierarchyText };
}

/**
 * Extracts the Sponsored Products Campaigns CSV snapshot from a bulk workbook
 * for use as LLM context in the apply-changes phase.
 */
export function getBulkCsvSnapshot(bulkBuffer: Buffer): string {
  const bulkWorkbook = XLSX.read(bulkBuffer, { type: 'buffer' });
  const spSheet = bulkWorkbook.Sheets['Sponsored Products Campaigns'];
  if (!spSheet) return '';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let spRows = XLSX.utils.sheet_to_json(spSheet) as any[];
  spRows = optimizeAndLimitRows(spRows, 'Sponsored Products Campaigns', 'bulk.xlsx');
  const optSheet = XLSX.utils.json_to_sheet(spRows);
  return XLSX.utils.sheet_to_csv(optSheet);
}

// ---------------------------------------------------------------------------
// AI Phase Orchestration
// ---------------------------------------------------------------------------

/** Configuration for a shred run */
export interface ShredConfig {
  uploadMode: 'advanced' | 'beginner';
  startDate?: string;
  endDate?: string;
  productNiche?: string;
  externalKeywordsText?: string;
  brandProtection?: boolean;
  broadSafeguards?: boolean;
  competitorIntent?: boolean;
}

/**
 * Runs the Phase 1 Diagnosis Mode — generates the Human Decision Report.
 */
export async function runDiagnosisPhase(
  openai: OpenAI,
  contextParts: string[],
): Promise<{ summary: string; brandName: string; wastedSpend: number }> {
  console.log('Running Phase 1: Diagnosis Mode Chat Completion...');
  contextParts.push(`
### PHASE 1 DIAGNOSIS INSTRUCTIONS:
- You are in Mode 1: Diagnosis Mode (always first).
- You DO NOT output any Patch JSON or Launch Build JSON now. Keep write actions disabled.
- Diagnose the inputs. Select exactly one mode: Optimization Mode or Launch Mode.
- Identify one primary bottleneck.
- Generate the detailed structured **Human Decision Report** markdown document (sections: HARD TRUTHS, DIAGNOSIS, TOP 5 HYPOTHESES, RECOMMENDED NEXT ACTIONS, PATCH PREVIEW).
- You MUST end the report with the text: "The initial Action Pack has been automatically compiled and is ready for download. If you want to make further refinements, type your request here."

### RESPONSE JSON SCHEMA:
Return strictly a valid JSON object matching the properties below:
- "summary": (string) The full markdown-formatted Human Decision Report.
- "brandName": (string) A short, highly professional, descriptive name for this campaign suite or product focus (e.g. "Oxygen Tube Campaigns").
- "wastedSpend": (number) A realistic numeric estimation of the monthly wasted spend (bleed) being protected or saved by this diagnosis.
`);

  const response = await openai.chat.completions.create({
    model: 'gpt-5.2',
    messages: [
      {
        role: 'system',
        content:
          'You are a precise, structured Amazon PPC database compiler. You respond strictly in JSON formats matching schemas.',
      },
      { role: 'user', content: contextParts.join('\n\n') },
    ],
    response_format: { type: 'json_object' },
  });

  const responseText = response.choices[0]?.message?.content;
  if (!responseText) {
    throw new Error('OpenAI API returned an empty completion response.');
  }

  let parsedResult;
  try {
    parsedResult = JSON.parse(responseText);
  } catch (err) {
    console.error('Failed to parse OpenAI JSON output. Raw text:', responseText, err);
    throw new Error("Failed to parse the AI's Diagnosis Mode response as JSON.");
  }

  return {
    summary: typeof parsedResult.summary === 'string' ? parsedResult.summary.trim() : 'No summary was generated.',
    brandName:
      typeof parsedResult.brandName === 'string' ? parsedResult.brandName.trim() : 'Amazon PPC Portfolio',
    wastedSpend: typeof parsedResult.wastedSpend === 'number' ? parsedResult.wastedSpend : 0,
  };
}

/**
 * Runs the Phase 2 Apply Changes Mode — generates patches and compiles the action pack.
 */
export async function runApplyChangesPhase(
  openai: OpenAI,
  knowledgeBase: string,
  summary: string,
  campaignHierarchyText: string,
  bulkCsvSnapshot: string,
  bulkBuffer: Buffer,
): Promise<{
  actionPackBuffer: Buffer;
  actionsCount: number;
  brandName: string;
  wastedSpend: number;
}> {
  console.log('Running Phase 2: Automatic Apply Changes Mode...');

  const applySystemPrompt = `You are the Amazon Department Head. You translate CEO-level direction into Amazon PPC execution and generate campaign updates.
Always follow these rules and knowledge guidelines:
${knowledgeBase}

Remember:
- You are in Mode 2: Apply Changes Mode (write mode).
- You generate structured JSON patches or launch build items.

### RULE 1 COMPLIANCE CHECKLIST (your patches will be validated against these):
A deterministic engine has ALREADY handled these base Rule 1 actions. Do NOT duplicate them:
- Sales winner: any entity with sales > 0 already gets bid + $0.05
- Waste decrease: any entity with sales = 0, clicks >= 10, spend >= $10 already gets bid × 0.75
- Auto/discovery negatives for entities with 0 sales and 10+ clicks or $10+ spend are already handled

Your job is to provide ADDITIONAL value beyond Rule 1 base:
- ACOS-based refinements (lower bid 25% when ACOS > target, raise +$0.02 when ACOS < target)
- Winner mining candidates from search term data (exact match coverage for converting terms)
- Strategic pauses ONLY for extreme waste (50+ clicks, $50+ spend, 0 sales, confidence >= 0.95)
- Negatives in non-auto campaigns when waste evidence is strong
- Do NOT pause entities with fewer than 10 clicks and less than $10 spend
- Maximum single-run bid decrease: 25%. Never propose a bid cut of more than 25%.
- Before adding a negative, confirm it does not already exist in the bulk sheet.

### PATCH OBJECT SCHEMA (each field explained):
- "action": one of: update_bid, pause_entity, enable_entity, add_negative_keyword, add_negative_product_target
- "entity_type": one of: keyword, product_target, campaign, ad_group
- "campaign_name": The EXACT Campaign Name string from the bulk sheet. NOT a Campaign ID number.
- "ad_group_name": The EXACT Ad Group Name string from the bulk sheet. NOT an Ad Group ID number.
- "identifier": The EXACT "Keyword Text" column value or "Product Targeting Expression" value. This must be the ACTUAL TEXT of the keyword/target, NOT a numeric ID or Campaign/Ad Group ID.
- "match_type": The Match Type of the keyword (broad, exact, phrase). Required for keyword patches.
- "current_value": The current bid or state value.
- "new_value": The new bid or state value.
- "reason": Why this change is being made.
- "confidence": Decimal 0-1, minimum 0.75 to include.

### LAUNCH BUILD OBJECT SCHEMA:
- "action": one of: create_keyword, create_negative_keyword, create_product_target, set_initial_bid, create_campaign, create_ad_group
- "entity_type", "campaign_name", "ad_group_name", "identifier": Same rules as patches above.
- "value": The value for the action.
- "reason", "confidence": Same as patches.

- Output ONLY the structured JSON response. Do not mix text commentary outside the JSON fields.
`;

  const applyUserPrompt = `Previous Diagnosis/Report:
"${summary}"

### EXISTING CAMPAIGN AND AD GROUP HIERARCHY (USE THESE EXACT NAMES):
${campaignHierarchyText}

### BULK OPERATIONS SPREADSHEET DATA (REFERENCE FOR EXACT ENTITY NAMES):
${bulkCsvSnapshot}

You must now compile the write actions. Based on the previous diagnosis and the EXACT entity names from the bulk sheet above, output all matching patches or launch build actions.

### RESPONSE JSON SCHEMA:
Return strictly a valid JSON object matching the properties below:
- "patches": (array, optional)
- "launch_build": (array, optional)
- "learningLog": (string) Short Learning Log markdown summary of applied changes.
- "brandName": (string) Short campaign description.
- "wastedSpend": (number) Final protected monthly bleed.
`;

  const response2 = await openai.chat.completions.create({
    model: 'gpt-5.2',
    messages: [
      {
        role: 'system',
        content: 'You are a precise campaign compiler. You output strictly valid JSON conforming to schemas.',
      },
      { role: 'user', content: applySystemPrompt + '\n\n' + applyUserPrompt },
    ],
    response_format: { type: 'json_object' },
  });

  const responseText2 = response2.choices[0]?.message?.content;
  if (!responseText2) {
    throw new Error('OpenAI returned an empty response in Apply Changes mode.');
  }

  const parsedResult2 = JSON.parse(responseText2);
  const patches = parsedResult2.patches || [];
  const launchBuild = parsedResult2.launch_build || [];
  const brandName =
    typeof parsedResult2.brandName === 'string' ? parsedResult2.brandName.trim() : 'Amazon PPC Portfolio';
  const wastedSpend = typeof parsedResult2.wastedSpend === 'number' ? parsedResult2.wastedSpend : 0;

  // --- DETERMINISTIC RULE 1 ENGINE ---
  console.log('Auto-apply: Running deterministic Rule 1 engine scan...');
  const rule1Actions = scanBulkForRule1Actions(bulkBuffer);
  console.log(`Auto-apply: Deterministic engine produced ${rule1Actions.length} Rule 1 actions.`);

  // --- LLM ACTIONS (translate + validate + clamp) ---
  console.log(`Auto-apply: Translating LLM actions (patches: ${patches.length}, launch build: ${launchBuild.length})...`);
  let mappedLlmActions = translateOpenAiActionsToExcelActions(patches, launchBuild);
  console.log(`Auto-apply: LLM mapped actions: ${mappedLlmActions.length}`);

  // Validate and clamp LLM actions against Rule 1 safety constraints
  mappedLlmActions = validateAndClampLlmActions(mappedLlmActions, bulkBuffer);
  console.log(`Auto-apply: LLM validated actions: ${mappedLlmActions.length}`);

  // --- MERGE: Deterministic Rule 1 + LLM (deterministic wins on conflict) ---
  const mergedActions = mergeAndDeduplicateActions(rule1Actions, mappedLlmActions);
  console.log(`Auto-apply: Final merged actions: ${mergedActions.length}`);

  let actionPackBuffer: Buffer = bulkBuffer;
  let actionsCount = 0;

  if (mergedActions.length > 0) {
    actionsCount = mergedActions.length;
    actionPackBuffer = generateActionPackXlsx(mergedActions, bulkBuffer);

    console.log('Auto-apply: Validating action pack...');
    const validation = validateActionPackWorkbook(bulkBuffer, actionPackBuffer);
    if (!validation.valid) {
      console.warn('Auto-apply: Validation failed, falling back to original sheet:', validation.errors);
      actionPackBuffer = bulkBuffer;
      actionsCount = 0;
    } else {
      console.log('Auto-apply: Validation succeeded!');
    }
  }

  return { actionPackBuffer, actionsCount, brandName, wastedSpend };
}
