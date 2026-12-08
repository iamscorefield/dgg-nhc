import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

/**
 * One-off admin provisioning.
 *
 * Disabled unless ADMIN_SEED_SECRET is set on the server. Call with:
 *   POST /api/auth/seed-admin
 *   x-seed-secret: <ADMIN_SEED_SECRET>
 *   { "password": "<new admin password, 12+ chars>" }
 *
 * Remove ADMIN_SEED_SECRET from the environment once the admin exists.
 */
const ADMIN_EMAIL = 'admin@dglobalgrowthfield.com';

function secretMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const expected = process.env.ADMIN_SEED_SECRET;
  if (!expected) {
    return NextResponse.json({ success: false, message: 'Not found.' }, { status: 404 });
  }

  const provided = req.headers.get('x-seed-secret') || '';
  if (!secretMatches(provided, expected)) {
    return NextResponse.json({ success: false, message: 'Forbidden.' }, { status: 403 });
  }

  let password = '';
  try {
    const body = await req.json();
    password = typeof body?.password === 'string' ? body.password : '';
  } catch {
    // fall through to validation
  }

  if (password.length < 12) {
    return NextResponse.json(
      { success: false, message: 'A password of at least 12 characters is required.' },
      { status: 400 }
    );
  }

  try {
    const { data: userList, error: listError } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    if (listError) {
      return NextResponse.json({ success: false, message: 'Auth list error: ' + listError.message }, { status: 500 });
    }

    const existingAdmin = userList.users.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL);
    const metadata = { first_name: 'Super', last_name: 'Admin', role: 'admin' };
    let adminId: string;

    if (existingAdmin) {
      adminId = existingAdmin.id;
      const { error } = await supabaseAdmin.auth.admin.updateUserById(adminId, {
        password,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (error) {
        return NextResponse.json({ success: false, message: 'Failed to update admin: ' + error.message }, { status: 500 });
      }
    } else {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: ADMIN_EMAIL,
        password,
        email_confirm: true,
        user_metadata: metadata,
      });
      if (error || !data.user) {
        return NextResponse.json(
          { success: false, message: 'Failed to create admin: ' + (error?.message || 'Unknown error') },
          { status: 500 }
        );
      }
      adminId = data.user.id;
    }

    const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
      id: adminId,
      role: 'admin',
      status: 'active',
      first_name: 'Super',
      last_name: 'Admin',
      email: ADMIN_EMAIL,
    });

    if (profileError) {
      return NextResponse.json({ success: false, message: 'Profile update failed: ' + profileError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: `Admin account ${ADMIN_EMAIL} provisioned.`, adminId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, message: 'Server error: ' + message }, { status: 500 });
  }
}
