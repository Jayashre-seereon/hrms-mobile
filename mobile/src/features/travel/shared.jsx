import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { AttachmentChips } from '@/features/travel/attachments';
import { useAccess } from '@/lib/access';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { StatTile } from '@/ui/dashboard';
import { Badge, Header, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { canOpen, ROLE_SUMMARY, useCurrentUser } from '@/web/features/auth/data/auth-session';

// Small building blocks shared by the Tours and Assets screens.

/** A wrapping row for badges and chips. */
export function Chips({ children, style }) {
  return <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }, style]}>{children}</View>;
}

export function Heading({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontWeight: '800', fontSize: 15 }, style]}>{children}</Text>;
}

export function Strong({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontWeight: '600', fontSize: 14 }, style]}>{children}</Text>;
}

export function Body({ children }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontSize: 14 }}>{children}</Text>;
}

export const Small = ({ children, style }) => <Muted style={[{ fontSize: 12 }, style]}>{children}</Muted>;

/** A bordered block inside a card (a table row of the web, shown as a card). */
export function Box({ children, onPress, style }) {
  const c = useColors();
  const box = [{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 10, gap: 6 }, style];
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [...box, { opacity: pressed ? 0.8 : 1 }]}>
      {children}
    </Pressable>
  ) : (
    <View style={box}>{children}</View>
  );
}

/** Buttons side by side, two per row: [{ title, onPress, variant, disabled }]; falsy entries are skipped. */
export function Actions({ items }) {
  const shown = items.filter(Boolean);
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {shown.map((a) => (
        <View key={a.title} style={{ minWidth: '47%', flexGrow: 1 }}>
          <Button {...a} />
        </View>
      ))}
    </View>
  );
}

/** KPI tiles, two per row so that rupee amounts fit. */
export function TileGrid({ tiles }) {
  const rows = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={{ gap: 10 }}>
      {rows.map((row) => (
        <View key={row[0].label} style={{ flexDirection: 'row', gap: 10 }}>
          {row.map((t) => (
            <StatTile key={t.label} {...t} />
          ))}
        </View>
      ))}
    </View>
  );
}

export function CheckRow({ label, checked, onToggle }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => onToggle(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? c.primary : c.muted} />
      <Text style={{ color: c.text, fontSize: 14, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

/** Stands in for the web's window.prompt. With `emptyMessage` an empty reason is reported, else it cannot be sent. */
export function ReasonSheet({ title, action = 'Reject', emptyMessage, onSubmit, onClose }) {
  const [reason, setReason] = useState('');
  return (
    <Sheet
      visible
      title={title}
      action={action}
      disabled={!emptyMessage && !reason.trim()}
      onClose={onClose}
      onAction={() => {
        const text = reason.trim();
        onClose();
        if (text) onSubmit(text);
        else Alert.alert(title, emptyMessage);
      }}>
      <Field label="Reason" value={reason} onChangeText={setReason} multiline />
    </Sheet>
  );
}

/** The web shells' route guard: the company must have the module and the role must be able to open the screen. */
export function Gate({ webPath, module, title, children }) {
  const router = useRouter();
  const me = useCurrentUser();
  const { hasModule } = useAccess();
  const moduleOk = hasModule(module);
  if (moduleOk && canOpen(me.role, webPath)) return children;
  return (
    <Page>
      <Header title={title} />
      <Card>
        <Heading>{moduleOk ? 'Access restricted' : 'Module not available'}</Heading>
        <Muted>
          {moduleOk
            ? `Your ${me.role} role does not include this screen.`
            : 'This module is not available for your company.'}
        </Muted>
        {moduleOk && ROLE_SUMMARY[me.role] ? <Small>Access scope: {ROLE_SUMMARY[me.role].scope}</Small> : null}
        <Button title="Go to my dashboard" onPress={() => router.replace('/')} />
      </Card>
    </Page>
  );
}

/* ------------------------------------------------------------------ */
/* "Tap a row → see the whole record" (web RecordDetailDialog)        */
/* ------------------------------------------------------------------ */

const MONEY =
  /(amount|cost|ctc|salary|net|gross|deduction|premium|price|value|budget|fee|charge|advance|payable|bonus|emi|principal|balance|encash|gratuity|hike)/i;
const NOT_MONEY = /(days|count|hours|pct|percent|rate|score|rating|seats|no$|number)/i;
const FILE_KEY =
  /^(attachment|attachments|documents|document|bills|billFiles|files|cv|resume|cvFile|proofFile|supportingDocs?|letterFile)$/i;
const FILE_NAME = /\.(pdf|png|jpe?g|gif|webp|docx?|xlsx?|csv|txt|zip|eml|msg)$/i;

const humanise = (k) =>
  k
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\bid\b/i, 'ID')
    .replace(/^./, (c) => c.toUpperCase());

const isPlain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function textOf(key, v) {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'number')
    return MONEY.test(key) && !NOT_MONEY.test(key) ? `₹ ${v.toLocaleString('en-IN')}` : v.toLocaleString('en-IN');
  return String(v);
}

function Value({ name, label, value: v }) {
  const strings = Array.isArray(v) && v.length > 0 && v.every((x) => typeof x !== 'object');
  const fileList = FILE_KEY.test(name) && v && (typeof v === 'string' || strings);
  const fileName = typeof v === 'string' && FILE_NAME.test(v.trim()) && !/\s.*\s.*\s/.test(v.trim());
  if (fileList || fileName)
    return (
      <View style={{ gap: 4 }}>
        <Small>{label}</Small>
        <AttachmentChips names={fileList ? v : [v.trim()]} context={humanise(name)} />
      </View>
    );
  if (strings)
    return (
      <View style={{ gap: 4 }}>
        <Small>{label}</Small>
        <Chips>
          {v.map((x, i) => (
            <Badge key={i} label={String(x)} tone="muted" />
          ))}
        </Chips>
      </View>
    );
  if ((Array.isArray(v) && v.length) || isPlain(v))
    return (
      <View style={{ gap: 6 }}>
        <Small>{label}</Small>
        {(Array.isArray(v) ? v.filter(isPlain) : [v]).map((row, i) => (
          <Box key={i}>
            {Object.entries(row).map(([k, x]) => (
              <Value key={k} name={k} label={humanise(k)} value={x} />
            ))}
          </Box>
        ))}
      </View>
    );
  return <Row label={label} value={textOf(name, v)} />;
}

export function RecordSheet({ title, subtitle, badges, record, labels = {}, sections, onClose }) {
  const used = new Set(sections.flatMap((s) => s.keys));
  const rest = Object.keys(record).filter((k) => !used.has(k));
  const all = rest.length ? [...sections, { title: 'Other details', keys: rest }] : sections;
  return (
    <Sheet visible title={title} hint={subtitle} onClose={onClose}>
      {badges ? <Chips>{badges}</Chips> : null}
      {all.map((s) => {
        const keys = s.keys.filter((k) => k in record);
        if (!keys.length) return null;
        return (
          <Card key={s.title} style={{ gap: 4 }}>
            <Small style={{ fontWeight: '700', textTransform: 'uppercase' }}>{s.title}</Small>
            {keys.map((k) => (
              <Value key={k} name={k} label={labels[k] ?? humanise(k)} value={record[k]} />
            ))}
          </Card>
        );
      })}
    </Sheet>
  );
}
