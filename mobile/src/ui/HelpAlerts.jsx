import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useMyAlerts } from '@/web/features/communications/data/employee-alerts';

function Icon({ name, label, onPress, count }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={count ? `${label}, ${count} unread` : label}
      style={({ pressed }) => [styles.icon, { opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={name} size={19} color="#FFFFFF" />
      {count ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** The Help and Alerts buttons of the web top bar, for the dashboard header. */
export function HelpAlerts() {
  const router = useRouter();
  const me = useCurrentUser();
  const unread = useMyAlerts(me.id).filter((a) => !a.read).length;
  return (
    <>
      <Icon name="help-circle-outline" label="Help" onPress={() => router.push('/helpdesk')} />
      <Icon name="notifications-outline" label="Alerts" count={unread} onPress={() => router.push('/alerts')} />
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
    backgroundColor: '#FFFFFF22',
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
