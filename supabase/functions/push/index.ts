// push: στέλνει μια ειδοποίηση (γραμμή του notifications) ως Web Push σε όλες τις συσκευές του χρήστη (migration 029).
// Την καλεί η βάση (trigger notifications_push, pg_net) με { id }. Επικόλληση στο Supabase → Edge Functions →
// νέα function «push», με ΚΛΕΙΣΤΟ το «Verify JWT» (η βάση δεν στέλνει κλειδί). Δεν εμπιστεύεται το σώμα: διαβάζει την
// ειδοποίηση με το service key και τη στέλνει μόνο μία φορά (pushed_at) και μόνο αν είναι των τελευταίων 10 λεπτών.
// Secrets (Edge Functions → Secrets): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (π.χ. mailto:…).
// Τα SUPABASE_URL και SUPABASE_SERVICE_ROLE_KEY τα δίνει μόνη της η Supabase.

import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import webpush from 'npm:web-push@3.6.7';

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const { id } = await req.json().catch(() => ({}));
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return json({ ok: false }, 400);

  const pub = Deno.env.get('VAPID_PUBLIC_KEY'), priv = Deno.env.get('VAPID_PRIVATE_KEY');
  if (!pub || !priv) return json({ ok: false, error: 'Λείπουν τα VAPID secrets' }, 500);
  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') || 'mailto:support@spoton.app', pub, priv);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // «Κλείδωμα»: μόνο μία κλήση περνά για κάθε ειδοποίηση.
  const since = new Date(Date.now() - 10 * 60000).toISOString();
  const { data: n } = await db.from('notifications').update({ pushed_at: new Date().toISOString() })
    .eq('id', id).is('pushed_at', null).gte('created_at', since).select('id,user_id,title,body').maybeSingle();
  if (!n) return json({ ok: true, skipped: true });

  const { data: subs } = await db.from('push_subs').select('id,endpoint,p256dh,auth').eq('user_id', n.user_id);
  const payload = JSON.stringify({ title: n.title || 'SpotOn', body: n.body || '', tag: n.id, url: 'bookings' });
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subs').delete().eq('id', s.id); // η συσκευή τις έκλεισε ή άλλαξε
    }
  }));
  return json({ ok: true, sent });
});
