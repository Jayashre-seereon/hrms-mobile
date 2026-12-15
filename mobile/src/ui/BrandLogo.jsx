import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { BRAND_LOGO_URL, BRAND_NAME } from '@/lib/brand-config';
import { useSession } from '@/store/session';
import { companyBranding } from './brand';
import { useColors } from './theme';

/**
 * Logo + "The World HRMS" (web components/brand/BrandLogo.jsx). Inside a company, people of that company see its
 * logo and name; a Super Admin always sees the product logo and "Enterprise".
 * `dark` = on the emerald sidebar. `fixed` = always the product logo (sign-in screen).
 * `stacked` = a large logo above "The World Group HRMS", centred (sign-in screen).
 */
export function BrandLogo({ dark = false, fixed = false, stacked = false }) {
  const c = useColors();
  const me = useSession((s) => s.me);
  const brand = fixed ? {} : companyBranding(me);
  const [failed, setFailed] = useState('');
  const logo = brand.logo && brand.logo !== failed ? brand.logo : BRAND_LOGO_URL;
  if (stacked)
    return (
      <View style={{ alignItems: 'center', gap: 12 }}>
        {/* The logo art is wide (crown over "THE WORLD") on #F7F7F7: the tile uses the same grey, so it blends in. */}
        <View
          style={{
            width: 132,
            height: 78,
            borderRadius: 18,
            borderWidth: 1,
            borderColor: c.gold,
            backgroundColor: '#F7F7F7',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}>
          {logo === failed ? (
            <Text style={{ color: '#0B4F3A', fontWeight: '800', fontSize: 30 }}>W</Text>
          ) : (
            <Image
              source={{ uri: logo }}
              accessibilityLabel={`${BRAND_NAME} logo`}
              onError={() => setFailed(logo)}
              resizeMode="contain"
              style={{ width: 116, height: 64 }}
            />
          )}
        </View>
        <Text style={{ color: dark ? '#FFFFFF' : c.text, fontWeight: '800', fontSize: 22, textAlign: 'center' }}>
          The World Group <Text style={{ color: c.gold }}>HRMS</Text>
        </Text>
      </View>
    );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: c.gold,
          backgroundColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}>
        {logo === failed ? (
          <Text style={{ color: '#0B4F3A', fontWeight: '800', fontSize: 18 }}>W</Text>
        ) : (
          <Image
            source={{ uri: logo }}
            accessibilityLabel={`${BRAND_NAME} logo`}
            onError={() => setFailed(logo)}
            resizeMode="contain"
            style={{ width: 36, height: 36 }}
          />
        )}
      </View>
      <View style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ color: dark ? '#FFFFFF' : c.text, fontWeight: '800', fontSize: 17 }}>
          The World <Text style={{ color: c.gold }}>HRMS</Text>
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: dark ? '#FFFFFF99' : c.muted,
            fontSize: 10,
            fontWeight: '600',
            letterSpacing: 0.8,
            textTransform: 'uppercase',
          }}>
          {brand.name || 'Enterprise'}
        </Text>
      </View>
    </View>
  );
}
