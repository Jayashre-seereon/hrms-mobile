import { Text, View } from 'react-native';
import { Card, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import NoServerData from './NoServerData';
import { Heading } from './parts';

/** Web "Timeline" tab: the server's timeline. */
export default function TimelineTab({ record }) {
  const c = useColors();
  const { merged } = record;
  const rows = Array.isArray(merged.timeline) ? merged.timeline : [];
  if (!rows.length) return <NoServerData what="timeline" />;
  const dot = { promotion: c.primary, award: c.gold, warning: c.danger };
  return (
    <>
      <Heading>Employment Timeline</Heading>
      <Card style={{ gap: 0 }}>
        {rows.map((t, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 12 }}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  marginTop: 4,
                  backgroundColor: dot[t.kind] ?? c.muted,
                }}
              />
              {i < rows.length - 1 ? <View style={{ flex: 1, width: 1, backgroundColor: c.border }} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: i < rows.length - 1 ? 18 : 0 }}>
              <Muted style={{ fontSize: 12 }}>{t.date || t.timestamp || '—'}</Muted>
              <Text style={{ color: c.text, fontWeight: '700' }}>{t.title || t.event || 'Update'}</Text>
              <Muted>{t.detail || t.description || ''}</Muted>
            </View>
          </View>
        ))}
      </Card>
    </>
  );
}
