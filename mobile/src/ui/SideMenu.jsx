import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { useMenuBadges } from '@/features/nav/badges';
import { useMenuGroups } from '@/features/nav/menu';
import { useAccess } from '@/lib/access';
import { displayName, profileOf, useSession } from '@/store/session';
import { BrandLogo } from './BrandLogo';
import { MyAvatar } from './MyAvatar';
import { useColors } from './theme';

/** Open / close the side menu from anywhere (☰ button, Menu tab). */
export const useSideMenu = create((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/** ☰ button for headers. `light` = white icon on the emerald hero. */
export function MenuButton({ light = false }) {
  const c = useColors();
  const show = useSideMenu((s) => s.show);
  return (
    <Pressable
      onPress={show}
      hitSlop={10}
      accessibilityLabel="Open menu"
      style={({ pressed }) => [
        styles.menuBtn,
        { backgroundColor: light ? '#FFFFFF22' : c.mutedBg, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Ionicons name="menu" size={22} color={light ? '#FFFFFF' : c.text} />
    </Pressable>
  );
}

const WIDTH = Math.min(280, Math.round(Dimensions.get('window').width * 0.76));
const isActive = (path, href) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));

/** Web-style sidebar as a slide-in drawer: dark emerald, gold active item, collapsible groups. Mounted once. */
export function SideMenu() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const path = usePathname();
  const open = useSideMenu((s) => s.open);
  const hide = useSideMenu((s) => s.hide);
  const me = useSession((s) => s.me);
  const signOut = useSession((s) => s.signOut);
  const { isOrgUser: adminPortal } = useAccess();
  const groups = useMenuGroups({ path });
  const badges = useMenuBadges(open);
  const [closed, setClosed] = useState({});
  const [expanded, setExpanded] = useState({});
  const [visible, setVisible] = useState(false);
  const x = useRef(new Animated.Value(-WIDTH)).current;

  useEffect(() => {
    if (open) {
      setVisible(true);
      Animated.timing(x, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    } else if (visible) {
      Animated.timing(x, { toValue: -WIDTH, duration: 180, useNativeDriver: true }).start(() => setVisible(false));
    }
  }, [open, visible, x]);

  const go = (href) => {
    hide();
    if (path !== href) router.navigate(href);
  };
  // Only the most specific match is active (/attendance/history, not also /attendance).
  const activeHref = groups
    .flatMap((g) => g.items.flatMap((i) => [i.href, ...(i.children ?? []).map((ch) => ch.href)]))
    .filter((h) => isActive(path, h))
    .sort((a, b) => b.length - a.length)[0];
  const p = profileOf(me);
  const name = displayName(me);
  const role = String(p.role ?? '').replace(/_/g, ' ');

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={hide} statusBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: '#000',
              opacity: x.interpolate({ inputRange: [-WIDTH, 0], outputRange: [0, 0.45] }),
            },
          ]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={hide} accessibilityLabel="Close menu" />
        </Animated.View>

        <Animated.View
          style={[
            styles.drawer,
            { width: WIDTH, backgroundColor: c.sidebar, paddingTop: insets.top, transform: [{ translateX: x }] },
          ]}>
          {/* Brand (web sidebar) + the signed-in user */}
          <View style={[styles.head, { borderBottomColor: c.sidebarBorder }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <BrandLogo dark />
              </View>
              <Pressable onPress={hide} hitSlop={10} accessibilityLabel="Close menu">
                <Ionicons name="close" size={22} color={c.sidebarMuted} />
              </Pressable>
            </View>
            {/* The web admin sidebar has no user card: the profile menu is in the top bar. */}
            {adminPortal ? null : (
              <Pressable onPress={() => go('/profile')} style={[styles.user, { backgroundColor: c.sidebarAccent }]}>
                <View style={[styles.avatar, { borderColor: c.sidebarActive }]}>
                  <MyAvatar size={36} fill="transparent" textColor={c.sidebarText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: c.sidebarText, fontWeight: '700', fontSize: 15 }}>
                    {name}
                  </Text>
                  <Text numberOfLines={1} style={{ color: c.sidebarMuted, fontSize: 12, textTransform: 'capitalize' }}>
                    {[p.designation, role.toLowerCase()].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </Pressable>
            )}
          </View>

          <ScrollView contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 10 }}>
            {groups.map((g) => {
              const groupActive = g.items.some(
                (i) => i.href === activeHref || (i.children ?? []).some((ch) => ch.href === activeHref),
              );
              const isOpen = groupActive || !closed[g.key];
              return (
                <View key={g.key} style={{ marginBottom: 4 }}>
                  <Pressable onPress={() => setClosed((s) => ({ ...s, [g.key]: isOpen }))} style={styles.groupHead}>
                    <Text style={[styles.groupLabel, { color: c.sidebarMuted }]}>{g.label}</Text>
                    <Ionicons name={isOpen ? 'chevron-down' : 'chevron-forward'} size={14} color={c.sidebarMuted} />
                  </Pressable>
                  {isOpen
                    ? g.items.map((i, at) => {
                        const kids = i.children ?? [];
                        const childActive = kids.some((ch) => ch.href === activeHref);
                        const active = i.href === activeHref && !childActive;
                        const isExpanded = kids.length > 0 && (expanded[i.href] ?? childActive);
                        return (
                          <View key={i.id ?? i.href}>
                            {i.section && i.section !== g.items[at - 1]?.section ? (
                              <Text style={[styles.section, { color: c.sidebarMuted }]}>{i.section}</Text>
                            ) : null}
                            <Pressable
                              onPress={() =>
                                kids.length ? setExpanded((s) => ({ ...s, [i.href]: !isExpanded })) : go(i.href)
                              }
                              style={({ pressed }) => [
                                styles.item,
                                // `sub`: another page of the module above (web "Assigned modules" indented link)
                                i.sub ? { paddingLeft: 36 } : null,
                                {
                                  backgroundColor: active || pressed ? c.sidebarAccent : 'transparent',
                                  borderLeftColor: active ? c.sidebarActive : 'transparent',
                                },
                              ]}>
                              <Ionicons
                                name={i.icon}
                                size={19}
                                color={active ? c.sidebarActive : c.sidebarText}
                                style={{ opacity: active ? 1 : 0.85 }}
                              />
                              <Text
                                numberOfLines={2}
                                style={{
                                  color: active ? '#FFFFFF' : c.sidebarText,
                                  fontWeight: active ? '700' : '500',
                                  fontSize: 14.5,
                                  flex: 1,
                                }}>
                                {i.label}
                              </Text>
                              {badges[i.href] ? (
                                <View style={[styles.badge, { backgroundColor: c.sidebarActive }]}>
                                  <Text style={{ color: c.sidebarActiveText, fontSize: 11, fontWeight: '800' }}>
                                    {badges[i.href]}
                                  </Text>
                                </View>
                              ) : null}
                              {kids.length ? (
                                <Ionicons
                                  name={isExpanded ? 'chevron-up' : 'chevron-down'}
                                  size={15}
                                  color={active ? c.sidebarActive : c.sidebarMuted}
                                />
                              ) : null}
                            </Pressable>
                            {isExpanded ? (
                              <View style={[styles.sub, { borderLeftColor: c.sidebarBorder }]}>
                                {kids.map((ch) => {
                                  const on = ch.href === activeHref;
                                  return (
                                    <Pressable
                                      key={ch.href}
                                      onPress={() => go(ch.href)}
                                      style={({ pressed }) => [
                                        styles.subItem,
                                        {
                                          backgroundColor: on
                                            ? c.sidebarActive
                                            : pressed
                                              ? c.sidebarAccent
                                              : 'transparent',
                                        },
                                      ]}>
                                      <Text
                                        numberOfLines={1}
                                        style={{
                                          color: on ? c.sidebarActiveText : c.sidebarText,
                                          fontWeight: on ? '700' : '500',
                                          fontSize: 13.5,
                                          opacity: on ? 1 : 0.9,
                                        }}>
                                        {ch.label}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            ) : null}
                          </View>
                        );
                      })
                    : null}
                </View>
              );
            })}
          </ScrollView>

          <View style={[styles.foot, { borderTopColor: c.sidebarBorder, paddingBottom: insets.bottom + 10 }]}>
            <Pressable
              onPress={() => {
                hide();
                signOut();
              }}
              style={({ pressed }) => [styles.item, { backgroundColor: pressed ? c.sidebarAccent : 'transparent' }]}>
              <Ionicons name="log-out-outline" size={19} color={c.sidebarText} />
              <Text style={{ color: c.sidebarText, fontWeight: '600', fontSize: 14.5 }}>Logout</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menuBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderTopRightRadius: 20,
    borderBottomRightRadius: 20,
    overflow: 'hidden',
  },
  head: { padding: 16, gap: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  logo: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  user: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14 },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 6,
  },
  groupLabel: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
    marginVertical: 1,
  },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', paddingLeft: 46, paddingTop: 8 },
  sub: { marginLeft: 21, paddingLeft: 10, borderLeftWidth: 1, marginBottom: 4 },
  subItem: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, marginVertical: 1 },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingTop: 8 },
});
