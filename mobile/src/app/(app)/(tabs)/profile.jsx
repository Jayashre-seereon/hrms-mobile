import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { downloadMyIdCard, downloadMyVisitingCard, parseApiError, uploadMyPhoto } from '@/api/profile';
import { EditProfileModal } from '@/features/profile/EditProfileModal';
import { MyRecord, RECORD_TABS } from '@/features/profile/MyRecord';
import { join, TabStrip } from '@/features/profile/parts';
import { Security } from '@/features/profile/Security';
import { errorMessage } from '@/lib/api';
import { TabHeader } from '@/ui/BackButton';
import { displayName, profileOf, useSession } from '@/store/session';
import { Button, Card, Muted, Screen } from '@/ui/components';
import { MyAvatar } from '@/ui/MyAvatar';
import { useColors } from '@/ui/theme';

const PHOTO_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
/** One row of tabs: the record's tabs, then sign-in & security. */
const TABS = [...RECORD_TABS, { value: 'security', label: 'Security' }];
/** The Edit Profile tab that holds what the current view shows. */
const EDIT_TAB = { personal: 'personal', job: 'job', ids: 'legal', documents: 'legal' };

/** One of the header's three buttons (web: Edit profile, Download ID card, Change photo): icon over a short label. */
function Action({ icon, label, onPress, busy }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, { borderColor: c.border, backgroundColor: c.card, opacity: pressed ? 0.7 : 1 }]}>
      {busy ? <ActivityIndicator size="small" color={c.text} /> : <Ionicons name={icon} size={15} color={c.text} />}
      <Text style={{ color: c.text, fontSize: 11.5, fontWeight: '600' }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Opens the gallery; returns an uploadable asset, or null when cancelled. */
async function pickPhoto() {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
  });
  const a = res.canceled ? null : res.assets?.[0];
  if (!a) return null;
  const mimeType = a.mimeType ?? 'image/jpeg';
  // The backend checks that the extension matches the content, so the name is built from the type.
  const ext = PHOTO_EXT[mimeType];
  if (!ext) throw new Error('Use a JPG, PNG or WebP image.');
  if (a.fileSize && a.fileSize > MAX_PHOTO_BYTES) throw new Error('The photo must be 2 MB or smaller.');
  return { uri: a.uri, name: `photo.${ext}`, mimeType, file: a.file };
}

/**
 * My profile (web MyProfileView). The header holds who you are and the same three buttons as web: Edit profile,
 * ID card and Change photo (tapping the photo changes it too). Under it one row of tabs: your record, then Security.
 */
export default function ProfileScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const refreshMe = useSession((s) => s.refreshMe);
  const signOut = useSession((s) => s.signOut);
  const [tab, setTab] = useState('personal');
  const [editing, setEditing] = useState(null); // tab the Edit Profile popup opens on
  const [refreshing, setRefreshing] = useState(false);
  const retried = useRef(false);
  const p = profileOf(me);
  const linked = Boolean(p.employee_id);
  const onRefresh = async () => {
    setRefreshing(true);
    retried.current = false;
    try {
      await Promise.all([refreshMe(), qc.invalidateQueries({ queryKey: ['me'] })]);
    } catch {
      // keep the last loaded profile
    } finally {
      setRefreshing(false);
    }
  };
  const photoChange = useMutation({
    mutationFn: async () => {
      const asset = await pickPhoto();
      if (!asset) return;
      await uploadMyPhoto(asset);
      retried.current = false;
      await refreshMe();
      Alert.alert('Profile photo', 'Profile picture updated');
    },
    onError: (err) =>
      Alert.alert('Profile photo', parseApiError(err).fields.photo || errorMessage(err, 'Could not update the photo.')),
  });
  // Own ID card (PDF, front + back) in the company's logo and colour (web MyProfileView "Download ID card").
  const idCard = useMutation({
    mutationFn: () => downloadMyIdCard(p.employee_code),
    onSuccess: () => Alert.alert('ID card', 'ID card downloaded'),
    onError: (err) => Alert.alert('ID card', errorMessage(err, 'Could not download your ID card.')),
  });
  // Own visiting card (PDF, front + back); only the employee sees it (web MyProfileView "Download visiting card").
  const visitingCard = useMutation({
    mutationFn: () => downloadMyVisitingCard(p.employee_code),
    onSuccess: () => Alert.alert('Visiting card', 'Visiting card downloaded'),
    onError: (err) => Alert.alert('Visiting card', errorMessage(err, 'Could not download your visiting card.')),
  });
  // The signed photo URL expires (~15 min): refetch /me once for a fresh one.
  const onPhotoError = () => {
    if (retried.current) return;
    retried.current = true;
    refreshMe().catch(() => {});
  };
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <TabHeader title="My Profile" />
        <Card style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Pressable
              onPress={() => photoChange.mutate()}
              disabled={!linked || photoChange.isPending}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
              style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
              <MyAvatar size={72} fill={c.mutedBg} textColor={c.text} onPhotoError={onPhotoError} />
              {photoChange.isPending ? (
                <View style={[styles.avatarBusy, { backgroundColor: c.card + 'B3' }]}>
                  <ActivityIndicator color={c.text} />
                </View>
              ) : null}
              {linked ? (
                <View style={[styles.camera, { backgroundColor: c.card, borderColor: c.border }]}>
                  <Ionicons name="camera-outline" size={14} color={c.text} />
                </View>
              ) : null}
            </Pressable>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ color: c.text, fontSize: 19, fontWeight: '700' }} numberOfLines={2}>
                {displayName(me)}
              </Text>
              {join(p.designation, p.department) ? (
                <Muted style={{ fontSize: 13.5 }}>{join(p.designation, p.department)}</Muted>
              ) : null}
              {join(p.employee_code, p.branch_name) ? (
                <Muted style={{ fontSize: 13.5 }}>{join(p.employee_code, p.branch_name)}</Muted>
              ) : null}
            </View>
          </View>
          {linked ? (
            // Two per row on a phone, all four in one row on a tablet (Action minWidth).
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Action icon="create-outline" label="Edit profile" onPress={() => setEditing(EDIT_TAB[tab] ?? 'personal')} />
              <Action icon="card-outline" label="ID card" busy={idCard.isPending} onPress={() => idCard.mutate()} />
              <Action
                icon="id-card-outline" // a person on a card, like the web's Contact icon
                label="Visiting card"
                busy={visitingCard.isPending}
                onPress={() => visitingCard.mutate()}
              />
              <Action
                icon="camera-outline"
                label="Change photo"
                busy={photoChange.isPending}
                onPress={() => photoChange.mutate()}
              />
            </View>
          ) : null}
        </Card>

        <TabStrip value={tab} onChange={setTab} options={TABS} />
        {tab === 'security' ? <Security /> : <MyRecord tab={tab} />}

        <Button title="Sign out" icon="log-out-outline" variant="outline" onPress={signOut} />
      </Screen>
      <EditProfileModal open={Boolean(editing)} tab={editing ?? 'personal'} onClose={() => setEditing(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  action: {
    flex: 1,
    minWidth: 130,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 10,
  },
  avatarBusy: { ...StyleSheet.absoluteFillObject, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  camera: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
