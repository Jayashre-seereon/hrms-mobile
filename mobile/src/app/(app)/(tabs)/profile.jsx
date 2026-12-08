import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, RefreshControl, Text, View } from 'react-native';
import { resolveApiUrl } from '@/api/documents';
import { deleteMyPhoto, downloadMyIdCard, parseApiError, uploadMyPhoto } from '@/api/profile';
import { MyRecord } from '@/features/profile/MyRecord';
import { Personalisation } from '@/features/profile/Personalisation';
import { Security } from '@/features/profile/Security';
import { RecordExtras } from '@/features/self/RecordExtras';
import { errorMessage } from '@/lib/api';
import { TabHeader } from '@/ui/BackButton';
import { displayName, profileOf, useSession } from '@/store/session';
import { Button, Muted, Screen } from '@/ui/components';
import { Segments } from '@/ui/kit';
import { MyAvatar } from '@/ui/MyAvatar';
import { useColors } from '@/ui/theme';
const PHOTO_EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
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
/** My profile (web MyProfileView): photo, full record, sign-in & security. */
export default function ProfileScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const me = useSession((s) => s.me);
  const refreshMe = useSession((s) => s.refreshMe);
  const signOut = useSession((s) => s.signOut);
  const [tab, setTab] = useState('record');
  const [refreshing, setRefreshing] = useState(false);
  const retried = useRef(false);
  const p = profileOf(me);
  const name = displayName(me);
  const photo = resolveApiUrl(p.profile_photo_url);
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
    mutationFn: async (action) => {
      if (action === 'remove') await deleteMyPhoto();
      else {
        const asset = await pickPhoto();
        if (!asset) return;
        await uploadMyPhoto(asset);
      }
      retried.current = false;
      await refreshMe();
      Alert.alert('Profile photo', action === 'remove' ? 'Profile picture removed' : 'Profile picture updated');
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
        <View style={{ alignItems: 'center', gap: 8 }}>
          <MyAvatar size={80} fill={c.primary} onPhotoError={onPhotoError} />
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{name}</Text>
          <Muted>{[p.designation, p.department, p.branch_name].filter(Boolean).join(' · ')}</Muted>
          <Muted>{[p.email, p.phone, p.employee_code].filter(Boolean).join(' · ')}</Muted>
          {p.employee_id ? (
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              <Button
                title="Download ID card"
                variant="outline"
                loading={idCard.isPending}
                onPress={() => idCard.mutate()}
              />
              <Button
                title={photo ? 'Change photo' : 'Add photo'}
                variant="outline"
                loading={photoChange.isPending}
                onPress={() => photoChange.mutate('upload')}
              />
              {photo ? (
                <Button
                  title="Remove"
                  variant="outline"
                  disabled={photoChange.isPending}
                  onPress={() =>
                    Alert.alert('Profile photo', 'Remove your profile photo?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive', onPress: () => photoChange.mutate('remove') },
                    ])
                  }
                />
              ) : null}
            </View>
          ) : null}
        </View>
        <Muted style={{ textAlign: 'center', fontSize: 12 }}>
          Your record as maintained by HR, plus your own personalisation — photo or avatar, font, light / dark and
          background. Other record changes go through your HR team.
        </Muted>

        <Segments
          value={tab}
          onChange={setTab}
          options={[
            { value: 'record', label: 'My record' },
            { value: 'security', label: 'Security' },
            { value: 'appearance', label: 'Appearance' },
          ]}
        />
        {tab === 'record' ? (
          <>
            <MyRecord />
            {p.employee_id ? <RecordExtras /> : null}
          </>
        ) : null}
        {tab === 'security' ? <Security /> : null}
        {tab === 'appearance' ? <Personalisation /> : null}
        <Button title="Sign out" variant="outline" onPress={signOut} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
