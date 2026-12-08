import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { sendWelcomeEmail } from '@/lib/welcomeEmail';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      companyName,
      founderName,
      founderRole,
      rcNumber,
      businessCategory,
      corporateEmail,
      phone,
      physicalAddress,
      operatingState,
      websiteUrl,
      linkedinUrl,
      socialHandle,
      companySummary,
      assessmentDate,
      assessmentTime,
      password,
    } = body;

    if (!corporateEmail || !companyName || !rcNumber || !founderName) {
      return NextResponse.json(
        { success: false, message: 'Missing corporate registration details.' },
        { status: 400 }
      );
    }

    // No default password: a shared fallback would let anyone sign in to any startup account.
    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json(
        { success: false, message: 'Password must be at least 6 characters.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(corporateEmail).trim().toLowerCase();
    const cleanFounder = String(founderName).trim();

    // 1. Create User in Supabase Auth
    const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: cleanEmail,
      password,
      email_confirm: true,
      user_metadata: {
        company_name: companyName,
        founder_name: cleanFounder,
        role: 'entrepreneur',
      },
    });

    if (authError || !authUser.user) {
      return NextResponse.json(
        { success: false, message: authError?.message || 'Failed to create auth user.' },
        { status: 400 }
      );
    }

    const userId = authUser.user.id;

    // Undo the auth user if a profile insert fails, so the email can be used again.
    const rollback = async () => {
      await supabaseAdmin.from('profiles').delete().eq('id', userId);
      await supabaseAdmin.auth.admin.deleteUser(userId);
    };

    // 2. Insert Core Profile (status: pending_assessment)
    const nameParts = cleanFounder.split(/\s+/);
    const { error: profileError } = await supabaseAdmin.from('profiles').insert({
      id: userId,
      role: 'entrepreneur',
      status: 'pending_assessment',
      first_name: nameParts[0] || cleanFounder,
      last_name: nameParts.slice(1).join(' ') || 'Founder',
      email: cleanEmail,
      phone,
    });

    if (profileError) {
      await rollback();
      return NextResponse.json(
        { success: false, message: 'Profile insertion failed: ' + profileError.message },
        { status: 500 }
      );
    }

    // 3. Insert Startup Profile
    const { error: startupError } = await supabaseAdmin.from('startup_profiles').insert({
      id: userId,
      company_name: companyName,
      rc_number: rcNumber,
      business_category: businessCategory,
      founder_name: cleanFounder,
      founder_role: founderRole,
      corporate_email: cleanEmail,
      phone,
      physical_address: physicalAddress,
      operating_state: operatingState,
      website_url: websiteUrl,
      linkedin_url: linkedinUrl,
      social_handle: socialHandle,
      company_summary: companySummary,
      assessment_date: assessmentDate,
      assessment_time: assessmentTime,
    });

    if (startupError) {
      await rollback();
      return NextResponse.json(
        { success: false, message: 'Startup profile failed: ' + startupError.message },
        { status: 500 }
      );
    }

    await sendWelcomeEmail({ type: 'startup', to: cleanEmail, name: cleanFounder, companyName });

    return NextResponse.json({
      success: true,
      message: 'Startup registered and orientation assessment booked.',
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: 'Internal server error: ' + err.message },
      { status: 500 }
    );
  }
}