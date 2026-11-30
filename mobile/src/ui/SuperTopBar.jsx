import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useScope } from '@/lib/access';
import { usePrefs } from '@/lib/prefs';
import { displayName, profileOf, useSession } from '@/store/session';
import { HelpAlerts } from './HelpAlerts';
import { MyAvatar } from './MyAvatar';
import { useColors, useScheme } from './theme';

function IconButton({ icon, label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.icon, { opacity: pressed ? 0.7 : 1 }]}>
      <Ionicons name={icon} size={19} color="#FFFFFF" />
    </Pressable>
  );
}

/** The avatar dropdown of the web top bar. */
function ProfileMenu({ visible, onClose }) {
  const c = useColors();
  const router = useRouter();
  const me = useSession((s) => s.me);
  const signOut = useSession((s) => s.signOut);
  const { companyId, companyName } = useScope();
  const open = (href) => {
    onClose();
    router.push(href);
  };
  const items = [
    ['person-circle-outline', 'My profile & personalisation', '/profile'],
    ['speedometer-outline', 'My employee portal', '/my-dashboard'],
    // Settings and Roles belong to a company: the server asks for one first.
    ...(companyId
      ? [
          ['settings-outline', 'Settings', '/admin/settings'],
          ['shield-checkmark-outline', 'Users & Roles', '/admin/roles'],
        ]
      : []),
  ];
  const row = (icon, label, onPress, color = c.text) => (
    <Pressable
      key={label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.mutedBg : 'transparent' }]}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={{ color, fontSize: 15, fontWeight: '500' }}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu">
        <Pressable style={[styles.sheet, { backgroundColor: c.card, borderColor: c.border }]} onPress={() => {}}>
          <View style={[styles.head, { borderBottomColor: c.border }]}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>{displayName(me)} · Super Admin</Text>
            <Text style={{ color: c.muted, fontSize: 12 }}>
              {companyId ? companyName || 'Company' : profileOf(me).email}
            </Text>
          </View>
          {items.map(([icon, label, href]) => row(icon, label, () => open(href)))}
          {row(
            'log-out-outline',
            'Sign out',
            () => {
              onClose();
              signOut();
            },
            c.danger,
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * The web OrgTopbar for a Super Admin, drawn in the dashboard hero: company switcher, search, help, alerts,
 * light / dark and the profile menu.
 */
export function SuperTopBar() {
  const router = useRouter();
  const scheme = useScheme();
  const update = usePrefs((s) => s.update);
  const { companyId, companyName } = useScope();
  const [menu, setMenu] = useState(false);
  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => router.push('/company-picker')}
        accessibilityLabel={companyId ? 'Switch company' : 'Select company'}
        style={({ pressed }) => [styles.company, { opacity: pressed ? 0.7 : 1 }]}>
        <Ionicons name={companyId ? 'repeat' : 'business-outline'} size={16} color="#FFFFFF" />
        <Text numberOfLines={1} style={styles.companyText}>
          {companyId ? companyName || 'Company' : 'Select company'}
        </Text>
      </Pressable>
      <IconButton icon="search-outline" label="Search" onPress={() => router.push('/search')} />
      <HelpAlerts />
      <IconButton
        icon={scheme === 'dark' ? 'sunny-outline' : 'moon-outline'}
        label={scheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        onPress={() => update({ mode: scheme === 'dark' ? 'light' : 'dark' })}
      />
      <Pressable onPress={() => setMenu(true)} hitSlop={6} accessibilityLabel="Profile menu">
        <MyAvatar size={36} fill="#FFFFFF26" borderColor="#C8A951" />
      </Pressable>
      <ProfileMenu visible={menu} onClose={() => setMenu(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 8 },
  company: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF22',
  },
  companyText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', flexShrink: 1 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF22',
  },
  backdrop: { flex: 1, backgroundColor: '#0006', alignItems: 'flex-end', paddingTop: 80, paddingHorizontal: 14 },
  sheet: { width: 280, borderRadius: 16, borderWidth: 1, paddingVertical: 6 },
  head: { paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
});
