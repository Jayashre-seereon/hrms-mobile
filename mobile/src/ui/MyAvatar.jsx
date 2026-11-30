import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import { usePrefs } from '@/lib/prefs';
import { displayName, profileOf, useSession } from '@/store/session';
import { initials } from './format';

/** Same palettes and pattern maths as the web generatedAvatar(). */
const PALETTES = [
  ['#0F6B50', '#C8A951'],
  ['#1D4ED8', '#60A5FA'],
  ['#9F1239', '#FB7185'],
  ['#4F46E5', '#A78BFA'],
  ['#0F766E', '#5EEAD4'],
  ['#C2410C', '#FDBA74'],
  ['#334155', '#94A3B8'],
  ['#7C3AED', '#F0ABFC'],
];
/** 5 × 5 cells, mirrored left to right. */
function patternCells(seed, nameLength) {
  const on = Array.from(
    { length: 25 },
    (_, i) => Math.sin(seed * 9301 + i * 49297 + nameLength * 233) * 0.5 + 0.5 > 0.5,
  );
  return on.map((_, i) => {
    const x = i % 5;
    return on[Math.floor(i / 5) * 5 + (x > 2 ? 4 - x : x)];
  });
}

/**
 * The signed-in user's picture, in the style they chose (My Profile → Appearance).
 * `variant` previews another style; `fill` / `textColor` style the plain initials circle.
 */
export function MyAvatar({ size = 40, borderColor, fill = '#0F6B50', textColor = '#fff', variant, onPhotoError }) {
  const me = useSession((s) => s.me);
  const chosen = usePrefs((s) => s.avatarStyle);
  const seed = usePrefs((s) => s.avatarSeed);
  const [broken, setBroken] = useState('');
  const style = variant ?? chosen;
  const name = displayName(me);
  const photo = resolveApiUrl(profileOf(me).profile_photo_url);
  const box = {
    width: size,
    height: size,
    borderRadius: size / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    ...(borderColor ? { borderWidth: 2, borderColor } : {}),
  };
  const letters = (color) => (
    <Text style={{ color, fontSize: size * 0.36, fontWeight: '700' }}>{initials(name)}</Text>
  );
  if (style === 'photo' && photo && photo !== broken) {
    return (
      <Image
        source={{ uri: photo }}
        style={box}
        onError={() => {
          setBroken(photo);
          onPhotoError?.();
        }}
      />
    );
  }
  const [a, b] = PALETTES[(seed + name.length) % PALETTES.length];
  if (style === 'gradient') {
    return (
      <LinearGradient colors={[a, b]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={box}>
        {letters('#fff')}
      </LinearGradient>
    );
  }
  if (style === 'pattern') {
    const unit = size / 6;
    return (
      <View style={[box, { backgroundColor: a }]}>
        <View style={{ width: unit * 5, flexDirection: 'row', flexWrap: 'wrap' }}>
          {patternCells(seed, name.length).map((on, i) => (
            <View key={i} style={{ width: unit, height: unit, backgroundColor: on ? b : 'transparent' }} />
          ))}
        </View>
      </View>
    );
  }
  return <View style={[box, { backgroundColor: fill }]}>{letters(textColor)}</View>;
}
