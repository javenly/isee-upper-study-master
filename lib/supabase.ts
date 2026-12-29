import { GoTrueClient, User } from '@supabase/auth-js';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { APP_CONFIG } from './app-config';

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const supabasePublishableKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();

// Security guard: NEVER allow a secret key to be used in the browser bundle
const isAccidentallySecretKey = supabasePublishableKey.startsWith('sb_secret_');
if (isAccidentallySecretKey && typeof window !== 'undefined') {
  console.error(
    '[Security] Refusing to initialize Supabase client: a sb_secret_ key was placed in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Use your sb_publishable_ key instead.'
  );
}

// Security guard: ensure URL uses HTTPS (allowing http://localhost for local dev only)
function isSafeSupabaseUrl(url: string): boolean {
  if (!url || url.includes('YOUR_PROJECT_REF')) return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:') return true;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = Boolean(
  !isAccidentallySecretKey &&
    isSafeSupabaseUrl(supabaseUrl) &&
    supabasePublishableKey &&
    !supabasePublishableKey.includes('YOUR_PUBLISHABLE_KEY')
);

const AUTH_STORAGE_KEY = `${APP_CONFIG.storagePrefix}auth_session_v1`;

let authInstance: GoTrueClient | null = null;
let dbClientInstance: SupabaseClient | null = null;

/**
 * Standalone hardened @supabase/auth-js GoTrueClient (PKCE, per-app storage isolation,
 * publishable key only).
 */
export function getAuthClient(): GoTrueClient | null {
  if (!isSupabaseConfigured) return null;
  if (!authInstance) {
    authInstance = new GoTrueClient({
      url: `${supabaseUrl}/auth/v1`,
      headers: {
        apikey: supabasePublishableKey,
      },
      storageKey: AUTH_STORAGE_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    });
  }
  return authInstance;
}

/**
 * Supabase data client for public/RLS queries (e.g. vocab_news_posts).
 * Uses ONLY the publishable key — never a secret key.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!dbClientInstance) {
    dbClientInstance = createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        storageKey: AUTH_STORAGE_KEY,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
  }
  return dbClientInstance;
}

/**
 * Removes OAuth PKCE codes / error params from the browser URL after handling
 * so authorization codes never leak in history or Referer headers.
 */
export function cleanAuthUrlParams(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of ['code', 'error', 'error_code', 'error_description']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (
      url.hash &&
      (url.hash.includes('access_token') ||
        url.hash.includes('refresh_token') ||
        url.hash.includes('error='))
    ) {
      url.hash = '';
      changed = true;
    }
    if (changed) {
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  } catch {
    // Ignore malformed URL errors
  }
}

/**
 * Strictly validates that OAuth redirect URL matches the current origin
 * (prevents open-redirect attacks).
 */
function getSafeRedirectUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const origin = window.location.origin;
  const path = window.location.pathname || '/';
  const candidate = `${origin}${path}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.origin !== origin) return origin;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

// Client-side rate limit / brute-force cooldown for failed sign-ins
let failedSignInAttempts = 0;
let signInLockedUntil = 0;
const MAX_FAILED_ATTEMPTS = 5;
const BASE_LOCKOUT_MS = 15_000;

function checkSignInThrottle(): string | null {
  const now = Date.now();
  if (now < signInLockedUntil) {
    const secs = Math.ceil((signInLockedUntil - now) / 1000);
    return `Too many failed attempts. Please wait ${secs}s before trying again.`;
  }
  return null;
}

function recordFailedAttempt(): void {
  failedSignInAttempts += 1;
  if (failedSignInAttempts >= MAX_FAILED_ATTEMPTS) {
    const exponent = Math.min(4, failedSignInAttempts - MAX_FAILED_ATTEMPTS);
    signInLockedUntil = Date.now() + BASE_LOCKOUT_MS * Math.pow(2, exponent);
  }
}

function resetFailedAttempts(): void {
  failedSignInAttempts = 0;
  signInLockedUntil = 0;
}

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
  if (!trimmed) return 'Username is required.';
  if (trimmed.includes('@')) {
    // Allow valid email addresses as well
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return 'Please enter a valid email address.';
    }
    return null;
  }
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 24) return 'Username must be 24 characters or fewer.';
  if (!/^[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return 'Username can only use letters, numbers, dots, underscores, and hyphens.';
  }
  if (trimmed.startsWith('.') || trimmed.endsWith('.')) {
    return 'Username cannot start or end with a dot.';
  }
  return null;
}

export function validatePassword(password: string, isSignUp: boolean): string | null {
  if (!password || !password.trim()) return 'Password is required.';
  if (isSignUp && password.length < 8) {
    return 'Password must be at least 8 characters.';
  }
  if (!isSignUp && password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  if (password.length > 128) {
    return 'Password is too long.';
  }
  return null;
}

export function getDisplayNameFromUser(user: User): string {
  const meta = user.user_metadata || {};
  const candidates = [
    meta.username,
    meta.user_name,
    meta.full_name,
    meta.name,
    user.email ? user.email.split('@')[0] : null,
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      // Strip control characters and cap length for safe UI rendering
      return c.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 32);
    }
  }
  return 'Player';
}

export async function signInWithGitHub(): Promise<{ error: string | null }> {
  const auth = getAuthClient();
  if (!auth) {
    return {
      error: 'Sign-in is temporarily unavailable. Please try again later.',
    };
  }

  const redirectTo = getSafeRedirectUrl();
  const { error } = await auth.signInWithOAuth({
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
  const auth = getAuthClient();
  if (!auth) {
    return {
      user: null,
      error: 'Sign-in is temporarily unavailable. Please try again later.',
    };
  }

  const throttleError = checkSignInThrottle();
  if (throttleError) return { user: null, error: throttleError };

  const validationError = validateUsername(username);
  if (validationError) return { user: null, error: validationError };
  const passwordError = validatePassword(password, false);
  if (passwordError) return { user: null, error: passwordError };

  const email = usernameToAuthEmail(username);
  const { data, error } = await auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    recordFailedAttempt();
    // Generic message avoids leaking whether the username exists (account enumeration protection)
    return { user: null, error: 'Invalid username or password.' };
  }

  resetFailedAttempts();
  return { user: data.user, error: null };
}

export async function signUpWithUsername(
  username: string,
  password: string
): Promise<{ user: User | null; error: string | null; needsEmailConfirm?: boolean }> {
  const auth = getAuthClient();
  if (!auth) {
    return {
      user: null,
      error: 'Sign-in is temporarily unavailable. Please try again later.',
    };
  }

  const validationError = validateUsername(username);
  if (validationError) return { user: null, error: validationError };
  const passwordError = validatePassword(password, true);
  if (passwordError) return { user: null, error: passwordError };

  const cleanUsername = username.includes('@')
    ? username.split('@')[0]
    : normalizeUsername(username);
  const email = usernameToAuthEmail(username);

  const { data, error } = await auth.signUp({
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

export async function requestPasswordReset(
  emailInput: string
): Promise<{ error: string | null }> {
  const auth = getAuthClient();
  if (!auth) {
    return {
      error: 'Password reset is temporarily unavailable. Please try again later.',
    };
  }

  const trimmed = emailInput.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return {
      error: 'Enter the email address for your account to receive a reset link.',
    };
  }

  const redirectTo = getSafeRedirectUrl();
  const { error } = await auth.resetPasswordForEmail(trimmed, {
    redirectTo,
  });

  if (error) {
    console.warn('[Auth] Password reset request failed:', error.message);
  }
  // Always return no error for valid email formats to prevent account enumeration
  return { error: null };
}

export async function updateAccountPassword(
  newPassword: string
): Promise<{ error: string | null }> {
  const auth = getAuthClient();
  if (!auth) {
    return {
      error: 'Unable to update your password right now. Please try again later.',
    };
  }

  const passwordError = validatePassword(newPassword, true);
  if (passwordError) return { error: passwordError };

  const { error } = await auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return { error: error.message };
  }

  return { error: null };
}

export async function signOutAccount(): Promise<void> {
  const auth = getAuthClient();
  try {
    if (auth) {
      await auth.signOut({ scope: 'global' });
    }
  } finally {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    resetFailedAttempts();
  }
}
