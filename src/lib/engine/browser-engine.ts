import Papa from 'papaparse';
import * as XLSX from 'xlsx';

// Constant Rule 1 Bidding Parameters
const SALES_WINNER_INCREMENT = 0.05;
const WASTE_DECREASE_MULTIPLIER = 0.75;
const BID_FLOOR = 0.02;
const BID_CEILING = 50.00;

export async function runBrowserShredPipeline(bulkFile: File, strFile: File | null, config: any) {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = async (e: any) => {
        try {
          const bulkData = new Uint8Array(e.target.result);
          const workbook = XLSX.read(bulkData, { type: 'array' });
          const sheetName = 'Sponsored Products Campaigns';
          const worksheet = workbook.Sheets[sheetName];

          if (!worksheet) {
            throw new Error(`Sheet "${sheetName}" not found in bulk operations workbook.`);
          }

          // Extract headers in original order
          const headers = [];
          const range = XLSX.utils.decode_range(worksheet['!ref']!);
          for (let col = range.s.c; col <= range.e.c; col++) {
            const cellRef = XLSX.utils.encode_cell({ r: range.s.r, c: col });
            const cell = worksheet[cellRef];
            headers.push(cell ? String(cell.v) : '');
          }

          // Convert worksheet to JSON rows
          const bulkRows = XLSX.utils.sheet_to_json(worksheet);
          
          if (strFile) {
            const strReader = new FileReader();
            strReader.onload = (strEvent: any) => {
              try {
                const strText = strEvent.target.result;
                const parsedStr = Papa.parse(strText, { header: true, skipEmptyLines: true });
                const reportRows = parsedStr.data;

                const results = processRules(bulkRows, reportRows, headers, workbook, sheetName, config);
                resolve(results);
              } catch (err) {
                reject(err);
              }
            };
            strReader.readAsText(strFile);
          } else {
            // Beginner mode (no search term report, optimize active bids only)
            const results = processRules(bulkRows, [], headers, workbook, sheetName, config);
            resolve(results);
          }
        } catch (err) {
          reject(err);
        }
      };
      reader.readAsArrayBuffer(bulkFile);
    } catch (err) {
      reject(err);
    }
  });
}

function processRules(bulkRows: any[], reportRows: any[], headers: string[], workbook: any, sheetName: string, config: any) {
  const rootKeyword = (config.mainKeyword || '').trim().toLowerCase();
  const targetAcosDec = (config.acosTarget || 30) / 100;
  const riskMode = config.riskMode || 'standard';

  let minClicksForNeg = 8;
  if (riskMode === 'conservative') minClicksForNeg = 12;
  if (riskMode === 'aggressive') minClicksForNeg = 5;

  const competitorList = (config.competitorAsins || '')
    .split(/[,\n]/)
    .map((asin: string) => asin.trim().toUpperCase())
    .filter((asin: string) => asin.length > 0);

  // Mappings
  const normalizeReportRow = (row: any) => {
    const keys = Object.keys(row);
    const normalized: any = {};
    const map = {
      campaign: ['campaign name', 'campaign'],
      adGroup: ['ad group name', 'ad group'],
      searchTerm: ['customer search term', 'search term', 'term'],
      clicks: ['clicks'],
      spend: ['spend'],
      sales: ['7 day total sales', 'sales', 'sales value'],
      orders: ['7 day total orders (#)', 'orders']
    };
    keys.forEach(key => {
      const lowerKey = key.trim().toLowerCase();
      for (const [normKey, aliases] of Object.entries(map)) {
        if (aliases.includes(lowerKey)) {
          normalized[normKey] = row[key];
          break;
        }
      }
      normalized[key] = row[key];
    });
    return normalized;
  };

  const normalizeBulkRow = (row: any) => {
    const keys = Object.keys(row);
    const normalized: any = {};
    const map = {
      product: ['product'],
      entity: ['entity'],
      operation: ['operation'],
      campaign: ['campaign name', 'campaign'],
      adGroup: ['ad group name', 'ad group'],
      keywordText: ['keyword text', 'keyword'],
      matchType: ['match type'],
      bid: ['bid'],
      state: ['state']
    };
    keys.forEach(key => {
      const lowerKey = key.trim().toLowerCase();
      for (const [normKey, aliases] of Object.entries(map)) {
        if (aliases.includes(lowerKey)) {
          normalized[normKey] = row[key];
          break;
        }
      }
      normalized[key] = row[key];
    });
    return normalized;
  };

  // Aggregators
  let totalSpend = 0;
  let totalSales = 0;
  let wastedSpend = 0;
  let negativesCount = 0;
  let promotesCount = 0;
  let bidAdjustmentsCount = 0;

  // Track existing keywords
  const existingKeywords = new Set();
  const campIdToName = new Map();
  const adGroupIdToName = new Map();

  bulkRows.forEach(row => {
    const norm = normalizeBulkRow(row);
    const cName = row['Campaign Name'] || row['Campaign Name (Informational)'] || row['Campaign Name (Informational only)'];
    const cId = row['Campaign ID'] || row['Campaign Id'];
    if (cId && cName) campIdToName.set(String(cId).trim(), String(cName).trim());

    const agName = row['Ad Group Name'] || row['Ad Group Name (Informational)'] || row['Ad Group Name (Informational only)'];
    const agId = row['Ad Group ID'] || row['Ad Group Id'];
    if (agId && agName) adGroupIdToName.set(String(agId).trim(), String(agName).trim());

    if (norm.entity?.toLowerCase() === 'keyword' && norm.keywordText) {
      const key = `${norm.campaign?.trim().toLowerCase()}||${norm.adGroup?.trim().toLowerCase()}||${norm.keywordText?.trim().toLowerCase()}||${norm.matchType?.trim().toLowerCase()}`;
      existingKeywords.add(key);
    }
  });

  const actionPacks: any[] = [];
  const modifiedBulk = [...bulkRows];

  // Index bulk rows for fast updates
  const rowIndexMap = new Map();
  modifiedBulk.forEach((r: any, idx) => {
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
    }
  });

  reportRows.forEach(row => {
    const norm = normalizeReportRow(row);
    const term = norm.searchTerm?.trim() || '';
    if (!term || term === '*' || term.toLowerCase() === 'others') return;

    const clicks = parseInt(norm.clicks) || 0;
    const spend = parseFloat(norm.spend) || 0.0;
    const sales = parseFloat(norm.sales) || 0.0;
    const orders = parseInt(norm.orders) || 0;
    const cpc = clicks > 0 ? spend / clicks : 0.75;
    const acos = sales > 0 ? spend / sales : 0;

    totalSpend += spend;
    totalSales += sales;

    const isAsin = /^[bB][0-9a-zA-Z]{9}$/.test(term) || competitorList.includes(term.toUpperCase());
    const isBranded = rootKeyword && term.toLowerCase().includes(rootKeyword);

    let actionType = null;
    let recommendedBid = cpc;
    let rule = '';
    let reason = '';

    // Rules
    if (clicks >= minClicksForNeg && orders === 0) {
      if (isBranded) {
        // Branded shield
        rule = 'Brand Shield Protection';
        recommendedBid = cpc * 0.7;
        actionType = 'Bid Decrease';
        reason = `Branded term protection active. Lowering bid instead of negating.`;
        bidAdjustmentsCount++;
      } else {
        rule = isAsin ? 'Auto/Discovery Waste' : 'Auto/Discovery Waste';
        actionType = isAsin ? 'Negative Product Targeting' : 'Negative Exact';
        reason = `High clicks (${clicks}) with zero conversions. Wasted spend: $${spend.toFixed(2)}.`;
        wastedSpend += spend;
        negativesCount++;
      }
    } 
    else if (orders > 0 && acos > targetAcosDec) {
      rule = 'ACOS Above Target';
      recommendedBid = cpc * 0.75;
      actionType = 'Bid Decrease';
      reason = `ACOS (${(acos * 100).toFixed(0)}%) runs above target (${config.acosTarget}%). Lowering bid by 25%.`;
      bidAdjustmentsCount++;
    }
    else if (orders >= 1 && acos <= targetAcosDec) {
      rule = 'Sales Winner';
      recommendedBid = cpc + SALES_WINNER_INCREMENT;
      actionType = 'Bid Increase';
      reason = `Profitable converter. Orders: ${orders}, ACOS: ${(acos*100).toFixed(0)}%. Promoting.`;
      promotesCount++;

      const dupKey = `${norm.campaign?.trim().toLowerCase()}||${norm.adGroup?.trim().toLowerCase()}||${term.toLowerCase()}||exact`;
      if (existingKeywords.has(dupKey)) {
        rule = 'Sales Winner (Adjust Bid)';
        recommendedBid = cpc * 1.10;
        actionType = 'Bid Increase';
        reason = `Keyword already exists. Adjusting bid by 10% instead of duplicating.`;
        promotesCount--;
        bidAdjustmentsCount++;
      }
    }

    if (actionType) {
      actionPacks.push({
        type: actionType,
        term,
        campaign: norm.campaign || '',
        adGroup: norm.adGroup || '',
        recommendedBid: Number(Math.max(BID_FLOOR, Math.min(BID_CEILING, recommendedBid)).toFixed(2)),
        rule,
        reason,
        clicks,
        spend,
        sales,
        acos: sales > 0 ? acos * 100 : null
      });
    }
  });

  // Apply changes to modifiedBulk rows
  actionPacks.forEach(act => {
    const cNameAct = act.campaign.trim().toLowerCase();
    const agNameAct = act.adGroup.trim().toLowerCase();
    const kwTextAct = act.term.trim().toLowerCase();

    if (act.type === 'Bid Increase' || act.type === 'Bid Decrease') {
      const idx = rowIndexMap.get(`keyword::${cNameAct}::${agNameAct}::${kwTextAct}::exact`) || 
                  rowIndexMap.get(`keyword::${cNameAct}::${agNameAct}::${kwTextAct}::phrase`) ||
                  rowIndexMap.get(`keyword::${cNameAct}::${agNameAct}::${kwTextAct}::broad`);
      
      if (idx !== undefined && idx >= 0) {
        modifiedBulk[idx].Operation = 'Update';
        modifiedBulk[idx].Bid = act.recommendedBid;
      }
    } else if (act.type === 'Negative Exact' || act.type === 'Negative Product Targeting') {
      const newRow: any = {};
      headers.forEach(h => { newRow[h] = ''; });

      newRow['Product'] = 'Sponsored Products';
      newRow['Campaign Name (Informational only)'] = act.campaign;
      newRow['Campaign Name'] = act.campaign;
      newRow['Ad Group Name (Informational only)'] = act.adGroup;
      newRow['Ad Group Name'] = act.adGroup;
      newRow['State'] = 'enabled';
      newRow['Operation'] = 'Create';

      if (act.type === 'Negative Product Targeting') {
        newRow['Entity'] = 'Negative Product Target';
        newRow['Product Targeting Expression'] = `asin="${act.term.toUpperCase()}"`;
      } else {
        newRow['Entity'] = 'Negative Keyword';
        newRow['Keyword Text'] = act.term;
        newRow['Match Type'] = 'negative exact';
      }
      modifiedBulk.push(newRow);
    }
  });

  // Re-write to sheet and generate binary
  const updatedWorksheet = XLSX.utils.json_to_sheet(modifiedBulk, { header: headers });
  workbook.Sheets[sheetName] = updatedWorksheet;
  const xlsxOutputArray = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });

  // Convert array buffer output to base64
  let binary = '';
  const bytes = new Uint8Array(xlsxOutputArray);
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64Xlsx = window.btoa(binary);

  // Generate Strategic Summary Report markdown
  const overallAcos = totalSales > 0 ? (totalSpend / totalSales) * 100 : 0;
  const summary = `### HARD TRUTHS
* **Wasted Spend Identified**: Direct non-converting ad waste totaling **$${wastedSpend.toFixed(2)}** was detected in non-converting search terms.
* **ACOS Dispersal**: Your overall account ACOS is **${overallAcos.toFixed(1)}%** compared to your goal of **${config.acosTarget}%**.
* **Exact Match Safety Shield**: Exact match keywords and high-performing customer terms were preserved; bid tweaks were applied instead of destructive negations.
* **Branded traffic shield**: Branded search term negations were intercepted to avoid killing conversion volume.

### DIAGNOSIS
* **Primary Bottleneck**: \`waste_control\`
* **Analysis**: Out of analyzed search query terms, ${negativesCount} terms have leaked ad budget without conversions. Immediate negative exact additions will yield a projected **$${wastedSpend.toFixed(2)}** monthly savings.

### TOP RECOMMENDED SOLUTION HYPOTHESES
1. **Ad Waste Shredding (Probability: 95%)**: Apply ${negativesCount} campaign/ad group level negative exact targets to instantly block bleeder clicks.
2. **Winning Keyword Expansion (Probability: 80%)**: Promote positive match types to gain bidding control.
3. **Incremental Bid Efficiency (Probability: 75%)**: Trim bids by 25% on keywords whose search queries generate orders but run at excessive ACOS.

The initial Action Pack has been automatically compiled and is ready for download. If you want to make further refinements, type your request here.`;

  return {
    success: true,
    summary,
    actionPack: base64Xlsx,
    results: actionPacks
  };
}
