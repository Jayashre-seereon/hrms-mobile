import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';
import { useColors } from '@/ui/theme';
import { ratingLabel } from './logic';

/** 1–5 rating; read-only without `onChange`. */
export function Stars({ value, onChange, size = 28 }) {
  const c = useColors();
  return (
    <View
      style={{ flexDirection: 'row', gap: onChange ? 6 : 2 }}
      accessible={!onChange}
      accessibilityLabel={value ? `${value} of 5, ${ratingLabel(value)}` : 'Not rated'}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = !!value && n <= value;
        return (
          <Pressable
            key={n}
            disabled={!onChange}
            onPress={() => onChange?.(n)}
            hitSlop={4}
            accessibilityLabel={ratingLabel(n)}>
            <Ionicons name={on ? 'star' : 'star-outline'} size={size} color={on ? c.gold : c.muted} />
          </Pressable>
        );
      })}
    </View>
  );
}
