import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { say } from '../alert';
import { rpc } from '../supabase';
import { DragSheet } from '../DragSheet';
import { DaysBar } from '../owner/day';
import { Btn, C, alpha, fmtLong, iso } from '../ui';
import { sayTooLate, tooLate } from './data';

/* «Αλλαγή ώρας» (έλεγχος 2026-12-01, βάση 028): η ίδια κράτηση πάει σε άλλη μέρα/ώρα, χωρίς ακύρωση και νέα κράτηση,
   άρα δεν χάνεται η παλιά ώρα αν δεν βρεις νέα και δεν πειράζεται το πακέτο. Ως το όριο ακύρωσης του καταστήματος.
   Το χρησιμοποιούν ο πελάτης (κάρτα κράτησης) και η επιχείρηση (Πρόγραμμα), με owner = true. */
export function MoveSheet({ b, biz, owner, onClose, onDone }:
  { b: { id: string; date: string; time: string; service_id: string; service?: string; business?: string }; biz: any; owner?: boolean; onClose: () => void; onDone: () => void }) {
  const today = iso(new Date());
  const [date, setDate] = useState(b.date >= today ? b.date : today);
  const [times, setTimes] = useState<string[] | null>(null);
  const [at, setAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTimes(null); setAt(null);
    rpc<any[]>('day_availability', { p_service: b.service_id, p_date: date })
      .then((r) => setTimes((r ?? []).filter((x) => x.free > 0).map((x) => String(x.slot_time).slice(0, 5)).filter((t) => !(date === b.date && t === b.time))))
      .catch(() => setTimes([]));
  }, [date]);

  const save = async () => {
    if (!at) return;
    setBusy(true);
    const r = await rpc<any>('reschedule_booking', { p_booking: b.id, p_date: date, p_time: at }).catch((e) => ({ ok: false, error: e?.message }));
    setBusy(false);
    if (r?.late) { onClose(); return sayTooLate(biz, true); }
    if (!r?.ok) return say('Δεν έγινε', r?.error ?? '');
    say('Η ώρα άλλαξε ✓', owner ? 'Ο πελάτης θα δει ειδοποίηση.' : `${fmtLong(date)} · ${at}`);
    onDone(); onClose();
  };

  return (
    <DragSheet title="Αλλαγή ώρας" sub={`${b.service ?? ''} · τώρα ${fmtLong(b.date)} ${b.time}`} onClose={onClose}
      footer={<Btn title={at ? `Άλλαξε σε ${fmtLong(date)} · ${at}` : 'Διάλεξε νέα ώρα'} disabled={!at || busy} onPress={save} />}>
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <DaysBar value={date} onChange={setDate} back={0} ahead={Math.max(1, biz?.max_days_ahead ?? 14)} />
        {times === null ? <Text style={{ color: C.mute, fontSize: 14, paddingVertical: 20, textAlign: 'center' }}>…</Text>
          : times.length === 0 ? <Text style={{ color: C.mute, fontSize: 14, paddingVertical: 20, textAlign: 'center' }}>Καμία ελεύθερη ώρα αυτή τη μέρα.</Text>
          : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {times.map((t) => {
                const on = at === t;
                return (
                  <Pressable key={t} onPress={() => setAt(t)} accessibilityRole="button" accessibilityState={{ selected: on }}
                    style={({ pressed }) => ({ minWidth: 74, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1.5,
                      borderColor: on ? C.text : C.line, backgroundColor: on ? C.text : pressed ? C.soft : C.bg })}>
                    <Text style={{ color: on ? C.bg : C.text, fontWeight: '800', fontSize: 15 }}>{t}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        {!owner && !!biz?.cancel_before_min && (
          <Text style={{ color: C.mute, fontSize: 13, lineHeight: 18 }}>Κρατάς την ίδια κράτηση· η παλιά ώρα ελευθερώνεται μόλις πατήσεις «Άλλαξε».</Text>
        )}
      </View>
    </DragSheet>
  );
}

/* Μικρό κουμπί «Αλλαγή» δίπλα στην «Ακύρωση». Αν πέρασε το όριο, λέει τι ισχύει αντί να ανοίξει το φύλλο. */
export function MoveBtn({ b, biz, onDone }: { b: any; biz: any; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable onPress={() => (tooLate(b, biz) ? sayTooLate(biz, true) : setOpen(true))} hitSlop={8} accessibilityRole="button"
        style={({ pressed }) => ({ alignSelf: 'stretch', alignItems: 'center', borderRadius: 10, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: alpha(C.text, pressed ? 0.12 : 0.06) })}>
        <Text style={{ color: C.text, fontWeight: '700', fontSize: 13 }}>Αλλαγή</Text>
      </Pressable>
      {open && <MoveSheet b={b} biz={biz} onClose={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}
