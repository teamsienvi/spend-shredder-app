import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const { reportId, fileType } = await req.json();

    if (!reportId || !fileType) {
      return NextResponse.json({ error: 'reportId and fileType are required.' }, { status: 400 });
    }

    if (fileType !== 'action_pack' && fileType !== 'str' && fileType !== 'bulk' && fileType !== 'external') {
      return NextResponse.json({ error: 'Invalid fileType.' }, { status: 400 });
    }

    // Authenticate the user from the Authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Unauthorized: Missing or invalid token.' }, { status: 401 });
    }
    const token = authHeader.split(' ')[1];

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!serviceKey) {
      return NextResponse.json({ error: 'Server configuration error.' }, { status: 500 });
    }

    // Initialize Anon Client to verify the user's session
    const supabaseUserClient = createClient(supabaseUrl, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false }
    });

    const { data: { user }, error: authError } = await supabaseUserClient.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized: Session invalid.' }, { status: 401 });
    }

    // Initialize Service Role Client to query and sign
    const supabaseService = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Fetch the report and ensure it belongs to the authenticated user
    const { data: report, error: dbError } = await supabaseService
      .from('shred_reports')
      .select('*')
      .eq('id', reportId)
      .eq('profile_id', user.id)
      .single();

    if (dbError || !report) {
      return NextResponse.json({ error: 'Report not found or permission denied.' }, { status: 404 });
    }

    // Resolve the file path based on fileType
    let filePath = '';
    if (fileType === 'action_pack') {
      filePath = report.action_pack_path;
    } else {
      filePath = report.original_files?.[fileType];
    }

    if (!filePath) {
      return NextResponse.json({ error: 'File path not found in report record.' }, { status: 404 });
    }

    // Generate Signed URL using the Service Role Client (which bypasses RLS successfully)
    const BUCKET = 'shred_reports_bucket';
    const { data: signedData, error: signError } = await supabaseService.storage
      .from(BUCKET)
      .createSignedUrl(filePath, 3600); // 1 hour expiration

    if (signError || !signedData) {
      console.error(`Error generating signed URL for report ${reportId} (${fileType}):`, signError);
      return NextResponse.json({ error: signError?.message || 'Failed to sign storage file.' }, { status: 500 });
    }

    return NextResponse.json({ signedUrl: signedData.signedUrl });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown server error';
    console.error('Signed URL API Error:', error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
