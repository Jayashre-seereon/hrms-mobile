import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useAccess } from '@/lib/access';
import { Card } from './components';
import { toneColors } from './dashboard';
import { MenuRow } from './kit';
import { useColors } from './theme';

/** The links an org user may open: none in organisation mode, and only those whose module is on. */
function useShownLinks(links) {
  const { isOrgUser, isOrgMode, hasModule } = useAccess();
  if (!isOrgUser || isOrgMode) return [];
  return links.filter((l) => !l.module || hasModule(l.module));
}

/**
 * The admin sidebar lists only what the web sidebar lists; the sections the web shows as tabs inside a page are
 * linked here instead.
 * `links`: [{ icon, label, href, module? }]
 */
export function SectionLinks({ links }) {
  const router = useRouter();
  const shown = useShownLinks(links);
  if (!shown.length) return null;
  return (
    <Card style={{ paddingVertical: 0, gap: 0 }}>
      {shown.map((l) => (
        <MenuRow key={l.href} icon={l.icon} label={l.label} onPress={() => router.push(l.href)} />
      ))}
    </Card>
  );
}

const TONES = ['primary', 'info', 'violet', 'orange', 'warning', 'danger', 'gold'];

/**
 * The same links as tiles, three to a row — for a page whose web tabs are many (Employees: Promotions, Transfers,
 * Resignations…). `links`: [{ icon, label, href, module?, tone? }]
 */
export function SectionGrid({ links, title }) {
  const c = useColors();
  const router = useRouter();
  const shown = useShownLinks(links);
  if (!shown.length) return null;
  return (
    <Card style={{ paddingHorizontal: 6, paddingVertical: 12, gap: 6 }}>
      {title ? (
        <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', paddingHorizontal: 10 }}>
          {title}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {shown.map((l, i) => {
          const [fg, bg] = toneColors(c, l.tone ?? TONES[i % TONES.length]);
          return (
            <Pressable
              key={l.href}
              onPress={() => router.push(l.href)}
              accessibilityRole="button"
              accessibilityLabel={l.label}
              style={({ pressed }) => ({
                width: '33.333%',
                alignItems: 'center',
                gap: 6,
                paddingVertical: 10,
                paddingHorizontal: 4,
                borderRadius: 12,
                backgroundColor: pressed ? c.mutedBg : 'transparent',
              })}>
              <View
                style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={l.icon} size={22} color={fg} />
              </View>
              <Text numberOfLines={2} style={{ color: c.text, fontSize: 12, fontWeight: '600', textAlign: 'center' }}>
                {l.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
