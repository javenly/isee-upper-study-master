import { Capacitor } from '@capacitor/core';
import { User } from '@supabase/auth-js';
import { APP_CONFIG } from './app-config';
import { getAuthClient, getSupabaseClient } from './supabase';

export type ProgramKey =
  | 'isee-primary'
  | 'isee-lower'
  | 'isee-middle'
  | 'isee-upper'
  | 'college-prep';

export type ProgramSubsMap = Record<ProgramKey, boolean>;

export const DEFAULT_SUBS_TEMPLATE: ProgramSubsMap = {
  'isee-primary': false,
  'isee-lower': false,
  'isee-middle': false,
  'isee-upper': false,
  'college-prep': false,
};

// Stores the UUID of the FIRST mobile user who claimed the free native entitlement on THIS device.
// NEVER cleared on sign-out or account delete so a second user on the same device cannot claim it free.
const DEVICE_CLAIM_KEY = `${APP_CONFIG.storagePrefix}native_first_user_v1`;

async function getAuthedDbClient() {
  const supabase = getSupabaseClient();
  const auth = getAuthClient();
  if (!supabase || !auth) return null;
  const { data } = await auth.getSession();
  const session = data.session;
  if (!session) return null;

  // Avoid re-calling setSession() when the client already holds this exact token,
  // since setSession() triggers auth storage events that can cause re-render loops.
  const { data: current } = await supabase.auth.getSession();
  if (current.session?.access_token !== session.access_token) {
    await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
  }
  return supabase;
}

function getNormalizedSubs(raw: unknown): ProgramSubsMap {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    'isee-primary': src['isee-primary'] === true,
    'isee-lower': src['isee-lower'] === true,
    'isee-middle': src['isee-middle'] === true,
    'isee-upper': src['isee-upper'] === true,
    'college-prep': src['college-prep'] === true,
  };
}

export interface SubscriptionCheckResult {
  allowed: boolean;
  isNative: boolean;
  grantedFreeOnDevice: boolean;
  subs: ProgramSubsMap;
  error?: string;
}

/**
 * Checks whether the signed-in user owns this VocabMaster program in `public.users.subs`.
 *
 * Rules:
 * - On NATIVE (Capacitor iOS/Android):
 *   - If this device has NOT yet claimed its free program (`!localStorage[DEVICE_CLAIM_KEY]`):
 *     grant `subs[programKey] = true` in `public.users` and lock the claim to this user's UUID on this device.
 *   - If ANOTHER user signs in on this same device, do NOT grant it free — check `public.users.subs[programKey]`.
 * - On WEB:
 *   - Never grants free access. Always checks `public.users.subs[programKey] === true`.
 */
export async function checkOrGrantProgramAccess(
  user: User
): Promise<SubscriptionCheckResult> {
  const programKey = APP_CONFIG.programKey as ProgramKey;
  const isNative = Capacitor.isNativePlatform();

  try {
    const supabase = await getAuthedDbClient();
    if (!supabase) {
      return {
        allowed: false,
        isNative,
        grantedFreeOnDevice: false,
        subs: { ...DEFAULT_SUBS_TEMPLATE },
        error: 'Unable to verify access right now. Please try again.',
      };
    }

    const { data: row, error: fetchError } = await supabase
      .from('users')
      .select('id, subs')
      .eq('id', user.id)
      .maybeSingle();

    if (fetchError) {
      return {
        allowed: false,
        isNative,
        grantedFreeOnDevice: false,
        subs: { ...DEFAULT_SUBS_TEMPLATE },
        error: 'Unable to verify access right now. Please try again.',
      };
    }

    const currentSubs = getNormalizedSubs(row?.subs);

    // Already owns this program in public.users.subs
    if (currentSubs[programKey] === true) {
      return {
        allowed: true,
        isNative,
        grantedFreeOnDevice: false,
        subs: currentSubs,
      };
    }

    // Native app (iOS / Android): ONLY the FIRST user on this device gets it free
    if (isNative && typeof window !== 'undefined') {
      const claimedBy = localStorage.getItem(DEVICE_CLAIM_KEY);

      if (!claimedBy) {
        const updatedSubs: ProgramSubsMap = {
          ...currentSubs,
          [programKey]: true,
        };

        const { error: upsertError } = await supabase.from('users').upsert(
          {
            id: user.id,
            subs: updatedSubs,
          },
          { onConflict: 'id' }
        );

        if (upsertError) {
          return {
            allowed: false,
            isNative,
            grantedFreeOnDevice: false,
            subs: currentSubs,
            error: 'Unable to activate access right now. Please try again.',
          };
        }

        // Lock this device's one-time free claim to this user's UUID
        localStorage.setItem(DEVICE_CLAIM_KEY, user.id);

        return {
          allowed: true,
          isNative,
          grantedFreeOnDevice: true,
          subs: updatedSubs,
        };
      }
    }

    // Web user without entitlement, OR 2nd+ mobile user on the same device
    return {
      allowed: false,
      isNative,
      grantedFreeOnDevice: false,
      subs: currentSubs,
    };
  } catch {
    return {
      allowed: false,
      isNative,
      grantedFreeOnDevice: false,
      subs: { ...DEFAULT_SUBS_TEMPLATE },
      error: 'Unable to verify access right now. Please try again.',
    };
  }
}
