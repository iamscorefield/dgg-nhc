import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { sendWelcomeEmail } from '@/lib/welcomeEmail';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      email,
      password,
      firstName,
      lastName,
      phone,
      educationLevel,
      institution,
      discipline,
      workExperience,
      specializationTrack,
      stateOfResidence,
      verifiedCertId,
    } = body;

    if (!email || !password || !firstName || !lastName) {
      return NextResponse.json(
        { success: false, message: 'Missing required signup fields.' },
        { status: 400 }
      );
    }

    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Create User in Supabase Auth (preserving exact raw password characters)
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password: password,
      email_confirm: true,
      user_metadata: {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        role: 'intern',
      },
    });

    if (authError || !authUser.user) {
      return NextResponse.json(
        { success: false, message: authError?.message || 'Failed to create authentication user.' },
        { status: 400 }
      );
    }

    const userId = authUser.user.id;

    // If any later step fails, delete the auth user. Otherwise the email is stuck:
    // sign-up says "already registered" and sign-in says "profile not found".
    const rollback = async () => {
      await supabaseAdmin.from('profiles').delete().eq('id', userId);
      await supabaseAdmin.auth.admin.deleteUser(userId);
    };

    // 2. Insert Core Profile
    const { error: profileError } = await supabaseAdmin.from('profiles').insert({
      id: userId,
      role: 'intern',
      status: 'active',
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: cleanEmail,
      phone: phone ? phone.trim() : null,
    });

    if (profileError) {
      await rollback();
      return NextResponse.json(
        { success: false, message: 'Profile insertion failed: ' + profileError.message },
        { status: 500 }
      );
    }

    // 3. Insert Intern Specific Profile. The 4-digit suffix can collide with an
    // existing NHC ID or handle, so retry with a fresh one on a unique violation.
    const slugBase = `${firstName.trim()}-${lastName.trim()}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'talent';
    let nhcId = '';
    let subdomainHandle = '';
    let internError: { code?: string; message: string } | null = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      nhcId = `DGG-NHC-2026-${randomSuffix}`;
      subdomainHandle = `${slugBase}-${randomSuffix}`;

      ({ error: internError } = await supabaseAdmin.from('intern_profiles').insert({
        id: userId,
        nhc_id: nhcId,
        verified_cert_id: verifiedCertId ? verifiedCertId.trim() : null,
        education_level: educationLevel,
        institution: institution ? institution.trim() : null,
        discipline: discipline ? discipline.trim() : null,
        work_experience: workExperience,
        specialization_track: specializationTrack || undefined,
        state_of_residence: stateOfResidence,
        subdomain_handle: subdomainHandle,
      }));

      if (!internError || internError.code !== '23505') break;
    }

    if (internError) {
      await rollback();
      return NextResponse.json(
        { success: false, message: 'Intern profile insertion failed: ' + internError.message },
        { status: 500 }
      );
    }

    await sendWelcomeEmail({ type: 'intern', to: cleanEmail, name: firstName.trim() });

    return NextResponse.json({
      success: true,
      message: 'Intern registered successfully.',
      nhcId,
      subdomainHandle,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: 'Internal server error: ' + err.message },
      { status: 500 }
    );
  }
}