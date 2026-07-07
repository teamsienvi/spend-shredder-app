import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';
import {
  getKnowledgeBaseContent,
  convertFileToText,
  parseBulkWorkbook,
  getBulkCsvSnapshot,
  runDiagnosisPhase,
  runApplyChangesPhase,
} from '@/lib/engine/pipeline';

export const maxDuration = 300; // Allow AI route to run for up to 5 minutes

/**
 * Handles initial file uploads and triggers the Phase 1: Diagnosis Mode analysis pipeline.
 */
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    
    // Extract files
    const strFile = formData.get('strFile') as File | null;
    const bulkFile = formData.get('bulkFile') as File | null;
    const advertisedProductFile = formData.get('advertisedProductFile') as File | null;
    const placementFile = formData.get('placementFile') as File | null;
    const businessFile = formData.get('businessFile') as File | null;
    const cogsFile = formData.get('cogsFile') as File | null;
    const externalKeywordsFile = formData.get('externalKeywordsFile') as File | null;
    
    // Auth and Context
    const profileId = formData.get('profileId') as string;
    const clientId = formData.get('clientId') as string;
    const accessToken = formData.get('accessToken') as string;
    const uploadMode = formData.get('uploadMode') as string || 'advanced';

    if (uploadMode === 'advanced' && !strFile) {
      return NextResponse.json({ error: 'Sponsored Products Search Term Report is required in Advanced Mode.' }, { status: 400 });
    }
    if (!bulkFile) {
      return NextResponse.json({ error: 'Bulk Operations File is required.' }, { status: 400 });
    }

    // --- LOCAL IN-MEMORY BULK SPREADSHEET PARSING & MAP BUILDING ---
    console.log("Parsing bulk operations workbook locally in-memory...");
    const bulkBytes = await bulkFile.arrayBuffer();
    const bulkBuffer = Buffer.from(bulkBytes);
    const { campaignHierarchyText } = parseBulkWorkbook(bulkBuffer);

    // Fetch Client Onboarding Intake Questionnaire Data (High-Signal Context)
    let clientIntakeData: Record<string, string> | null = null;
    if (clientId) {
      try {
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (serviceKey) {
          const supabase = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL!,
            serviceKey,
            {
              auth: {
                autoRefreshToken: false,
                persistSession: false
              }
            }
          );
          const { data: intake } = await supabase
            .from('client_intakes')
            .select('questionnaire_data')
            .eq('id', clientId)
            .single();
          if (intake && intake.questionnaire_data) {
            clientIntakeData = intake.questionnaire_data;
          }
        }
      } catch (err) {
        console.error("Failed to load client onboarding data:", err);
      }
    }

    // Beginner Mode configuration mapping
    const productNiche = formData.get('productNiche') as string || '';
    const externalKeywordsText = formData.get('externalKeywordsText') as string || '';
    const brandProtection = formData.get('brandProtection') === 'true';
    const broadSafeguards = formData.get('broadSafeguards') === 'true';
    const competitorIntent = formData.get('competitorIntent') === 'true';

    // Extract timeframes
    const startDate = formData.get('startDate') as string || '';
    const endDate = formData.get('endDate') as string || '';

    // Initialize OpenAI client
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'OPENAI_API_KEY is not configured on the server. Please add it to your .env.local file.' }, { status: 500 });
    }
    const openai = new OpenAI({ apiKey });

    // Load dynamic knowledge base from files
    console.log("Loading GPT details knowledge library...");
    const knowledgeBase = await getKnowledgeBaseContent();

    // Prepare context prompts
    const contextParts: string[] = [];
    contextParts.push(`You are the Amazon Department Head. You translate CEO-level direction into Amazon PPC execution and diagnose campaign performance using facts, not vibes.

### GOVERNING KNOWLEDGE LIBRARY:
${knowledgeBase}

### CURRENT UPLOAD MODE:
This shred is running in **${uploadMode.toUpperCase()} MODE**.

${clientIntakeData ? `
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
` : ''}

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
- External Keywords Text: "${externalKeywordsText}"
`);
    }

    // Load and convert file inputs into prompt text structures
    console.log("Converting uploaded files to text context for OpenAI...");
    if (uploadMode === 'advanced' && strFile) {
      contextParts.push(await convertFileToText(strFile, "Sponsored Products Search Term Report"));
    }
    if (bulkFile) {
      contextParts.push(await convertFileToText(bulkFile, "Bulk Operations Spreadsheet"));
    }
    if (uploadMode === 'beginner' && externalKeywordsFile) {
      contextParts.push(await convertFileToText(externalKeywordsFile, "External Search Term Report / Keyword List"));
    }
    if (advertisedProductFile) {
      contextParts.push(await convertFileToText(advertisedProductFile, "Advertised Product Report"));
    }
    if (placementFile) {
      contextParts.push(await convertFileToText(placementFile, "Placement Report"));
    }
    if (businessFile) {
      contextParts.push(await convertFileToText(businessFile, "Business Report"));
    }
    if (cogsFile) {
      contextParts.push(await convertFileToText(cogsFile, "COGS Input"));
    }

    // --- PHASE 1: DIAGNOSIS MODE ---
    console.log("Running Phase 1: Diagnosis Mode Chat Completion...");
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
        { role: 'system', content: 'You are a precise, structured Amazon PPC database compiler. You respond strictly in JSON formats matching schemas.' },
        { role: 'user', content: contextParts.join('\n\n') }
      ],
      response_format: { type: 'json_object' }
    });

    const responseText = response.choices[0]?.message?.content;
    if (!responseText) {
      throw new Error("OpenAI API returned an empty completion response.");
    }

    let parsedResult;
    try {
      parsedResult = JSON.parse(responseText);
    } catch (err) {
      console.error("Failed to parse OpenAI JSON output. Raw text:", responseText, err);
      throw new Error("Failed to parse the AI's Diagnosis Mode response as JSON.");
    }

    const summary = typeof parsedResult.summary === 'string' ? parsedResult.summary.trim() : 'No summary was generated.';
    const brandName = typeof parsedResult.brandName === 'string' ? parsedResult.brandName.trim() : 'Amazon PPC Portfolio';
    const wastedSpend = typeof parsedResult.wastedSpend === 'number' ? parsedResult.wastedSpend : 0;

    // --- PHASE 2: AUTOMATIC APPLY CHANGES MODE ---
    console.log("Running Phase 2: Automatic Apply Changes Mode...");
    let finalActionPackBuffer: any = bulkBuffer;
    let finalActionsCount = 0;
    let finalBrandName = brandName;
    let finalWastedSpend = wastedSpend;

    try {
      const bulkCsvSnapshot = getBulkCsvSnapshot(bulkBuffer);
      const applyResult = await runApplyChangesPhase(
        openai,
        knowledgeBase,
        summary,
        campaignHierarchyText,
        bulkCsvSnapshot,
        bulkBuffer
      );
      finalActionPackBuffer = applyResult.actionPackBuffer;
      finalActionsCount = applyResult.actionsCount;
      finalBrandName = applyResult.brandName;
      finalWastedSpend = applyResult.wastedSpend;
    } catch (err) {
      console.error("Auto-apply Phase 2 failed, falling back to original sheet:", err);
      finalActionPackBuffer = bulkBuffer;
      finalActionsCount = 0;
    }

    // --- SUPABASE STORAGE & DATABASE ---
    let reportId = null;
    if (profileId && accessToken) {
      try {
        console.log("Saving new report to Supabase...");
        
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!serviceKey) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY in server environment.");

        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          serviceKey,
          {
            auth: {
              autoRefreshToken: false,
              persistSession: false
            }
          }
        );

        const BUCKET = 'shred_reports_bucket';
        const folder = `${profileId}/${Date.now()}`;

        // Upload modified bulk sheet as the action pack
        const { data: apData, error: apErr } = await supabase.storage
          .from(BUCKET)
          .upload(`${folder}/action_pack.xlsx`, finalActionPackBuffer, { contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        
        if (apErr) throw new Error(`Action Pack upload failed: ${apErr.message}`);
        
        let strPath = null;
        if (uploadMode === 'advanced' && strFile) {
          const strBuffer = await strFile.arrayBuffer();
          const { data: strData, error: strErr } = await supabase.storage.from(BUCKET).upload(`${folder}/str.csv`, strBuffer, { contentType: strFile.type || 'text/csv' });
          if (strErr) throw new Error(`STR upload failed: ${strErr.message}`);
          strPath = strData?.path;
        }

        let externalPath = null;
        if (uploadMode === 'beginner' && externalKeywordsFile) {
          const extBuffer = await externalKeywordsFile.arrayBuffer();
          const { data: extData, error: extErr } = await supabase.storage.from(BUCKET).upload(`${folder}/external_keywords.csv`, extBuffer, { contentType: externalKeywordsFile.type || 'text/csv' });
          if (extErr) throw new Error(`External keywords upload failed: ${extErr.message}`);
          externalPath = extData?.path;
        }

        const { data: bulkData, error: bulkErr } = await supabase.storage.from(BUCKET).upload(`${folder}/bulk.csv`, bulkBuffer, { contentType: bulkFile.type || 'text/csv' });
        if (bulkErr) throw new Error(`Bulk upload failed: ${bulkErr.message}`);

        // Insert new report record into database
        const { data: dbData, error: dbError } = await supabase
          .from('shred_reports')
          .insert({
            profile_id: profileId,
            client_id: clientId || null,
            start_date: startDate || null,
            end_date: endDate || null,
            summary_markdown: summary,
            action_pack_path: apData?.path,
            original_files: {
              str: strPath,
              bulk: bulkData?.path,
              external: externalPath,
              brandName: finalBrandName,
              wastedSpend: finalWastedSpend,
              actionsCount: finalActionsCount
            }
          })
          .select('id')
          .single();

        if (dbError) {
          console.error("DB Insert Error:", dbError);
        } else {
          reportId = dbData.id;
          console.log("Successfully created diagnosis report:", reportId);
        }
      } catch (err) {
        console.error("Error saving shred report to Supabase:", err);
      }
    }

    return NextResponse.json({
      success: true,
      reportId: reportId,
      summary: summary,
      actionPack: finalActionPackBuffer.toString('base64')
    });

  } catch (error) {
    console.error('PPC shredding diagnosis pipeline failed:', error);

    // Provide user-friendly messages for typical API errors
    let userMessage = 'An unexpected error occurred while processing your reports. Please try again.';
    const rawMessage = error instanceof Error ? error.message : String(error);

    if (rawMessage.includes('insufficient_quota') || rawMessage.includes('billing')) {
      userMessage = 'Our OpenAI service is temporarily unavailable due to a quota or billing issue. Please check your API key status or contact support at tech@sienvi.com.';
    } else if (rawMessage.includes('rate_limit') || rawMessage.includes('429')) {
      userMessage = 'Too many requests — our AI server is temporarily rate-limited. Please wait a minute and try again.';
    } else if (rawMessage.includes('OPENAI_API_KEY')) {
      userMessage = 'The OpenAI service is not configured. Please contact support at tech@sienvi.com.';
    } else if (rawMessage.includes('Failed to parse')) {
      userMessage = 'The AI generated an unexpected response format. Please try again — this is usually a one-time issue.';
    }

    return NextResponse.json({ error: userMessage }, { status: 500 });
  }
}
