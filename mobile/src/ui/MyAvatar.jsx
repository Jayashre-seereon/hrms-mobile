import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import { displayName, profileOf, useSession } from '@/store/session';
import { initials } from './format';

/**
 * The signed-in user's profile photo, or their initials when there is none (or it fails to load).
 * `fill` / `textColor` style the initials circle.
 */
export function MyAvatar({ size = 40, borderColor, fill = '#0F6B50', textColor = '#fff', onPhotoError }) {
  const me = useSession((s) => s.me);
  const [broken, setBroken] = useState('');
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
  if (photo && photo !== broken) {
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
  return (
    <View style={[box, { backgroundColor: fill }]}>
      <Text style={{ color: textColor, fontSize: size * 0.36, fontWeight: '700' }}>{initials(displayName(me))}</Text>
    </View>
  );
}
