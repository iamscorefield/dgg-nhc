import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { isSafeHandle } from '@/lib/serverAuth';

const DEFAULT_DESTINATION = 'https://dglobalgrowthfield.com';

/** Only redirect to our own domain and its subdomains; anything else is an open redirect. */
function resolveDestination(target: string | null): URL {
  try {
    const url = new URL(target && /^https?:\/\//i.test(target) ? target : `https://${target || ''}`);
    const host = url.hostname.toLowerCase();
    if (url.protocol === 'https:' && (host === 'dglobalgrowthfield.com' || host.endsWith('.dglobalgrowthfield.com'))) {
      return url;
    }
  } catch {
    // fall through
  }
  return new URL(DEFAULT_DESTINATION);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const destinationUrl = resolveDestination(searchParams.get('to'));
  const rawRef = searchParams.get('ref') || '';
  const ref = isSafeHandle(rawRef) ? rawRef : '';
  const campaign = (searchParams.get('campaign') || 'direct').slice(0, 64);

  if (ref) {
    try {
      const forwarded = req.headers.get('x-forwarded-for');
      const visitorIp = forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1';
      const visitorCity = req.headers.get('x-vercel-ip-city') || 'Lagos';
      const visitorCountry = req.headers.get('x-vercel-ip-country') || 'NG';

      const { data: intern } = await supabaseAdmin
        .from('intern_profiles')
        .select('id, referral_clicks')
        .or(`subdomain_handle.eq.${ref},nhc_id.eq.${ref}`)
        .maybeSingle();

      if (intern) {
        await supabaseAdmin.from('referral_clicks_ledger').insert({
          intern_id: intern.id,
          subdomain_handle: ref,
          target_page: destinationUrl.toString(),
          visitor_ip: visitorIp,
          visitor_city: visitorCity,
          visitor_country: visitorCountry,
          device_type: 'Outbound / Deep-Link',
          duration_seconds: 5,
        });

        await supabaseAdmin
          .from('intern_profiles')
          .update({ referral_clicks: (intern.referral_clicks || 0) + 1 })
          .eq('id', intern.id);
      }
    } catch (err) {
      console.error('Outbound tracking redirect error:', err);
    }
  }

  if (ref) destinationUrl.searchParams.set('ref', ref);
  if (campaign) destinationUrl.searchParams.set('campaign', campaign);
  return NextResponse.redirect(destinationUrl.toString(), 307);
}
