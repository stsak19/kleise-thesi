import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { say } from '../alert';
import { rpc, sb } from '../supabase';
import { DragSheet } from '../DragSheet';
import { TimeBtn } from '../TimePick';
import { Btn, C, Input, alpha, iso, price, s } from '../ui';
import { fmtDayLong, nowHHMM } from './day';

/* Νέο ραντεβού από την επιχείρηση (εκδοχή Γ, επιλογή Στάθη 2026-12-01, βάση 027).
   Για πελάτη που πήρε τηλέφωνο ή ήρθε από την πόρτα: όνομα, τηλέφωνο, υπηρεσία, ώρα. Δεν χρειάζεται λογαριασμός.
   Και «Κλειστή ώρα»: η επιχείρηση κλείνει ένα διάστημα (π.χ. γιατρός) και δεν το βλέπουν οι πελάτες.
   Ανοίγει από το «＋ Ραντεβού» στο Πρόγραμμα ή πατώντας μια ελεύθερη ώρα. */

const hm = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const tt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/* Υπηρεσίες και ωράριο του καταστήματος (για τα κενά της ημέρας και το φύλλο). */
export function useBizSetup(biz: any) {
  const [services, setServices] = useState<any[]>([]);
  const [hours, setHours] = useState<any[]>([]);
  useEffect(() => {
    if (!biz) return;
    sb.from('services').select('*').eq('business_id', biz.id).eq('active', true).order('created_at')
      .then(({ data }) => setServices(data ?? []));
    sb.from('opening_hours').select('*').eq('business_id', biz.id).is('service_id', null)
      .then(({ data }) => setHours(data ?? []));
  }, [biz?.id]);
  const classes = services.length > 0 && services.every((x) => (x.capacity ?? 1) > 1);
  return { services, hours, classes };
}

/* Τα ελεύθερα διαστήματα της ημέρας μέσα στο ωράριο (ανά 30'), για τις γραμμές «Ελεύθερο ＋».
   Με ομάδα, μια ώρα είναι ελεύθερη όσο δεν έχουν πιαστεί όλα τα άτομα. */
export type Gap = { key: string; time: string; to: string; gap: true };
export function freeGaps(date: string, hours: any[], day: any[], staffCount: number, closed?: boolean): Gap[] {
  const today = iso(new Date());
  if (closed || date < today) return [];
  const wd = new Date(date + 'T00:00').getDay();
  const now = date === today ? hm(nowHHMM()) : -1;
  const live = day.filter((b) => b.status !== 'cancelled');
  const free: number[] = [];
  hours.filter((h) => h.weekday === wd).forEach((h) => {
    for (let t = hm(h.opens); t + 30 <= hm(h.closes); t += 30) {
      if (t < now) continue;
      let n = 0, all = false;
      live.forEach((b) => {
        const a = hm(b.time), z = a + (b.duration_min ?? 30);
        if (a < t + 30 && t < z) { if (b.kind === 'block' && !b.staff_id) all = true; else n++; }
      });
      if (!all && n < Math.max(1, staffCount)) free.push(t);
    }
  });
  const out: Gap[] = [];
  [...new Set(free)].sort((a, z) => a - z).forEach((t) => {
    const last = out[out.length - 1];
    if (last && hm(last.to) === t) last.to = tt(t + 30);
    else out.push({ key: 'gap|' + t, time: tt(t), to: tt(t + 30), gap: true });
  });
  return out;
}

/* Η γραμμή «Ελεύθερο» στη λίστα της ημέρας. */
export function GapRow({ g, onAdd, flat }: { g: Gap; onAdd: (t: string) => void; flat?: boolean }) {
  return (
    <Pressable onPress={() => onAdd(g.time)} accessibilityRole="button" accessibilityLabel={`Νέο ραντεβού στις ${g.time}`}
      style={({ pressed, hovered }: any) => [s.row, { gap: 12, paddingVertical: flat ? 10 : 12, paddingHorizontal: flat ? 18 : 14,
        backgroundColor: pressed || hovered ? alpha(C.ok, 0.06) : 'transparent' },
        !flat && { borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line }]}>
      <Text style={{ color: C.mute, fontWeight: '700', fontSize: 15, width: flat ? 52 : undefined }}>{g.time}</Text>
      <Text style={{ flex: 1, color: C.mute, fontSize: 14 }} numberOfLines={1}>Ελεύθερο ως τις {g.to}</Text>
      <Text style={{ color: C.text, fontWeight: '800', fontSize: 14 }}>＋ Ραντεβού</Text>
    </Pressable>
  );
}

/* Η γραμμή «Κλειστή ώρα» (κινητό και υπολογιστής). */
export function BlockRow({ b, onOpen, flat }: { b: any; onOpen: () => void; flat?: boolean }) {
  const to = tt(hm(b.time) + (b.duration_min ?? 60));
  return (
    <View style={[s.row, { gap: 12, paddingVertical: 12, paddingHorizontal: flat ? 18 : 14, backgroundColor: alpha(C.text, 0.04) },
      !flat && { borderRadius: 18 }]}>
      <Text style={{ color: C.text, fontWeight: '800', fontSize: 15, width: flat ? 52 : undefined }}>{b.time}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>⛔ Κλειστή ώρα</Text>
        <Text style={{ color: C.mute, fontSize: 13 }} numberOfLines={1}>{[`ως τις ${to}`, b.note, b.staff ? b.staff.split(' ')[0] : 'για όλους'].filter(Boolean).join(' · ')}</Text>
      </View>
      <Pressable onPress={onOpen} hitSlop={6} accessibilityRole="button"
        style={({ pressed }) => ({ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, opacity: pressed ? 0.7 : 1 })}>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 13 }}>Άνοιξε την ώρα</Text>
      </Pressable>
    </View>
  );
}

/* Το κουμπί «＋ Ραντεβού» δίπλα στον τίτλο της ημέρας. */
export function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={6}
      style={({ pressed, hovered }: any) => ({ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 999, backgroundColor: C.text, opacity: pressed || hovered ? 0.85 : 1 })}>
      <Text style={{ color: C.bg, fontWeight: '800', fontSize: 14 }}>＋ {label}</Text>
    </Pressable>
  );
}

const Label = ({ children }: { children: string }) =>
  <Text style={{ color: C.mute, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: 6 }}>{children}</Text>;

const Pick = ({ label, sub, on, onPress }: { label: string; sub?: string; on: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
    style={({ pressed }) => ({ paddingVertical: 8, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1.5,
      borderColor: on ? C.text : C.line, backgroundColor: on ? C.text : C.bg, opacity: pressed ? 0.8 : 1 })}>
    <Text style={{ color: on ? C.bg : C.text, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    {!!sub && <Text style={{ color: on ? alpha(C.bg, 0.7) : C.mute, fontSize: 12 }}>{sub}</Text>}
  </Pressable>
);

const BLOCK_MINS = [{ m: 30, l: "30'" }, { m: 60, l: '1 ώρα' }, { m: 120, l: '2 ώρες' }, { m: 240, l: '4 ώρες' }];

export function AddEntrySheet({ biz, date, time, staff, services, onClose, onSaved }:
  { biz: any; date: string; time?: string; staff: any[]; services: any[]; onClose: () => void; onSaved: () => void }) {
  const [mode, setMode] = useState<'guest' | 'block'>('guest');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [svc, setSvc] = useState<string | null>(services.length === 1 ? services[0].id : null);
  const [who, setWho] = useState<string | null>(null);
  const [at, setAt] = useState(time ?? '');
  const [mins, setMins] = useState(60);
  const [free, setFree] = useState<string[] | null>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const sv = services.find((x) => x.id === svc);
  const team = staff.filter((p) => !sv || !p.services?.length || p.services.includes(sv.id));

  useEffect(() => { rpc<any[]>('owner_clients', { p_business: biz.id }).then((x) => setClients(x ?? [])).catch(() => {}); }, [biz.id]);
  // Οι ελεύθερες ώρες της υπηρεσίας (και του ατόμου, αν διάλεξες).
  useEffect(() => {
    if (!sv) { setFree(null); return; }
    const args: any = { p_service: sv.id, p_date: date };
    if (who) args.p_staff = who;
    rpc<any[]>('day_availability', args).then((r) => {
      const list = (r ?? []).filter((x) => x.free > 0).map((x) => String(x.slot_time).slice(0, 5));
      setFree(list);
      if (!time && !at && list.length) setAt(list[0]);
    }).catch(() => setFree([]));
  }, [sv?.id, who, date]);

  const q = name.trim().toLowerCase();
  const hints = useMemo(() => (q.length < 2 ? [] : clients.filter((c) => (c.name || '').toLowerCase().includes(q) && c.name.toLowerCase() !== q).slice(0, 4)), [q, clients]);

  const save = async () => {
    if (mode === 'guest') {
      if (!name.trim()) return say('Γράψε το όνομα του πελάτη');
      if (!sv) return say('Διάλεξε υπηρεσία');
    }
    if (!at) return say('Διάλεξε ώρα');
    setBusy(true);
    const r = await rpc<any>('owner_add_entry', {
      p_business: biz.id, p_kind: mode, p_date: date, p_time: at, p_service: mode === 'guest' ? sv.id : null, p_staff: who,
      p_name: mode === 'guest' ? name.trim() : null, p_phone: mode === 'guest' ? phone.trim() : null, p_note: note.trim() || null,
      p_minutes: mode === 'block' ? mins : null,
    }).catch((e) => ({ ok: false, error: e?.message ?? 'Δεν έγινε' }));
    setBusy(false);
    if (!r?.ok) return say('Δεν έγινε', r?.error ?? '');
    onSaved(); onClose();
  };

  const title = mode === 'guest'
    ? (name.trim() && sv && at ? `Κλείσε ${at} · ${name.trim().split(' ')[0]}` : 'Κλείσε το ραντεβού')
    : (at ? `Κλείσε ${at} – ${tt(hm(at) + mins)}` : 'Κλείσε την ώρα');

  return (
    <DragSheet title={mode === 'guest' ? 'Νέο ραντεβού' : 'Κλειστή ώρα'} sub={fmtDayLong(date)} onClose={onClose}
      footer={<Btn title={busy ? '…' : title} onPress={save} disabled={busy} />}>
      <View style={{ paddingHorizontal: 20, gap: 10 }}>
        <View style={{ flexDirection: 'row', backgroundColor: C.soft, borderRadius: 12, padding: 3 }}>
          {(['guest', 'block'] as const).map((m) => (
            <Pressable key={m} onPress={() => { setMode(m); if (m === 'block' && !at) setAt(time ?? '12:00'); }} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}
              style={{ flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center', backgroundColor: mode === m ? C.bg : 'transparent' }}>
              <Text style={{ color: mode === m ? C.text : C.mute, fontWeight: '700', fontSize: 14 }}>{m === 'guest' ? 'Ραντεβού' : 'Κλειστή ώρα'}</Text>
            </Pressable>
          ))}
        </View>

        {mode === 'guest' ? <>
          <Label>Πελάτης</Label>
          <Input placeholder="Όνομα" value={name} onChangeText={setName} autoFocus={!time} />
          {hints.length > 0 && (
            <View style={[s.row, { flexWrap: 'wrap', gap: 6 }]}>
              {hints.map((c) => <Pick key={c.user_id} label={c.name} sub={c.phone ?? undefined} on={false} onPress={() => { setName(c.name); if (c.phone) setPhone(c.phone); }} />)}
            </View>
          )}
          <Input placeholder="Τηλέφωνο (προαιρετικό)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

          <Label>Υπηρεσία</Label>
          <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
            {services.map((x) => <Pick key={x.id} label={x.name} sub={[x.duration_min ? `${x.duration_min}'` : null, x.price_cents ? price(x.price_cents) : null].filter(Boolean).join(' · ')}
              on={svc === x.id} onPress={() => setSvc(x.id)} />)}
          </View>

          {team.length > 1 && <>
            <Label>Με ποιον</Label>
            <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
              <Pick label="Όποιος είναι ελεύθερος" on={!who} onPress={() => setWho(null)} />
              {team.map((p) => <Pick key={p.id} label={p.name.split(' ')[0]} on={who === p.id} onPress={() => setWho(p.id)} />)}
            </View>
          </>}

          <Label>Ώρα</Label>
          {!sv ? <Text style={{ color: C.mute, fontSize: 14 }}>Διάλεξε πρώτα υπηρεσία.</Text> : <>
            <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
              {(free ?? []).map((t) => <Pick key={t} label={t} on={at === t} onPress={() => setAt(t)} />)}
              {!!at && free && !free.includes(at) && <Pick label={at} on onPress={() => {}} />}
            </View>
            {free && free.length === 0 && <Text style={{ color: C.mute, fontSize: 14 }}>Καμία ελεύθερη ώρα στο ωράριο. Μπορείς να γράψεις άλλη ώρα.</Text>}
            <View style={[s.row, { gap: 10 }]}>
              <Text style={{ color: C.mute, fontSize: 14 }}>Άλλη ώρα:</Text>
              <TimeBtn small value={at || '10:00'} onChange={setAt} />
            </View>
          </>}

          <Label>Σημείωση</Label>
          <Input placeholder="Π.χ. θέλει κοντό από τα πλάγια" value={note} onChangeText={setNote} maxLength={200} />
          <Text style={{ color: C.mute, fontSize: 13, lineHeight: 18 }}>Η ώρα πιάνεται αμέσως και δεν τη βλέπει άλλος πελάτης. Ο πελάτης δεν παίρνει ειδοποίηση από την εφαρμογή.</Text>
        </> : <>
          <Label>Από</Label>
          <View style={[s.row, { gap: 10 }]}>
            <TimeBtn value={at || '12:00'} onChange={setAt} title="Από τι ώρα" />
            {!at && <Text style={{ color: C.mute, fontSize: 14 }}>Πάτα για να διαλέξεις</Text>}
          </View>
          <Label>Για πόσο</Label>
          <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
            {BLOCK_MINS.map((x) => <Pick key={x.m} label={x.l} on={mins === x.m} onPress={() => setMins(x.m)} />)}
          </View>
          {staff.length > 1 && <>
            <Label>Για ποιον</Label>
            <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
              <Pick label="Όλο το κατάστημα" on={!who} onPress={() => setWho(null)} />
              {staff.map((p) => <Pick key={p.id} label={p.name.split(' ')[0]} on={who === p.id} onPress={() => setWho(p.id)} />)}
            </View>
          </>}
          <Label>Σημείωση</Label>
          <Input placeholder="Π.χ. γιατρός" value={note} onChangeText={setNote} maxLength={200} />
          <Text style={{ color: C.mute, fontSize: 13, lineHeight: 18 }}>Οι πελάτες δεν θα βλέπουν ελεύθερη ώρα σε αυτό το διάστημα. Τη σημείωση τη βλέπεις μόνο εσύ.</Text>
        </>}
      </View>
    </DragSheet>
  );
}
