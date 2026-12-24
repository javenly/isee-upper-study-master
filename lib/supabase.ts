import { createClient, SupabaseClient, User } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabasePublishableKey &&
    !supabaseUrl.includes('YOUR_PROJECT_REF') &&
    !supabasePublishableKey.includes('YOUR_PUBLISHABLE_KEY')
);

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
  }
  return clientInstance;
}

/**
 * Converts a username (e.g. "dylan_k") into a valid Supabase Auth email address.
 * If the user already typed an email containing "@", uses it directly.
 */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

export function usernameToAuthEmail(usernameOrEmail: string): string {
  const trimmed = usernameOrEmail.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  const clean = normalizeUsername(trimmed);
  return `${clean}@vocabmaster.local`;
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (trimmed.includes('@')) return null;
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 24) return 'Username must be 24 characters or fewer.';
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return 'Username can only use letters, numbers, dots, underscores, and hyphens.';
  }
  return null;
}

export function getDisplayNameFromUser(user: User): string {
  const meta = user.user_metadata || {};
  if (typeof meta.username === 'string' && meta.username.trim()) return meta.username.trim();
  if (typeof meta.user_name === 'string' && meta.user_name.trim()) return meta.user_name.trim();
  if (typeof meta.full_name === 'string' && meta.full_name.trim()) return meta.full_name.trim();
  if (typeof meta.name === 'string' && meta.name.trim()) return meta.name.trim();
  if (user.email) return user.email.split('@')[0];
  return 'Player';
}

export async function signInWithGitHub(): Promise<{ error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your environment.',
    };
  }
  const redirectTo =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo,
    },
  });

  return { error: error ? error.message : null };
}

export async function signInWithUsername(
  username: string,
  password: string
): Promise<{ user: User | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      user: null,
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your environment.',
    };
  }

  const validationError = validateUsername(username);
  if (validationError) return { user: null, error: validationError };
  if (password.length < 6) return { user: null, error: 'Password must be at least 6 characters.' };

  const email = usernameToAuthEmail(username);
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { user: null, error: error.message };
  }
  return { user: data.user, error: null };
}

export async function signUpWithUsername(
  username: string,
  password: string
): Promise<{ user: User | null; error: string | null; needsEmailConfirm?: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      user: null,
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to your environment.',
    };
  }

  const validationError = validateUsername(username);
  if (validationError) return { user: null, error: validationError };
  if (password.length < 6) return { user: null, error: 'Password must be at least 6 characters.' };

  const cleanUsername = username.includes('@') ? username.split('@')[0] : normalizeUsername(username);
  const email = usernameToAuthEmail(username);

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        username: cleanUsername,
        full_name: cleanUsername,
      },
    },
  });

  if (error) {
    return { user: null, error: error.message };
  }
  const needsEmailConfirm = Boolean(data.user && !data.session);
  return { user: data.user, error: null, needsEmailConfirm };
}

export async function signOutAccount(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
