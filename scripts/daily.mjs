// Triggers the daily random task & push notifications via the Supabase Edge Function.
// Only needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in GitHub Secrets.
// (VAPID keys stay safely inside Supabase Edge Function Secrets.)
const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
if (!url || !key) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY secret in GitHub Actions.');
}

const res = await fetch(`${url}/functions/v1/send-chat-push`, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${key}`,
    'apikey': key,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ action: 'daily' }),
});

const text = await res.text();
if (!res.ok) {
  throw new Error(`Edge function failed (${res.status}): ${text}`);
}
console.log('Daily result:', text);
