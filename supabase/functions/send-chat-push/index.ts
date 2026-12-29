// Sends Web Push notifications for new General and Private chat messages.
// Required Edge Function Secrets: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (data: Record<string, unknown>) =>
  new Response(JSON.stringify(data), {
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const pub = Deno.env.get('VAPID_PUBLIC_KEY');
    const priv = Deno.env.get('VAPID_PRIVATE_KEY');
    const subj = Deno.env.get('VAPID_SUBJECT');
    if (!url || !key || !pub || !priv || !subj) {
      return reply({ sent: 0, error: 'Missing VAPID secrets' });
    }

    webpush.setVapidDetails(subj, pub, priv);
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return reply({ sent: 0, error: 'Not allowed' });

    const body = await req.json().catch(() => null);

    // Daily random task push (called by GitHub Actions using SUPABASE_SERVICE_ROLE_KEY)
    if (body?.action === 'daily') {
      const isDirectMatch = token === key;
      let isAdminKey = isDirectMatch;
      if (!isAdminKey) {
        const chk = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=1`, {
          headers: { Authorization: `Bearer ${token}`, apikey: token },
        }).catch(() => null);
        isAdminKey = Boolean(chk && chk.ok);
      }
      if (!isAdminKey) return reply({ sent: 0, error: 'Not allowed' });
      const { data: ids, error: assignErr } = await db.rpc('assign_daily');
      if (assignErr) return reply({ sent: 0, error: assignErr.message });

      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      const { data: waitingRows, error: waitErr } = await db
        .from('runs')
        .select('uid')
        .eq('day', today)
        .eq('status', 'offered');
      if (waitErr) return reply({ sent: 0, error: waitErr.message });

      const waiting = [...new Set((waitingRows ?? []).map((r: { uid: string }) => r.uid))];
      const { data: subs } = waiting.length
        ? await db.from('push_subs').select('*').in('uid', waiting)
        : { data: [] };

      const payload = JSON.stringify({
        title: '🎄 Noelverse',
        body: 'مهمة النهارده وصلت! · Your task for today is here!',
      });

      let sent = 0;
      const failed: Array<{ code?: number; message: string }> = [];
      for (const s of subs ?? []) {
        try {
          await webpush.sendNotification(s.sub, payload);
          sent++;
        } catch (err: unknown) {
          const e = err as { statusCode?: number; message?: string; body?: string };
          const code = e?.statusCode;
          failed.push({ code, message: String(e?.body || e?.message || err) });
          if (code === 404 || code === 410) {
            await db.from('push_subs').delete().eq('endpoint', s.endpoint);
          } else {
            console.error('Daily push failed:', code, e?.body || e?.message);
          }
        }
      }
      return reply({ newTasks: (ids ?? []).length, waiting: waiting.length, sent, found: (subs ?? []).length, failed });
    }

    const { data: { user }, error: authErr } = await db.auth.getUser(token);
    if (authErr || !user) return reply({ sent: 0, error: 'Not allowed' });

    const { data: sender } = await db
      .from('profiles')
      .select('id, name, role')
      .eq('id', user.id)
      .maybeSingle();
    if (!sender) return reply({ sent: 0, error: 'Not allowed' });

    // Secret Santa draw push notification to everyone (admin or creator only)
    if (body?.action === 'santa') {
      if (!['admin', 'creator'].includes(sender.role)) {
        return reply({ sent: 0, error: 'Not allowed' });
      }
      const { data: subs } = await db.from('push_subs').select('*');
      if (!subs?.length) return reply({ sent: 0, found: 0, failed: [] });
      const payload = JSON.stringify({
        title: '🎄 Noelverse',
        body: 'مهمة بابا نويل السري وصلت! افتح التطبيق واعرف الاسم 🎁 · Your Secret Santa mission is ready! Open the app to reveal your name 🎁',
      });
      let sent = 0;
      const failed: Array<{ code?: number; message: string }> = [];
      for (const s of subs) {
        try {
          await webpush.sendNotification(s.sub, payload);
          sent++;
        } catch (err: unknown) {
          const e = err as { statusCode?: number; message?: string; body?: string };
          const code = e?.statusCode;
          failed.push({ code, message: String(e?.body || e?.message || err) });
          if (code === 404 || code === 410) {
            await db.from('push_subs').delete().eq('endpoint', s.endpoint);
          } else {
            console.error('Santa push failed:', code, e?.body || e?.message);
          }
        }
      }
      return reply({ sent, found: subs.length, failed });
    }

    // General event push notification (task approved, riddle, gift, direct task, creator announcement)
    if (body?.action === 'notify') {
      const title = String(body?.title ?? '🎄 Noelverse').trim().slice(0, 80);
      const text = String(body?.body ?? '').trim().slice(0, 180);
      const broadcast = Boolean(body?.broadcast);
      const targetUid = body?.to ? String(body.to) : null;
      if (!text) return reply({ sent: 0 });
      if (broadcast && !['admin', 'creator'].includes(sender.role)) {
        return reply({ sent: 0, error: 'Not allowed' });
      }
      if (!broadcast && !targetUid) return reply({ sent: 0 });
      let q = db.from('push_subs').select('*');
      if (broadcast) q = q.neq('uid', sender.id);
      else q = q.eq('uid', targetUid!);
      const { data: subs } = await q;
      if (!subs?.length) return reply({ sent: 0, found: 0, failed: [] });
      const payload = JSON.stringify({ title, body: text });
      let sent = 0;
      const failed: Array<{ code?: number; message: string }> = [];
      for (const s of subs) {
        try {
          await webpush.sendNotification(s.sub, payload);
          sent++;
        } catch (err: unknown) {
          const e = err as { statusCode?: number; message?: string; body?: string };
          const code = e?.statusCode;
          failed.push({ code, message: String(e?.body || e?.message || err) });
          if (code === 404 || code === 410) {
            await db.from('push_subs').delete().eq('endpoint', s.endpoint);
          } else {
            console.error('Event push failed:', code, e?.body || e?.message);
          }
        }
      }
      return reply({ sent, found: subs.length, failed });
    }

    const to = body?.to ? String(body.to) : null;
    const text = String(body?.body ?? '').trim().slice(0, 140);
    if (!text) return reply({ sent: 0 });

    let query = db.from('push_subs').select('*');
    if (to) query = query.eq('uid', to);
    else query = query.neq('uid', sender.id);

    const { data: subs, error: subErr } = await query;
    if (subErr || !subs?.length) return reply({ sent: 0 });

    const payload = JSON.stringify({
      title: to ? `💬 ${sender.name}` : `🎄 ${sender.name} · Noelverse`,
      body: text,
    });

    let sent = 0;
    const failed: Array<{ code?: number; message: string }> = [];
    for (const s of subs) {
      try {
        await webpush.sendNotification(s.sub, payload);
        sent++;
      } catch (err: unknown) {
        const e = err as { statusCode?: number; message?: string; body?: string };
        const code = e?.statusCode;
        failed.push({ code, message: String(e?.body || e?.message || err) });
        if (code === 404 || code === 410) {
          await db.from('push_subs').delete().eq('endpoint', s.endpoint);
        } else {
          console.error('Chat push failed:', code, e?.body || e?.message);
        }
      }
    }

    return reply({ sent, found: subs.length, failed });
  } catch (e) {
    console.error('send-chat-push error:', e);
    return reply({ sent: 0, error: 'Push failed' });
  }
});
