import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { isSafeHandle } from '@/lib/serverAuth';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let body: any = {};
    const text = await req.text();
    if (text) {
      body = JSON.parse(text);
    }

    const { clickId, durationSeconds, subdomain, targetPage, deviceType, sessionToken } = body;

    // 1. Duration Beacon Update (sendBeacon sends POST). Clamp to 0..4h so a
    // public endpoint can't write arbitrary values into the analytics ledger.
    if (clickId && typeof durationSeconds === 'number') {
      if (!UUID_RE.test(String(clickId))) {
        return NextResponse.json({ success: false }, { status: 400 });
      }
      await supabaseAdmin
        .from('referral_clicks_ledger')
        .update({
          duration_seconds: Math.max(0, Math.min(14400, Math.round(durationSeconds))),
          updated_at: new Date().toISOString(),
        })
        .eq('id', clickId);

      return NextResponse.json({ success: true });
    }

    // The handle is interpolated into a PostgREST .or() filter below, so it must
    // not contain filter syntax such as commas, dots or parentheses.
    if (!isSafeHandle(subdomain)) {
      return NextResponse.json({ success: false, message: 'Subdomain or NHC tag required' }, { status: 400 });
    }

    // 2. Client Geo/IP Header Resolution
    const forwarded = req.headers.get('x-forwarded-for');
    const visitorIp = forwarded ? forwarded.split(',')[0].trim() : '127.0.0.1';
    const visitorCity = req.headers.get('x-vercel-ip-city') || 'Lagos';
    const visitorCountry = req.headers.get('x-vercel-ip-country') || 'NG';

    // 3. Resolve Intern by subdomain_handle OR nhc_id
    const { data: intern } = await supabaseAdmin
      .from('intern_profiles')
      .select('id, referral_clicks')
      .or(`subdomain_handle.eq.${subdomain},nhc_id.eq.${subdomain}`)
      .maybeSingle();

    if (!intern) {
      return NextResponse.json({ success: false, message: 'Intern not located' }, { status: 404 });
    }

    // 4. Session Deduplication Check (Look for same visitor session within the last 30 minutes)
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    
    let existingSession = null;
    if (sessionToken) {
      const { data } = await supabaseAdmin
        .from('referral_clicks_ledger')
        .select('id, duration_seconds')
        .eq('intern_id', intern.id)
        .eq('visitor_ip', visitorIp)
        .eq('target_page', targetPage || '/')
        .gte('created_at', thirtyMinsAgo)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      existingSession = data;
    }

    if (existingSession) {
      return NextResponse.json({
        success: true,
        clickId: existingSession.id,
        isExistingSession: true,
      });
    }

    // 5. Fresh Unique Visitor Log
    const { data: logEntry, error: logError } = await supabaseAdmin
      .from('referral_clicks_ledger')
      .insert({
        intern_id: intern.id,
        subdomain_handle: subdomain,
        target_page: targetPage || '/',
        visitor_ip: visitorIp,
        visitor_city: visitorCity,
        visitor_country: visitorCountry,
        device_type: deviceType || 'Desktop',
        duration_seconds: 5,
      })
      .select('id')
      .single();

    if (logError) {
      return NextResponse.json({ success: false, error: logError.message }, { status: 500 });
    }

    // Increment overall tally
    await supabaseAdmin
      .from('intern_profiles')
      .update({ referral_clicks: (intern.referral_clicks || 0) + 1 })
      .eq('id', intern.id);

    return NextResponse.json({
      success: true,
      clickId: logEntry.id,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}