import { useRouter } from 'expo-router';
import { Text } from 'react-native';
import { isScreenItem, useMenuItems } from '@/features/nav/menu';
import { TabHeader } from '@/ui/BackButton';
import { Card, Screen } from '@/ui/components';
import { MenuRow } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/**
 * Full menu as a page (the Menu tab normally opens the side menu instead; this screen is the fallback for
 * deep links). Same entries and gates as the side menu — see features/nav/menu.js.
 */
export default function MoreScreen() {
  const c = useColors();
  const router = useRouter();
  const items = useMenuItems();
  // The top-level pages in one card, then each collapsible entry (web employee sidebar group) as a card of its pages.
  const leaves = items.filter(isScreenItem);
  const sections = [
    ...(leaves.length ? [{ key: 'top', label: '', items: leaves }] : []),
    ...items.filter((i) => !isScreenItem(i)).map((i) => ({ key: i.id, label: i.label, items: i.children })),
  ];
  return (
    <Screen>
      <TabHeader title="Menu" />
      {sections.map((g) => (
        <Card key={g.key} style={{ paddingVertical: 0, gap: 0 }}>
          {g.label ? (
            <Text
              style={{
                color: c.muted,
                fontSize: 12,
                fontWeight: '700',
                letterSpacing: 0.6,
                textTransform: 'uppercase',
                paddingTop: 12,
              }}>
              {g.label}
            </Text>
          ) : null}
          {g.items.map((i) => (
            <MenuRow key={i.id ?? i.href} icon={i.icon} label={i.label} onPress={() => router.push(i.href)} />
          ))}
        </Card>
      ))}
    </Screen>
  );
}
