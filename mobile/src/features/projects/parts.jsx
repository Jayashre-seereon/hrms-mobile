import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Alert, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Progress, StatTile } from '@/ui/dashboard';
import { DateField, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { canOpenPath, ROLE_SUMMARY, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { isWebUrl, nameOf, openLink, useScopedEmployees } from './logic';

/** The web shells' route guard: company module first, then the role matrix (web AccessDenied texts). */
export function Guard({ path, module, title, children }) {
  const me = useCurrentUser();
  const { isOrgMode, hasModule } = useAccess();
  const moduleOff = isOrgMode || (module && !hasModule(module));
  if (!moduleOff && canOpenPath(me.role, path)) return children;
  return (
    <Page>
      <Header title={title} />
      <Card>
        <Heading>{moduleOff ? 'Module not available' : 'Access restricted'}</Heading>
        <Muted>
          {moduleOff
            ? 'This module is not available for your company.'
            : `Your ${me.role} role does not include this screen.`}
        </Muted>
        {!moduleOff && ROLE_SUMMARY[me.role] ? <Muted>Access scope: {ROLE_SUMMARY[me.role].scope}</Muted> : null}
      </Card>
    </Page>
  );
}

/** A detail screen whose record is gone or outside the person's view. */
export function Missing({ title, text }) {
  return (
    <Page>
      <Header title={title} />
      <Muted>{text}</Muted>
    </Page>
  );
}

export function Heading({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontWeight: '800', fontSize: 15 }, style]}>{children}</Text>;
}

export function Strong({ children, style, ...props }) {
  const c = useColors();
  return (
    <Text {...props} style={[{ color: c.text, fontWeight: '600', fontSize: 14 }, style]}>
      {children}
    </Text>
  );
}

export function Body({ children, style }) {
  const c = useColors();
  return <Text style={[{ color: c.text, fontSize: 14 }, style]}>{children}</Text>;
}

/** Numbered form section (web SectionTitle). */
export function Section({ n, title, sub, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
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
          <Heading>{title}</Heading>
          {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
        </View>
      </View>
      {children}
    </Card>
  );
}

export function Wrap({ children, style }) {
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }, style]}>{children}</View>
  );
}

/** Action buttons side by side; they wrap when there is not enough room. */
export function Buttons({ children }) {
  const list = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  if (!list.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {list.map((b, i) => (
        <View key={b.key ?? i} style={{ flexGrow: 1, minWidth: '30%' }}>
          {b}
        </View>
      ))}
    </View>
  );
}

/** Small inline text action with an icon. */
export function TextButton({ icon, label, onPress, danger, disabled }) {
  const c = useColors();
  const color = danger ? c.danger : c.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', opacity: disabled ? 0.5 : 1 }}>
      {icon ? <Ionicons name={icon} size={16} color={color} /> : null}
      <Text style={{ color, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

/** KPI tiles: [{ icon, label, value, hint, tone }]. */
export function Kpis({ items }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {items.map((k) => (
        <StatTile key={k.label} {...k} />
      ))}
    </View>
  );
}

export function ProgressLine({ value }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Progress value={(Number(value) || 0) / 100} />
      </View>
      <Strong style={{ fontSize: 12 }}>{value}%</Strong>
    </View>
  );
}

/** Label above value, for long texts (web KV). */
export function KV({ items }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map(([k, v]) => (
        <View key={k} style={{ gap: 1 }}>
          <Muted style={{ fontSize: 12 }}>{k}</Muted>
          <Body>{v || '—'}</Body>
        </View>
      ))}
    </View>
  );
}

/** Two-column bordered facts: [[label, value, danger?]]. */
export function Facts({ items }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map(([k, v, danger]) => (
        <View
          key={k}
          style={{ flexBasis: '45%', flexGrow: 1, borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10 }}>
          <Muted style={{ fontSize: 11, textTransform: 'uppercase' }}>{k}</Muted>
          <Strong style={danger ? { color: c.danger } : null}>{v}</Strong>
        </View>
      ))}
    </View>
  );
}

export function Check({ checked, onChange, label, disabled, strike, hint, hintDanger }) {
  const c = useColors();
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4, opacity: disabled ? 0.7 : 1 }}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={22} color={checked ? c.primary : c.muted} />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: strike && checked ? c.muted : c.text,
            fontSize: 14,
            textDecorationLine: strike && checked ? 'line-through' : 'none',
          }}>
          {label}
        </Text>
        {hint ? <Text style={{ color: hintDanger ? c.danger : c.muted, fontSize: 12 }}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Chips with a remove cross: [{ key, label }]. */
export function RemovableChips({ items, onRemove }) {
  const c = useColors();
  if (!items.length) return null;
  return (
    <Wrap>
      {items.map((x) => (
        <View
          key={x.key}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 5,
            maxWidth: '100%',
          }}>
          <Text style={{ color: c.text, fontSize: 12.5, flexShrink: 1 }}>{x.label}</Text>
          <Pressable onPress={() => onRemove(x.key)} hitSlop={10} accessibilityLabel={`Remove ${x.label}`}>
            <Ionicons name="close-circle" size={16} color={c.muted} />
          </Pressable>
        </View>
      ))}
    </Wrap>
  );
}

/** File names only, as the web records them. */
export function AttachmentsField({ value, onChange, label = 'Attachments', hint }) {
  const add = async () => {
    const result = await DocumentPicker.getDocumentAsync({ multiple: true });
    if (result.canceled) return;
    const names = result.assets.map((a) => a.name);
    if (names.length) onChange(Array.from(new Set([...value, ...names])));
  };
  return (
    <View style={{ gap: 6 }}>
      <Strong>{label}</Strong>
      <TextButton icon="attach" label="Add file" onPress={add} />
      <RemovableChips items={value.map((f) => ({ key: f, label: f }))} onRemove={(f) => onChange(value.filter((x) => x !== f))} />
      <Muted style={{ fontSize: 12 }}>{hint ?? 'PDF / DOCX / images · file names are recorded in this UI-only build'}</Muted>
    </View>
  );
}

/** "Link label + URL → Add link" with the chosen links as chips. */
export function LinkEditor({ links, onChange, label, setLabel, url, setUrl, labelHint, strict = true, explain }) {
  const duplicate = links.some((l) => l.url === url.trim());
  const add = () => {
    // The goal form lets the button be pressed and explains what is wrong (web GoalForm).
    if (!isWebUrl(url)) return Alert.alert('Add link', 'Enter a full link starting with https://');
    onChange([...links, { label: label.trim() || url.trim(), url: url.trim() }]);
    setLabel('');
    setUrl('');
  };
  return (
    <View style={{ gap: 8 }}>
      <Field label="Link label" value={label} onChangeText={setLabel} placeholder={labelHint} />
      <Field
        label="URL"
        value={url}
        onChangeText={setUrl}
        placeholder="https://…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
      />
      <Button
        title="Add link"
        variant="outline"
        disabled={(strict ? !isWebUrl(url) : !url.trim()) || duplicate}
        onPress={add}
      />
      {explain && url.trim() && !isWebUrl(url) ? <ErrorText>Enter a full http(s):// link</ErrorText> : null}
      <RemovableChips
        items={links.map((l) => ({ key: l.url, label: l.label }))}
        onRemove={(u) => onChange(links.filter((x) => x.url !== u))}
      />
    </View>
  );
}

/** Tappable link / file chips on a detail screen. */
export function LinkChips({ links = [], files = [] }) {
  const c = useColors();
  if (!links.length && !files.length) return null;
  const chip = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  };
  return (
    <Wrap>
      {links.map((l) => (
        <Pressable key={l.url} onPress={() => openLink(l.url)} accessibilityRole="link" style={chip}>
          <Ionicons name="link" size={14} color={c.primary} />
          <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '600' }}>{l.label}</Text>
        </Pressable>
      ))}
      {files.map((f) => (
        <View key={f} style={chip}>
          <Ionicons name="attach" size={14} color={c.muted} />
          <Text style={{ color: c.text, fontSize: 12.5 }}>{f}</Text>
        </View>
      ))}
    </Wrap>
  );
}

/* ---------------- Pickers over the sample directory ---------------- */
function PickerModal({ visible, title, placeholder, getRows, selected, multi, onPick, onClose, empty }) {
  const c = useColors();
  const [q, setQ] = useState('');
  const close = () => {
    setQ('');
    onClose();
  };
  const rows = visible ? getRows(q.trim().toLowerCase()) : [];
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
        <View style={{ flex: 1, padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: c.text, fontWeight: '700', fontSize: 18, flex: 1 }}>{title}</Text>
            <Pressable onPress={close} hitSlop={10} accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={c.muted} />
            </Pressable>
          </View>
          <Field label="Search" value={q} onChangeText={setQ} placeholder={placeholder} />
          <FlatList
            data={rows}
            keyExtractor={(r) => String(r.value)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Muted>{empty ?? 'No one matches.'}</Muted>}
            renderItem={({ item }) => {
              const on = selected.includes(item.value);
              return (
                <Pressable
                  onPress={() => {
                    onPick(item.value);
                    if (!multi) close();
                  }}
                  accessibilityState={{ selected: on }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    paddingVertical: 12,
                    borderBottomWidth: 0.5,
                    borderBottomColor: c.border,
                  }}>
                  {multi ? (
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? c.primary : c.muted} />
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: c.text, fontSize: 15 }}>{item.label}</Text>
                    {item.hint ? <Muted style={{ fontSize: 12 }}>{item.hint}</Muted> : null}
                  </View>
                  {!multi && on ? <Ionicons name="checkmark" size={18} color={c.primary} /> : null}
                </Pressable>
              );
            }}
          />
          {multi ? <Button title={`Done (${selected.length} selected)`} onPress={close} /> : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function PickerField({ label, text, empty, onPress, disabled, error }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Strong>{label}</Strong>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={{
          minHeight: 48,
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: 14,
          paddingVertical: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderColor: error ? c.danger : c.border,
          backgroundColor: c.card,
          opacity: disabled ? 0.7 : 1,
        }}>
        <Text style={{ flex: 1, fontSize: 16, color: text ? c.text : c.muted }}>{text || empty}</Text>
        <Ionicons name="search" size={18} color={c.muted} />
      </Pressable>
    </View>
  );
}

/** Searchable select over [{ value, label, hint }]. */
export function SearchSelect({ label, value, onChange, options, placeholder = 'Select employee' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField
        label={label}
        text={options.find((o) => o.value === value)?.label}
        empty={placeholder}
        onPress={() => setOpen(true)}
      />
      <PickerModal
        visible={open}
        title={label}
        placeholder={placeholder}
        getRows={(q) => options.filter((o) => !q || `${o.label} ${o.value}`.toLowerCase().includes(q))}
        selected={value ? [value] : []}
        onPick={onChange}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** Web EmployeePicker: one person of the working scope, with ID / department / designation / branch below. */
export function PersonSelect({ label, value, onChange, exclude, hint }) {
  const list = useScopedEmployees();
  const [open, setOpen] = useState(false);
  const chosen = list.find((e) => e.id === value);
  return (
    <View style={{ gap: 4 }}>
      <PickerField
        label={label}
        text={chosen ? chosen.name : value ? nameOf(value) : ''}
        empty="Select employee"
        onPress={() => setOpen(true)}
      />
      {chosen ? (
        <Muted style={{ fontSize: 12 }}>
          ID {chosen.id} · Dept {chosen.dept} · Designation {chosen.role} · Branch {chosen.branch}
        </Muted>
      ) : null}
      {hint ? <Muted style={{ fontSize: 12 }}>{hint}</Muted> : null}
      <PickerModal
        visible={open}
        title={label}
        placeholder="Search employee by name / ID / department…"
        getRows={(q) =>
          list
            .filter(
              (e) =>
                !exclude?.includes(e.id) &&
                (!q || [e.name, e.id, e.dept, e.role, e.branch].join(' ').toLowerCase().includes(q)),
            )
            .slice(0, 40)
            .map((e) => ({ value: e.id, label: e.name, hint: `${e.id} · ${e.dept} · ${e.role}` }))
        }
        selected={value ? [value] : []}
        onPick={onChange}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

/** Tick one or many of `people` (web assignee checkbox list). */
export function PeopleMultiSelect({ label, people, value, onChange, error }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  return (
    <View style={{ gap: 4 }}>
      <PickerField
        label={label}
        text={value.length ? `${value.length} selected` : ''}
        empty="Select people"
        onPress={() => setOpen(true)}
        error={error}
      />
      <Text style={{ color: error ? c.danger : c.muted, fontSize: 12 }}>
        {error || (value.length ? `${value.length} selected: ${value.map(nameOf).join(', ')}` : 'Nobody selected yet')}
      </Text>
      <PickerModal
        multi
        visible={open}
        title={label}
        placeholder="Filter people…"
        getRows={(q) =>
          people
            .filter((e) => !q || `${e.name} ${e.id} ${e.dept} ${e.role}`.toLowerCase().includes(q))
            .slice(0, 60)
            .map((e) => ({ value: e.id, label: e.name, hint: e.role }))
        }
        selected={value}
        onPick={toggle}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

/* ---------------- Dates ---------------- */
const asDate = (v) => (v ? new Date(`${v}T00:00:00`) : undefined);

/** Date field that can be emptied again, with an optional earliest date. */
export function OptionalDate({ label, value, onChange, min, error }) {
  return (
    <View style={{ gap: 4 }}>
      <DateField label={label} value={value} onChange={onChange} minimumDate={asDate(min)} error={error} />
      {value ? <TextButton label="Clear date" onPress={() => onChange('')} /> : null}
    </View>
  );
}

export const minDate = asDate;

/** "YYYY-MM-DDTHH:mm" as a date field and a time field (web datetime-local). */
export function DateTimeField({ label, value, onChange, fallbackDate }) {
  const [date = '', time = ''] = (value || '').split('T');
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 3 }}>
          <DateField label={label} value={date} onChange={(v) => onChange(`${v}T${time || '18:00'}`)} />
        </View>
        <View style={{ flex: 2 }}>
          <DateField
            label="Time"
            mode="time"
            value={time}
            onChange={(v) => onChange(`${date || fallbackDate}T${v}`)}
          />
        </View>
      </View>
      {value ? <TextButton label="Clear" onPress={() => onChange('')} /> : null}
    </View>
  );
}
