import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { deletePolicy, downloadPolicy, listPolicies } from '@/api/admin/masters-more';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Field } from '@/ui/components';
import { ExportBar } from '@/ui/ExportBar';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** Policies & circulars (web MastersView → Documents). */
export default function PoliciesScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { can, isOrgMode } = useAccess();
  const canEdit = can('documents.edit');
  const canDelete = can('documents.delete');
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: ['admin', 'masters', 'policies'], queryFn: listPolicies, enabled: !isOrgMode });
  const remove = useMutation({
    mutationFn: (id) => deletePolicy(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'masters', 'policies'] }),
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Unable to delete the document.')),
  });
  const download = useMutation({
    mutationFn: (p) => downloadPolicy(p),
    onError: (err) => Alert.alert('Download', errorMessage(err, 'Unable to download the document.')),
  });
  const term = search.trim().toLowerCase();
  const list = {
    ...q,
    data: (q.data ?? []).filter((p) => !term || `${p.name} ${p.code} ${p.category}`.toLowerCase().includes(term)),
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Policies & circulars" />
      <QueryList
        query={list}
        empty="No policies or circulars yet."
        header={
          <View style={{ gap: 8 }}>
            <CompanyScopeNotice />
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, code or category" />
            <ExportBar
              disabled={!list.data.length}
              getData={() => ({
                name: 'policies-circulars',
                title: 'Policies & Circulars',
                summary: [{ label: 'Records', value: String(list.data.length) }],
                columns: ['Code', 'Name', 'Description'],
                rows: list.data.map((p) => [p.code || p.id, p.name, p.description || '—']),
              })}
            />
          </View>
        }
        renderItem={(p) => (
          <ItemCard
            title={p.name || '—'}
            badge={<Badge label={p.category} tone="primary" />}
            lines={[
              [p.code, p.effectiveDate ? `Effective ${fmtDate(p.effectiveDate)}` : ''].filter(Boolean).join(' · '),
              p.description,
              p.file,
            ]}
            onPress={
              canEdit ? () => router.push(`/admin/masters/policies/form?id=${encodeURIComponent(p.id)}`) : undefined
            }>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 }}>
              {p.file ? (
                <Pressable hitSlop={8} disabled={download.isPending} onPress={() => download.mutate(p)}>
                  <Text style={{ color: c.primary, fontWeight: '600' }}>Download</Text>
                </Pressable>
              ) : (
                <View />
              )}
              {canDelete ? (
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert('Delete document', `Delete "${p.name}"? This cannot be undone.`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(p.id) },
                    ])
                  }>
                  <Text style={{ color: c.danger, fontWeight: '600' }}>Delete</Text>
                </Pressable>
              ) : null}
            </View>
          </ItemCard>
        )}
      />
      {canEdit && !isOrgMode ? <Fab onPress={() => router.push('/admin/masters/policies/form')} /> : null}
    </View>
  );
}
