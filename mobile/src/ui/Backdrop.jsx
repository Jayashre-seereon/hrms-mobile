import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, View } from 'react-native';
import { usePrefs, wallpaperUri } from '@/lib/prefs';
import { WALLPAPER_PRESETS } from '@/lib/wallpapers';
import { useColors, useScheme } from './theme';

/** The user's wallpaper with the dim / brighten overlay; renders nothing when none is chosen. */
function Wallpaper() {
  const scheme = useScheme();
  const id = usePrefs((s) => s.wallpaper);
  const custom = usePrefs((s) => s.customWallpapers);
  const blur = usePrefs((s) => s.blur);
  const dim = usePrefs((s) => s.dim);
  if (!id) return null;
  const preset = WALLPAPER_PRESETS.find((w) => w.id === id);
  const own = custom.find((w) => w.id === id);
  if (!preset && !own) return null;
  const shade = scheme === 'dark' ? `rgba(4,10,8,${dim / 100})` : `rgba(255,255,255,${dim / 100})`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {preset ? (
        <LinearGradient colors={preset.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : (
        <Image
          source={{ uri: wallpaperUri(own) }}
          blurRadius={blur}
          resizeMode="cover"
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
        />
      )}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: shade }]} />
    </View>
  );
}

/** Wraps every screen (navigator `screenLayout`): page colour, then the wallpaper, then the screen. */
export function ScreenBackdrop({ children }) {
  const c = useColors();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Wallpaper />
      {children}
    </View>
  );
}
