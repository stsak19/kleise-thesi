import { openPrivacy } from '../privacy';
import { PassInput, PassRules, passProblem } from '../password';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { say } from '../alert';
import { replayIntro } from '../Intro';
import { setPref, usePrefs } from '../prefs';
import { sb } from '../supabase';
import { DARK, LIGHT, type Mode, type Theme, getMode, setMode } from '../theme';
import { Btn, C, Group, Icon, Input, Row, Section, SwitchRow, alpha, shadow } from '../ui';
import { signOut, usePerson } from './data';
import { useDeletion } from '../account/deletion';
import { useIsAdmin } from '../admin/data';
import { AmountPick } from '../TimePick';
import { useInstall } from '../pwa';
import { usePush } from '../push';
import { LangPicker } from '../i18n/LangPicker';

/* Μικρογραφία οθόνης στα χρώματα μιας παλέτας (για την επιλογή εμφάνισης). */
function Mini({ P }: { P: Theme }) {
  return (
    <View style={{ flex: 1, backgroundColor: P.bg, padding: 7, gap: 5 }}>
      <View style={{ width: '60%', height: 6, borderRadius: 3, backgroundColor: P.text }} />
      <View style={{ backgroundColor: P.card, borderRadius: 6, padding: 5, gap: 4 }}>
        <View style={{ width: '80%', height: 4, borderRadius: 2, backgroundColor: P.mute }} />
        <View style={{ width: '50%', height: 4, borderRadius: 2, backgroundColor: P.mute, opacity: 0.6 }} />
      </View>
      <View style={{ height: 10, borderRadius: 4, backgroundColor: P.btn }} />
    </View>
  );
}

const MODES: { key: Mode; label: string; P: Theme[] }[] = [
  { key: 'light', label: 'Ανοιχτή', P: [LIGHT] },
  { key: 'dark', label: 'Σκούρα', P: [DARK] },
  { key: 'auto', label: 'Αυτόματα', P: [LIGHT, DARK] },
];

/* Επιλογή εμφάνισης: τρεις κάρτες με μικρογραφία. */
export function AppearancePicker() {
  const [m, setM] = useState<Mode>(getMode());
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {MODES.map((o) => {
        const on = o.key === m;
        return (
          <Pressable key={o.key} onPress={() => { setM(o.key); setMode(o.key); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={({ pressed }) => [{ flex: 1, gap: 8, alignItems: 'center', opacity: pressed ? 0.85 : 1 }]}>
            <View style={[{ width: '100%', height: 92, borderRadius: 14, overflow: 'hidden', flexDirection: 'row', borderWidth: 2,
              borderColor: on ? C.accent : alpha(C.text, 0.1) }, on && { boxShadow: `0px 0px 0px 4px ${alpha(C.accent, 0.15)}` }]}>
              {o.P.map((P, i) => <Mini key={i} P={P} />)}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: on ? C.tint : C.mute, alignItems: 'center', justifyContent: 'center' }}>
                {on && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.tint }} />}
              </View>
              <Text style={{ color: C.text, fontWeight: on ? '800' : '600', fontSize: 14 }}>{o.label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
export const modeLabel = () => MODES.find((o) => o.key === getMode())?.label ?? '';

/* Φόρμα νέου κωδικού (κοινή για το κινητό και το προφίλ στον υπολογιστή). */
export function PasswordForm({ onDone }: { onDone?: () => void }) {
  const [a, setA] = useState(''); const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const go = async () => {
    const bad = passProblem(a, b); if (bad) return say(bad);
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password: a });
    setBusy(false);
    if (error) return say('Δεν άλλαξε ο κωδικός', error.message);
    setA(''); setB(''); onDone?.(); say('Ο κωδικός άλλαξε');
  };
  return (
    <View style={{ gap: 10 }}>
      <PassInput placeholder="Νέος κωδικός" autoComplete="new-password" show={show} onShow={setShow} value={a} onChangeText={setA} />
      <PassInput placeholder="Ξανά ο νέος κωδικός" autoComplete="new-password" show={show} onShow={setShow} value={b} onChangeText={setB} />
      <PassRules value={a} again={b} />
      <Btn size="sm" title={busy ? 'Μια στιγμή…' : 'Αλλαγή κωδικού'} onPress={go} disabled={busy || !a} />
    </View>
  );
}

/* Αλλαγή κωδικού: κουμπί που ανοίγει τη φόρμα μέσα στη λίστα. */
export function Password({ last }: { last?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Row icon="lock" title="Κωδικός" sub="Άλλαξε τον κωδικό σύνδεσης" onPress={() => setOpen(!open)} last={last && !open}
        right={<Btn size="sm" kind={open ? 'ghost' : undefined} title={open ? 'Άκυρο' : 'Αλλαγή κωδικού'} onPress={() => setOpen(!open)} />} />
      {open && (
        <View style={[{ padding: 14, paddingTop: 4 }, !last && { borderBottomWidth: 1, borderBottomColor: C.line }]}>
          <PasswordForm onDone={() => setOpen(false)} />
        </View>
      )}
    </>
  );
}

const REMIND = [60, 180, 1440];

/* Η υπενθύμιση ραντεβού στέλνεται από τη βάση (022_booking_reminders.sql), άρα η επιλογή γράφεται και στο προφίλ
   (profiles.remind_min, null = όχι) και διαβάζεται από εκεί όταν ανοίγουν οι Ρυθμίσεις. Χωρίς το 022 απλώς δεν γράφεται. */
function useRemindSync() {
  const uid = usePerson().uid;
  useEffect(() => {
    if (!uid) return;
    sb.from('profiles').select('remind_min').eq('id', uid).maybeSingle().then(({ data, error }) => {
      if (error || !data) return;
      const m = (data as any).remind_min as number | null;
      if (m == null) setPref('nRemind', false); else { setPref('nRemind', true); setPref('nRemindMin', m); }
    });
  }, [uid]);
  return (on: boolean, min: number) => {
    if (on) setPref('nRemindMin', min); setPref('nRemind', on);
    if (uid) sb.from('profiles').update({ remind_min: on ? Math.min(10080, Math.max(15, min)) : null }).eq('id', uid).then(() => {});
  };
}

/* «Μηνύματα καταστημάτων» (026_shop_messages_optout.sql): γράφεται στο profiles.shop_msgs και η βάση (owner_notify)
   δεν στέλνει μηνύματα καταστημάτων σε όποιον το έχει κλειστό. Χωρίς το 026 απλώς δεν γράφεται. */
function useShopMsgsSync() {
  const uid = usePerson().uid;
  useEffect(() => {
    if (!uid) return;
    sb.from('profiles').select('shop_msgs').eq('id', uid).maybeSingle().then(({ data, error }) => {
      if (error || !data || (data as any).shop_msgs == null) return;
      setPref('nPromos', !!(data as any).shop_msgs);
    });
  }, [uid]);
  return (on: boolean) => {
    setPref('nPromos', on);
    if (uid) sb.from('profiles').update({ shop_msgs: on }).eq('id', uid).then(() => {});
  };
}

/* Ειδοποιήσεις (έλεγχος 2026-12-01): μόνο όσα δουλεύουν πραγματικά. Push δεν υπάρχει ακόμα, οπότε οι ειδοποιήσεις
   φαίνονται μέσα στην εφαρμογή (Κρατήσεις). Οι αυτόματες (ακύρωση από το κατάστημα, θέση από αναμονή, πακέτα) έρχονται πάντα. */
export function NotifyPrefs({ bare }: { bare?: boolean } = {}) {
  const p = usePrefs();
  const remind = useRemindSync();
  const shopMsgs = useShopMsgsSync();
  const push = usePush();
  const toggle = async (v: boolean) => {
    if (!v) return push.disable();
    const err = await push.enable();
    if (err === 'denied') say('Οι ειδοποιήσεις είναι μπλοκαρισμένες', 'Άνοιξέ τες από τις ρυθμίσεις του browser για αυτή τη σελίδα και ξαναδοκίμασε.');
    else if (err && err !== 'dismissed') say('Δεν άνοιξαν οι ειδοποιήσεις', 'Δοκίμασε ξανά σε λίγο.');
  };
  return (
    <>
      {!bare && <Section title="Ειδοποιήσεις" sub="Τις βρίσκεις στις Κρατήσεις σου." />}
      {push.state !== 'unsupported' && (
        <Group>
          {push.state === 'install'
            ? <Row icon="bell" title="Στη συσκευή" sub="Στο iPhone: Κοινοποίηση → «Στην οθόνη Αφετηρίας», άνοιξε την εφαρμογή από εκεί και γύρνα εδώ." last />
            : <SwitchRow label="Στη συσκευή" sub={push.state === 'denied' ? 'Μπλοκαρισμένες στον browser. Άνοιξέ τες από τις ρυθμίσεις του για αυτή τη σελίδα.' : 'Έρχονται και με την εφαρμογή κλειστή'}
                value={push.state === 'on'} onChange={toggle} last />}
        </Group>
      )}
      <Group>
        <SwitchRow label="Υπενθύμιση ραντεβού" sub="Στις Κρατήσεις σου, πριν από κάθε ραντεβού (προεπιλογή: την προηγούμενη μέρα)" value={p.nRemind} onChange={(v) => remind(v, p.nRemindMin)} last={!p.nRemind} />
        {p.nRemind && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <AmountPick bare options={REMIND} value={p.nRemindMin} onPick={(v) => remind(true, v)} max={7 * 1440}
              sheetTitle="Υπενθύμιση" sheetSub="Πόση ώρα πριν από το ραντεβού;" />
          </View>
        )}
        <SwitchRow label="Μηνύματα καταστημάτων" sub="Ανακοινώσεις και προσφορές, μόνο από καταστήματα όπου έχεις κλείσει" value={p.nPromos} onChange={shopMsgs} last />
      </Group>
      <Text style={{ color: C.mute, fontSize: 13, lineHeight: 18, paddingHorizontal: 4 }}>Ακυρώσεις από το κατάστημα, θέση από αναμονή και ό,τι αφορά τα πακέτα σου έρχονται πάντα.</Text>
    </>
  );
}

/* «Διαγραφή λογαριασμού»: αν υπάρχει αίτηση, δείχνει πότε σβήνεται. */
export function DeleteRow() {
  const { deleteOn } = useDeletion(usePerson().uid);
  return <Row icon="close" title="Διαγραφή λογαριασμού" sub={deleteOn ? `Αίτηση σε εξέλιξη · διαγράφεται ${deleteOn}` : 'Με αίτηση, και ακύρωση ως 7 μέρες'} danger onPress={() => router.push('/delete-account')} last />;
}

/* Μόνο για τον super admin της πλατφόρμας (platform_admins στη βάση): είσοδος στον πίνακα /admin. */
export function AdminRow({ line }: { line?: (go: () => void) => React.ReactNode }) {
  const ok = useIsAdmin(usePerson().uid);
  if (!ok) return null;
  const go = () => router.push('/admin' as any);
  return <>{line ? line(go) : <Row icon="lock" title="Super admin" sub="Διαχείριση όλης της πλατφόρμας" onPress={go} />}</>;
}

/* Κάτω από την Αποσύνδεση, απλό κείμενο χωρίς πλαίσιο: Πολιτική απορρήτου (σύνδεσμος) και έκδοση της εφαρμογής. */
export const AppVersion = () => (
  <View style={{ alignItems: 'center', gap: 6, marginTop: 14 }}>
    <Pressable onPress={openPrivacy} accessibilityRole="link" hitSlop={8}>
      <Text style={{ color: C.mute, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' }}>Πολιτική απορρήτου</Text>
    </Pressable>
    <Text style={{ color: C.mute, fontSize: 13 }}>Έκδοση {Constants.expoConfig?.version ?? '—'}</Text>
  </View>
);

/* Ο λογαριασμός (κωδικός, διαγραφή, super admin): μόνο μέσα στα «Τα στοιχεία μου», όχι στις Ρυθμίσεις. */
export function AccountRows() {
  return <>
    <Section title="Λογαριασμός" />
    <Group>
      <AdminRow />
      <Password />
      <DeleteRow />
    </Group>
  </>;
}

/* Ιστοσελίδα: «Εγκατάσταση» ως εφαρμογή (lib/pwa.ts). Chrome/Edge/Android: το παράθυρο του browser.
   iPhone/iPad (Safari): οδηγία, γιατί η Apple δεν έχει κουμπί. Αν ανοίχτηκε ήδη ως εφαρμογή, δεν φαίνεται. */
export function InstallRow() {
  const pwa = useInstall();
  if (!pwa.web || pwa.installed || (!pwa.can && !pwa.ios)) return null;
  const go = () => (pwa.can ? pwa.install()
    : say('Βάλε το SpotOn στην οθόνη σου', 'Στο Safari πάτα το κουμπί Κοινοποίηση (το τετράγωνο με το βελάκι) και μετά «Προσθήκη στην οθόνη Αφετηρίας».'));
  return <>
    <Section title="Εφαρμογή" />
    <Group>
      <Row icon="home" title="Εγκατάσταση στη συσκευή" sub="Εικονίδιο στην αρχική οθόνη, ανοίγει σαν εφαρμογή" onPress={go} last />
    </Group>
  </>;
}

/* Όλες οι ρυθμίσεις της εφαρμογής. Η εμφάνιση εφαρμόζεται αμέσως σε όλη την εφαρμογή. */
export function SettingsBody({ onEdit }: { onEdit?: () => void }) {
  const prefs = usePrefs();
  return (
    <>
      <Section title="Εμφάνιση" sub="Η «Αυτόματα» ακολουθεί τη ρύθμιση του κινητού." />
      <View style={[{ backgroundColor: C.card, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: C.line }, shadow(1)]}>
        <AppearancePicker />
      </View>
      <Group>
        <SwitchRow label="Λιγότερη κίνηση" sub="Σταματά τα κινούμενα εφέ στις οθόνες" value={prefs.reduceMotion} onChange={(v) => setPref('reduceMotion', v)} last />
      </Group>

      <Section title="Γλώσσα" sub="Language" />
      <LangPicker />

      <NotifyPrefs />

      <InstallRow />

      <Section title="Βοήθεια" />
      <Group>
        <Row icon="eye" title="Δες ξανά την ξενάγηση" sub="Τα 4 βήματα της πρώτης φοράς" onPress={replayIntro} last />
      </Group>

      <View style={{ marginTop: 10 }}>
        <Group><Row title="Αποσύνδεση" danger last onPress={signOut} right={<View />} /></Group>
        <AppVersion />
      </View>
    </>
  );
}
