import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as WebBrowser from 'expo-web-browser';
import { Children, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Progress } from '@/ui/dashboard';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { attachmentStore } from '@/web/lib/attachments';

export const opt = (list) => list.map((x) => ({ value: x, label: x }));
export const todayISO = () => new Date().toISOString().slice(0, 10);
/** The web's toast. */
export const notify = (message, title = 'Performance') => Alert.alert(title, message);

export function Txt({ children, bold, small, color, strike, style, lines }) {
  const c = useColors();
  return (
    <Text
      numberOfLines={lines}
      style={[
        { color: color ?? c.text, fontSize: small ? 12.5 : 14, fontWeight: bold ? '700' : '400' },
        strike && { textDecorationLine: 'line-through', color: c.muted },
        style,
      ]}>
      {children}
    </Text>
  );
}

/** A wrapping row for badges and chips. */
export function Tags({ children, style }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }, style]}>{children}</View>
  );
}

/** Badge coloured from the class string the web's tone helpers return (goalTone, pipTone, …). */
export function ToneBadge({ label, cls = '' }) {
  const tone = cls.includes('destructive')
    ? 'danger'
    : cls.includes('gold')
      ? 'warning'
      : cls.includes('text-primary')
        ? 'success'
        : 'muted';
  return <Badge label={label} tone={tone} />;
}

/** Section heading with an optional description underneath. */
export function Heading({ title, sub, icon }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon ? <Ionicons name={icon} size={18} color={c.primary} /> : null}
        <Text style={{ color: c.text, fontWeight: '800', fontSize: 16, flexShrink: 1 }}>{title}</Text>
      </View>
      {sub ? <Muted style={{ fontSize: 13 }}>{sub}</Muted> : null}
    </View>
  );
}

/** Numbered form step (web SectionTitle). */
export function SectionTitle({ n, title, sub }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 13,
          backgroundColor: c.primarySoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Text style={{ color: c.primary, fontSize: 12, fontWeight: '800' }}>{n}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
      </View>
    </View>
  );
}

/** Small upper-case caption. */
export function Label({ children }) {
  const c = useColors();
  return (
    <Text style={{ color: c.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {children}
    </Text>
  );
}

/** Bordered block inside a card; tone: primary | gold | muted | danger. */
export function Box({ children, tone, dashed, style }) {
  const c = useColors();
  const [border, bg] = {
    primary: [c.primary, c.primarySoft],
    gold: [c.gold, c.goldSoft],
    muted: [c.border, c.mutedBg],
    danger: [c.danger, c.dangerSoft],
    none: [c.border, 'transparent'],
  }[tone ?? 'none'];
  return (
    <View
      style={[
        { borderWidth: 1, borderRadius: 10, padding: 10, gap: 8, borderColor: border, backgroundColor: bg },
        dashed && { borderStyle: 'dashed' },
        style,
      ]}>
      {children}
    </View>
  );
}

const shown = (v) => (v === undefined || v === null || v === '' ? '—' : v);

/** Two-up tiles: [[label, value]]. */
export function InfoGrid({ items }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([k, v]) => (
        <View
          key={k}
          style={{
            flexBasis: '45%',
            flexGrow: 1,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 10,
            padding: 10,
            gap: 2,
          }}>
          <Label>{k}</Label>
          <Txt bold small>
            {shown(v)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** Label above value, for long text (web KV). */
export function KV({ items }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map(([k, v]) => (
        <View key={k} style={{ gap: 2 }}>
          <Muted style={{ fontSize: 12 }}>{k}</Muted>
          <Txt>{shown(v)}</Txt>
        </View>
      ))}
    </View>
  );
}

/** 1–5 rating buttons; read-only without onChange. */
export function Pills({ value, onChange, label }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = (value ?? 0) >= n;
        return (
          <Pressable
            key={n}
            disabled={!onChange}
            onPress={() => onChange?.(n)}
            accessibilityRole="button"
            accessibilityLabel={`${label ? `${label}: ` : ''}${n} of 5`}
            accessibilityState={{ selected: on, disabled: !onChange }}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              borderWidth: 1,
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: on ? c.primary : c.border,
              backgroundColor: on ? c.primary : 'transparent',
              opacity: onChange || on ? 1 : 0.6,
            }}>
            <Text style={{ color: on ? c.primaryText : c.text, fontWeight: '700', fontSize: 13 }}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Pills with a caption above. */
export function RatingRow({ title, value, onChange }) {
  return (
    <View style={{ gap: 4 }}>
      <Label>{title}</Label>
      <Pills value={value} onChange={onChange} label={title} />
    </View>
  );
}

const ratingLabel = (n) => ['', 'Below expectations', 'Partially meets', 'Meets', 'Exceeds', 'Outstanding'][n] ?? '';

export function Stars({ value, onChange, size = 24, label }) {
  const c = useColors();
  return (
    <View
      accessible={!onChange}
      accessibilityLabel={
        !onChange ? `${label ? `${label}: ` : ''}${value ? `${value} of 5` : 'not rated'}` : undefined
      }
      style={{ flexDirection: 'row', gap: onChange ? 6 : 2 }}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = Boolean(value) && n <= value;
        const star = <Ionicons name={on ? 'star' : 'star-outline'} size={size} color={on ? c.gold : c.muted} />;
        return onChange ? (
          <Pressable
            key={n}
            onPress={() => onChange(n)}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={`${label ? `${label}: ` : ''}${n} of 5, ${ratingLabel(n)}`}
            accessibilityState={{ selected: on }}>
            {star}
          </Pressable>
        ) : (
          <View key={n}>{star}</View>
        );
      })}
    </View>
  );
}

export function CheckRow({ checked, onPress, disabled, children, label }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: Boolean(checked), disabled: Boolean(disabled) }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, opacity: disabled ? 0.6 : 1 }}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? c.primary : c.muted} />
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

/** Pill: removable (✕) with onRemove, toggle with onPress, plain otherwise. */
export function Chip({ label, onRemove, onPress, selected, icon }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onRemove ?? onPress}
      disabled={!onRemove && !onPress}
      accessibilityLabel={onRemove ? `Remove ${label}` : label}
      accessibilityState={onPress ? { selected: Boolean(selected) } : undefined}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        borderWidth: 1,
        borderColor: selected ? c.primary : c.border,
        backgroundColor: selected ? c.primarySoft : 'transparent',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
        maxWidth: '100%',
      }}>
      {icon ? <Ionicons name={icon} size={13} color={selected ? c.primary : c.muted} /> : null}
      <Text style={{ color: selected ? c.primary : c.text, fontSize: 12.5, flexShrink: 1 }}>
        {label}
        {onRemove ? ' ✕' : ''}
      </Text>
    </Pressable>
  );
}

export function ProgressLine({ label = 'Progress', value = 0 }) {
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Muted style={{ fontSize: 12 }}>{label}</Muted>
        <Txt bold small>
          {value}%
        </Txt>
      </View>
      <Progress value={(Number(value) || 0) / 100} />
    </View>
  );
}

/** Buttons side by side, wrapping two per line. */
export function Buttons({ children }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {Children.toArray(children).map((child, i) => (
        <View key={child.key ?? i} style={{ flexGrow: 1, flexBasis: '45%' }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function History({ items }) {
  if (!items?.length) return null;
  return (
    <View style={{ gap: 2 }}>
      {items.map((h, i) => (
        <Muted key={i} style={{ fontSize: 12 }}>
          {h.at} · {h.by} — {h.action}
        </Muted>
      ))}
    </View>
  );
}

export function Empty({ children }) {
  return (
    <Card>
      <Muted style={{ textAlign: 'center' }}>{children}</Muted>
    </Card>
  );
}

/** Web WorkflowStepper: the stages in a row, the current one highlighted. */
export function Stepper({ steps, active, failed, title, badge }) {
  const c = useColors();
  return (
    <Box>
      {title || badge ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Txt bold style={{ flex: 1 }}>
            {title}
          </Txt>
          {badge}
        </View>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        {steps.map((label, i) => {
          const done = i < active;
          const current = i === active;
          const colour = current && failed ? c.danger : done || current ? c.primary : c.border;
          return (
            <View
              key={label}
              accessible
              accessibilityLabel={`${i + 1}. ${label}${done ? ', done' : current ? (failed ? ', rejected' : ', current') : ''}`}
              style={{ flexGrow: 1, width: 74, alignItems: 'center', gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
                <View
                  style={{
                    flex: 1,
                    height: 2,
                    backgroundColor: i === 0 ? 'transparent' : done || current ? c.primary : c.border,
                  }}
                />
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    borderWidth: 2,
                    borderColor: colour,
                    backgroundColor: done ? c.primary : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                  {done ? (
                    <Ionicons name="checkmark" size={16} color={c.primaryText} />
                  ) : (
                    <Text style={{ color: current ? colour : c.muted, fontSize: 11, fontWeight: '800' }}>
                      {current && failed ? '!' : i + 1}
                    </Text>
                  )}
                </View>
                <View
                  style={{
                    flex: 1,
                    height: 2,
                    backgroundColor: i === steps.length - 1 ? 'transparent' : done ? c.primary : c.border,
                  }}
                />
              </View>
              <Text
                style={{
                  color: done || current ? c.text : c.muted,
                  fontSize: 10.5,
                  fontWeight: done || current ? '700' : '400',
                  textAlign: 'center',
                }}>
                {label}
              </Text>
            </View>
          );
        })}
      </ScrollView>
    </Box>
  );
}

const toNumber = (t) => {
  const s = String(t).trim().replace(',', '.');
  return s === '' || Number.isNaN(Number(s)) ? null : Number(s);
};

/** Numeric input that reports a number (or null when empty) while keeping what is being typed ("4."). */
export function NumberField({ value, onChange, ...props }) {
  const [text, setText] = useState(value === null || value === undefined ? '' : String(value));
  const display =
    toNumber(text) === (value ?? null) ? text : value === null || value === undefined ? '' : String(value);
  return (
    <Field
      keyboardType="decimal-pad"
      {...props}
      value={display}
      onChangeText={(t) => {
        setText(t);
        onChange(toNumber(t));
      }}
    />
  );
}

/* ---------------- Links & files ---------------- */

/** Only http(s) / mailto / tel links open; a bare host gets https (web safeUrl). */
export function safeUrl(url) {
  const v = String(url ?? '').trim();
  if (!v || v === '#' || v.startsWith('/')) return null;
  if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  return `https://${v}`;
}

export const openUrl = (url) =>
  (/^https?:/i.test(url) ? WebBrowser.openBrowserAsync(url) : Linking.openURL(url)).catch(() =>
    Alert.alert('Link', 'Could not open the link.'),
  );

export function LinkRow({ label, url }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => openUrl(url)}
      disabled={!url}
      accessibilityRole="link"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}>
      <Ionicons name="link-outline" size={15} color={url ? c.primary : c.muted} />
      <Text style={{ color: url ? c.primary : c.muted, fontSize: 13, textDecorationLine: 'underline', flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

// Same limits as the web's captureFiles (lib/attachments), which needs the browser's FileReader.
const MAX_FILE_BYTES = 1.5 * 1024 * 1024;
const MAX_FILES = 60;

async function remember(assets) {
  const entries = {};
  for (const a of assets) {
    const type = a.mimeType || 'application/octet-stream';
    let dataUrl = '';
    if ((a.size ?? 0) <= MAX_FILE_BYTES) {
      try {
        dataUrl = a.uri.startsWith('data:') ? a.uri : `data:${type};base64,${await new File(a.uri).base64()}`;
      } catch {
        dataUrl = ''; // unreadable: kept by name only
      }
    }
    entries[a.name] = { type, size: a.size ?? 0, dataUrl, on: Date.now() };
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
}

/** Opens the file picker, keeps the files like the web does and returns their names. */
export async function pickFiles(multiple = true) {
  try {
    const result = await DocumentPicker.getDocumentAsync({ multiple, copyToCacheDirectory: true });
    if (result.canceled) return [];
    await remember(result.assets);
    return result.assets.map((a) => a.name);
  } catch (e) {
    Alert.alert('Attachment', e?.message || 'The file could not be opened.');
    return [];
  }
}

/** File names as chips; removable with onRemove. */
export function FileChips({ files, onRemove }) {
  if (!files?.length) return null;
  return (
    <Tags>
      {files.map((f, i) => (
        <Chip key={`${f}-${i}`} label={f} icon="attach-outline" onRemove={onRemove ? () => onRemove(f) : undefined} />
      ))}
    </Tags>
  );
}

/** Web AttachmentsInput: file names with remove chips. */
export function Attachments({ value, onChange, label = 'Attachments', hint }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      <Button
        title="Add file"
        variant="outline"
        onPress={async () => {
          const names = await pickFiles(true);
          if (names.length) onChange(Array.from(new Set([...value, ...names])));
        }}
      />
      <FileChips files={value} onRemove={(f) => onChange(value.filter((x) => x !== f))} />
      <Muted style={{ fontSize: 12 }}>
        {hint ?? 'PDF / DOCX / images · file names are recorded in this UI-only build'}
      </Muted>
    </View>
  );
}
