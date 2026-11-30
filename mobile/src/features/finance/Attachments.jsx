import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Button, Card, Muted } from '@/ui/components';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { attachmentStore, isImageName } from '@/web/lib/attachments';
import { downloadAttachment, pickFiles } from './files';
import { Strong, Wrap } from './parts';

const fmtSize = (b) =>
  b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;

function Viewer({ name, context, onClose }) {
  const c = useColors();
  const file = attachmentStore.use()[name] ?? null;
  const image = file?.dataUrl && (isImageName(name) || file.type.startsWith('image/'));
  return (
    <Sheet
      visible
      title={name}
      hint={`${context}${file ? ` · ${fmtSize(file.size)} · uploaded ${new Date(file.on).toLocaleDateString('en-IN')}` : ''}`}
      action="Download"
      onAction={() => downloadAttachment(name, `${context}\n${name}`)}
      onClose={onClose}>
      {image ? (
        <Image
          source={{ uri: file.dataUrl }}
          resizeMode="contain"
          style={{ width: '100%', height: 320, borderWidth: 1, borderColor: c.border, borderRadius: 10 }}
        />
      ) : (
        <Card style={{ gap: 8 }}>
          <Ionicons name="document-text-outline" size={28} color={c.primary} />
          <Strong>{name}</Strong>
          {context ? <Muted style={{ fontSize: 12 }}>{context}</Muted> : null}
          {[100, 92, 96, 70, 88, 40].map((w, i) => (
            <View key={i} style={{ width: `${w}%`, height: 8, borderRadius: 4, backgroundColor: c.mutedBg }} />
          ))}
          <Muted style={{ fontSize: 11 }}>
            {file
              ? 'This file type has no inline preview — use Download.'
              : 'Document preview (demo build): the original was uploaded in another session, so a placeholder is shown. In production the file is served from document storage.'}
          </Muted>
        </Card>
      )}
    </Sheet>
  );
}

function Chip({ name, icon, onPress, onRemove }) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        maxWidth: '100%',
        borderWidth: 1,
        borderColor: c.border,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
      }}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityLabel={`View ${name}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
        <Ionicons name="attach-outline" size={14} color={c.muted} />
        <Text numberOfLines={1} style={{ color: c.text, fontSize: 12, flexShrink: 1 }}>
          {name}
        </Text>
        {icon ? <Ionicons name={icon} size={13} color={c.muted} /> : null}
      </Pressable>
      {onRemove ? (
        <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel={`Remove ${name}`}>
          <Ionicons name="close" size={15} color={c.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Chips for a record's attachments: tap to view; an empty list renders nothing. */
export function AttachmentChips({ names = [], context = '' }) {
  const [open, setOpen] = useState(null);
  const list = (Array.isArray(names) ? names : [names]).filter(Boolean);
  if (!list.length) return null;
  return (
    <Wrap>
      {list.map((n, i) => (
        <Chip key={`${n}-${i}`} name={n} icon="eye-outline" onPress={() => setOpen(n)} />
      ))}
      {open ? <Viewer name={open} context={context} onClose={() => setOpen(null)} /> : null}
    </Wrap>
  );
}

/** "Add file" with removable chips (web AttachmentsInput). */
export function AttachmentsInput({ value, onChange, label = 'Attachments', hint }) {
  return (
    <View style={{ gap: 6 }}>
      <Strong>{label}</Strong>
      <Button
        title="Add file"
        variant="outline"
        onPress={async () => {
          const names = await pickFiles({ multiple: true });
          if (names.length) onChange(Array.from(new Set([...value, ...names])));
        }}
      />
      {value.length ? (
        <Wrap>
          {value.map((f) => (
            <Chip key={f} name={f} onRemove={() => onChange(value.filter((x) => x !== f))} />
          ))}
        </Wrap>
      ) : null}
      <Muted style={{ fontSize: 12 }}>
        {hint ?? 'PDF / DOCX / images · file names are recorded in this UI-only build'}
      </Muted>
    </View>
  );
}
