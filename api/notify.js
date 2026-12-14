import { getSupabaseAdmin } from './_lib/supabase.js';
import { sendWelcomeEmail, sendPasswordResetEmail } from './_lib/mailer.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { type, email, name } = req.body || {};
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ error: 'Valid email is required.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const appUrl = process.env.APP_URL || 'https://socialeuphoria-tau.vercel.app';

    if (type === 'welcome') {
      const mailRes = await sendWelcomeEmail({ to: cleanEmail, name: name || '' });
      return res.status(200).json({ ok: true, mail: mailRes });
    }

    if (type === 'reset') {
      const supabase = getSupabaseAdmin();
      const { data, error } = await supabase.auth.admin.generateLink({
        type: 'recovery',
        email: cleanEmail,
        options: { redirectTo: appUrl }
      });

      if (error || !data?.properties?.action_link) {
        // Always return generic success to avoid email enumeration
        return res.status(200).json({ ok: true });
      }

      await sendPasswordResetEmail({
        to: cleanEmail,
        resetLink: data.properties.action_link
      });
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Unsupported notification type.' });
  } catch (err) {
    console.error('Notify API error:', err);
    return res.status(500).json({ error: 'Failed to process email notification.' });
  }
}
