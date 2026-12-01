import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, Share, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '../Txt';
import { C, Icon, alpha } from '../ui';
import { sb } from '../supabase';
import { storeLink } from '../store/parts';
import { switchMode } from '../mode';

/* «Μοιράσου τη σελίδα σου» (έλεγχος 2026-12-01): στην αρχή η πλατφόρμα δεν έχει πελάτες, τους πρώτους τους φέρνει η επιχείρηση.
   Στο τέλος του οδηγού: ο σύνδεσμος (με το όνομα, slug) και τρία κουμπιά: Αντιγραφή (για το Instagram bio),
   Στείλ' το στους πελάτες σου (Viber/WhatsApp/Messenger από το μενού κοινοποίησης ή WhatsApp στον υπολογιστή), QR για τον πάγκο. */
export function ShareBox({ bizId, name }: { bizId: string; name: string }) {
  const router = useRouter();
  const [slug, setSlug] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    sb.from('businesses').select('slug').eq('id', bizId).maybeSingle().then(({ data }) => setSlug((data as any)?.slug ?? null));
  }, [bizId]);
  const url = storeLink(slug || bizId);
  const text = `Κλείσε ραντεβού στο ${name} online, όποτε σε βολεύει:`;

  const copy = async () => {
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    try { await nav?.clipboard?.writeText(url); } catch { return send(); }
    if (timer.current) clearTimeout(timer.current);
    setCopied(true); timer.current = setTimeout(() => setCopied(false), 1800);
  };
  const send = async () => {
    if (Platform.OS !== 'web') { Share.share({ title: name, message: `${text}\n${url}`, url }).catch(() => {}); return; }
    const nav: any = typeof navigator !== 'undefined' ? navigator : null;
    if (nav?.share) { try { await nav.share({ title: name, text, url }); return; } catch { return; } }
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`);
  };
  const qr = () => switchMode('biz', () => { router.replace('/page' as any); setTimeout(() => router.push('/owner/qr' as any), 30); });

  const Act = ({ icon, title, sub, onPress }: { icon: 'share' | 'check' | 'store' | 'send'; title: string; sub: string; onPress: () => void }) => (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed, hovered }: any) => ({ flex: 1, minWidth: 0, alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16,
        backgroundColor: pressed || hovered ? C.soft : C.bg, borderWidth: 1, borderColor: C.line })}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.soft }}>
        <Icon name={icon} size={17} color={C.text} />
      </View>
      <Text style={{ color: C.text, fontWeight: '800', fontSize: 13, textAlign: 'center' }} numberOfLines={1}>{title}</Text>
      <Text style={{ color: C.mute, fontSize: 11.5, textAlign: 'center' }} numberOfLines={2}>{sub}</Text>
    </Pressable>
  );

  return (
    <View style={{ gap: 10, borderRadius: 20, padding: 14, backgroundColor: alpha(C.ok, 0.07) }}>
      <View style={{ gap: 2 }}>
        <Text style={{ color: C.text, fontWeight: '800', fontSize: 16 }}>Φέρε τους πελάτες σου</Text>
        <Text style={{ color: C.mute, fontSize: 13.5, lineHeight: 19 }}>Στείλε τους τον σύνδεσμο. Από εκεί κλείνουν μόνοι τους, χωρίς τηλέφωνο.</Text>
      </View>
      <Text selectable style={{ color: C.text, fontWeight: '700', fontSize: 13, backgroundColor: C.bg, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12 }} numberOfLines={1}>{url}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Act icon={copied ? 'check' : 'share'} title={copied ? 'Αντιγράφηκε' : 'Αντιγραφή'} sub="Για το Instagram bio" onPress={copy} />
        <Act icon="send" title="Στείλ' το" sub="Viber, WhatsApp" onPress={send} />
        <Act icon="store" title="QR" sub="Για τον πάγκο" onPress={qr} />
      </View>
    </View>
  );
}
