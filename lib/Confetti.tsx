import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View, useWindowDimensions } from 'react-native';

/* Σερπαντίνες και κομφετί που πέφτουν μία φορά από πάνω (π.χ. όταν ανοίγει νέο κατάστημα, Στάθης 2026-12-02).
   Μόνο με Animated, χωρίς βιβλιοθήκη. Δεν πιάνει πατήματα (pointerEvents none). Τα χρώματα είναι γιορτινά, όχι του θέματος. */
const COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#14b8a6', '#facc15'];
const N = 46;

export function Confetti() {
  const { width, height } = useWindowDimensions();
  const pieces = useRef(Array.from({ length: N }, (_, i) => ({
    t: new Animated.Value(0),
    x: Math.random(),
    delay: Math.random() * 500,
    dur: 2200 + Math.random() * 1400,
    sway: (Math.random() - 0.5) * 120,
    spin: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
    color: COLORS[i % COLORS.length],
    // κάθε τρίτο κομμάτι σερπαντίνα (μακρύ και στενό), τα άλλα κομφετί
    w: i % 3 === 0 ? 4 : 8, h: i % 3 === 0 ? 26 : 10, round: i % 3 === 2,
  }))).current;
  useEffect(() => {
    const native = Platform.OS !== 'web';
    Animated.parallel(pieces.map((p) => Animated.timing(p.t, { toValue: 1, duration: p.dur, delay: p.delay, easing: Easing.in(Easing.quad), useNativeDriver: native }))).start();
  }, []);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, overflow: 'hidden', zIndex: 50 }}>
      {pieces.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', left: p.x * width, top: -40, width: p.w, height: p.h, borderRadius: p.round ? 5 : 2, backgroundColor: p.color,
          opacity: p.t.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
          transform: [
            { translateY: p.t.interpolate({ inputRange: [0, 1], outputRange: [0, height + 80] }) },
            { translateX: p.t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, p.sway, p.sway * 0.3] }) },
            { rotate: p.t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
          ],
        }} />
      ))}
    </View>
  );
}
