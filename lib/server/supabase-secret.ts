import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-only Supabase client using the new Secret Key (sb_secret_...).
 * Never import this file from client components.
 */
export function getSupabaseServerClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const secretKey = process.env.SUPABASE_SECRET_KEY || '';

  if (
    !url ||
    !secretKey ||
    url.includes('YOUR_PROJECT_REF') ||
    secretKey.includes('YOUR_SECRET_KEY')
  ) {
    return null;
  }

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
