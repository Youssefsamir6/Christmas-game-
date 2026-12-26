// Gives every scout today's task, then sends the notification.
import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
const e = process.env;
const db = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
webpush.setVapidDetails(e.VAPID_SUBJECT, e.VAPID_PUBLIC_KEY, e.VAPID_PRIVATE_KEY);
const check = ({ data, error }) => { if (error) throw error; return data; };

const ids = check(await db.rpc('assign_daily'));
// Scouts who opened the app before this ran already have a task; remind them too if unanswered.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
const waiting = check(await db.from('runs').select('uid').eq('day', today).eq('status', 'offered')).map((r) => r.uid);
const subs = waiting.length ? check(await db.from('push_subs').select('*').in('uid', waiting)) : [];
let sent = 0;
for (const s of subs) {
  try {
    await webpush.sendNotification(s.sub, JSON.stringify({ title: '🎄 Aurel Quest', body: 'مهمة النهارده وصلت! · Your task for today is here!' }));
    sent++;
  } catch (err) {
    if ([404, 410].includes(err.statusCode)) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
    else console.error('Push failed:', err.statusCode);
  }
}
console.log(`New tasks: ${ids.length}. Notifications sent: ${sent}.`);
