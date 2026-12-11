import Ionicons from '@expo/vector-icons/Ionicons';
import { Text, View } from 'react-native';
import { Card, Muted } from './components';
import { Header, Page } from './kit';
import { useColors } from './theme';

/**
 * Screen for a feature the server has no API for yet. It shows nothing made up: the records appear here once the
 * backend serves them.
 */
export function NotAvailable({ title, icon = 'cloud-offline-outline', children }) {
  const c = useColors();
  return (
    <Page>
      <Header title={title} />
      <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.mutedBg,
          }}>
          <Ionicons name={icon} size={24} color={c.muted} />
        </View>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Not available yet</Text>
        <Muted style={{ textAlign: 'center' }}>
          {title} is not connected to the server yet. Your records will show here once it is.
        </Muted>
      </Card>
      {children}
    </Page>
  );
}
