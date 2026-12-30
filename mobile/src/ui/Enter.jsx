import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

/**
 * Plays its content in once, when it appears: it fades in while moving to its place from `from` points below
 * (a negative number: from above). `fade={false}` only moves it (a sheet, whose backdrop fades by itself).
 */
export function Enter({ from = 24, duration = 280, delay = 0, fade = true, style, children, ...props }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(t, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [t, duration, delay]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return (
    <Animated.View {...props} style={[style, fade ? { opacity: t } : null, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}
