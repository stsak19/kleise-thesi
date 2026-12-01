import { useEffect, useState } from 'react';
import { HistoryBox } from '../../lib/bookings/HistoryBox';
import { useLocalSearchParams } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../lib/Txt';
import { C, Card, Empty, Icon, s } from '../../lib/ui';
import { useMyBookings } from '../../lib/bookings/data';
import { Extras, Segmented } from '../../lib/bookings/parts';
import { BookingLines, PackLines } from '../../lib/bookings/HistoryLines';
import { PackList, packEnded } from '../../lib/bookings/PackList';
import Upcoming from '../../lib/bookings/Upcoming';
import { deskCol, useWide } from '../../lib/wide';
import { RateCard, useMyReviews } from '../../lib/reviews';
import { CancelAlert, NotesBell } from '../../lib/bookings/Notes';

type Main = 'b' | 'p';
let lastMain: Main = 'b';

/* Κρατήσεις: δύο καρτέλες, «Κρατήσεις» και «Πακέτα» (τα πακέτα δεν έχουν δικό τους κουμπί στη μπάρα).
   Κάτω από τη λίστα της καθεμιάς, το δικό της Ιστορικό σε πλαίσιο που ανοίγει (πακέτα: έληξαν, τελείωσαν, ανανεώθηκαν). */
export default function Bookings() {
  const D = useMyBookings();
  const R = useMyReviews(); // βαθμολογίες καταστημάτων μετά την επίσκεψη
  const [main, setMainS] = useState(lastMain);
  const setMain = (m: Main) => { lastMain = m; setMainS(m); };
  // /bookings?tab=p (π.χ. από το κατάστημα «Πακέτα σε όλα τα καταστήματα») ανοίγει κατευθείαν τα Πακέτα.
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  useEffect(() => { if (tab === 'p' || tab === 'b') setMain(tab); }, [tab]);
  const n = D.upcoming.length;
  const ended = D.packs.filter((m: any) => packEnded(m)).length + D.packHistory.length;
  const activePacks = D.packs.length - D.packs.filter((m: any) => packEnded(m)).length;
  const top = useSafeAreaInsets().top;
  const wide = useWide();
  const cnt = (k: number, one: string, many: string) => (k === 0 ? `Κανένα ${one}` : `${k} ${k === 1 ? one : many}`);

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.pad, { paddingTop: top + 12 }, wide && { paddingTop: 28, paddingBottom: 60 }, deskCol(wide)]} refreshControl={<RefreshControl refreshing={D.loading} onRefresh={D.load} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Segmented value={main} onChange={setMain} items={[
            { key: 'b', label: 'Κρατήσεις', count: n, alert: true },
            { key: 'p', label: 'Πακέτα', count: activePacks },
          ]} />
        </View>
        <NotesBell D={D} />
      </View>

      {main === 'p' ? <>
        <PackList D={D} which="active" />
        <HistoryBox title="Ιστορικό πακέτων" sub={ended ? cnt(ended, 'παλιό πακέτο', 'παλιά πακέτα') : 'Κανένα παλιό πακέτο ακόμα'}>
          <PackLines D={D} />
        </HistoryBox>
      </> : <>
        <CancelAlert D={D} />
        {D.ready && n === 0 && (
          <Card><Empty emoji="📅" title="Καμία επερχόμενη κράτηση" text="Βρες ένα κατάστημα και κλείσε θέση σε λίγα δευτερόλεπτα."
            action="Βρες κατάστημα" onAction={D.find} /></Card>
        )}
        <RateCard R={R} items={[...D.upcoming, ...D.past]} />
        {n > 0 && <Upcoming D={D} />}
        <Extras D={D} />
        <HistoryBox title="Ιστορικό κρατήσεων" sub={D.past.length ? `${D.past.length} ${D.past.length === 1 ? 'παλιά κράτηση' : 'παλιές κρατήσεις'}` : 'Καμία παλιά κράτηση ακόμα'}>
          <BookingLines D={D} R={R} />
        </HistoryBox>
      </>}
      {R.sheet}
    </ScrollView>
  );
}
