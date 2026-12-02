import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deletePolicy, downloadPolicy, listPolicies } from '@/api/admin/masters-more';
import { masterScreen, useScreenGate } from '@/features/masters-web/access';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { ExportBar } from '@/ui/ExportBar';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
/** Policies & circulars (web MastersView → Documents). */
export default function PoliciesScreen() {
  const router = useRouter();
  const [viewId, setViewId] = useState(null);
  const qc = useQueryClient();
  const { isOrgMode } = useAccess();
  // Web CrudSection (screen policies-circulars): Add = Create, Edit, Delete, CSV = Export, PDF = Print.
  const gate = useScreenGate(masterScreen('policies-circulars'));
  const canCreate = gate.can('Create');
  const canEdit = gate.can('Edit');
  const canDelete = gate.can('Delete');
  const formats = gate.formats(['csv', 'pdf']);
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
  const edit = (id) => router.push(`/admin/masters/policies/form?id=${encodeURIComponent(id)}`);
  const view = (q.data ?? []).find((p) => p.id === viewId);
  const confirmDelete = (p) =>
    Alert.alert('Delete document?', `Are you sure you want to delete "${p.name}"? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(p.id) },
    ]);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Policies & circulars" />
      <QueryList
        fab={canCreate}
        query={list}
        empty={term ? 'No matching policies or circulars found.' : 'No policies or circulars found.'}
        header={
          <View style={{ gap: 10 }}>
            <CompanyScopeNotice />
            <ListToolbar
              icon="document-text-outline"
              label="Total policies & circulars"
              note="Upload and maintain organisation policies and circulars (the Employee Handbook has its own section)"
              total={q.data?.length}
              shown={list.data.length}
              search={search}
              onSearch={setSearch}
              placeholder="Search name, code or category">
              {formats.length ? (
                <ExportBar
                  compact
                  formats={formats}
                  disabled={!list.data.length}
                  getData={() => ({
                    name: 'policies-circulars',
                    title: 'Policies & Circulars',
                    summary: [{ label: 'Records', value: String(list.data.length) }],
                    columns: ['Code', 'Document name', 'Category', 'Effective date', 'Document', 'Description'],
                    rows: list.data.map((p) =>
                      [p.code || p.id, p.name, p.category, p.effectiveDate, p.file, p.description].map((x) => x || '—'),
                    ),
                  })}
                />
              ) : null}
            </ListToolbar>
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
            onPress={() => setViewId(p.id)}>
            <RowActions
              name={p.name}
              onView={() => setViewId(p.id)}
              onEdit={canEdit ? () => edit(p.id) : undefined}
              extra={
                p.file
                  ? [
                      {
                        icon: 'download-outline',
                        label: `Download ${p.name}`,
                        busy: download.isPending && download.variables === p,
                        onPress: () => download.mutate(p),
                      },
                    ]
                  : []
              }
              onDelete={canDelete ? () => confirmDelete(p) : undefined}
              deleting={remove.isPending && remove.variables === p.id}
            />
          </ItemCard>
        )}
      />
      {canCreate && !isOrgMode ? (
        <Fab label="Add document" onPress={() => router.push('/admin/masters/policies/form')} />
      ) : null}
      {view ? (
        <RecordSheet
          visible
          title="Document Details"
          subtitle={view.name}
          onClose={() => setViewId(null)}
          action={canEdit ? 'Edit' : undefined}
          onAction={() => {
            setViewId(null);
            edit(view.id);
          }}
          sections={[
            {
              items: [
                ['Code', view.code],
                ['Document name', view.name],
                ['Category', view.category],
                ['Effective date', view.effectiveDate ? fmtDate(view.effectiveDate) : ''],
                ['Document', view.file],
                ['Description', view.description],
              ],
            },
          ]}
        />
      ) : null}
    </View>
  );
}
