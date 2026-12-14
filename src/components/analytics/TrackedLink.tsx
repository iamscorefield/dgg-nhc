'use client';

import Link from 'next/link';
import type { ComponentProps } from 'react';
import { trackOncePerSession, type AnalyticsEvent } from '@/lib/analytics';

/** A Next.js Link that records a once-per-session event when clicked (for server pages). */
export default function TrackedLink({
  event,
  ...props
}: ComponentProps<typeof Link> & { event: AnalyticsEvent }) {
  return <Link {...props} onClick={() => trackOncePerSession(event)} />;
}
