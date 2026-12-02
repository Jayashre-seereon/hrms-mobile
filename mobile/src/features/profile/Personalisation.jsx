import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Image, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { errorMessage } from '@/lib/api';
import { MAX_CUSTOM_WALLPAPERS, usePrefs, wallpaperUri } from '@/lib/prefs';
import { WALLPAPER_PRESETS } from '@/lib/wallpapers';
import { Button, Card, Muted } from '@/ui/components';
import { Segments } from '@/ui/kit';
import { MyAvatar } from '@/ui/MyAvatar';
import { useColors } from '@/ui/theme';

const AVATARS = [
  ['photo', 'Photo'],
  ['initials', 'Initials'],
  ['gradient', 'Gradient'],
  ['pattern', 'Pattern'],
];
const BLUR = [
  { value: 0, label: 'Off' },
  { value: 5, label: 'Low' },
  { value: 10, label: 'Medium' },
  { value: 25, label: 'High' },
];
const DIM = [0, 15, 35, 55].map((v) => ({ value: v, label: `${v}%` }));

function Title({ children }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{children}</Text>;
}

function Swatch({ label, selected, onPress, children }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={{ width: '31%', gap: 4 }}>
      <View
        style={{
          height: 64,
          borderRadius: 12,
          overflow: 'hidden',
          borderWidth: selected ? 3 : 1,
          borderColor: selected ? c.primary : c.border,
          backgroundColor: c.background,
        }}>
        {children}
      </View>
      <Text numberOfLines={1} style={{ color: selected ? c.primary : c.muted, fontSize: 12, textAlign: 'center' }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Appearance tab of My Profile (web: PersonalisationPanel). Saved on this device, per user. */
export function Personalisation() {
  const c = useColors();
  const prefs = usePrefs();
  const { update } = prefs;
  const generated = prefs.avatarStyle === 'gradient' || prefs.avatarStyle === 'pattern';
  const isCustom = prefs.customWallpapers.some((w) => w.id === prefs.wallpaper);

  const addOwn = async () => {
    try {
      if (prefs.customWallpapers.length >= MAX_CUSTOM_WALLPAPERS)
        return Alert.alert('Background', `Remove one first: up to ${MAX_CUSTOM_WALLPAPERS} of your own images.`);
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.5,
        base64: Platform.OS === 'web',
      });
      if (!res.canceled && res.assets?.[0]) await prefs.addWallpaper(res.assets[0]);
    } catch (e) {
      Alert.alert('Background', errorMessage(e, 'Could not read that image.'));
    }
  };

  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 12 }}>
        <Title>Avatar</Title>
        <Muted>How your picture appears in the app on this device.</Muted>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {AVATARS.map(([key, label]) => {
            const on = prefs.avatarStyle === key;
            return (
              <Pressable
                key={key}
                onPress={() => update({ avatarStyle: key })}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                style={{ alignItems: 'center', gap: 6 }}>
                <MyAvatar size={52} variant={key} fill={c.primary} borderColor={on ? c.gold : undefined} />
                <Text style={{ color: on ? c.primary : c.muted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        {generated ? (
          <Button title="Shuffle" variant="outline" onPress={() => update({ avatarSeed: prefs.avatarSeed + 1 })} />
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <Title>Light / dark</Title>
        <Muted>Colours are set by your organisation; you choose light or dark.</Muted>
        <Segments
          value={prefs.mode}
          onChange={(mode) => update({ mode })}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </Card>

      <Card style={{ gap: 12 }}>
        <Title>Background wallpaper</Title>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '3.5%', rowGap: 12 }}>
          <Swatch label="None" selected={!prefs.wallpaper} onPress={() => update({ wallpaper: null })} />
          {WALLPAPER_PRESETS.map((w) => (
            <Swatch
              key={w.id}
              label={w.name}
              selected={prefs.wallpaper === w.id}
              onPress={() => update({ wallpaper: w.id })}>
              <LinearGradient
                colors={w.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            </Swatch>
          ))}
          {prefs.customWallpapers.map((w, i) => (
            <Swatch
              key={w.id}
              label={`My image ${i + 1}`}
              selected={prefs.wallpaper === w.id}
              onPress={() => update({ wallpaper: w.id })}>
              <Image source={{ uri: wallpaperUri(w) }} style={{ width: '100%', height: '100%' }} />
            </Swatch>
          ))}
        </View>
        <Button title="Add your own image" variant="outline" onPress={addOwn} />
        {isCustom ? (
          <>
            <Button
              title="Remove this image"
              variant="outline"
              onPress={() => prefs.removeWallpaper(prefs.wallpaper)}
            />
            <Muted>Blur</Muted>
            <Segments value={prefs.blur} onChange={(blur) => update({ blur })} options={BLUR} />
          </>
        ) : null}
        {prefs.wallpaper ? (
          <>
            <Muted>Dim / brighten overlay</Muted>
            <Segments value={prefs.dim} onChange={(dim) => update({ dim })} options={DIM} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: c.text }}>Frosted panels</Text>
              <Switch value={prefs.glass} onValueChange={(glass) => update({ glass })} />
            </View>
          </>
        ) : null}
      </Card>
    </View>
  );
}
