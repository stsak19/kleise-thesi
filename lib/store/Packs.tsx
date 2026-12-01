import { View } from 'react-native';
import { Text } from '../Txt';
import { Btn, C, Card, Pill, TextBtn, price, s } from '../ui';
import { PLAN_KIND } from '../owner/kinds';
import { readable } from '../theme';
import { useStore, type Package } from './data';

/* Τα πακέτα του καταστήματος, όπως τα έφτιαξε ο ιδιοκτήτης. Ο πελάτης πατά «Αγόρασε τώρα · τιμή» (ή «Κράτησέ το · πληρώνεις στο κατάστημα» όταν δεν υπάρχει πληρωμή online): αν το κατάστημα δέχεται
   πληρωμή στην εφαρμογή (Viva) πληρώνει εκείνη τη στιγμή, αλλιώς το κατάστημα το ενεργοποιεί όταν πληρωθεί εκεί. Ένα αίτημα τη φορά· το ζητημένο δείχνει «Απόσυρση». */
export const packLine = (p: Package) => [
  p.sessions ? `${p.sessions} ${p.sessions === 1 ? 'επίσκεψη' : 'επισκέψεις'}` : p.kind === 'sub' ? 'Απεριόριστα' : null,
  p.days ? (p.days >= 365 ? 'ισχύει 1 χρόνο' : `ισχύει ${p.days} μέρες`) : null,
].filter(Boolean).join(' · ');

export function StorePacks({ title = 'Πακέτα', sub }: { title?: string; sub?: string }) {
  const S = useStore();
  if (!S.packages.length) return null;
  const color = S.st?.color ?? C.accent;
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: readable(color), fontWeight: '800', fontSize: 18, marginTop: 10 }}>{title}</Text>
      {!!sub && <Text style={{ color: C.mute, fontSize: 13.5, marginTop: -6, lineHeight: 19 }}>{sub}</Text>}
      {S.packages.map((p) => {
        const asked = S.pendingPack?.id === p.id;
        const line = packLine(p);
        return (
          <Card key={p.id} style={[{ gap: 8 }, asked ? { borderColor: color, borderWidth: 1.5 } : {}]}>
            <View style={[s.row, { gap: 8 }]}>
              <Pill text={PLAN_KIND[p.kind] ?? 'Πακέτο'} />
              {p.popular && <Pill text="Το πιο δημοφιλές" color={color} />}
              {asked && <Pill text="Το ζήτησες" tone="accent" />}
            </View>
            <View style={[s.row, { alignItems: 'flex-end', gap: 10 }]}>
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <Text style={{ color: C.text, fontWeight: '800', fontSize: 17 }}>{p.name}</Text>
                {!!line && <Text style={{ color: C.mute, fontSize: 13.5 }}>{line}</Text>}
              </View>
              <Text style={{ color: readable(color), fontWeight: '900', fontSize: 22, letterSpacing: -0.5 }}>{p.price_cents ? price(p.price_cents) : 'Δωρεάν'}</Text>
            </View>
            {!!p.service_ids?.length && <Text style={{ color: C.mute, fontSize: 13.5 }}>Για: {S.services.filter((x) => p.service_ids!.includes(x.id)).map((x) => x.name).join(', ')}</Text>}
            {!!p.note && <Text style={{ color: C.mute, fontSize: 13.5, lineHeight: 19 }}>{p.note}</Text>}
            {asked ? (
              <View style={[s.row, { gap: 10, marginTop: 2 }]}>
                <Text style={{ flex: 1, color: C.mute, fontSize: 13 }}>Ενεργοποιείται όταν το πληρώσεις στο κατάστημα.</Text>
                <Btn size="sm" kind="ghost" title="Απόσυρση" onPress={S.cancelPack} />
              </View>
            ) : (
              <View style={{ gap: 6, marginTop: 2 }}>
                {/* Έλεγχος 2026-12-01: από το κουμπί φαίνεται αμέσως αν πληρώνεις τώρα ή στο κατάστημα. */}
                <Btn size="sm" color={color} onPress={() => S.choosePack(p)}
                  title={!p.price_cents ? 'Πάρ\' το δωρεάν' : S.payOnline ? `Αγόρασε τώρα · ${price(p.price_cents)}` : 'Κράτησέ το · πληρώνεις στο κατάστημα'} />
                {S.payOnline && p.price_cents > 0 && (
                  <View style={{ alignItems: 'center' }}><TextBtn title="ή πλήρωσέ το στο κατάστημα" color={C.mute} onPress={() => S.choosePack(p, 'store')} /></View>
                )}
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}
