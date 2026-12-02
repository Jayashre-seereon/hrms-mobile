import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { personName } from '@/api/admin/common';
import { getEmployees } from '@/api/admin/employees';
import { errorMessage } from '@/lib/api';
import { ErrorText, Field, Loading, Muted } from './components';
import { useColors } from './theme';
/**
 * Employee field: opens a full-screen list with server-side search (GET /employees?search=).
 * `value` = { id, name } or null. `excludeId` hides one person; `clearLabel` adds a "none" choice.
 */
export function EmployeePicker({ label, value, onChange, excludeId, clearLabel, disabled, error }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);
  const q = useQuery({
    queryKey: ['admin', 'employee-picker', search],
    queryFn: () => getEmployees({ page: 1, limit: 100, search }),
    enabled: open,
  });
  const rows = (q.data?.items ?? []).filter((e) => String(e.id) !== String(excludeId ?? ''));
  const pick = (v) => {
    onChange(v);
    setOpen(false);
    setText('');
  };
  const rowStyle = { paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: c.border };
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{label}</Text>
      <Pressable
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={{
          height: 48,
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: 14,
          flexDirection: 'row',
          alignItems: 'center',
          borderColor: error ? c.danger : c.border,
          backgroundColor: c.card,
          opacity: disabled ? 0.7 : 1,
        }}>
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, color: value ? c.text : c.muted }}>
          {value?.name || (disabled ? 'None' : 'Select employee…')}
        </Text>
        {disabled ? null : <Ionicons name="search" size={18} color={c.muted} />}
      </Pressable>
      <ErrorText>{error}</ErrorText>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
          <View style={{ padding: 16, gap: 12, flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 18 }}>{label}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={c.muted} />
              </Pressable>
            </View>
            <Field label="Search" value={text} onChangeText={setText} placeholder="Name, code or email" />
            {clearLabel ? (
              <Pressable onPress={() => pick(null)} style={rowStyle}>
                <Text style={{ color: c.primary, fontWeight: '600' }}>{clearLabel}</Text>
              </Pressable>
            ) : null}
            {q.isLoading ? <Loading /> : null}
            {q.error ? <ErrorText>{errorMessage(q.error, 'Could not load employees.')}</ErrorText> : null}
            <FlatList
              data={rows}
              keyExtractor={(e) => String(e.id)}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={q.isLoading || q.error ? null : <Muted>No employees found.</Muted>}
              renderItem={({ item: e }) => (
                <Pressable onPress={() => pick({ id: String(e.id), name: personName(e) })} style={rowStyle}>
                  <Text style={{ color: c.text, fontSize: 16 }}>{personName(e) || '—'}</Text>
                  <Muted>{[e.employee_code, e.designation, e.department].filter(Boolean).join(' · ')}</Muted>
                </Pressable>
              )}
            />
            {rows.length >= 99 ? <Muted>Showing the first 100. Type to narrow the list.</Muted> : null}
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
