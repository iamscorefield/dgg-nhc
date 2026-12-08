import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { getCaller } from '@/lib/serverAuth';

function score(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(5, Math.max(1, Math.round(n))) : 5;
}

export async function POST(req: Request) {
  // Only the startup that owns the placement may evaluate its intern.
  const caller = await getCaller(req);
  if (!caller || (caller.role !== 'entrepreneur' && caller.role !== 'admin')) {
    return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
  }

  try {
    const { placementId, punctuality, technical, communication, autonomy, endorsement, isPublic } = await req.json();

    if (!placementId || typeof endorsement !== 'string' || !endorsement.trim()) {
      return NextResponse.json({ success: false, message: 'Missing mandatory scorecard fields' }, { status: 400 });
    }

    const { data: placement } = await supabaseAdmin
      .from('placements')
      .select('id, startup_id, intern_id')
      .eq('id', placementId)
      .maybeSingle();

    if (!placement || (caller.role !== 'admin' && placement.startup_id !== caller.userId)) {
      return NextResponse.json({ success: false, message: 'Placement not found' }, { status: 404 });
    }

    const { data, error } = await supabaseAdmin
      .from('intern_performance_evaluations')
      .insert({
        placement_id: placement.id,
        startup_id: placement.startup_id,
        intern_id: placement.intern_id,
        punctuality_score: score(punctuality),
        technical_score: score(technical),
        communication_score: score(communication),
        autonomy_score: score(autonomy),
        written_endorsement: endorsement.trim(),
        is_public_on_dossier: Boolean(isPublic),
      })
      .select('id')
      .single();

    if (error) {
      console.error('Scorecard insert error:', error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, evaluationId: data.id });
  } catch (err: unknown) {
    console.error('Scorecard uncaught error:', err);
    return NextResponse.json({ success: false, error: 'Server error' }, { status: 500 });
  }
}
