import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import {
  deleteTimesheetFormat,
  getTimesheetFormat,
  listTimesheetFormats,
  setTimesheetFormatActive,
} from '@/api/admin/compliance';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { ErrorText, Muted } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
const KEY = ['admin', 'compliance', 'timesheet-formats'];
function FormatView({ format, canEdit, onClose, onEdit }) {
  // GET /{id}; the row is shown until (or unless) the server answers.
  const q = useQuery({
    queryKey: ['admin', 'compliance', 'timesheet-format', format.id],
    queryFn: () => getTimesheetFormat(format.id),
    refetchOnMount: 'always',
    retry: false,
  });
  const r = q.data ?? format;
  return (
    <RecordSheet
      visible
      title={r.name}
      subtitle={[r.code, r.frequency, r.department].filter(Boolean).join(' · ')}
      badges={
        <>
          <Badge label={r.frequency} tone="primary" />
          <Badge label={r.active ? 'Active' : 'Inactive'} />
        </>
      }
      onClose={onClose}
      action={canEdit ? 'Edit' : undefined}
      onAction={onEdit}
      sections={[
        {
          items: [
            ['Code', r.code],
            ['Name', r.name],
            ['Frequency', r.frequency],
            ['Department', r.department],
            ['Fields shown to employees', r.fields],
            ['Description', r.description],
            ['Active', r.active],
          ],
        },
      ]}>
      {q.error ? <ErrorText>{errorMessage(q.error, 'Unable to load timesheet format details.')}</ErrorText> : null}
    </RecordSheet>
  );
}
/** Timesheet formats (web TimesheetFormatsTab): View / Edit / Delete and the Active switch (PATCH), + to create. */
export default function TimesheetFormatsScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = useAccess();
  const canEdit = can('attendance.edit');
  const canDelete = can('attendance.delete');
  const [view, setView] = useState(null);
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: KEY, queryFn: listTimesheetFormats });
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const toggle = useMutation({
    mutationFn: ({ id, active }) => setTimesheetFormatActive(id, active),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Status', errorMessage(err, 'Unable to update the status.')),
  });
  const remove = useMutation({
    mutationFn: (id) => deleteTimesheetFormat(id),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Unable to delete timesheet format.')),
  });
  const edit = (id) => router.push(`/admin/compliance/timesheet-form?id=${encodeURIComponent(id)}`);
  const confirmDelete = (r) =>
    Alert.alert(
      'Delete timesheet format?',
      `Are you sure you want to delete "${r.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(r.id) },
      ],
    );
  const term = search.trim().toLowerCase();
  const list = {
    ...q,
    data: (q.data ?? []).filter((r) => `${r.name} ${r.code} ${r.frequency} ${r.department}`.toLowerCase().includes(term)),
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Timesheet formats" />
      <QueryList
        fab={canEdit}
        query={list}
        empty={term ? 'No matching timesheet formats found.' : 'No timesheet formats found.'}
        header={
          <View style={{ gap: 10 }}>
            <CompanyScopeNotice />
            <ListToolbar
              icon="document-text-outline"
              label="Total timesheet formats"
              note="Define what employees must fill in their timesheets"
              total={q.data?.length}
              shown={list.data.length}
              search={search}
              onSearch={setSearch}
              placeholder="Search timesheet formats"
            />
          </View>
        }
        renderItem={(r) => (
          <ItemCard
            title={r.name || '—'}
            badge={<Badge label={r.active ? 'Active' : 'Inactive'} />}
            lines={[
              [r.code, r.frequency, r.department].filter(Boolean).join(' · '),
              r.fields.length ? `Fields: ${r.fields.join(', ')}` : 'No fields',
              r.description,
            ]}
            onPress={() => setView(r)}>
            <RowActions
              name={r.name}
              onView={() => setView(r)}
              onEdit={canEdit ? () => edit(r.id) : undefined}
              onDelete={canDelete ? () => confirmDelete(r) : undefined}
              deleting={remove.isPending && remove.variables === r.id}
              left={
                canEdit ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Switch
                      value={!!r.active}
                      onValueChange={(active) => toggle.mutate({ id: r.id, active })}
                      disabled={toggle.isPending}
                      accessibilityLabel={`Active ${r.name}`}
                    />
                    <Muted>Active</Muted>
                  </View>
                ) : null
              }
            />
          </ItemCard>
        )}
      />
      {canEdit ? (
        <Fab label="Add Timesheet Format" onPress={() => router.push('/admin/compliance/timesheet-form')} />
      ) : null}
      {view ? (
        <FormatView
          format={view}
          canEdit={canEdit}
          onClose={() => setView(null)}
          onEdit={() => {
            setView(null);
            edit(view.id);
          }}
        />
      ) : null}
    </View>
  );
}
