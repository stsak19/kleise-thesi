import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { rpc, sb } from './supabase';
import { base, isIos, standalone } from './pwa';

/* Ειδοποιήσεις push στην ιστοσελίδα (Web Push, migration 029, επιλογή Στάθη 2026-12-01).
   Ρυθμίσεις → Ειδοποιήσεις → «Στη συσκευή»: γράφει τον service worker (public/sw.js), ζητά άδεια από τον browser
   και αποθηκεύει τη συσκευή (save_push_sub). Από εκεί, ό,τι μπαίνει στο καμπανάκι έρχεται και ως ειδοποίηση,
   με την εφαρμογή κλειστή (Edge Function «push»). Στο iPhone δουλεύει μόνο αν η ιστοσελίδα είναι στην οθόνη Αφετηρίας.
   Τα κλειδιά VAPID τα φτιάχνει μόνη της η function την πρώτη φορά (030)· το ιδιωτικό δεν φεύγει ποτέ από τη Supabase. */
/* Το δημόσιο κλειδί VAPID: από τη βάση (030)· αν δεν υπάρχει ακόμα, η function «push» το φτιάχνει. */
async function publicKey(): Promise<string> {
  const k = await rpc<string | null>('push_public_key').catch(() => null);
  if (k) return k;
  const r = await sb.functions.invoke('push', { body: { init: true } });
  if (!r.data?.publicKey) throw new Error('push keys');
  return r.data.publicKey;
}
const WEB = Platform.OS === 'web' && typeof window !== 'undefined';
export type PushState = 'unsupported' | 'install' | 'denied' | 'off' | 'on';

const keyBytes = (k: string) => {
  const s = atob((k + '='.repeat((4 - (k.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
const supported = () => WEB && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const reg = () => navigator.serviceWorker.register(`${base()}/sw.js`, { scope: `${base()}/` });
const save = (s: PushSubscription) => {
  const j: any = s.toJSON();
  return rpc('save_push_sub', { p_endpoint: s.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
};

async function current(): Promise<PushSubscription | null> {
  if (!supported()) return null;
  const r = await navigator.serviceWorker.getRegistration(`${base()}/`);
  return (await r?.pushManager.getSubscription()) ?? null;
}

export function usePush() {
  const [state, setState] = useState<PushState>('unsupported');
  const check = useCallback(async () => {
    if (!supported()) return setState(isIos() && !standalone() ? 'install' : 'unsupported');
    if (Notification.permission === 'denied') return setState('denied');
    const s = await current().catch(() => null);
    setState(s && Notification.permission === 'granted' ? 'on' : 'off');
  }, []);
  useEffect(() => { check(); }, [check]);

  const enable = async (): Promise<string | null> => {
    try {
      const r = await reg();
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { check(); return perm === 'denied' ? 'denied' : 'dismissed'; }
      await navigator.serviceWorker.ready;
      const s = (await r.pushManager.getSubscription()) ?? await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(await publicKey()) });
      await save(s);
      setState('on');
      return null;
    } catch (e: any) { check(); return e?.message ?? 'error'; }
  };
  const disable = async () => {
    const s = await current().catch(() => null);
    if (s) { await sb.from('push_subs').delete().eq('endpoint', s.endpoint); await s.unsubscribe().catch(() => {}); }
    setState('off');
  };
  return { state, enable, disable };
}

/* Στο άνοιγμα, με σύνδεση: αν η συσκευή έχει ήδη push, ξαναγράφεται στον τωρινό λογαριασμό (αλλαγή χρήστη, νέα κλειδιά). */
export async function resyncPush() {
  if (!supported() || Notification.permission !== 'granted') return;
  const s = await current().catch(() => null);
  if (s) save(s).catch(() => {});
}
