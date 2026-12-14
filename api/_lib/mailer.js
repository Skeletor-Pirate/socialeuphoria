import { Resend } from 'resend';

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

function getFromAddress() {
  return process.env.EMAIL_FROM || 'Social Euphoria <onboarding@resend.dev>';
}

function wrapEmail(title, bodyHtml) {
  return `
  <div style="background:#000000;color:#ff1a1a;font-family:monospace,sans-serif;padding:32px;border:1px solid #ff1a1a;">
    <h1 style="margin:0 0 16px;font-size:24px;letter-spacing:2px;color:#ff1a1a;text-transform:uppercase;">SOCIAL EUPHORIA</h1>
    <h2 style="margin:0 0 16px;font-size:16px;color:#ff1a1a;text-transform:uppercase;">${title}</h2>
    <div style="font-size:14px;line-height:1.6;color:#ff1a1a;">${bodyHtml}</div>
    <hr style="border:none;border-top:1px solid #ff1a1a;margin:24px 0;">
    <p style="margin:0;font-size:11px;color:#ff1a1a;">SOCIAL EUPHORIA · DEHRADUN · @SOCIALEUPHORIAA</p>
  </div>`;
}

async function sendMail({ to, subject, title, bodyHtml }) {
  const resend = getResend();
  if (!resend) {
    console.warn('RESEND_API_KEY not configured; skipping email to', to);
    return { skipped: true };
  }
  const { data, error } = await resend.emails.send({
    from: getFromAddress(),
    to: [to],
    subject,
    html: wrapEmail(title, bodyHtml)
  });
  if (error) {
    console.error('Resend error:', error);
    return { error: error.message };
  }
  return { id: data?.id };
}

export function sendWelcomeEmail({ to, name, verifyLink }) {
  const linkBlock = verifyLink
    ? `<p style="margin:16px 0;"><a href="${verifyLink}" style="display:inline-block;padding:12px 20px;border:1px solid #ff1a1a;color:#ff1a1a;text-decoration:none;font-weight:bold;text-transform:uppercase;">VERIFY EMAIL ADDRESS</a></p>`
    : '';
  return sendMail({
    to,
    subject: 'Welcome to Social Euphoria — Dehradun',
    title: 'Account Created',
    bodyHtml: `
      <p>Welcome${name ? `, ${name}` : ''}.</p>
      <p>Your Social Euphoria account is registered. Verify your email if prompted, then sign in to browse editions, submit guest pass requests, and track your Passbook status.</p>
      ${linkBlock}
    `
  });
}

export function sendRequestReceivedEmail({ to, name, edition, city, dossierCode }) {
  return sendMail({
    to,
    subject: `Pass Request Received (${dossierCode}) — ${edition}`,
    title: 'Guest Pass Request Received',
    bodyHtml: `
      <p>Hi ${name},</p>
      <p>We have received your request for <strong>${edition}</strong> (${city}).</p>
      <p><strong>Dossier Code:</strong> ${dossierCode}<br><strong>Status:</strong> Received / Committee Vetting</p>
      <p>You can check your live status anytime inside the Passbook section on the site. Exact venue pins and QR entry passes are issued only once approved.</p>
    `
  });
}

export function sendApprovedPassEmail({ to, name, edition, city, dossierCode }) {
  const appUrl = process.env.APP_URL || 'https://socialeuphoria-tau.vercel.app';
  return sendMail({
    to,
    subject: `Pass Approved (${dossierCode}) — ${edition}`,
    title: 'Pass Approved — Gate Access Issued',
    bodyHtml: `
      <p>Hi ${name},</p>
      <p>Your guest pass for <strong>${edition}</strong> (${city}) has been <strong>APPROVED</strong>.</p>
      <p><strong>Dossier Code:</strong> ${dossierCode}<br><strong>Gate Lock:</strong> 21:00 IST Sharp<br><strong>Sanctuary Rule:</strong> No phone flash on the dancefloor</p>
      <p style="margin:18px 0;"><a href="${appUrl}/#status" style="display:inline-block;padding:12px 20px;border:1px solid #ff1a1a;color:#ff1a1a;text-decoration:none;font-weight:bold;text-transform:uppercase;">OPEN PASSBOOK &amp; QR PASS</a></p>
    `
  });
}

export function sendPasswordResetEmail({ to, resetLink }) {
  return sendMail({
    to,
    subject: 'Reset Your Social Euphoria Password',
    title: 'Password Reset Request',
    bodyHtml: `
      <p>We received a request to reset your Social Euphoria password.</p>
      <p style="margin:18px 0;"><a href="${resetLink}" style="display:inline-block;padding:12px 20px;border:1px solid #ff1a1a;color:#ff1a1a;text-decoration:none;font-weight:bold;text-transform:uppercase;">RESET PASSWORD</a></p>
      <p>If you did not request this, you can safely ignore this email.</p>
    `
  });
}
