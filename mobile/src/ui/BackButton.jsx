import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Title } from './components';
import { useColors } from './theme';

/**
 * Back arrow for screens without a navigation header (bottom tabs, screens under a hero). Goes to the previous screen,
 * or home when there is none. `light` = white icon on the emerald hero.
 */
export function BackButton({ light = false }) {
  const c = useColors();
  const router = useRouter();
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: light ? '#FFFFFF22' : c.mutedBg,
        opacity: pressed ? 0.7 : 1,
      })}>
      <Ionicons name="arrow-back" size={22} color={light ? '#FFFFFF' : c.text} />
    </Pressable>
  );
}

/** Page title of a bottom-tab screen, with the back arrow in front. */
export function TabHeader({ title }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <BackButton />
      <Title>{title}</Title>
    </View>
  );
}
