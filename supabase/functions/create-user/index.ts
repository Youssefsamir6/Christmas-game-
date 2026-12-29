// Lets the creator add accounts. The service key stays on the server.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (error: string | null) =>
  new Response(JSON.stringify({ error }), {
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return reply('Server is missing Supabase configuration');

    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return reply('Not allowed');

    const { data: { user }, error: authErr } = await db.auth.getUser(token);
    if (authErr || !user) return reply('Not allowed');

    const { data: caller } = await db
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (caller?.role !== 'creator') return reply('Not allowed');

    const body = await req.json().catch(() => null);
    if (!body) return reply('Invalid request');

    if (body.action === 'reset-password') {
      const userId = String(body.userId ?? '').trim();
      const newPassword = String(body.password ?? '');
      if (!userId || newPassword.length < 6) {
        return reply('Password must be at least 6 characters');
      }
      const { data: target } = await db
        .from('profiles')
        .select('id, role')
        .eq('id', userId)
        .maybeSingle();
      if (!target || !['user', 'admin'].includes(target.role)) {
        return reply('User not found');
      }
      const { error: resetErr } = await db.auth.admin.updateUserById(userId, { password: newPassword });
      if (resetErr) {
        return reply(resetErr.message || 'Could not reset password');
      }
      return reply(null);
    }

    if (body.action === 'delete-user') {
      const userId = String(body.userId ?? '').trim();
      if (!userId || userId === user.id) return reply('Not allowed');
      const { data: target } = await db
        .from('profiles')
        .select('id, role')
        .eq('id', userId)
        .maybeSingle();
      if (!target || !['user', 'admin'].includes(target.role)) {
        return reply('User not found');
      }
      const { error: delErr } = await db.auth.admin.deleteUser(userId);
      if (delErr) {
        return reply(delErr.message || 'Could not delete account');
      }
      return reply(null);
    }

    const name = String(body.name ?? '').trim();
    const username = String(body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const role = String(body.role ?? '');

    if (!name || !/^[a-z0-9_.]{3,20}$/.test(username) || password.length < 6 || !['user', 'admin'].includes(role)) {
      return reply('Use a name, a username of 3-20 English letters or digits, and a password of 6+ characters');
    }

    const { data: existing } = await db.from('profiles').select('id').eq('username', username).maybeSingle();
    if (existing) return reply('That username is taken');

    const { data, error } = await db.auth.admin.createUser({
      email: `${username}@aurel.invalid`,
      password,
      email_confirm: true,
    });
    if (error || !data?.user) {
      const msg = error?.message ?? '';
      return reply(/already|exists|registered|duplicate/i.test(msg) ? 'That username is taken' : (msg || 'Could not create account'));
    }

    const res = await db.from('profiles').insert({
      id: data.user.id,
      username,
      name,
      role,
      bal: 0,
    });
    if (res.error) {
      await db.auth.admin.deleteUser(data.user.id);
      return reply('That username is taken');
    }

    return reply(null);
  } catch (e) {
    console.error('create-user error:', e);
    return reply('Could not create account');
  }
});
