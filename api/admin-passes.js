import { getSupabaseAdmin, requireAuthUser, isAdminEmail } from './_lib/supabase.js';
import { sendApprovedPassEmail } from './_lib/mailer.js';

const VALID_STATUSES = new Set(['received', 'vetting', 'approved', 'rejected']);

export default async function handler(req, res) {
  const { user, error: authError } = await requireAuthUser(req);
  if (authError || !user) {
    return res.status(401).json({ error: authError || 'Unauthorized' });
  }
  if (!isAdminEmail(user.email)) {
    return res.status(403).json({ error: 'Admin access required.' });
  }

  const supabase = getSupabaseAdmin();

  if (req.method === 'GET') {
    const { data, error } = await supabase
      .from('pass_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return res.status(500).json({ error: error.message });
    }
    return res.status(200).json({ requests: data || [] });
  }

  if (req.method === 'PATCH') {
    const { id, status } = req.body || {};
    if (!id || !VALID_STATUSES.has(status)) {
      return res.status(400).json({ error: 'Valid id and status (received, vetting, approved, rejected) are required.' });
    }

    const { data, error } = await supabase
      .from('pass_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      return res.status(500).json({ error: error?.message || 'Failed to update status.' });
    }

    if (status === 'approved' && data.email) {
      await sendApprovedPassEmail({
        to: data.email,
        name: data.name,
        edition: data.edition,
        city: data.city,
        dossierCode: data.dossier_code
      });
    }

    return res.status(200).json({ request: data });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
