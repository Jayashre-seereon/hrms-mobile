import Ionicons from '@expo/vector-icons/Ionicons';
import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { isScreenItem, useMenuItems } from '@/features/nav/menu';
import { displayName, keepAccessFresh, profileOf, useSession } from '@/store/session';
import { MyAvatar } from './MyAvatar';
import { useColors } from './theme';
import { tone } from './tones';

/** Open / close the menu sheet (the Menu tab). */
export const useMenuSheet = create((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

/** Icon colour of each sidebar group (features/nav/menu.js folder keys). */
const GROUP_TONE = {
  'group:time': 'blue',
  'group:pay': 'violet',
  'group:work': 'orange',
  'group:workplace': 'teal',
  'group:support': 'blue',
  'group:career': 'slate',
  'group:assigned': 'green',
};
const isActive = (path, href) => (href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`));
const SPRING = { toValue: 0, useNativeDriver: true, damping: 24, stiffness: 240, mass: 0.9 };

function Tile({ item, toneName, active, onPress }) {
  const c = useColors();
  const [fg, bg] = tone(c, toneName);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={[styles.tileIcon, { backgroundColor: active ? fg : bg }]}>
        <Ionicons name={item.icon} size={21} color={active ? c.card : fg} />
      </View>
      <Text numberOfLines={2} style={[styles.tileLabel, { color: c.text, fontWeight: active ? '700' : '500' }]}>
        {item.label}
      </Text>
    </Pressable>
  );
}

/**
 * Every entry of the employee sidebar (web EmpSidebar, features/nav/menu.js) as a bottom sheet: it slides up from the
 * tab bar over a dimmed screen, shows each sidebar group as a grid of icons, and closes on a tap outside, the ✕,
 * Android back or a swipe down on its top. Mounted once.
 */
export function MenuSheet() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { height: screenH } = useWindowDimensions();
  const router = useRouter();
  const path = usePathname();
  const open = useMenuSheet((s) => s.open);
  const hide = useMenuSheet((s) => s.hide);
  const me = useSession((s) => s.me);
  const signOut = useSession((s) => s.signOut);
  const items = useMenuItems();
  const [visible, setVisible] = useState(false);
  const [sheetH, setSheetH] = useState(screenH * 0.8);
  // 0 = fully open; larger = pushed down by that many points.
  const y = useRef(new Animated.Value(screenH)).current;

  // Web EmpSidebar: what the person may open is read again when the menu is shown.
  useEffect(() => {
    if (open) keepAccessFresh();
  }, [open]);

  useEffect(() => {
    if (open) {
      setVisible(true);
      Animated.spring(y, SPRING).start();
    } else if (visible) {
      Animated.timing(y, { toValue: screenH, duration: 220, useNativeDriver: true }).start(() => setVisible(false));
    }
  }, [open, visible, y, screenH]);

  // Drag the top of the sheet down to close it; a short drag springs back.
  const pan = useRef(
    PanResponder.create({
      // A touch on the handle or title starts a drag; the ✕ and the profile row keep their taps (they answer first).
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 110 || g.vy > 0.9) useMenuSheet.getState().hide();
        else Animated.spring(y, SPRING).start();
      },
      onPanResponderTerminate: () => Animated.spring(y, SPRING).start(),
    }),
  ).current;

  const go = (href) => {
    hide();
    if (path !== href) router.navigate(href);
  };

  // Only the most specific match is active (/attendance/history, not also /attendance).
  const activeHref = items
    .flatMap((i) => [i.href, ...(i.children ?? []).map((ch) => ch.href)])
    .filter((h) => isActive(path, h))
    .sort((a, b) => b.length - a.length)[0];
  // The sidebar's own pages (My Dashboard, My Profile) first, then each sidebar group.
  const pages = items.filter(isScreenItem);
  const sections = [
    ...(pages.length ? [{ key: 'main', label: 'Main', tone: 'green', items: pages }] : []),
    ...items
      .filter((i) => !isScreenItem(i))
      .map((i) => ({ key: i.href, label: i.label, icon: i.icon, tone: GROUP_TONE[i.href] ?? 'slate', items: i.children })),
  ];

  const p = profileOf(me);
  const subtitle = [p.designation, p.employee_code].filter(Boolean).join(' · ');
  const backdrop = y.interpolate({ inputRange: [0, sheetH], outputRange: [0.55, 0], extrapolate: 'clamp' });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={hide}
      statusBarTranslucent
      navigationBarTranslucent>
      <View style={StyleSheet.absoluteFill}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#05100C', opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={hide} accessibilityLabel="Close menu" />
        </Animated.View>

        <Animated.View
          onLayout={(e) => setSheetH(e.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            {
              backgroundColor: c.card,
              maxHeight: screenH - insets.top - 24,
              paddingBottom: insets.bottom + 10,
              transform: [{ translateY: y }],
            },
          ]}>
          {/* Grab handle, title and the signed-in person: the part that can be dragged down. */}
          <View {...pan.panHandlers} style={styles.top}>
            <View style={[styles.handle, { backgroundColor: c.border }]} />
            <View style={styles.titleRow}>
              <Text style={{ flex: 1, color: c.text, fontSize: 19, fontWeight: '800' }}>Menu</Text>
              <Pressable
                onPress={hide}
                hitSlop={10}
                accessibilityLabel="Close menu"
                style={({ pressed }) => [styles.close, { backgroundColor: c.mutedBg, opacity: pressed ? 0.7 : 1 }]}>
                <Ionicons name="close" size={18} color={c.text} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => go('/profile')}
              accessibilityRole="button"
              accessibilityLabel="Open my profile"
              style={({ pressed }) => [
                styles.user,
                { backgroundColor: c.background, borderColor: c.border, opacity: pressed ? 0.85 : 1 },
              ]}>
              <MyAvatar size={46} fill={c.mutedBg} textColor={c.text} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={{ color: c.text, fontWeight: '700', fontSize: 15.5 }}>
                  {displayName(me)}
                </Text>
                {subtitle ? (
                  <Text numberOfLines={1} style={{ color: c.muted, fontSize: 12, marginTop: 1 }}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
              <View style={[styles.viewBtn, { backgroundColor: c.mutedBg }]}>
                <Text style={{ color: c.text, fontSize: 12, fontWeight: '700' }}>View</Text>
                <Ionicons name="chevron-forward" size={13} color={c.text} />
              </View>
            </Pressable>
          </View>

          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {sections.map((g) => {
              const [fg] = tone(c, g.tone);
              return (
                <View key={g.key} style={[styles.group, { backgroundColor: c.background, borderColor: c.border }]}>
                  <View style={styles.groupHead}>
                    {g.icon ? <Ionicons name={g.icon} size={15} color={fg} /> : null}
                    <Text style={[styles.groupLabel, { color: c.text }]}>{g.label}</Text>
                    <Text style={{ color: c.muted, fontSize: 11.5, fontWeight: '600' }}>{g.items.length}</Text>
                  </View>
                  <View style={styles.grid}>
                    {g.items.map((i) => (
                      <Tile
                        key={i.id ?? i.href}
                        item={i}
                        toneName={g.tone}
                        active={i.href === activeHref}
                        onPress={() => go(i.href)}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <View style={[styles.foot, { borderTopColor: c.border }]}>
            <Pressable
              onPress={() => {
                hide();
                signOut();
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.logout, { borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
              <Ionicons name="log-out-outline" size={18} color={c.text} />
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 14.5 }}>Log out</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  handle: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, marginTop: 9 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  user: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 1 },
  viewBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  body: { paddingHorizontal: 16, paddingBottom: 12, gap: 12 },
  group: { borderWidth: 1, borderRadius: 20, paddingTop: 12, paddingBottom: 6 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14 },
  groupLabel: { flex: 1, fontSize: 13.5, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 4, paddingTop: 4 },
  tile: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 3 },
  tileIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: 11.5, lineHeight: 14, textAlign: 'center' },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingTop: 10 },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
  },
});
