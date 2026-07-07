/**
 * Model Context Protocol (MCP) Authentication Middleware.
 *
 * Validates request headers for a configured API key and resolves
 * the corresponding Supabase profile_id.
 */
import { createClient } from '@supabase/supabase-js';

export interface AuthenticatedSession {
  profileId: string;
}

/**
 * Validates the request headers for MCP authentication.
 *
 * Expects the 'x-api-key' header to match process.env.MCP_API_KEY.
 * Resolves the user's profile ID either from process.env.MCP_PROFILE_ID
 * or by falling back to the first available profile in the Supabase database.
 *
 * @param headers - HTTP headers from the incoming request.
 * @returns AuthenticatedSession if valid, null otherwise.
 */
export async function validateMcpRequest(headers: Headers): Promise<AuthenticatedSession | null> {
  const apiKeyHeader = headers.get('x-api-key') || headers.get('X-API-Key');
  
  if (!apiKeyHeader) {
    console.warn('[MCP Auth] Request missing x-api-key header.');
    return null;
  }
  
  const configuredApiKey = process.env.MCP_API_KEY;
  if (!configuredApiKey) {
    console.error('[MCP Auth] MCP_API_KEY is not configured in .env.local.');
    return null;
  }
  
  if (apiKeyHeader !== configuredApiKey) {
    console.warn('[MCP Auth] Invalid x-api-key provided.');
    return null;
  }
  
  // Resolve profile ID: env var is primary, fallback to first DB profile
  let profileId = process.env.MCP_PROFILE_ID;
  if (!profileId) {
    console.log('[MCP Auth] MCP_PROFILE_ID not set in env. Falling back to first database profile.');
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
      const supabase = createClient(supabaseUrl, serviceKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      });
      
      const { data: firstProfile, error } = await supabase
        .from('profiles')
        .select('id')
        .order('created_at', { ascending: true })
        .limit(1)
        .single();
        
      if (error) {
        console.error('[MCP Auth] Failed to retrieve fallback profile from database:', error);
      } else if (firstProfile) {
        profileId = firstProfile.id;
        console.log(`[MCP Auth] Found fallback profile ID: ${profileId}`);
      }
    } catch (err) {
      console.error('[MCP Auth] Supabase fallback query exception:', err);
    }
  }
  
  if (!profileId) {
    console.error('[MCP Auth] No valid profile_id could be resolved.');
    return null;
  }
  
  return { profileId };
}
