/** Building blocks of the company create / edit form (web TenantStructure CompanyDialog). */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { uploadFile } from '@/api/admin/organisation';
import { resolveApiUrl } from '@/api/documents';
import { errorMessage } from '@/lib/api';
import { Field, Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';

/** The web dialog's tab bar: icon + label, the active one underlined. Scrolls sideways to the active tab. */
export function FormTabs({ tabs, value, onChange }) {
  const c = useColors();
  const scroll = useRef(null);
  const [offsets, setOffsets] = useState({});
  const x = offsets[value];
  useEffect(() => {
    if (x !== undefined) scroll.current?.scrollTo({ x: Math.max(0, x - 48), animated: true });
  }, [x]);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, borderBottomWidth: 1, borderBottomColor: c.border }}>
      {tabs.map((t) => {
        const on = t.id === value;
        const color = on ? c.primary : c.muted;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            onLayout={(e) => {
              const left = e.nativeEvent.layout.x;
              setOffsets((o) => (o[t.id] === left ? o : { ...o, [t.id]: left }));
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.tab, { borderBottomColor: on ? c.primary : 'transparent' }]}>
            <Ionicons name={t.icon} size={15} color={color} />
            <Text style={{ color, fontSize: 13, fontWeight: on ? '700' : '500' }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Field label with the red star of a required field. */
export function Required({ children }) {
  const c = useColors();
  return (
    <>
      {children} <Text style={{ color: c.danger }}>*</Text>
    </>
  );
}

/** A form field with the web's small help text under it. */
export function HintField({ hint, ...props }) {
  return (
    <View style={{ gap: 4 }}>
      <Field {...props} />
      {hint && !props.error ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
    </View>
  );
}

const WORK_EXTENSIONS = ['com', 'in', 'co.in', 'org', 'net', 'io'];

/** "@" + domain + "." + extension. Nothing can be typed before the "@". */
export function WorkEmailPrefix({ domain, ext, preview, onDomain, onExt }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>
        <Required>Work Email Prefix</Required>
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={[styles.at, { borderColor: c.border, backgroundColor: c.mutedBg }]}>
          <Text style={{ color: c.muted, fontSize: 16 }}>@</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Field
            value={domain}
            onChangeText={(x) => onDomain(x.toLowerCase().replace(/[^a-z0-9.-]/g, ''))}
            placeholder="company_name"
            accessibilityLabel="Work email domain"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <Text style={{ color: c.muted, fontSize: 16 }}>.</Text>
        <View style={{ width: 88 }}>
          <Field
            value={ext}
            onChangeText={(x) => onExt(x.toLowerCase().replace(/[^a-z.]/g, ''))}
            placeholder="com"
            accessibilityLabel="Work email extension"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {WORK_EXTENSIONS.map((x) => {
          const on = x === ext;
          return (
            <Pressable
              key={x}
              onPress={() => onExt(x)}
              accessibilityRole="button"
              style={[styles.chip, { borderColor: on ? c.primary : c.border, backgroundColor: on ? c.primarySoft : c.card }]}>
              <Text style={{ color: on ? c.primary : c.muted, fontSize: 12, fontWeight: '600' }}>{x}</Text>
            </Pressable>
          );
        })}
      </View>
      <Muted style={{ fontSize: 12 }}>
        Employee work emails will use <Text style={{ color: c.text, fontWeight: '700' }}>{preview}</Text>. Nothing can be
        entered before the @.
      </Muted>
    </View>
  );
}

/** Picks a file and sends it to POST /super-admin/upload (folder "companies"). */
function useUpload(accept, onUploaded) {
  const [busy, setBusy] = useState(false);
  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: accept, copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    setBusy(true);
    try {
      const url = await uploadFile(res.assets[0], 'companies');
      if (typeof url !== 'string' || !url) throw new Error('The server did not return a file address.');
      onUploaded(url);
    } catch (err) {
      Alert.alert('Upload', errorMessage(err, 'Could not upload the file.'));
    } finally {
      setBusy(false);
    }
  };
  return { busy, pick };
}

function UploadButtons({ label, busy, onPick, onRemove, name }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Pressable
        onPress={onPick}
        disabled={busy}
        accessibilityRole="button"
        style={[styles.upload, { borderColor: c.border, backgroundColor: c.card }]}>
        {busy ? (
          <ActivityIndicator size="small" color={c.primary} />
        ) : (
          <Ionicons name="cloud-upload-outline" size={16} color={c.text} />
        )}
        <Text style={{ color: c.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
      </Pressable>
      {onRemove ? (
        <Pressable onPress={onRemove} disabled={busy} hitSlop={10} accessibilityLabel={`Remove ${name}`}>
          <Ionicons name="close" size={20} color={c.danger} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function LogoCard({ url, onChange }) {
  const c = useColors();
  const { busy, pick } = useUpload(['image/*'], onChange);
  return (
    <View style={[styles.box, { borderColor: c.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={[styles.logo, { borderColor: c.border, backgroundColor: c.card }]}>
          {url ? (
            <Image source={{ uri: resolveApiUrl(url) }} style={{ width: 48, height: 48 }} contentFit="contain" />
          ) : (
            <Ionicons name="business-outline" size={24} color={c.muted} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.boxTitle, { color: c.text }]}>Company Logo</Text>
          <Muted style={{ fontSize: 12 }}>PNG, JPG, or SVG (Shown across this company&apos;s portals and payslips)</Muted>
        </View>
      </View>
      <UploadButtons
        label={url ? 'Change' : 'Upload'}
        name="logo"
        busy={busy}
        onPick={pick}
        onRemove={url ? () => onChange('') : undefined}
      />
    </View>
  );
}

/** One document of the Documents tab: view the uploaded file, replace it or remove it. */
export function DocumentCard({ icon, color, title, hint, viewLabel, url, onChange }) {
  const c = useColors();
  const { busy, pick } = useUpload(['application/pdf', 'image/*'], onChange);
  const view = () =>
    WebBrowser.openBrowserAsync(resolveApiUrl(url)).catch(() => Alert.alert(title, 'Could not open the file.'));
  return (
    <View style={[styles.box, { borderColor: c.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Ionicons name={icon} size={30} color={color} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.boxTitle, { color: c.text }]}>{title}</Text>
          {url ? (
            <Pressable
              onPress={view}
              hitSlop={6}
              accessibilityRole="link"
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '600' }}>{viewLabel}</Text>
              <Ionicons name="open-outline" size={13} color={c.primary} />
            </Pressable>
          ) : (
            <Muted style={{ fontSize: 12 }}>{hint}</Muted>
          )}
        </View>
      </View>
      <UploadButtons
        label={url ? 'Replace' : 'Upload PDF'}
        name={title}
        busy={busy}
        onPick={pick}
        onRemove={url ? () => onChange('') : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 11, borderBottomWidth: 2 },
  at: { height: 48, width: 36, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  box: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 12 },
  boxTitle: { fontSize: 13.5, fontWeight: '700' },
  logo: { width: 56, height: 56, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  upload: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, height: 38 },
});
