/** Pieces shared by the recruitment screens (job posts, applicants), ported from the web recruitment workspaces. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Muted } from '@/ui/components';
import { useColors } from '@/ui/theme';
import { createPersistentStore } from '@/web/lib/persist';

/** The web's toast for an engine result ({ ok, message }). */
export const act = (r) => Alert.alert(r.ok ? 'Recruitment' : 'Could not do that', r.message);

/** Valid Indian phone: optional +91 / 0, then 10 digits starting 6-9 (spaces and hyphens ignored). */
export const PHONE = /^(\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}$/;
export const EMAIL = /^\S+@\S+\.\S+$/;

/** Fixed-width font for ids (iOS has no font called "monospace"). */
export const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

export const POST_STATUSES = ['Open', 'On hold', 'Closed'];
export const postStatus = (p) => p?.status ?? 'Open';

export const inr = (v) => (v === '' || v == null ? '' : `₹${Number(v).toLocaleString('en-IN')}`);
/** "a – b", one of them, or "—" (web PostingsWorkspace `range`). */
export function range(a = '', b = '', fmt = (x) => x) {
  if (a === '' && b === '') return '—';
  return a !== '' && b !== '' ? `${fmt(a)} – ${fmt(b)}` : fmt(a || b);
}

/** Kit Badge tones for the web's status / stage / priority colours. */
export const statusTone = (st) => (st === 'Open' ? 'primary' : st === 'On hold' ? 'warning' : 'muted');
export const priorityTone = (p) => (p === 'Urgent' || p === 'High' ? 'danger' : 'muted');
export const stageTone = (s) =>
  s === 'Finalised' || s === 'Offered' || s === 'Onboarding'
    ? 'primary'
    : s === 'Rejected'
      ? 'danger'
      : s === 'Applied'
        ? 'muted'
        : 'warning';

/** The web CrudSection master stores the recruitment forms read their options from (same storage keys). */
const masterStores = new Map();
const slugOf = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
/** Web CrudSection `useMasterNames`: names of the active rows of a master (seeded like the web). */
export function useMasterNames(idPrefix, title, seed) {
  const key = `seereon.crud.${idPrefix}.${slugOf(title)}.v1`;
  if (!masterStores.has(key)) masterStores.set(key, createPersistentStore(key, seed));
  return masterStores
    .get(key)
    .use()
    .filter((r) => (r.status ?? 'Active') !== 'Inactive')
    .map((r) => r.name)
    .filter(Boolean);
}

/** A titled group of form fields (the web dialog's uppercase section heading). */
export function FormSection({ title, children }) {
  const c = useColors();
  return (
    <View style={{ gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border, paddingTop: 12 }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' }}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Small coloured pill that opens a list of choices (the web's inline status <Select>). */
export function PillPicker({ label, value, options, tone, onChange, title }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const color = { primary: c.primary, warning: c.warning, muted: c.muted, danger: c.danger }[tone] ?? c.primary;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          borderWidth: 1,
          borderColor: color,
          borderRadius: 999,
          paddingHorizontal: 10,
          paddingVertical: 4,
        }}>
        <Text style={{ color, fontSize: 12.5, fontWeight: '700' }}>{value}</Text>
        <Ionicons name="chevron-down" size={13} color={color} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: '#0006' }}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close"
        />
        <View
          style={{
            padding: 16,
            paddingBottom: 32,
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            backgroundColor: c.card,
          }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 16, marginBottom: 8 }}>{title ?? label}</Text>
          <ScrollView style={{ maxHeight: 420 }}>
            {options.map((o) => (
              <Pressable
                key={o}
                onPress={() => {
                  setOpen(false);
                  if (o !== value) onChange(o);
                }}
                style={{
                  paddingVertical: 14,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderBottomColor: c.border,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}>
                <Text style={{ color: c.text, fontSize: 16, flex: 1 }}>{o}</Text>
                {o === value ? <Ionicons name="checkmark" size={18} color={c.primary} /> : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

/** Label + value line inside a card (CV sheet facts). */
export function Fact({ label, children }) {
  const c = useColors();
  return (
    <View style={{ gap: 2, minWidth: '45%', flexGrow: 1 }}>
      <Muted style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' }}>{label}</Muted>
      <Text style={{ color: c.text, fontSize: 14 }}>{children}</Text>
    </View>
  );
}

/** The label above a non-text field (same look as the kit Field label). */
export function FieldLabel({ children }) {
  const c = useColors();
  return <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{children}</Text>;
}
