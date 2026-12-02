import { View } from 'react-native';
import { C, T, alpha } from '../ui';

/* Έγκριση νέων καταστημάτων (031): νέο κατάστημα μπαίνει σε αναστολή με λόγο ακριβώς PENDING,
   ώσπου ο super admin να πατήσει «Έγκριση» στο /admin. */
export const PENDING = 'Περιμένει έγκριση';
export const isPending = (b: any) => !!b?.suspended_at && b?.suspend_reason === PENDING;
/* Φαίνεται στους πελάτες: δημοσιευμένο, όχι σε αναμονή ή αναστολή. */
export const isLive = (b: any) => !!b?.is_published && !b?.suspended_at;

/* Πλαίσιο στο Πρόγραμμα όταν η σελίδα δεν φαίνεται: περιμένει έγκριση, σε αναστολή ή όχι δημοσιευμένη. */
export function StatusNote({ biz }: { biz: any }) {
  if (isLive(biz)) return null;
  const pending = isPending(biz);
  const off = !!biz?.suspended_at && !pending;
  const text = pending ? 'Το κατάστημά σου περιμένει έγκριση από το SpotOn. Μόλις εγκριθεί θα φαίνεται στους πελάτες και θα σου έρθει ειδοποίηση. Μέχρι τότε μπορείς να το ετοιμάζεις.'
    : off ? `Το κατάστημα είναι σε αναστολή από το SpotOn και δεν φαίνεται στους πελάτες.${biz.suspend_reason ? ` Λόγος: ${biz.suspend_reason}` : ''}`
    : 'Η σελίδα σου δεν φαίνεται ακόμα στην αναζήτηση. Άνοιξε τη «Δημοσίευση» από το Κατάστημα.';
  const tone = off ? C.bad : pending ? '#b07600' : C.tint;
  return (
    <View style={{ backgroundColor: alpha(tone, 0.08), borderRadius: 16, padding: 14 }}>
      <T style={{ fontSize: 14, color: off ? C.bad : C.text }}>{pending ? '⏳ ' : ''}{text}</T>
    </View>
  );
}
