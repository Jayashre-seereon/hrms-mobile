import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Text, View } from 'react-native';
import { Box, Chips, Small, Strong } from '@/features/travel/shared';
import { Row } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { userById } from '@/web/features/auth/data/auth-session';

export const empName = (id) => (id ? (userById(id)?.name ?? id) : '—');

/** The web toast. */
export const toast = (message) => Alert.alert('Assets', message);

export const issueHref = (id, mode = 'self') => ({
  pathname: '/my-assets/issue/[id]',
  params: { id, mode },
});

export const assetStatusTone = (s) =>
  ({
    'In Stock': 'muted',
    Issued: 'success',
    'Return Pending': 'warning',
    'Under Maintenance': 'warning',
    Retired: 'danger',
    Lost: 'danger',
  })[s] ?? 'muted';

export const requestTone = (s) =>
  ({ Pending: 'warning', Approved: 'success', Issued: 'success', Rejected: 'danger' })[s] ?? 'muted';

export const issueStatusTone = (s) =>
  s === 'Resolved' || s === 'Closed' ? 'success' : s === 'Open' ? 'danger' : 'warning';

export const severityTone = (s) => (s === 'Critical' || s === 'High' ? 'danger' : s === 'Medium' ? 'warning' : 'muted');

/** Key / value list (web KV): empty values show a dash. */
export function KV({ items }) {
  return (
    <View>
      {items.map(([k, v]) => (
        <Row key={k} label={k} value={v || '—'} />
      ))}
    </View>
  );
}

/** The web WorkflowStepper, laid out vertically. */
export function Stepper({ steps, active }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      {steps.map((label, i) => {
        const done = i < active;
        const current = i === active;
        const color = done || current ? c.primary : c.border;
        return (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                borderWidth: 2,
                borderColor: color,
                backgroundColor: done ? c.primary : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              {done ? (
                <Ionicons name="checkmark" size={13} color={c.primaryText} />
              ) : (
                <Text style={{ color: current ? c.primary : c.muted, fontSize: 11, fontWeight: '700' }}>{i + 1}</Text>
              )}
            </View>
            <Text style={{ color: done || current ? c.text : c.muted, fontSize: 13, fontWeight: current ? '700' : '500' }}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Read-only condition checklist recorded at issue. */
export function ChecklistView({ value, title }) {
  const c = useColors();
  if (!value.length) return null;
  const okCount = value.filter((x) => x.ok).length;
  return (
    <View style={{ gap: 6 }}>
      <Small>{title}</Small>
      <Strong style={{ color: okCount === value.length ? c.primary : c.danger, fontSize: 12 }}>
        {okCount}/{value.length} OK
      </Strong>
      {value.map((x) => (
        <Box key={x.item}>
          <Strong style={{ fontWeight: '500' }}>{x.item}</Strong>
          <Chips style={{ alignItems: 'center' }}>
            <Badge label={x.ok ? 'OK' : 'Not OK'} tone={x.ok ? 'success' : 'danger'} />
            <Small>{x.remark || (x.ok ? '' : '—')}</Small>
          </Chips>
        </Box>
      ))}
    </View>
  );
}
