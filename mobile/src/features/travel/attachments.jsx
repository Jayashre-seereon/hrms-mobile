import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { saveBytes, saveText } from '@/lib/files';
import { Button, Muted } from '@/ui/components';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { attachmentStore, isImageName, isPdfName } from '@/web/lib/attachments';

// The web's attachment store (src/lib/attachments) with the phone's file picker instead of <input type="file">.
const MAX_FILE_BYTES = 1.5 * 1024 * 1024; // files above this are kept by name only (as on the web)
const MAX_FILES = 60;

async function dataUrlOf(asset, type) {
  try {
    if (asset.uri.startsWith('data:')) return asset.uri;
    const file = new File(asset.uri);
    if ((asset.size ?? file.size ?? 0) > MAX_FILE_BYTES) return '';
    return `data:${type};base64,${await file.base64()}`;
  } catch {
    return '';
  }
}

/** Opens the file picker, captures the files for later viewing and returns their names ([] when cancelled). */
export async function pickFiles({ type = '*/*', multiple = false } = {}) {
  try {
    const result = await DocumentPicker.getDocumentAsync({ type, multiple });
    if (result.canceled) return [];
    const entries = {};
    for (const asset of result.assets) {
      const mime = asset.mimeType || 'application/octet-stream';
      entries[asset.name] = {
        type: mime,
        size: asset.size ?? 0,
        dataUrl: (asset.size ?? 0) > MAX_FILE_BYTES ? '' : await dataUrlOf(asset, mime),
        on: Date.now(),
      };
    }
    attachmentStore.set((prev) => {
      const merged = { ...prev, ...entries };
      const names = Object.keys(merged);
      if (names.length > MAX_FILES)
        names
          .sort((a, b) => (merged[a].on ?? 0) - (merged[b].on ?? 0))
          .slice(0, names.length - MAX_FILES)
          .forEach((n) => delete merged[n]);
      return merged;
    });
    return result.assets.map((a) => a.name);
  } catch (e) {
    Alert.alert('Attachment', e?.message || 'The file could not be picked.');
    return [];
  }
}

const fmtSize = (b) =>
  b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;

const bytesOf = (dataUrl) =>
  Uint8Array.from(globalThis.atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (ch) => ch.charCodeAt(0));

// A named hook so the React Compiler re-reads the file when the store changes.
const useAttachments = () => attachmentStore.use();

function Viewer({ name, context, onClose }) {
  const file = useAttachments()[name] ?? null;
  const image = Boolean(file?.dataUrl) && (isImageName(name) || file.type.startsWith('image/'));
  const pdf = Boolean(file?.dataUrl) && (isPdfName(name) || file.type === 'application/pdf');
  const download = async () => {
    try {
      if (file?.dataUrl) await saveBytes(bytesOf(file.dataUrl), name, file.type);
      else await saveText(`${context}\n${name}`, name, 'text/plain');
    } catch (e) {
      Alert.alert('Download', e?.message || 'The file could not be saved.');
    }
  };
  const hint = [
    context,
    file ? `${fmtSize(file.size)} · uploaded ${new Date(file.on).toLocaleDateString('en-IN')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Sheet visible title={name} hint={hint} action="Download" onAction={download} onClose={onClose}>
      {image ? (
        <Image
          source={{ uri: file.dataUrl }}
          accessibilityLabel={name}
          resizeMode="contain"
          style={{ width: '100%', height: 340 }}
        />
      ) : (
        <Muted>
          {pdf
            ? 'PDF files open outside the app — use Download.'
            : file
              ? 'This file type has no inline preview — use Download.'
              : 'Document preview (demo build): the original was uploaded in another session, so a placeholder is shown. In production the file is served from document storage.'}
        </Muted>
      )}
    </Sheet>
  );
}

function Chip({ label, icon = 'attach', onPress, onRemove }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress ?? onRemove}
      disabled={!onPress && !onRemove}
      accessibilityLabel={onPress ? `View ${label}` : onRemove ? `Remove ${label}` : label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        maxWidth: '100%',
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 5,
      }}>
      <Ionicons name={icon} size={13} color={c.primary} />
      <Text numberOfLines={1} style={{ color: c.text, fontSize: 12.5, flexShrink: 1 }}>
        {label}
      </Text>
      {onRemove ? <Ionicons name="close" size={14} color={c.muted} /> : null}
    </Pressable>
  );
}

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: 6 };

/** Chips for a record's attachments: tap to view / download; an empty list renders nothing. */
export function AttachmentChips({ names = [], context = '' }) {
  const [open, setOpen] = useState(null);
  const list = (Array.isArray(names) ? names : [names]).filter(Boolean);
  if (!list.length) return null;
  return (
    <View style={wrap}>
      {list.map((n, i) => (
        <Chip key={`${n}-${i}`} label={n} onPress={() => setOpen(n)} />
      ))}
      {open ? <Viewer name={open} context={context} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

/** File names shown as plain labels (where the web shows badges without a viewer). */
export function FileBadges({ names = [] }) {
  if (!names.length) return null;
  return (
    <View style={wrap}>
      {names.map((n, i) => (
        <Chip key={`${n}-${i}`} label={n} />
      ))}
    </View>
  );
}

/** One "choose a file" field: a button and the chosen file's name. */
export function FilePick({ label, button = 'Choose file', value, onChange, type, hint }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      <Button
        title={button}
        variant="outline"
        onPress={async () => {
          const [name] = await pickFiles({ type });
          if (name) onChange(name);
        }}
      />
      {value ? <AttachmentChips names={[value]} context={label} /> : null}
      {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
    </View>
  );
}

/** The web AttachmentsInput: several files, each removable. */
export function AttachmentsInput({ value, onChange, label = 'Attachments', hint }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      <Button
        title="Add file"
        variant="outline"
        onPress={async () => {
          const names = await pickFiles({ multiple: true });
          if (names.length) onChange(Array.from(new Set([...value, ...names])));
        }}
      />
      {value.length ? (
        <View style={wrap}>
          {value.map((f) => (
            <Chip key={f} label={f} onRemove={() => onChange(value.filter((x) => x !== f))} />
          ))}
        </View>
      ) : null}
      <Muted style={{ fontSize: 12 }}>
        {hint ?? 'PDF / DOCX / images · file names are recorded in this UI-only build'}
      </Muted>
    </View>
  );
}
