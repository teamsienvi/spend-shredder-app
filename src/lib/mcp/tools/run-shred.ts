/**
 * MCP Tool handler: run_shred
 *
 * Programmatically runs the full two-phase AI PPC diagnosis and action pack generation.
 * Saves results to Supabase DB and Storage.
 */
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import {
  getKnowledgeBaseContent,
  convertBufferToText,
  parseBulkWorkbook,
  getBulkCsvSnapshot,
  runDiagnosisPhase,
  runApplyChangesPhase,
} from '@/lib/engine/pipeline';

export const runShredTool = {
  name: 'run_shred',
  description: 'Execute the full AI PPC optimization pipeline. Analyzes Amazon Ads spreadsheets using OpenAI, generates a diagnosis report, and saves a ready-to-upload action pack XLSX.',
  inputSchema: {
    type: 'object',
    properties: {
      clientId: { type: 'string', description: 'Supabase UUID of the client intake profile' },
      bulkFileBase64: { type: 'string', description: 'Base64-encoded string of the Bulk Operations XLSX sheet' },
      bulkFileName: { type: 'string', description: 'Filename of the bulk sheet, e.g. "bulk.xlsx"' },
      strFileBase64: { type: 'string', description: 'Base64-encoded string of the Sponsored Products Search Term CSV/XLSX (Required in advanced mode)' },
      strFileName: { type: 'string', description: 'Filename of the search term report, e.g. "str.csv"' },
      uploadMode: { type: 'string', enum: ['advanced', 'beginner'], default: 'advanced', description: 'Advanced mode (uses STR + Bulk) or beginner mode (uses Bulk + description/external keywords)' },
      startDate: { type: 'string', description: 'Covered date range start (YYYY-MM-DD)' },
      endDate: { type: 'string', description: 'Covered date range end (YYYY-MM-DD)' },
      productNiche: { type: 'string', description: 'Beginner mode: Describe the product and niche' },
      brandProtection: { type: 'boolean', default: true, description: 'Beginner mode: Prevent bids on unrelated brands' },
      broadSafeguards: { type: 'boolean', default: true, description: 'Beginner mode: Block informational broad phrases' },
      competitorIntent: { type: 'boolean', default: true, description: 'Beginner mode: Isolate competitor terms' },
    },
    required: ['clientId', 'bulkFileBase64'],
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function handleRunShred(args: any, profileId: string) {
  const {
    clientId,
    bulkFileBase64,
    bulkFileName = 'bulk.xlsx',
    strFileBase64,
    strFileName = 'str.csv',
    uploadMode = 'advanced',
    startDate = '',
    endDate = '',
    productNiche = '',
    brandProtection = true,
    broadSafeguards = true,
    competitorIntent = true,
  } = args;

  if (!clientId || !bulkFileBase64) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'clientId and bulkFileBase64 parameters are required.' }],
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'OPENAI_API_KEY is not configured on the server.' }],
    };
  }

  try {
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 1. Fetch Client Onboarding Strategy Context
    const { data: intake, error: intakeError } = await supabase
      .from('client_intakes')
      .select('questionnaire_data')
      .eq('id', clientId)
      .single();

    if (intakeError || !intake) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to load client strategy questionnaire: ${intakeError?.message || 'Not found'}` }],
      };
    }

    const clientIntakeData = intake.questionnaire_data as Record<string, string>;

    // 2. Decode files
    console.log('[MCP run_shred] Decoding spreadsheet files...');
    const bulkBuffer = Buffer.from(bulkFileBase64, 'base64');
    let strBuffer: Buffer | null = null;
    if (strFileBase64) {
      strBuffer = Buffer.from(strFileBase64, 'base64');
    }

    if (uploadMode === 'advanced' && !strBuffer) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'strFileBase64 is required in advanced upload mode.' }],
      };
    }

    // 3. Parse bulk workbook to campaigns list
    const { campaignHierarchyText } = parseBulkWorkbook(bulkBuffer);

    // 4. Load knowledge base
    const knowledgeBase = await getKnowledgeBaseContent();

    // 5. Build prompt context
    const contextParts: string[] = [];
    contextParts.push(`You are the Amazon Department Head. You translate CEO-level direction into Amazon PPC execution and diagnose campaign performance using facts, not vibes.

### GOVERNING KNOWLEDGE LIBRARY:
${knowledgeBase}

### CURRENT UPLOAD MODE:
This shred is running in **${uploadMode.toUpperCase()} MODE**.

### CLIENT ONBOARDING INTAKE STRATEGY & COMPLIANCE CUES:
- **Company / Brand Name**: ${clientIntakeData.companyName || 'N/A'}
- **Primary 90-Day Goals**: ${clientIntakeData.q1 || 'N/A'}
- **Target ACOS / Break-Even ACOS / Margin**: ${clientIntakeData.q2 || 'N/A'}
- **Priority ASINs / Product Lines**: ${clientIntakeData.q3 || 'N/A'}
- **Monthly Budget Comfort Range**: ${clientIntakeData.q4 || 'N/A'}
- **Inventory or Restock Constraints**: ${clientIntakeData.q5 || 'N/A'}
- **UNTOUCHABLE Campaigns / Terms / Actions (DO NOT alter these)**: ${clientIntakeData.q6 || 'N/A'}
- **Product Differentiation & Ideal Shopper**: ${clientIntakeData.q7 || 'N/A'}
- **Top 3 Reasons to Buy (Value Props)**: ${clientIntakeData.q8 || 'N/A'}
- **Proof of Customer Value (Reviews, Repeat Rate, DTC Sales)**: ${clientIntakeData.q9 || 'N/A'}
- **Who the Product is NOT For (Negative Audience Signal)**: ${clientIntakeData.q10 || 'N/A'}
- **Listing Objections / Conversion Blockers**: ${clientIntakeData.q11 || 'N/A'}, ${clientIntakeData.q19 || 'N/A'}
- **Top Return / Refund / Poor Review Reasons**: ${clientIntakeData.q12 || 'N/A'}
- **Main Image Strength Assessment**: ${clientIntakeData.q13 || 'N/A'}
- **Title Clarity & Benefit Focus**: ${clientIntakeData.q14 || 'N/A'}
- **Bullets / A+ Content / Video Readiness**: ${clientIntakeData.q15 || 'N/A'}
- **Review Count & Star Rating vs Competitors**: ${clientIntakeData.q16 || 'N/A'}
- **Price Positioning vs Top Competitors**: ${clientIntakeData.q17 || 'N/A'}
- **Pack Size / Quantity / Value Proposition Clarity**: ${clientIntakeData.q18 || 'N/A'}
- **Top Direct Competitors**: ${clientIntakeData.q20 || 'N/A'}
- **Target Keywords (Highly Priority)**: ${clientIntakeData.q21 || 'N/A'}
- **Known Bleeders (Exclusions to proactively Negate)**: ${clientIntakeData.q22 || 'N/A'}
- **Seasonal Peaks / Promo Periods / Launches**: ${clientIntakeData.q23 || 'N/A'}
- **What Has Already Worked or Failed in Ads**: ${clientIntakeData.q24 || 'N/A'}
- **Inventory Stock snapshot / FBA/FBM Info**: ${clientIntakeData.q25 || 'N/A'}
- **Compliance / Category / Claim Restrictions**: ${clientIntakeData.q26 || 'N/A'}
- **Approved Creative Assets Available**: ${clientIntakeData.q27 || 'N/A'}
- **Change Approval Authority**: ${clientIntakeData.q28 || 'N/A'}

### EXISTING CAMPAIGN AND AD GROUP HIERARCHY:
${campaignHierarchyText}
`);

    if (startDate && endDate) {
      contextParts.push(`The data in these reports covers the timeframe: ${startDate} to ${endDate}.`);
    }

    if (uploadMode === 'beginner') {
      contextParts.push(`
### BEGINNER BLUEPRINT CONFIGURATION:
- Product Niche: "${productNiche}"
- Brand Protection Guardrail: ${brandProtection}
- Broad Match Safeguards: ${broadSafeguards}
- Competitor Intent Isolation: ${competitorIntent}
`);
    }

    // Convert file contents to prompt context text
    if (uploadMode === 'advanced' && strBuffer) {
      contextParts.push(convertBufferToText(strBuffer, strFileName, 'Sponsored Products Search Term Report'));
    }
    contextParts.push(convertBufferToText(bulkBuffer, bulkFileName, 'Bulk Operations Spreadsheet'));

    // 6. Initialize OpenAI client & run Phase 1: Diagnosis
    const openai = new OpenAI({ apiKey });
    const { summary, brandName, wastedSpend } = await runDiagnosisPhase(openai, contextParts);

    // 7. Run Phase 2: Apply Changes
    const bulkCsvSnapshot = getBulkCsvSnapshot(bulkBuffer);
    const { actionPackBuffer, actionsCount, brandName: finalBrandName, wastedSpend: finalWastedSpend } =
      await runApplyChangesPhase(
        openai,
        knowledgeBase,
        summary,
        campaignHierarchyText,
        bulkCsvSnapshot,
        bulkBuffer
      );

    // 8. Upload files to Supabase Storage
    const BUCKET = 'shred_reports_bucket';
    const folder = `${profileId}/${Date.now()}`;

    console.log('[MCP run_shred] Uploading files to Supabase Storage...');
    const { data: apData, error: apErr } = await supabase.storage
      .from(BUCKET)
      .upload(`${folder}/action_pack.xlsx`, actionPackBuffer, {
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });

    if (apErr) throw new Error(`Action Pack storage upload failed: ${apErr.message}`);

    let strPath = null;
    if (uploadMode === 'advanced' && strBuffer) {
      const { data: strData, error: strErr } = await supabase.storage
        .from(BUCKET)
        .upload(`${folder}/str.csv`, strBuffer, { contentType: 'text/csv' });
      if (strErr) throw new Error(`STR storage upload failed: ${strErr.message}`);
      strPath = strData?.path;
    }

    const { data: bulkData, error: bulkErr } = await supabase.storage
      .from(BUCKET)
      .upload(`${folder}/bulk.csv`, bulkBuffer, { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    if (bulkErr) throw new Error(`Bulk operations storage upload failed: ${bulkErr.message}`);

    // 9. Save new report record to database
    console.log('[MCP run_shred] Saving record to shred_reports table...');
    const { data: dbData, error: dbError } = await supabase
      .from('shred_reports')
      .insert({
        profile_id: profileId,
        client_id: clientId,
        start_date: startDate || null,
        end_date: endDate || null,
        summary_markdown: summary,
        action_pack_path: apData?.path,
        original_files: {
          str: strPath,
          bulk: bulkData?.path,
          external: null,
          brandName: finalBrandName,
          wastedSpend: finalWastedSpend,
          actionsCount
        },
        status: 'Completed',
      })
      .select('id')
      .single();

    if (dbError) {
      throw new Error(`Database record insert failed: ${dbError.message}`);
    }

    const reportDetails = {
      reportId: dbData.id,
      brandName: finalBrandName,
      wastedSpend: finalWastedSpend,
      actionsCount,
      summary,
      actionPackBase64: actionPackBuffer.toString('base64'),
    };

    return {
      content: [{ type: 'text', text: JSON.stringify(reportDetails, null, 2) }],
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error('[MCP run_shred] Error executing shred pipeline:', err);
    return {
      isError: true,
      content: [{ type: 'text', text: `Shred execution failed: ${errMsg}` }],
    };
  }
}
