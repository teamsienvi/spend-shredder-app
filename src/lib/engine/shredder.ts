import Papa from 'papaparse';
import { SALES_WINNER_INCREMENT } from './rule1-engine';

export interface ShredderConfig {
  targetAcos: number;
  mainKeyword: string;
  riskMode: string;
}

export interface ShredderResultRow {
  term: string;
  matchType: string;
  impressions: number;
  clicks: number;
  spend: number;
  sales: number;
  acos: number | null;
  rule: string;
  recommendation: string;
}

export interface ActionPackItem {
  type: 'Negative Exact' | 'Negative Phrase' | 'Bid Increase' | 'Bid Decrease' | 'Negative Product Targeting' | 'New ASIN Target';
  term: string;
  campaign: string;
  adGroup: string;
  recommendedBid?: number;
}

export interface ShredderOutput {
  kpis: {
    wastedSpend: number;
    actionableKeywords: number;
    negativesIdentified: number;
  };
  results: ShredderResultRow[];
  actionPacks: ActionPackItem[];
}

export function processReport(csvContent: string, config: ShredderConfig): ShredderOutput {
  const parsed = Papa.parse(csvContent, { header: true, skipEmptyLines: true });
  const rows = parsed.data as any[];

  let wastedSpend = 0;
  let negativesIdentified = 0;
  let actionableKeywords = 0;

  const results: ShredderResultRow[] = [];
  const actionPacks: ActionPackItem[] = [];

  // Helper to safely grab columns since Amazon changes headers occasionally
  const getCol = (row: any, ...possibleNames: string[]) => {
    for (const name of possibleNames) {
      if (row[name] !== undefined) return row[name];
    }
    // Fallback: search keys case-insensitively
    const keys = Object.keys(row);
    for (const name of possibleNames) {
      const match = keys.find(k => k.toLowerCase().trim() === name.toLowerCase());
      if (match) return row[match];
    }
    return '';
  };

  const parseNum = (val: string) => {
    if (!val) return 0;
    const clean = val.toString().replace(/[^0-9.-]+/g, "");
    return parseFloat(clean) || 0;
  };

  rows.forEach(row => {
    const term = getCol(row, 'Customer Search Term', 'Search Term');
    const matchType = getCol(row, 'Match Type');
    const impressions = parseNum(getCol(row, 'Impressions'));
    const clicks = parseNum(getCol(row, 'Clicks'));
    const spend = parseNum(getCol(row, 'Spend'));
    const sales = parseNum(getCol(row, '7 Day Total Sales ', 'Sales', '14 Day Total Sales '));
    const campaign = getCol(row, 'Campaign Name', 'Campaign');
    const adGroup = getCol(row, 'Ad Group Name', 'Ad Group');
    
    // Skip rows without a search term
    if (!term) return;

    const acos = sales > 0 ? (spend / sales) * 100 : null;

    let rule = '';
    let recommendation = '';
    let actionType: ActionPackItem['type'] | null = null;
    let recommendedBid: number | undefined;

    const currentBidRaw = getCol(row, 'Bid', 'Max Bid', 'Ad Group Default Bid');
    const currentBid = parseNum(currentBidRaw);

    // Rule 1: Sales Winner (Bid Increase)
    if (sales > 0) {
      if (config.targetAcos > 0 && acos !== null) {
        if (acos > config.targetAcos) {
          rule = 'ACOS Above Target';
          if (currentBid > 0) {
            recommendedBid = Number((currentBid * 0.75).toFixed(2));
            recommendation = `Decrease Bid 25% to $${recommendedBid.toFixed(2)}`;
          } else {
            recommendation = 'Decrease Bid 25%';
          }
          actionType = 'Bid Decrease';
        } else {
          rule = 'ACOS Below Target';
          if (currentBid > 0) {
            recommendedBid = Number((currentBid + SALES_WINNER_INCREMENT).toFixed(2));
            recommendation = `Increase Bid to $${recommendedBid.toFixed(2)}`;
          } else {
            recommendation = `Increase Bid +$${SALES_WINNER_INCREMENT.toFixed(2)}`;
          }
          actionType = 'Bid Increase';
        }
      } else {
        rule = 'Sales Winner';
        if (currentBid > 0) {
          recommendedBid = Number((currentBid + SALES_WINNER_INCREMENT).toFixed(2));
          recommendation = `Increase Bid to $${recommendedBid.toFixed(2)}`;
        } else {
          recommendation = `Increase Bid +$${SALES_WINNER_INCREMENT.toFixed(2)}`;
        }
        actionType = 'Bid Increase';
      }
      actionableKeywords++;
    }
    // Rule 2: Wasted Spend (Bid Decrease)
    else if (sales === 0 && clicks >= 10 && spend >= 10) {
      rule = 'Waste Bid Decrease';
      if (currentBid > 0) {
        recommendedBid = Number((currentBid * 0.75).toFixed(2));
        recommendation = `Decrease Bid 25% to $${recommendedBid.toFixed(2)}`;
      } else {
        recommendation = 'Decrease Bid 25%';
      }
      actionType = 'Bid Decrease';
      wastedSpend += spend;
      actionableKeywords++;
    }
    // Rule 3: Auto/Discovery Waste Negatives
    else if (sales === 0 && (clicks >= 10 || spend >= 10)) {
      rule = 'Auto/Discovery Waste';
      if (term.toLowerCase().startsWith('b0')) {
        recommendation = 'Negative Product Targeting';
        actionType = 'Negative Product Targeting';
      } else {
        recommendation = 'Negative Exact';
        actionType = 'Negative Exact';
      }
      wastedSpend += spend;
      negativesIdentified++;
    }
    // Rule 4: High Clicks, 0 Sales
    else if (clicks >= 15 && sales === 0) {
      rule = 'High Clicks, 0 Sales';
      if (term.toLowerCase().startsWith('b0')) {
        recommendation = 'Negative Product Targeting';
        actionType = 'Negative Product Targeting';
      } else {
        recommendation = 'Negative Exact';
        actionType = 'Negative Exact';
      }
      wastedSpend += spend;
      negativesIdentified++;
    }
    // Default
    else {
      // Not actionable under current rules
      return;
    }

    // Push to Visual Results
    results.push({
      term,
      matchType,
      impressions,
      clicks,
      spend,
      sales,
      acos,
      rule,
      recommendation
    });

    // Push to Action Packs
    if (actionType) {
      actionPacks.push({
        type: actionType,
        term,
        campaign,
        adGroup,
        recommendedBid
      });
    }

  });

  return {
    kpis: {
      wastedSpend,
      actionableKeywords,
      negativesIdentified
    },
    results,
    actionPacks
  };
}
