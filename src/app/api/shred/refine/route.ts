import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import { promises as fs } from 'fs';
import { join } from 'path';
import * as XLSX from 'xlsx';

export const maxDuration = 300; // Allow AI route to run for up to 5 minutes

import {
  generateActionPackXlsx,
  validateActionPackWorkbook,
  translateOpenAiActionsToExcelActions,
  getKnowledgeBaseContent,
  optimizeAndLimitRows,
} from '@/lib/engine/pipeline';

/**
 * Endpoint for conversational refine updates, gating action pack writes behind the "Apply changes" trigger.
 */
export async function POST(req: NextRequest) {
  try {
    const { reportId, prompt } = await req.json();

    if (!reportId || !prompt) {
      return NextResponse.json({ error: 'reportId and prompt are required.' }, { status: 400 });
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Missing or invalid token.' }, { status: 401 });
    }
    const token = authHeader.split(' ')[1];

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const apiKey = process.env.OPENAI_API_KEY;

    if (!serviceKey || !apiKey) {
      return NextResponse.json({ error: 'Server configuration error.' }, { status: 500 });
    }

    const supabaseUserClient = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false }
    });

    const { data: { user }, error: authError } = await supabaseUserClient.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized: Session invalid.' }, { status: 401 });
    }

    const supabaseService = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    const { data: report, error: dbError } = await supabaseService
      .from('shred_reports')
      .select('*')
      .eq('id', reportId)
      .eq('profile_id', user.id)
      .single();

    if (dbError || !report) {
      return NextResponse.json({ error: 'Report not found or permission denied.' }, { status: 404 });
    }

    const currentActionPackPath = report.action_pack_path;
    if (!currentActionPackPath) {
      return NextResponse.json({ error: 'Original Action Pack file is missing.' }, { status: 404 });
    }

    // Load original bulk sheet for refinement lookups
    const BUCKET = 'shred_reports_bucket';
    const originalFiles = report.original_files as Record<string, any> || {};
    const bulkPath = originalFiles.bulk;
    if (!bulkPath) {
      return NextResponse.json({ error: 'Original Bulk Operations file is missing.' }, { status: 404 });
    }

    console.log("Downloading original bulk file for lookups:", bulkPath);
    const { data: bulkData, error: bulkDownloadError } = await supabaseService.storage
      .from(BUCKET)
      .download(bulkPath);
      
    if (bulkDownloadError || !bulkData) {
      console.error('Failed to download bulk file:', bulkDownloadError);
      return NextResponse.json({ error: 'Failed to retrieve original bulk sheet file.' }, { status: 500 });
    }
    const bulkBuffer = Buffer.from(await bulkData.arrayBuffer());

    // Load dynamic knowledge base from files
    const knowledgeBase = await getKnowledgeBaseContent();

    // Initialize OpenAI client
    const openai = new OpenAI({ apiKey });

    const cleanPrompt = prompt.trim();
    const isApply = cleanPrompt.toLowerCase() === 'apply changes';

    if (isApply) {
      // Parse bulk workbook to extract campaign hierarchy and CSV context for the model
      const bulkWorkbook = XLSX.read(bulkBuffer, { type: 'buffer' });
      const allBulkRows: any[] = [];
      for (const sn of bulkWorkbook.SheetNames) {
        if (sn === 'Config' || sn === 'Portfolios') continue;
        const ws = bulkWorkbook.Sheets[sn];
        allBulkRows.push(...(XLSX.utils.sheet_to_json(ws) as any[]));
      }

      // Build campaign hierarchy text
      const bulkCampIdToName = new Map<string, string>();
      const bulkCampaignToAdGroups = new Map<string, Set<string>>();
      for (const row of allBulkRows) {
        const cName = (row['Campaign Name'] || row['Campaign Name (Informational)'] || row['Campaign Name (Informational only)'] || '').toString().trim();
        const cId = (row['Campaign ID'] || row['Campaign Id'] || '').toString().trim();
        if (cName && cId) bulkCampIdToName.set(cId, cName);
      }
      for (const row of allBulkRows) {
        const cNameRaw = row['Campaign Name'] || row['Campaign Name (Informational)'];
        const cId = row['Campaign ID'] || row['Campaign Id'];
        const cName = cNameRaw || (cId ? bulkCampIdToName.get(cId) : null);
        const agName = row['Ad Group Name'] || row['Ad Group Name (Informational)'];
        if (cName) {
          if (!bulkCampaignToAdGroups.has(cName)) bulkCampaignToAdGroups.set(cName, new Set());
          if (agName) bulkCampaignToAdGroups.get(cName)!.add(agName);
        }
      }
      const campaignHierarchyText = Array.from(bulkCampaignToAdGroups.entries())
        .map(([cName, ags]) => `- Campaign: "${cName}" (Ad Groups: ${ags.size > 0 ? Array.from(ags).join(', ') : 'None'})`)
        .join('\n');

      // Build CSV snapshot of the SP sheet for entity-level context
      const spSheet = bulkWorkbook.Sheets['Sponsored Products Campaigns'];
      let bulkCsvSnapshot = '';
      if (spSheet) {
        let spRows = XLSX.utils.sheet_to_json(spSheet) as any[];
        // Filter columns, optimize rows, and cap at 500 rows using the same logic
        spRows = optimizeAndLimitRows(spRows, 'Sponsored Products Campaigns', 'bulk.xlsx');
        const optSheet = XLSX.utils.json_to_sheet(spRows);
        bulkCsvSnapshot = XLSX.utils.sheet_to_csv(optSheet);
      }

      const applySystemPrompt = `You are the Amazon Department Head. You translate CEO-level direction into Amazon PPC execution and generate campaign updates.
Always follow these rules and knowledge guidelines:
${knowledgeBase}

Remember:
- You are in Mode 2: Apply Changes Mode (write mode).
- You generate structured JSON patches or launch build items.

### PATCH OBJECT SCHEMA (each field explained):
- "action": one of: update_bid, pause_entity, enable_entity, add_negative_keyword, add_negative_product_target
- "entity_type": one of: keyword, product_target, campaign, ad_group
- "campaign_name": The EXACT Campaign Name string from the bulk sheet (e.g. "Oxygen Tube | SP | M | Broad | Launch 2"). NOT a Campaign ID number.
- "ad_group_name": The EXACT Ad Group Name string from the bulk sheet. NOT an Ad Group ID number.
- "identifier": The EXACT "Keyword Text" column value (e.g. "oxygen tubing", "nasal cannula") or "Product Targeting Expression" value (e.g. "asin=B08XYZ1234"). This must be the ACTUAL TEXT of the keyword/target, NOT a numeric ID or Campaign/Ad Group ID.
- "match_type": The Match Type of the keyword (e.g. "broad", "exact", "phrase"). Required for keyword patches.
- "current_value": The current bid or state value.
- "new_value": The new bid or state value.
- "reason": Why this change is being made.
- "confidence": Decimal 0-1, minimum 0.75 to include.

### LAUNCH BUILD OBJECT SCHEMA:
- "action": one of: create_keyword, create_negative_keyword, create_product_target, set_initial_bid, create_campaign, create_ad_group
- "entity_type", "campaign_name", "ad_group_name", "identifier": Same rules as patches above.
- "value": The value for the action (e.g. match type, bid amount).
- "reason", "confidence": Same as patches.

- You must output a short "learningLog" entry answering: What changed? Why? Expected impact? What happened? Decision? What this teaches the system?
- Output ONLY the structured JSON response. Do not mix text commentary outside the JSON fields.

### CRITICAL: EXACT NAME MATCHING RULES:
- You MUST use the EXACT campaign names, ad group names, keyword texts, and product targeting expressions as they appear in the bulk sheet data below.
- The "identifier" field MUST be the actual keyword text string (e.g. "oxygen tubing") or product targeting expression — NEVER a numeric ID.
- The "campaign_name" field MUST be the full campaign name string — NEVER a Campaign ID number.
- The "ad_group_name" field MUST be the full ad group name string — NEVER an Ad Group ID number.
- NEVER invent, abbreviate, or paraphrase entity names. Copy them character-for-character.
- If you cannot find the exact entity in the data, DO NOT create a patch for it.
`;

      const applyUserPrompt = `Previous Diagnosis/Report:
"${report.summary_markdown}"

### EXISTING CAMPAIGN AND AD GROUP HIERARCHY (USE THESE EXACT NAMES):
${campaignHierarchyText}

### BULK OPERATIONS SPREADSHEET DATA (REFERENCE FOR EXACT ENTITY NAMES):
${bulkCsvSnapshot}

You must now compile the write actions. Based on the previous diagnosis and the EXACT entity names from the bulk sheet above, output all matching patches or launch build actions.

IMPORTANT REMINDERS:
- "identifier" = the exact "Keyword Text" or "Product Targeting Expression" string from the CSV above. NOT a numeric ID.
- "campaign_name" = the exact "Campaign Name" string. NOT a numeric Campaign ID.
- "ad_group_name" = the exact "Ad Group Name" string. NOT a numeric Ad Group ID.
- "match_type" = include match type for keyword patches (broad, exact, phrase).

### RESPONSE JSON SCHEMA:
Return strictly a valid JSON object matching the properties below:
- "patches": (array, optional) Used for Optimization Mode. Each object must include: action, entity_type, campaign_name, ad_group_name, identifier, match_type, current_value, new_value, reason, confidence.
- "launch_build": (array, optional) Used for Launch Mode.
- "learningLog": (string) Short Learning Log markdown summary of applied changes.
- "brandName": (string) Short campaign description.
- "wastedSpend": (number) Final protected monthly bleed.
`;

      const response = await openai.chat.completions.create({
        model: 'gpt-5.2',
        messages: [
          { role: 'system', content: 'You are a precise campaign compiler. You output strictly valid JSON conforming to schemas.' },
          { role: 'user', content: applySystemPrompt + '\n\n' + applyUserPrompt }
        ],
        response_format: { type: 'json_object' }
      });

      const responseText = response.choices[0]?.message?.content;
      if (!responseText) {
        throw new Error("OpenAI returned an empty response in Apply Changes mode.");
      }

      let parsedResult;
      try {
        parsedResult = JSON.parse(responseText);
      } catch (err) {
        console.error("Failed to parse OpenAI JSON output in write mode. Raw:", responseText, err);
        throw new Error("Failed to parse OpenAI write output as JSON.");
      }

      const patches = parsedResult.patches || [];
      const launchBuild = parsedResult.launch_build || [];
      const learningLog = typeof parsedResult.learningLog === 'string' ? parsedResult.learningLog.trim() : 'Applied campaign changes.';
      const brandName = typeof parsedResult.brandName === 'string' ? parsedResult.brandName.trim() : report.original_files?.brandName || 'Amazon PPC';
      const wastedSpend = typeof parsedResult.wastedSpend === 'number' ? parsedResult.wastedSpend : report.original_files?.wastedSpend || 0;

      // Translate OpenAI patches/build structures to Excel actions
      console.log(`Translating actions (patches: ${patches.length}, launch build: ${launchBuild.length})...`);
      const mappedExcelActions = translateOpenAiActionsToExcelActions(patches, launchBuild);
      console.log(`Mapped actions: ${mappedExcelActions.length}`);

      // Compile new XLSX action pack workbook in-place
      const actionPackBuffer = generateActionPackXlsx(mappedExcelActions, bulkBuffer);

      // Validate the compiled Action Pack
      console.log("Validating generated bulksheet action pack...");
      const validation = validateActionPackWorkbook(bulkBuffer, actionPackBuffer);
      if (!validation.valid) {
        console.error("Action Pack validation failed:", validation.errors);
        throw new Error(`Generated Action Pack fails formatting guardrails: ${validation.errors.join('; ')}`);
      }
      console.log("Action Pack validation succeeded!");

      // Overwrite in Storage
      console.log(`Overwriting Action Pack in storage: ${currentActionPackPath}`);
      const { error: uploadError } = await supabaseService.storage
        .from(BUCKET)
        .upload(currentActionPackPath, actionPackBuffer, {
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          upsert: true
        });

      if (uploadError) {
        throw new Error(`Failed to upload updated Action Pack: ${uploadError.message}`);
      }

      // Update Database report details
      const updatedOriginalFiles = {
        ...(report.original_files as Record<string, any> || {}),
        brandName: brandName,
        wastedSpend: wastedSpend,
        actionsCount: mappedExcelActions.length
      };

      const { error: updateError } = await supabaseService
        .from('shred_reports')
        .update({
          summary_markdown: learningLog,
          original_files: updatedOriginalFiles
        })
        .eq('id', reportId);

      if (updateError) {
        throw new Error(`Failed to update report database: ${updateError.message}`);
      }

      return NextResponse.json({
        success: true,
        summary: learningLog
      });

    } else {
      // Parse bulk workbook for hierarchy context in discussion mode too
      const bulkWorkbookDiag = XLSX.read(bulkBuffer, { type: 'buffer' });
      const allBulkRowsDiag: any[] = [];
      for (const sn of bulkWorkbookDiag.SheetNames) {
        if (sn === 'Config' || sn === 'Portfolios') continue;
        const ws = bulkWorkbookDiag.Sheets[sn];
        allBulkRowsDiag.push(...(XLSX.utils.sheet_to_json(ws) as any[]));
      }
      const bulkCampIdToNameDiag = new Map<string, string>();
      const bulkCampaignToAdGroupsDiag = new Map<string, Set<string>>();
      for (const row of allBulkRowsDiag) {
        const cName = (row['Campaign Name'] || row['Campaign Name (Informational)'] || row['Campaign Name (Informational only)'] || '').toString().trim();
        const cId = (row['Campaign ID'] || row['Campaign Id'] || '').toString().trim();
        if (cName && cId) bulkCampIdToNameDiag.set(cId, cName);
      }
      for (const row of allBulkRowsDiag) {
        const cNameRaw = row['Campaign Name'] || row['Campaign Name (Informational)'];
        const cId = row['Campaign ID'] || row['Campaign Id'];
        const cName = cNameRaw || (cId ? bulkCampIdToNameDiag.get(cId) : null);
        const agName = row['Ad Group Name'] || row['Ad Group Name (Informational)'];
        if (cName) {
          if (!bulkCampaignToAdGroupsDiag.has(cName)) bulkCampaignToAdGroupsDiag.set(cName, new Set());
          if (agName) bulkCampaignToAdGroupsDiag.get(cName)!.add(agName);
        }
      }
      const campaignHierarchyTextDiag = Array.from(bulkCampaignToAdGroupsDiag.entries())
        .map(([cName, ags]) => `- Campaign: "${cName}" (Ad Groups: ${ags.size > 0 ? Array.from(ags).join(', ') : 'None'})`)
        .join('\n');

      const diagnosisSystemPrompt = `You are the Amazon Department Head. You translate CEO direction into Amazon PPC actions.
Always follow these rules and knowledge guidelines:
${knowledgeBase}

Remember:
- You are in Mode 1: Diagnosis Mode.
- You DO NOT output any Patch JSON or Launch Build JSON now. Keep write actions disabled.
- Address the user's questions, feedback, or adjustments.
- Update the **Human Decision Report** markdown document (re-assessing bottleneck, safety, ranking, and updating the patch preview outline based on the user's instructions).
- You MUST end the updated report with the exact approval gate text: "If you want me to generate write-mode output, say: Apply changes."
`;

      const diagnosisUserPrompt = `Previous Diagnosis/Report:
"${report.summary_markdown}"

### EXISTING CAMPAIGN AND AD GROUP HIERARCHY (REAL ENTITY NAMES):
${campaignHierarchyTextDiag}

User refinement instructions/feedback:
"${cleanPrompt}"

Answer the user's feedback, refine your logic, and output the updated Human Decision Report.

### RESPONSE JSON SCHEMA:
Return strictly a valid JSON object matching the properties below:
- "summary": (string) The updated Human Decision Report markdown.
- "brandName": (string) Short campaign description.
- "wastedSpend": (number) Estimated protected monthly bleed.
`;

      const response = await openai.chat.completions.create({
        model: 'gpt-5.2',
        messages: [
          { role: 'system', content: 'You are a precise campaign analyst. You output strictly valid JSON conforming to schemas.' },
          { role: 'user', content: diagnosisSystemPrompt + '\n\n' + diagnosisUserPrompt }
        ],
        response_format: { type: 'json_object' }
      });

      const responseText = response.choices[0]?.message?.content;
      if (!responseText) {
        throw new Error("OpenAI returned an empty refinement response.");
      }

      let parsedResult;
      try {
        parsedResult = JSON.parse(responseText);
      } catch (err) {
        console.error("Failed to parse OpenAI JSON output in refine mode. Raw:", responseText, err);
        throw new Error("Failed to parse OpenAI refinement output as JSON.");
      }

      const summary = typeof parsedResult.summary === 'string' ? parsedResult.summary.trim() : 'Updated diagnosis.';
      const brandName = typeof parsedResult.brandName === 'string' ? parsedResult.brandName.trim() : report.original_files?.brandName || 'Amazon PPC';
      const wastedSpend = typeof parsedResult.wastedSpend === 'number' ? parsedResult.wastedSpend : report.original_files?.wastedSpend || 0;

      // Update Database report details
      const updatedOriginalFiles = {
        ...(report.original_files as Record<string, any> || {}),
        brandName: brandName,
        wastedSpend: wastedSpend
      };

      const { error: updateError } = await supabaseService
        .from('shred_reports')
        .update({
          summary_markdown: summary,
          original_files: updatedOriginalFiles
        })
        .eq('id', reportId);

      if (updateError) {
        throw new Error(`Failed to update report database: ${updateError.message}`);
      }

      return NextResponse.json({
        success: true,
        summary: summary
      });
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Refinement failed';
    console.error('Shred Refinement failed:', error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
