import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getMyNotifications } from '@/api/notifications';
import { useColors } from './theme';

function Icon({ name, label, onPress, count, light }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      style={({ pressed }) => [
        styles.icon,
        light
          ? { backgroundColor: '#FFFFFF22' }
          : { backgroundColor: c.background, borderWidth: 1, borderColor: c.border, borderRadius: 19, width: 38, height: 38 },
        { opacity: pressed ? 0.7 : 1 },
      ]}>
      <Ionicons name={name} size={18} color={light ? '#FFFFFF' : c.text} />
      {count ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * The Help and Alerts buttons of the web top bar. `light` = white icons on a coloured header; `help={false}` = the
 * Alerts bell only (Helpdesk stays in the menus).
 */
export function HelpAlerts({ light = true, help = true }) {
  const router = useRouter();
  // Same list as the Alerts screen, so opening one there updates this count.
  const alerts = useQuery({ queryKey: ['notifications'], queryFn: () => getMyNotifications() });
  const unread = (alerts.data ?? []).filter((a) => !a.read).length;
  return (
    <>
      {help ? <Icon name="help-circle-outline" label="Help" light={light} onPress={() => router.push('/helpdesk')} /> : null}
      <Icon
        name="notifications-outline"
        label="Alerts"
        light={light}
        count={unread}
        onPress={() => router.push('/alerts')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E62C2C',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
});
