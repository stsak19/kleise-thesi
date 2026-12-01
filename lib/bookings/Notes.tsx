import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { C, alpha } from '../ui';
import { type BookingsData } from './data';

/* Ειδοποιήσεις πάνω στις Κρατήσεις (εκδοχή Α, έλεγχος 2026-12-01): υπενθύμιση ραντεβού (022), ακύρωση από το κατάστημα,
   θέση από αναμονή, πακέτα και μηνύματα καταστημάτων. Οι 3 πιο πρόσφατες, και «Όλες» ανοίγει τις υπόλοιπες.
   Τελεία = δεν την είχες δει (οι Κρατήσεις τις σημειώνουν διαβασμένες μόλις ανοίξουν, lib/bookings/data).
   Ακύρωση από το κατάστημα: κόκκινο πλαίσιο, για να μην πάει ο πελάτης άδικα. */
const SHOW = 3;
const DAYS = 14; // πιο παλιές δεν δείχνονται

const when = (ts: string) => {
  const d = new Date(ts), now = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === now.toDateString()) return `σήμερα ${hm}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `χθες ${hm}`;
  return `${d.getDate()}/${d.getMonth() + 1}`;
};
const isCancel = (n: any) => /ακυρώθηκε|ακύρωσε|αφαιρείται/i.test(`${n.title} ${n.body}`);

export function Notes({ D }: { D: BookingsData }) {
  const [all, setAll] = useState(false);
  const since = Date.now() - DAYS * 864e5;
  const list = D.notes.filter((n: any) => new Date(n.created_at).getTime() >= since);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, SHOW);
  const bad = shown.filter(isCancel), rest = shown.filter((n: any) => !isCancel(n));
  // Το κατάστημα της ειδοποίησης: ο τίτλος ξεκινά με το όνομά του («Όνομα · θέμα»).
  const bizOf = (n: any) => Object.values(D.biz).find((b) => String(n.title ?? '').startsWith(b.name));

  const Line = ({ n, last }: { n: any; last: boolean }) => {
    const b = bizOf(n);
    return (
      <Pressable onPress={b ? () => D.open({ business_id: b.id }) : undefined} disabled={!b} accessibilityRole={b ? 'button' : undefined}
        style={({ pressed }) => ({ flexDirection: 'row', gap: 10, paddingVertical: 11, opacity: pressed ? 0.7 : 1, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line })}>
        <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: n.read ? 'transparent' : C.bad }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontWeight: '800', fontSize: 14.5 }} numberOfLines={1}>{n.title}</Text>
          {!!n.body && <Text style={{ color: C.mute, fontSize: 13.5, lineHeight: 19 }} numberOfLines={all ? undefined : 2}>{n.body}</Text>}
          <Text style={{ color: C.mute, fontSize: 12 }}>{when(n.created_at)}</Text>
        </View>
      </Pressable>
    );
  };
  const box = (items: any[], red: boolean, foot?: React.ReactNode) => (
    <View style={{ borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, borderColor: red ? alpha(C.bad, 0.3) : C.line, backgroundColor: red ? alpha(C.bad, 0.06) : C.bg }}>
      {items.map((n, i) => <Line key={n.id ?? i} n={n} last={i === items.length - 1 && !foot} />)}
      {foot}
    </View>
  );
  const more = list.length > SHOW && (
    <Pressable onPress={() => setAll(!all)} hitSlop={6} accessibilityRole="button" style={({ pressed }) => ({ paddingVertical: 10, alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text style={{ color: C.mute, fontWeight: '800', fontSize: 13 }}>{all ? 'Λιγότερες' : `Όλες οι ειδοποιήσεις (${list.length}) ›`}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: C.mute, fontWeight: '800', fontSize: 12.5, letterSpacing: 0.5 }}>ΕΙΔΟΠΟΙΗΣΕΙΣ</Text>
      {bad.length > 0 && box(bad, true, !rest.length ? more || undefined : undefined)}
      {rest.length > 0 && box(rest, false, more || undefined)}
    </View>
  );
}
