/**
 * MCP Tool handler: get_report
 *
 * Retrieves detailed info and summary_markdown for a specific shred report.
 */
import { createClient } from '@supabase/supabase-js';

export const getReportTool = {
  name: 'get_report',
  description: 'Retrieve detailed information, KPIs, and the markdown summary for a specific campaign diagnosis report.',
  inputSchema: {
    type: 'object',
    properties: {
      reportId: { type: 'string', description: 'Supabase UUID of the shred report' },
    },
    required: ['reportId'],
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function handleGetReport(args: any, profileId: string) {
  const { reportId } = args;
  if (!reportId) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'reportId parameter is required.' }],
    };
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { data: report, error } = await supabase
    .from('shred_reports')
    .select(`
      *,
      client_intakes ( questionnaire_data )
    `)
    .eq('id', reportId)
    .eq('profile_id', profileId)
    .single();

  if (error) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Failed to query report: ${error.message}` }],
    };
  }

  if (!report) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Report not found or access denied for ID: ${reportId}` }],
    };
  }

  const intake = Array.isArray(report.client_intakes) ? report.client_intakes[0] : report.client_intakes;
  const autoBrandName = report.original_files?.brandName;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const companyName = (intake as any)?.questionnaire_data?.companyName;
  const clientName = (autoBrandName && autoBrandName !== 'TEST')
    ? autoBrandName
    : (companyName && companyName !== 'TEST')
      ? companyName
      : 'Amazon PPC Portfolio';

  const reportDetails = {
    id: report.id,
    clientName,
    startDate: report.start_date,
    endDate: report.end_date,
    status: report.status || 'Completed',
    createdAt: report.created_at,
    summaryMarkdown: report.summary_markdown,
    actionPackPath: report.action_pack_path,
    originalFiles: report.original_files,
    questionnaireData: (intake as any)?.questionnaire_data || null,
  };

  return {
    content: [{ type: 'text', text: JSON.stringify(reportDetails, null, 2) }],
  };
}
