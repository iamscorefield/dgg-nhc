'use client';

import { openCookieSettings } from '@/lib/analytics';

/** Footer link that reopens the cookie banner so visitors can change their choice. */
export default function CookieSettingsLink({ className = '' }: { className?: string }) {
  return (
    <button type="button" onClick={openCookieSettings} className={`cursor-pointer ${className}`}>
      Cookie settings
    </button>
  );
}
