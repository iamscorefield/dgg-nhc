/**
 * Google Analytics 4 for DGG NexusHub.
 *
 * Privacy rules (Nigeria Data Protection Act):
 * - Basic consent mode: gtag.js is not loaded and nothing is sent until the
 *   visitor clicks Accept on the cookie banner.
 * - No personal data: no names, emails, phone numbers, IDs, tokens or typed text.
 *   URLs are cleaned before they are sent (see cleanUrl).
 */

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-BN5QB7CLW3';
export const SITE_LABEL = 'nexushub';

const CONSENT_KEY = 'dgg_analytics_consent';
const DEBUG_KEY = 'dgg_ga_debug';
export const CONSENT_EVENT = 'dgg:analytics-consent';
export const OPEN_SETTINGS_EVENT = 'dgg:open-cookie-settings';

export type Consent = 'granted' | 'denied';

/** Event names allowed by our tracking plan. Parameters must never hold personal data. */
export type AnalyticsEvent =
  | 'employer_signup_start'
  | 'employer_signup'
  | 'talent_signup_start'
  | 'talent_signup'
  | 'login'
  | 'profile_view'
  | 'hire_request';

type Params = Record<string, string | number | boolean>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// ---------------------------------------------------------------------------
// Consent storage
// ---------------------------------------------------------------------------
export function getConsent(): Consent | null {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(value: Consent): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // Private mode or storage blocked: the choice lasts for this page only.
  }
  window.dispatchEvent(new CustomEvent<Consent>(CONSENT_EVENT, { detail: value }));
}

export function openCookieSettings(): void {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

// ---------------------------------------------------------------------------
// URL cleaning
// ---------------------------------------------------------------------------
/** Path segments that identify a person are replaced by a placeholder. */
function cleanPath(pathname: string): string {
  return pathname.replace(/^\/portfolio\/[^/]+/, '/portfolio/[talent]');
}

/**
 * Keeps origin + path, keeps only utm_* query parameters, drops the #fragment
 * (Supabase puts auth tokens there) and anonymises talent profile paths.
 */
export function cleanUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => {
      if (key.toLowerCase().startsWith('utm_')) kept.append(key, value);
    });
    const query = kept.toString();
    return `${url.origin}${cleanPath(url.pathname)}${query ? `?${query}` : ''}`;
  } catch {
    return '';
  }
}

/** Same-site referrers are cleaned like page URLs; other sites keep only their origin. */
function cleanReferrer(raw: string): string {
  if (!raw) return '';
  try {
    const url = new URL(raw);
    return url.origin === window.location.origin ? cleanUrl(raw) : url.origin;
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------------
let loaded = false;

function isDebug(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('debug_mode') === 'true') {
      window.sessionStorage.setItem(DEBUG_KEY, '1');
    }
    return window.sessionStorage.getItem(DEBUG_KEY) === '1';
  } catch {
    return false;
  }
}

/** Loads gtag.js once, after consent. Safe to call repeatedly. */
export function loadAnalytics(): void {
  if (loaded || typeof window === 'undefined' || !GA_ID) return;
  loaded = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js expects the real `arguments` object, not an array.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };

  window.gtag('consent', 'default', {
    analytics_storage: 'denied',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('consent', 'update', { analytics_storage: 'granted' });
  window.gtag('set', 'user_properties', { site: SITE_LABEL });
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, {
    send_page_view: false, // we send page_view ourselves on every route change
    site: SITE_LABEL,
    page_location: cleanUrl(window.location.href),
    page_referrer: cleanReferrer(document.referrer),
    ...(isDebug() ? { debug_mode: true } : {}),
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------
function canSend(): boolean {
  return typeof window !== 'undefined' && loaded && typeof window.gtag === 'function' && getConsent() === 'granted';
}

let lastPageView = '';

/** Sends one page_view for the current URL; ignores repeats of the same URL. */
export function trackPageView(): void {
  if (!canSend()) return;
  const location = cleanUrl(window.location.href);
  if (!location || location === lastPageView) return;
  const referrer = lastPageView || cleanReferrer(document.referrer);
  lastPageView = location;

  window.gtag!('event', 'page_view', {
    page_location: location,
    page_referrer: referrer,
    page_title: document.title,
    site: SITE_LABEL,
  });
}

/** Sends a custom event. Never pass names, emails, IDs or user-typed text. */
export function track(event: AnalyticsEvent, params: Params = {}): void {
  if (!canSend()) return;
  window.gtag!('event', event, { ...params, site: SITE_LABEL, page_location: cleanUrl(window.location.href) });
}

/** Like track(), but at most once per browser session (e.g. signup_start). */
export function trackOncePerSession(event: AnalyticsEvent, params: Params = {}): void {
  if (!canSend()) return;
  const key = `dgg_ga_once_${event}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, '1');
  } catch {
    // storage blocked: fall through and send
  }
  track(event, params);
}
