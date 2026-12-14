import { createClient } from '@supabase/supabase-js';

export function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.');
  }
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

export async function requireAuthUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { user: null, error: 'Missing Authorization Bearer token.' };
  }
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    return { user: null, error: error?.message || 'Invalid or expired session.' };
  }
  return { user: data.user, error: null };
}

export function isAdminEmail(email) {
  const adminEnv = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!adminEnv || !email) return false;
  const allowed = adminEnv.split(',').map((e) => e.trim()).filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
