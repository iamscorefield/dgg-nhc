'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  CONSENT_EVENT,
  OPEN_SETTINGS_EVENT,
  getConsent,
  loadAnalytics,
  setConsent,
  trackPageView,
  type Consent,
} from '@/lib/analytics';

/** Removes GA cookies (_ga, _ga_XXXX) after a visitor withdraws consent. */
function clearGaCookies() {
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  document.cookie.split(';').forEach((c) => {
    const name = c.split('=')[0].trim();
    if (name === '_ga' || name.startsWith('_ga_')) {
      domains.forEach((d) => {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
      });
    }
  });
}

/**
 * Cookie banner + GA4 page tracking. Nothing is loaded or sent to Google
 * until the visitor clicks Accept (basic consent mode).
 */
export default function GoogleAnalytics() {
  const pathname = usePathname();
  const [consent, setConsentState] = useState<Consent | null>(null);
  const [bannerOpen, setBannerOpen] = useState(false);

  // Read the stored choice once on mount (localStorage is browser-only).
  useEffect(() => {
    const stored = getConsent();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsentState(stored);
    setBannerOpen(stored === null);
    if (stored === 'granted') loadAnalytics();

    const onConsent = (e: Event) => {
      const value = (e as CustomEvent<Consent>).detail;
      setConsentState(value);
      setBannerOpen(false);
      if (value === 'granted') {
        loadAnalytics();
        trackPageView();
      } else {
        window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
        clearGaCookies();
      }
    };
    const onOpen = () => setBannerOpen(true);

    window.addEventListener(CONSENT_EVENT, onConsent);
    window.addEventListener(OPEN_SETTINGS_EVENT, onOpen);
    return () => {
      window.removeEventListener(CONSENT_EVENT, onConsent);
      window.removeEventListener(OPEN_SETTINGS_EVENT, onOpen);
    };
  }, []);

  // One page_view per route change (and the first load), only with consent.
  useEffect(() => {
    if (consent === 'granted') trackPageView();
  }, [pathname, consent]);

  if (!bannerOpen) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Cookie consent"
      className="fixed inset-x-0 bottom-0 z-[100] p-3 sm:p-4"
    >
      <div className="mx-auto max-w-3xl rounded-2xl bg-white text-slate-800 shadow-[0_10px_40px_rgba(0,0,0,0.35)] border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-5">
        <p className="text-sm leading-relaxed flex-1">
          We use analytics cookies to understand how visitors use our site and improve it.
        </p>
        <div className="flex gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setConsent('denied')}
            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl border-2 border-[#55288F] text-[#55288F] font-bold text-sm hover:bg-[#55288F]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#55288F] focus-visible:ring-offset-2 cursor-pointer"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => setConsent('granted')}
            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-[#55288F] text-white font-bold text-sm hover:bg-[#44207a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#55288F] focus-visible:ring-offset-2 cursor-pointer"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
