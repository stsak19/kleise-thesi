import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../Txt';
import { C, CATEGORIES, Card, DAYS, Icon, Input, Toggle, alpha, onColor, s, shadow } from '../ui';
import { screenFor } from '../bizscreen';
import { TimeBtn } from '../TimePick';
import { DAYNAME, Hours, Svc, WEEK, newKey, nextSpan } from './save';
import { readable } from '../theme';
import { svcKind } from './svcKind';

/* Τα κομμάτια του οδηγού «Νέα επιχείρηση»: ένα για κάθε βήμα. */

/* Βήμα 1: πλέγμα με τα είδη επιχείρησης, μεγάλα πλακίδια που πατιούνται εύκολα. */
export function TypeGrid({ value, onPick }: { value: string | null; onPick: (k: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {CATEGORIES.map((c) => {
        const on = value === c.key;
        return (
          <Pressable key={c.key} onPress={() => onPick(c.key)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={({ pressed }) => [{ flexBasis: '30%', flexGrow: 1, minHeight: 96, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
              gap: 6, paddingVertical: 8, paddingHorizontal: 4, backgroundColor: on ? C.accent : C.soft, transform: [{ scale: pressed ? 0.97 : 1 }] },
              on && { boxShadow: `0px 10px 24px ${alpha(C.accent, 0.35)}` }]}>
            <Text style={{ fontSize: 30 }}>{c.emoji}</Text>
            <Text style={{ fontSize: 12.5, fontWeight: '700', letterSpacing: -0.2, color: on ? C.onAccent : C.text, textAlign: 'center' }} numberOfLines={2}>{c.label}</Text>
            <Text style={{ fontSize: 11, color: on ? alpha(C.onAccent, 0.85) : C.mute }} numberOfLines={1}>{screenFor(c.key).kicker}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* Επιλογή ανάμεσα σε λίγες τιμές (π.χ. 7 / 14 / 30 μέρες). */
export function Choice<T extends string | number>({ label, sub, options, value, onPick }:
  { label: string; sub?: string; options: { v: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ gap: 2 }}>
        <Text style={{ color: C.text, fontWeight: '800', fontSize: 16 }}>{label}</Text>
        {!!sub && <Text style={{ color: C.mute, fontSize: 13 }}>{sub}</Text>}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((o) => {
          const on = o.v === value;
          return (
            <Pressable key={String(o.v)} onPress={() => onPick(o.v)}
              style={({ pressed }) => [{ paddingVertical: 11, paddingHorizontal: 16, borderRadius: 14, backgroundColor: on ? C.accent : C.soft,
                opacity: pressed ? 0.85 : 1 }]}>
              <Text style={{ color: on ? C.onAccent : C.text, fontWeight: '700', fontSize: 14 }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/* Γραμμή με διακόπτη μέσα σε κάρτα. */
export const ToggleCard = ({ title, sub, value, onChange }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) => (
  <Card style={[s.row, { gap: 14, padding: 16 }]}>
    <View style={{ flex: 1, gap: 2 }}>
      <Text style={{ color: C.text, fontWeight: '800', fontSize: 16 }}>{title}</Text>
      <Text style={{ color: C.mute, fontSize: 13, lineHeight: 18 }}>{sub}</Text>
    </View>
    <Toggle value={value} onChange={onChange} />
  </Card>
);

/* Βήμα υπηρεσιών: λίστα με μία γραμμή για κάθε υπηρεσία. Πατάς μία και ανοίγει μόνη της (ServiceForm). */
const durLabel = (m: number) => (m >= 60 && m % 60 === 0 ? `${m / 60} ${m === 60 ? 'ώρα' : 'ώρες'}` : m > 60 ? `${Math.floor(m / 60)}ω ${m % 60}′` : `${m}′`);
export const svcSummary = (x: Svc) => {
  const cap = +x.capacity || 1;
  return [durLabel(+x.duration_min || 30), x.price ? `${x.price.replace('.', ',')}€` : 'χωρίς τιμή', cap > 1 ? `ομαδικό έως ${cap}` : 'ατομικό'].join(' · ');
};

export function ServiceList({ svcs, onOpen, onAdd, category }: { svcs: Svc[]; onOpen: (key: string) => void; onAdd: () => void; category: string }) {
  const list = svcs.filter((x) => x.name.trim());
  const unit = screenFor(category).services.toLowerCase();
  return (
    <View style={{ gap: 12 }}>
      {list.length > 0 && (
        <View style={[s.card, shadow(1), { padding: 0, gap: 0, overflow: 'hidden' }]}>
          {list.map((x, k) => (
            <Pressable key={x.key} onPress={() => onOpen(x.key)}
              style={({ pressed }) => [s.row, { gap: 12, padding: 14, backgroundColor: pressed ? alpha(C.tint, 0.06) : 'transparent' },
                k < list.length - 1 && { borderBottomWidth: 1, borderBottomColor: C.bg }]}>
              <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: alpha(C.tint, 0.12), alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C.tint, fontWeight: '900' }}>{k + 1}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ color: C.text, fontWeight: '800', fontSize: 16 }} numberOfLines={1}>{x.name}</Text>
                <Text style={{ color: C.mute, fontSize: 13 }} numberOfLines={1}>{svcSummary(x)}</Text>
              </View>
              <Icon name="chevron" size={14} color={C.mute} />
            </Pressable>
          ))}
        </View>
      )}
      <Pressable onPress={onAdd}
        style={({ pressed }) => [s.row, { justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed',
          borderColor: alpha(C.tint, 0.5), opacity: pressed ? 0.7 : 1 }]}>
        <Icon name="plus" size={16} color={C.tint} />
        <Text style={{ color: C.tint, fontWeight: '700', fontSize: 15 }}>{list.length ? `Πρόσθεσε κι άλλες ${unit}` : 'Πρόσθεσε την πρώτη'}</Text>
      </Pressable>
    </View>
  );
}

/* Μία υπηρεσία στη δική της οθόνη: όνομα, διάρκεια, τιμή, ατομικό ή ομαδικό. */
const DURS = [15, 30, 45, 60, 90, 120];
export function ServiceForm({ svc, onChange, onDelete }: { svc: Svc; onChange: (p: Partial<Svc>) => void; onDelete?: () => void }) {
  const dur = +svc.duration_min || 0;
  const cap = +svc.capacity || 1;
  const group = cap > 1;
  return (
    <View style={{ gap: 22 }}>
      <Input label="Όνομα" autoFocus={!svc.name} placeholder="π.χ. Κούρεμα" value={svc.name} onChangeText={(v) => onChange({ name: v })} style={{ fontSize: 18 }} />
      <View style={{ gap: 10 }}>
        <Choice label="Πόσο διαρκεί;" options={DURS.map((v) => ({ v, label: durLabel(v) }))} value={dur} onPick={(v) => onChange({ duration_min: String(v) })} />
        <Input label="ή γράψε λεπτά" keyboardType="number-pad" value={svc.duration_min} onChangeText={(v) => onChange({ duration_min: v.replace(/\D/g, '') })} />
      </View>
      <Input label="Τιμή σε € (προαιρετικό)" keyboardType="decimal-pad" placeholder="π.χ. 15" value={svc.price} onChangeText={(v) => onChange({ price: v })} />
      <View style={{ gap: 10 }}>
        <Choice label="Πόσοι έρχονται μαζί;" sub="Ατομικό: ένας πελάτης τη φορά. Ομαδικό: τμήμα με πολλές θέσεις."
          options={[{ v: 'one', label: '👤 Ατομικό ραντεβού' }, { v: 'group', label: '👥 Ομαδικό τμήμα' }]} value={group ? 'group' : 'one'}
          onPick={(v) => onChange({ capacity: v === 'group' ? String(group ? cap : 10) : '1' })} />
        {group && <Input label="Θέσεις ανά τμήμα" keyboardType="number-pad" value={svc.capacity} onChangeText={(v) => onChange({ capacity: v.replace(/\D/g, '') })} />}
      </View>
      {onDelete && (
        <Pressable onPress={onDelete} hitSlop={8} style={({ pressed }) => ({ alignSelf: 'center', opacity: pressed ? 0.6 : 1, paddingVertical: 6 })}>
          <Text style={{ color: C.bad, fontWeight: '700', fontSize: 15 }}>Διαγραφή υπηρεσίας</Text>
        </Pressable>
      )}
    </View>
  );
}

/* Βήμα ωραρίου (εκδοχή Α, Στάθης 2026-12-02): τρεις ερωτήσεις για όλες τις μέρες μαζί.
   1. Ποιες μέρες δουλεύεις; 2. Τι ώρα ανοίγεις και κλείνεις; 3. Κλείνεις κάποια ώρα μέσα στη μέρα; (Ναι/Όχι + όσα κενά θέλει, από–έως).
   Αν κάποια μέρα έχει άλλες ώρες, «Κάποια μέρα έχει άλλες ώρες;» ανοίγει το ωράριο ανά μέρα (DayByDay). */
type Gap = { from: string; to: string };
type Plan = { opens: string; closes: string; lunch: boolean; gaps: Gap[] };
const DEF_GAP: Gap = { from: '14:00', to: '17:00' };
const DEF_PLAN: Plan = { opens: '09:00', closes: '17:00', lunch: false, gaps: [DEF_GAP] };
/* Ανοιχτά διαστήματα: από το άνοιγμα ως το πρώτο κενό, ανάμεσα στα κενά, και από το τελευταίο κενό ως το κλείσιμο. */
const spansOf = (p: Plan) => {
  if (!p.lunch || !p.gaps.length) return [{ opens: p.opens, closes: p.closes }];
  const g = [...p.gaps].sort((a, z) => a.from.localeCompare(z.from));
  return [p.opens, ...g.map((x) => x.to)].map((o, i) => ({ opens: o, closes: i < g.length ? g[i].from : p.closes }));
};
/* Νέο κενό μετά το τελευταίο: μία ώρα, μισή ώρα μετά. */
const nextGap = (gaps: Gap[]): Gap => {
  const m = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  const t = (x: number) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  const last = [...gaps].sort((a, z) => a.to.localeCompare(z.to)).pop();
  const start = Math.min(last ? m(last.to) + 60 : 14 * 60, 22 * 60);
  return { from: t(start), to: t(start + 60) };
};
/* Αν όλες οι ανοιχτές μέρες έχουν τις ίδιες 1–2 ώρες, τις γυρνά σε Plan· αλλιώς null (ωράριο ανά μέρα). */
function planOf(hours: Hours): Plan | null {
  const gen = hours.filter((h) => h.svc === null);
  const days = WEEK.filter((d) => gen.some((h) => h.weekday === d));
  if (!days.length) return DEF_PLAN;
  const spans = (d: number) => gen.filter((h) => h.weekday === d).sort((a, z) => a.opens.localeCompare(z.opens));
  const key = (d: number) => spans(d).map((h) => `${h.opens}-${h.closes}`).join(',');
  if (days.some((d) => key(d) !== key(days[0]))) return null;
  const x = spans(days[0]);
  if (x.length === 1) return { ...DEF_PLAN, opens: x[0].opens, closes: x[0].closes };
  return { opens: x[0].opens, closes: x[x.length - 1].closes, lunch: true, gaps: x.slice(1).map((h, i) => ({ from: x[i].closes, to: h.opens })) };
}
/* «Δευτέρα – Σάββατο» για συνεχόμενες μέρες, αλλιώς «Δευ, Τετ, Παρ». */
export function daysLabel(days: number[]) {
  const idx = days.map((d) => WEEK.indexOf(d)).sort((a, z) => a - z);
  if (idx.length > 2 && idx[idx.length - 1] - idx[0] === idx.length - 1) return `${DAYNAME[WEEK[idx[0]]]} – ${DAYNAME[WEEK[idx[idx.length - 1]]]}`;
  return idx.map((i) => (idx.length === 1 ? DAYNAME[WEEK[i]] : DAYS[WEEK[i]])).join(', ');
}

export function HoursEditor({ hours, setHours }: { hours: Hours; setHours: (h: Hours) => void }) {
  const found = planOf(hours);
  const [plan, setPlanState] = useState<Plan>(found ?? DEF_PLAN);
  const [custom, setCustom] = useState(found === null);
  const days = WEEK.filter((d) => hours.some((h) => h.svc === null && h.weekday === d));
  const write = (ds: number[], p: Plan) =>
    setHours([...hours.filter((h) => h.svc !== null), ...WEEK.filter((d) => ds.includes(d)).flatMap((d) => spansOf(p).map((x) => ({ weekday: d, ...x, svc: null })))]);
  const setPlan = (q: Partial<Plan>) => { const p = { ...plan, ...q }; if (p.lunch && !p.gaps.length) p.gaps = [DEF_GAP]; setPlanState(p); write(days, p); };
  const flip = (d: number) => write(days.includes(d) ? days.filter((x) => x !== d) : [...days, d], plan);

  if (custom) return (
    <View style={{ gap: 14 }}>
      <Pressable onPress={() => { setCustom(false); write(days.length ? days : [1, 2, 3, 4, 5], plan); }} hitSlop={6}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start' })}>
        <Text style={{ color: C.tint, fontWeight: '700', fontSize: 14 }}>‹ Ίδιες ώρες σε όλες τις μέρες</Text>
      </Pressable>
      <DayByDay hours={hours} setHours={setHours} />
    </View>
  );

  const Q = (n: number, t: string) => <Text style={{ color: C.text, fontWeight: '800', fontSize: 16 }}>{n}. {t}</Text>;
  const pair = (a: [string, string, (v: string) => void], b: [string, string, (v: string) => void]) => (
    <View style={[s.row, { gap: 8 }]}>
      {[a, b].map(([label, v, on], i) => (
        <View key={i} style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: C.mute, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
          <TimeBtn value={v} title={label} onChange={on} />
        </View>
      ))}
    </View>
  );
  const parts = spansOf(plan).map((x) => `${x.opens}–${x.closes}`);
  const spans = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} και ${parts[parts.length - 1]}` : parts[0];
  return (
    <View style={{ gap: 22 }}>
      <View style={{ gap: 10 }}>
        {Q(1, "Ποιες μέρες δουλεύεις;")}
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {WEEK.map((d) => {
            const on = days.includes(d);
            return (
              <Pressable key={d} onPress={() => flip(d)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={DAYNAME[d]}
                style={({ pressed }) => ({ flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: on ? C.text : C.soft, opacity: pressed ? 0.75 : 1 })}>
                <Text style={{ color: on ? C.bg : C.mute, fontWeight: '800', fontSize: 13 }}>{DAYS[d]}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        {Q(2, "Τι ώρα ανοίγεις και κλείνεις;")}
        {pair(['Ανοίγει', plan.opens, (v) => setPlan({ opens: v })], ['Κλείνει', plan.closes, (v) => setPlan({ closes: v })])}
      </View>
      <View style={{ gap: 10 }}>
        {Q(3, "Κλείνεις κάποια ώρα μέσα στη μέρα;")}
        <View style={{ flexDirection: 'row', backgroundColor: C.soft, borderRadius: 14, padding: 4 }}>
          {[false, true].map((v) => {
            const on = plan.lunch === v;
            return (
              <Pressable key={String(v)} onPress={() => setPlan({ lunch: v })} accessibilityRole="radio" accessibilityState={{ selected: on }}
                style={[{ flex: 1, paddingVertical: 11, borderRadius: 11, alignItems: 'center', backgroundColor: on ? C.card : 'transparent' }, on && shadow(2)]}>
                <Text style={{ color: on ? C.text : C.mute, fontWeight: '700', fontSize: 14 }}>{v ? 'Ναι' : 'Όχι, συνεχόμενα'}</Text>
              </Pressable>
            );
          })}
        </View>
        {plan.lunch && plan.gaps.map((g, i) => {
          const put = (q: Partial<Gap>) => setPlan({ gaps: plan.gaps.map((x, j) => (j === i ? { ...x, ...q } : x)) });
          return (
            <View key={i} style={[s.row, { gap: 8, alignItems: 'flex-end' }]}>
              <View style={{ flex: 1 }}>{pair(['Κλειστά από', g.from, (v) => put({ from: v })], ['έως', g.to, (v) => put({ to: v })])}</View>
              {plan.gaps.length > 1 && <Pressable onPress={() => setPlan({ gaps: plan.gaps.filter((_, j) => j !== i) })} hitSlop={6} accessibilityLabel="Αφαίρεση κενού"
                style={{ width: 36, height: 36, marginBottom: 8, borderRadius: 18, backgroundColor: alpha(C.bad, 0.1), alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={14} color={C.bad} /></Pressable>}
            </View>
          );
        })}
        {plan.lunch && (
          <Pressable onPress={() => setPlan({ gaps: [...plan.gaps, nextGap(plan.gaps)] })} hitSlop={6} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start' })}>
            <Text style={{ color: C.tint, fontWeight: '700', fontSize: 14 }}>+ Κλείνω κι άλλη ώρα</Text>
          </Pressable>
        )}
      </View>
      <View style={{ backgroundColor: alpha(C.ok, 0.1), borderRadius: 14, padding: 14 }}>
        <Text style={{ color: days.length ? C.ok : C.mute, fontWeight: '700', fontSize: 14, lineHeight: 20 }}>
          {days.length ? `✓ ${daysLabel(days)} · ${spans}` : 'Διάλεξε τουλάχιστον μία μέρα.'}</Text>
      </View>
      <Pressable onPress={() => setCustom(true)} hitSlop={6} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start' })}>
        <Text style={{ color: C.tint, fontWeight: '700', fontSize: 14 }}>Κάποια μέρα έχει άλλες ώρες; ›</Text>
      </Pressable>
    </View>
  );
}

/* Ωράριο ανά μέρα (για όποιον έχει διαφορετικές ώρες ανά μέρα): κάθε μέρα ανοιχτά/κλειστά, ώρες και διάλειμμα. */
function DayByDay({ hours, setHours }: { hours: Hours; setHours: (h: Hours) => void }) {
  const gen = (d: number) => hours.map((h, i) => ({ h, i })).filter(({ h }) => h.svc === null && h.weekday === d);
  const setRow = (i: number, p: Partial<Hours[number]>) => setHours(hours.map((h, j) => (j === i ? { ...h, ...p } : h)));
  const toggle = (d: number) => {
    if (gen(d).length) return setHours(hours.filter((h) => !(h.svc === null && h.weekday === d)));
    // Νέα μέρα: ίδιες ώρες με την πιο πρόσφατη ανοιχτή μέρα, αλλιώς 09:00–17:00
    const like = hours.filter((h) => h.svc === null).sort((a, z) => a.opens.localeCompare(z.opens));
    const src = like.length ? like.filter((h) => h.weekday === like[0].weekday) : [{ opens: '09:00', closes: '17:00' }];
    setHours([...hours, ...src.map((x) => ({ weekday: d, opens: x.opens, closes: x.closes, svc: null }))]);
  };
  const addBreak = (d: number) => {
    const last = gen(d).map(({ h }) => h).sort((a, z) => a.closes.localeCompare(z.closes)).pop();
    setHours([...hours, { weekday: d, ...nextSpan(last), svc: null }]);
  };
  return (
    <View style={{ gap: 12 }}>
      {/* Κάθε μέρα στο δικό της πλαίσιο, με κενό και σκιά από κάτω για βάθος. */}
      {WEEK.map((d) => {
        const rows = gen(d).sort((a, z) => a.h.opens.localeCompare(z.h.opens));
        return (
          <View key={d} style={[s.card, shadow(2), { padding: 14, gap: 10 }]}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>{DAYNAME[d]}</Text>
                <Text style={{ color: rows.length ? C.ok : C.mute, fontSize: 12, fontWeight: '600' }}>
                  {rows.length ? rows.map(({ h }) => `${h.opens}–${h.closes}`).join(' · ') : 'Κλειστά'}</Text>
              </View>
              <Toggle value={rows.length > 0} onChange={() => toggle(d)} />
            </View>
            {rows.map(({ h, i }) => (
              <View key={i} style={[s.row, { gap: 8 }]}>
                <View style={{ flex: 1 }}><TimeBtn value={h.opens} title={`${DAYNAME[d]} · ανοίγει`} onChange={(v) => setRow(i, { opens: v })} style={{ backgroundColor: C.bg, borderColor: C.bg }} /></View>
                <Text style={{ color: C.mute }}>–</Text>
                <View style={{ flex: 1 }}><TimeBtn value={h.closes} title={`${DAYNAME[d]} · κλείνει`} onChange={(v) => setRow(i, { closes: v })} style={{ backgroundColor: C.bg, borderColor: C.bg }} /></View>
                {rows.length > 1 && <Pressable onPress={() => setHours(hours.filter((_, j) => j !== i))} hitSlop={6} accessibilityLabel="Αφαίρεση διαστήματος"
                  style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: alpha(C.bad, 0.1), alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="close" size={14} color={C.bad} /></Pressable>}
              </View>
            ))}
            {rows.length > 0 && (
              <Pressable onPress={() => addBreak(d)} hitSlop={6} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: 'flex-start' })}>
                <Text style={{ color: C.tint, fontWeight: '700', fontSize: 14 }}>+ Κι άλλες ώρες</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}

/* Ζωντανό δείγμα κάτω από τα χρώματα: δείχνει στον καταστηματάρχη τι αλλάζει το χρώμα σελίδας
   (τίτλοι, ώρες, τιμές, κουμπιά κράτησης — εκδοχή Γ, βλ. app/store/[id]). */
export function ColorSample({ color, category }: { color: string; category?: string | null }) {
  const ink = readable(color);
  const k = svcKind(category ?? 'other');
  const cls = k.mode === 'class';
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: C.mute, fontSize: 13.5, lineHeight: 19 }}>
        Μπαίνει στους <Text style={{ color: ink, fontWeight: '800' }}>τίτλους</Text>, στις <Text style={{ color: ink, fontWeight: '800' }}>ώρες</Text>, στις{' '}
        <Text style={{ color: ink, fontWeight: '800' }}>τιμές</Text> και στα <Text style={{ color: ink, fontWeight: '800' }}>κουμπιά κράτησης</Text> της σελίδας σου. Δες το δείγμα:
      </Text>
      <View style={{ borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg, padding: 14, gap: 10 }}>
        <Text style={{ color: ink, fontWeight: '800', fontSize: 16 }}>{cls ? 'Μαθήματα' : 'Υπηρεσίες και τιμές'}</Text>
        <View style={[s.row, { gap: 12, padding: 12, borderRadius: 14, backgroundColor: C.soft }]}>
          <Text style={{ color: ink, fontWeight: '700', fontSize: 20, letterSpacing: -0.6 }}>18:00</Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: C.text, fontWeight: '800', fontSize: 14 }} numberOfLines={1}>{cls ? 'Ομαδικό μάθημα' : 'Η υπηρεσία σου'}</Text>
            <Text style={{ color: C.mute, fontSize: 12 }}>60′</Text>
          </View>
          <Text style={{ color: ink, fontWeight: '800', fontSize: 14 }}>15 €</Text>
        </View>
        <View style={{ height: 46, borderRadius: 23, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: onColor(color), fontWeight: '800', fontSize: 15 }}>{cls ? 'Κλείσε θέση' : 'Κλείσε το ραντεβού'}</Text>
        </View>
      </View>
    </View>
  );
}

/* Χρωματιστές βούλες για το χρώμα της σελίδας. */
/* Χρώματα σελίδας: μόνο όσα διαβάζονται καλά πάνω σε λευκό (αντίθεση ≥ 4.5:1, π.χ. όχι κίτρινο ή ανοιχτό γαλάζιο).
   Στη σκούρα εμφάνιση το readable() του theme.ts τα ανοίγει όπου χρειάζεται. Σειρά: κόκκινα → πορτοκαλί → πράσινα → μπλε → μωβ/ροζ → γκρι. */
export const PAGE_COLORS = [
  '#840b29', '#b91c1c', '#be185d', '#a21caf', '#8a5a64', '#a4552b',
  '#c2410c', '#92400e', '#8a6a00', '#4d7c0f', '#15803d', '#047857',
  '#0f766e', '#3f6b6a', '#0e7490', '#0369a1', '#2f5878', '#1d4ed8',
  '#4338ca', '#6d28d9', '#7e22ce', '#6b5b73', '#334155', '#16161a',
];

export function Swatches({ colors, value, onPick }: { colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {colors.map((c) => {
        const on = c.toLowerCase() === value.toLowerCase();
        return (
          <Pressable key={c} onPress={() => onPick(c)} accessibilityLabel={`Χρώμα ${c}`}
            style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, alignItems: 'center', justifyContent: 'center',
              borderWidth: 3, borderColor: on ? C.bg : c, boxShadow: on ? `0px 0px 0px 2px ${c}` : undefined }}>
            {on && <Icon name="check" size={18} color={onColor(c)} />}
          </Pressable>
        );
      })}
    </View>
  );
}
