import crypto from 'node:crypto';
import { getSupabaseAdmin, requireAuthUser, isAdminEmail } from './_lib/supabase.js';
import { sendRequestReceivedEmail } from './_lib/mailer.js';

export default async function handler(req, res) {
  const { user, error: authError } = await requireAuthUser(req);
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Unauthorized' });
  }

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('pass_requests')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(200).json({
      user: { id: user.id, email: user.email },
      isAdmin: isAdminEmail(user.email),
      requests: data || []
    });
  }

  if (req.method === 'POST') {
    const { name, instagram, email, phone, city, edition } = req.body || {};
    if (!name || !instagram || !phone || !edition) {
      return res.status(400).json({ error: 'Name, Instagram, phone, and edition are required.' });
    }

    const dossierCode = 'SE-2026-' + crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
    const contactEmail = (email || user.email || '').trim().toLowerCase();

    const row = {
      user_id: user.id,
      dossier_code: dossierCode,
      name: String(name).trim().slice(0, 120),
      instagram: String(instagram).trim().slice(0, 80),
      email: contactEmail.slice(0, 160),
      phone: String(phone).trim().slice(0, 40),
      city: String(city || 'Dehradun').trim().slice(0, 60),
      edition: String(edition).trim().slice(0, 100),
      status: 'received'
    };

    const { data, error } = await supabase
      .from('pass_requests')
      .insert(row)
      .select()
      .single();

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    if (contactEmail) {
      await sendRequestReceivedEmail({
        to: contactEmail,
        name: row.name,
        edition: row.edition,
        city: row.city,
        dossierCode: row.dossier_code
      });
    }

    return res.status(201).json({ request: data });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
