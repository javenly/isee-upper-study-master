import { getAuthClient } from './supabase';
import type { ProgramKey } from './subscriptions';

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const supabasePublishableKey = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '').trim();

export interface CheckoutResult {
  url?: string;
  error?: string;
}

/**
 * Starts a Stripe Checkout session via the `create-checkout-session` Supabase Edge Function
 * and redirects the browser to Stripe's hosted checkout page.
 *
 * Uses only the signed-in user's access token and the publishable key — no Stripe secrets
 * ever touch the client bundle.
 */
export async function startStripeCheckout(programKey: ProgramKey): Promise<CheckoutResult> {
  if (typeof window === 'undefined') {
    return { error: 'Checkout can only be started in a browser.' };
  }

  const auth = getAuthClient();
  if (!auth || !supabaseUrl || !supabasePublishableKey) {
    return { error: 'Checkout is unavailable right now.' };
  }

  try {
    const { data } = await auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) {
      return { error: 'Please sign in again before purchasing.' };
    }

    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const res = await fetch(`${supabaseUrl}/functions/v1/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: supabasePublishableKey,
      },
      body: JSON.stringify({
        programKey,
        successUrl: `${baseUrl}?checkout=success`,
        cancelUrl: `${baseUrl}?checkout=cancelled`,
      }),
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.url) {
      return { error: json?.error || 'Could not start checkout right now.' };
    }

    window.location.href = json.url;
    return { url: json.url };
  } catch {
    return { error: 'Could not connect to checkout. Please try again.' };
  }
}
