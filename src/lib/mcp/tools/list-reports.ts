/**
 * MCP Tool handler: list_reports
 *
 * Queries Supabase database shred_reports table for the authenticated profileId.
 */
import { createClient } from '@supabase/supabase-js';

export const listReportsTool = {
  name: 'list_reports',
  description: 'Retrieve campaign diagnosis reports for the authenticated user, optionally filtered by client ID or status.',
  inputSchema: {
    type: 'object',
    properties: {
      clientId: { type: 'string', description: 'Supabase UUID of the client intake profile' },
      limit: { type: 'number', description: 'Max number of reports to return (default 10, max 100)' },
      offset: { type: 'number', description: 'Number of reports to skip for pagination' },
      status: { type: 'string', description: 'Filter by report status, e.g., "Completed", "Processing"' },
    },
  },
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function handleListReports(args: any, profileId: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  let query = supabase
    .from('shred_reports')
    .select(`
      id, start_date, end_date, status, created_at, original_files,
      client_intakes ( questionnaire_data )
    `)
    .eq('profile_id', profileId)
    .order('created_at', { ascending: false });

  if (args.clientId) {
    query = query.eq('client_id', args.clientId);
  }
  
  if (args.status) {
    query = query.eq('status', args.status);
  }

  const limit = Math.min(args.limit || 10, 100);
  const offset = args.offset || 0;
  
  query = query.range(offset, offset + limit - 1);

  const { data, error } = await query;

  if (error) {
    return {
      isError: true,
      content: [{ type: 'text', text: `Failed to query reports: ${error.message}` }],
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reports = (data || []).map((r: any) => {
    const intake = Array.isArray(r.client_intakes) ? r.client_intakes[0] : r.client_intakes;
    const autoBrandName = r.original_files?.brandName;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const companyName = (intake as any)?.questionnaire_data?.companyName;
    const clientName = (autoBrandName && autoBrandName !== 'TEST')
      ? autoBrandName
      : (companyName && companyName !== 'TEST')
        ? companyName
        : 'Amazon PPC Portfolio';

    return {
      id: r.id,
      clientName,
      startDate: r.start_date,
      endDate: r.end_date,
      status: r.status || 'Completed',
      createdAt: r.created_at,
      wastedSpend: r.original_files?.wastedSpend ?? 0,
      actionsCount: r.original_files?.actionsCount ?? 0,
    };
  });

  return {
    content: [{ type: 'text', text: JSON.stringify(reports, null, 2) }],
  };
}
