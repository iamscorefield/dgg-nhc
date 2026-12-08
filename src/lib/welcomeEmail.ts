import React from 'react';
import { render } from '@react-email/render';
import { resend, EMAIL_FROM, CEO_EMAIL } from '@/lib/resend';
import { InternWelcomeEmail } from '@/emails/templates/InternWelcomeEmail';
import { StartupWelcomeEmail } from '@/emails/templates/StartupWelcomeEmail';

type Welcome =
  | { type: 'intern'; to: string; name: string }
  | { type: 'startup'; to: string; name: string; companyName: string };

/**
 * Sends the welcome email after signup. Never throws: a mail outage must not
 * fail a registration that has already been written to the database.
 */
export async function sendWelcomeEmail(w: Welcome): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  try {
    const html =
      w.type === 'intern'
        ? await render(React.createElement(InternWelcomeEmail, { name: w.name }))
        : await render(React.createElement(StartupWelcomeEmail, { companyName: w.companyName, contactName: w.name }));

    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: [w.to],
      replyTo: CEO_EMAIL,
      subject: w.type === 'intern' ? 'Welcome to D Global Growthfield Apprenticeship' : 'Welcome to DGG Startup & Escrow Hub',
      html,
    });
    if (error) console.error('Welcome email failed:', error.message);
  } catch (err) {
    console.error('Welcome email failed:', err);
  }
}
