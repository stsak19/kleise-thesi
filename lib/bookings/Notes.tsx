import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { C, Icon, alpha } from '../ui';
import { DragSheet } from '../DragSheet';
import { type BookingsData } from './data';

/* Ειδοποιήσεις στις Κρατήσεις (εκδοχή Β, επιλογή Στάθη 2026-12-01): καμπανάκι πάνω δεξιά με τον αριθμό των αδιάβαστων·
   ανοίγει φύλλο με τη λίστα (υπενθύμιση 022, ακύρωση από το κατάστημα, θέση από αναμονή, πακέτα, μηνύματα καταστημάτων)
   και τότε γίνονται διαβασμένες. Μια αδιάβαστη ακύρωση από το κατάστημα φαίνεται και πάνω από τα ραντεβού (CancelAlert),
   για να μην πάει ο πελάτης άδικα. */
const when = (ts: string) => {
  const d = new Date(ts), now = new Date();
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (d.toDateString() === now.toDateString()) return `σήμερα ${hm}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `χθες ${hm}`;
  return `${d.getDate()}/${d.getMonth() + 1}`;
};
const isCancel = (n: any) => /ακυρώθηκε|αφαιρείται/i.test(`${n.title} ${n.body}`);

function Line({ n, D, last, onGo }: { n: any; D: BookingsData; last: boolean; onGo?: () => void }) {
  // Το κατάστημα της ειδοποίησης: ο τίτλος ξεκινά με το όνομά του («Όνομα · θέμα»).
  const b = Object.values(D.biz).find((x) => String(n.title ?? '').startsWith(x.name));
  return (
    <Pressable onPress={b ? () => { onGo?.(); D.open({ business_id: b.id }); } : undefined} disabled={!b} accessibilityRole={b ? 'button' : undefined}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 10, paddingVertical: 12, opacity: pressed ? 0.7 : 1, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line })}>
      <View style={{ width: 8, height: 8, borderRadius: 4, marginTop: 6, backgroundColor: n.read ? 'transparent' : C.bad }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: C.text, fontWeight: '800', fontSize: 14.5 }}>{n.title}</Text>
        {!!n.body && <Text style={{ color: C.mute, fontSize: 13.5, lineHeight: 19 }}>{n.body}</Text>}
        <Text style={{ color: C.mute, fontSize: 12 }}>{when(n.created_at)}</Text>
      </View>
    </Pressable>
  );
}

/* Το καμπανάκι, δίπλα στις καρτέλες Κρατήσεις | Πακέτα. */
export function NotesBell({ D }: { D: BookingsData }) {
  const [open, setOpen] = useState(false);
  // Ό,τι φαινόταν αδιάβαστο τη στιγμή που άνοιξε, κρατά την τελεία μέσα στο φύλλο.
  const [shown, setShown] = useState<any[]>([]);
  const unread = D.notes.filter((n: any) => !n.read).length;
  const show = () => { setShown(D.notes); setOpen(true); D.markRead(); };
  return (
    <>
      <Pressable onPress={show} accessibilityRole="button" accessibilityLabel={unread ? `Ειδοποιήσεις, ${unread} νέες` : 'Ειδοποιήσεις'} hitSlop={6}
        style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
        <Icon name="bell" size={19} color={C.text} />
        {unread > 0 && (
          <View style={{ position: 'absolute', top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center',
            backgroundColor: '#ff3b30', borderWidth: 2, borderColor: C.bg }}>
            <Text style={{ color: '#ffffff', fontWeight: '800', fontSize: 11 }}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        )}
      </Pressable>
      {open && (
        <DragSheet title="Ειδοποιήσεις" onClose={() => setOpen(false)}>
          <View style={{ paddingHorizontal: 20, paddingBottom: 24 }}>
            {shown.length === 0
              ? <Text style={{ color: C.mute, fontSize: 15, textAlign: 'center', paddingVertical: 40 }}>Καμία ειδοποίηση ακόμα.</Text>
              : shown.map((n, i) => <Line key={n.id ?? i} n={n} D={D} last={i === shown.length - 1} onGo={() => setOpen(false)} />)}
          </View>
        </DragSheet>
      )}
    </>
  );
}

/* Αδιάβαστη ακύρωση από το κατάστημα: κόκκινο πλαίσιο πάνω από τα ραντεβού μέχρι να ανοίξει το καμπανάκι. */
export function CancelAlert({ D }: { D: BookingsData }) {
  const list = D.notes.filter((n: any) => !n.read && isCancel(n));
  if (!list.length) return null;
  return (
    <View style={{ borderRadius: 18, borderWidth: 1, paddingHorizontal: 14, borderColor: alpha(C.bad, 0.3), backgroundColor: alpha(C.bad, 0.06) }}>
      {list.map((n, i) => <Line key={n.id ?? i} n={n} D={D} last={i === list.length - 1} />)}
    </View>
  );
}
