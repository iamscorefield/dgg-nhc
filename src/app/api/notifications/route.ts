import { NextResponse } from 'next/server';
import { resend, EMAIL_FROM, CEO_EMAIL } from '@/lib/resend';
import { InternWelcomeEmail } from '@/emails/templates/InternWelcomeEmail';
import { StartupWelcomeEmail } from '@/emails/templates/StartupWelcomeEmail';
import React from 'react';
import { render } from '@react-email/render';
import { getCaller } from '@/lib/serverAuth';

/**
 * Sends a templated email. Admin-only: without this check the route was an open
 * relay that let anyone send mail from the company domain to any address.
 * Welcome emails on signup are sent server-side by the register-* routes instead.
 */
export async function POST(request: Request) {
  const caller = await getCaller(request);
  if (!caller || caller.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const { type, recipientEmail, name, companyName } = await request.json();

    if (!recipientEmail || !type) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    let subject: string;
    let htmlContent: string;

    if (type === 'intern_welcome') {
      subject = 'Welcome to D Global Growthfield Apprenticeship';
      htmlContent = await render(React.createElement(InternWelcomeEmail, { name: name || 'Apprentice' }));
    } else if (type === 'startup_welcome') {
      subject = 'Welcome to DGG Startup & Escrow Hub';
      htmlContent = await render(
        React.createElement(StartupWelcomeEmail, { companyName: companyName || 'Startup Partner', contactName: name || 'Partner' })
      );
    } else {
      return NextResponse.json({ error: 'Invalid notification type' }, { status: 400 });
    }

    const { data, error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: [recipientEmail],
      replyTo: CEO_EMAIL,
      subject,
      html: htmlContent,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error: unknown) {
    console.error('Notification API Error:', error);
    const message = error instanceof Error ? error.message : 'Failed to send notification';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
