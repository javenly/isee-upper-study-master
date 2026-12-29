'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { RefreshCw, LogOut, Lock, CreditCard } from 'lucide-react';
import { APP_CONFIG } from '@/lib/app-config';
import { startStripeCheckout } from '@/lib/stripe-client';
import type { ProgramKey } from '@/lib/subscriptions';

interface SubscriptionGateProps {
  isNative: boolean;
  checking: boolean;
  error?: string | null;
  onRetry: () => void;
  onSignOut: () => void;
}

export const SubscriptionGate: React.FC<SubscriptionGateProps> = ({
  isNative,
  checking,
  error,
  onRetry,
  onSignOut,
}) => {
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const handleCheckout = async () => {
    setCheckoutError(null);
    setCheckoutLoading(true);
    const res = await startStripeCheckout(APP_CONFIG.programKey as ProgramKey);
    if (res.error) {
      setCheckoutError(res.error);
      setCheckoutLoading(false);
    }
  };

  const displayError = checkoutError || error;

  return (
    <div className="min-h-screen bg-[#faf9f6] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-[#e6e3dc] rounded-2xl shadow-sm p-6 sm:p-7 space-y-5 text-center">
        <div className="w-10 h-10 mx-auto flex items-center justify-center">
          <Image
            src="/assets/aistudio/vocab_master_logo.png"
            alt={`${APP_CONFIG.appName} Logo`}
            width={40}
            height={40}
            className="w-full h-full object-contain"
          />
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-stone-500">
            <Lock className="w-3 h-3" />
            <span>Access Required</span>
          </div>
          <h1 className="font-serif text-2xl font-medium text-zinc-950">
            You do not own this program yet
          </h1>
          <p className="text-xs text-stone-500 leading-relaxed">
            Your account does not currently have access to{' '}
            <span className="font-medium text-zinc-800">{APP_CONFIG.appName}</span>.
          </p>
        </div>

        {!isNative && (
          <div className="p-3 rounded-lg bg-[#faf9f6] border border-[#e6e3dc] text-stone-600 text-xs leading-relaxed text-left space-y-1.5">
            <p>
              <strong className="font-semibold text-zinc-900">Note:</strong> If you sign up on the
              web, you will not be able to access the mobile app for free.
            </p>
            <p>
              Even so, we prefer if you sign up here—more of your purchase goes directly toward
              supporting {APP_CONFIG.appName} instead of app store fees.
            </p>
          </div>
        )}

        {displayError && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {displayError}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          {/* Purchase button ONLY shown on Web (not native iOS/Android) */}
          {!isNative && (
            <button
              type="button"
              onClick={handleCheckout}
              disabled={checkoutLoading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{checkoutLoading ? 'Opening checkout...' : 'Purchase access'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRetry}
            disabled={checking}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#dedad0] bg-white hover:bg-stone-50 text-zinc-800 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking...' : 'Check again'}</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-stone-500 hover:text-zinc-900 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
