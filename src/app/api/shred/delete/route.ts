import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const { reportId } = await req.json();

    if (!reportId) {
      return NextResponse.json({ error: 'reportId is required.' }, { status: 400 });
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

    // Initialize Service Role Client to perform the deletion
    const supabaseService = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });

    // Fetch the report to check ownership and retrieve storage paths
    const { data: report, error: fetchError } = await supabaseService
      .from('shred_reports')
      .select('id, action_pack_path, original_files')
      .eq('id', reportId)
      .eq('profile_id', user.id)
      .single();

    if (fetchError || !report) {
      console.error('Report lookup failed during deletion:', fetchError);
      return NextResponse.json({ error: 'Report not found or permission denied.' }, { status: 404 });
    }

    // 1. Delete associated files from Supabase Storage bucket to prevent orphaned files
    const BUCKET = 'shred_reports_bucket';
    const pathsToDelete: string[] = [];

    if (report.action_pack_path) {
      pathsToDelete.push(report.action_pack_path);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const originalFiles = report.original_files as Record<string, any> || {};
    if (originalFiles.str) {
      pathsToDelete.push(originalFiles.str);
    }
    if (originalFiles.bulk) {
      pathsToDelete.push(originalFiles.bulk);
    }
    if (originalFiles.external) {
      pathsToDelete.push(originalFiles.external);
    }

    if (pathsToDelete.length > 0) {
      console.log('Cleaning up storage files on delete:', pathsToDelete);
      const { error: storageDeleteError } = await supabaseService.storage
        .from(BUCKET)
        .remove(pathsToDelete);
      
      if (storageDeleteError) {
        console.error('Failed to delete files from storage:', storageDeleteError);
        // We continue with database record deletion even if storage cleanup fails partially
      }
    }

    // 2. Delete report row from the database
    const { error: deleteError } = await supabaseService
      .from('shred_reports')
      .delete()
      .eq('id', reportId);

    if (deleteError) {
      console.error('Failed to delete database record:', deleteError);
      throw new Error(`Database deletion failed: ${deleteError.message}`);
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Deletion failed';
    console.error('Delete endpoint exception:', error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
