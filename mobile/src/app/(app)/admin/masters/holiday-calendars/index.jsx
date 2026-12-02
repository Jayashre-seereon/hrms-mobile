import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deleteHolidayCalendar, getHolidayCalendar, listHolidayCalendars } from '@/api/admin/masters-extra';
import { MasterScreenGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
const dayOf = (date) => new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' });
const SCREEN = masterScreen('holiday-calendars');
/** Holiday calendars (web: Leave master → Holiday calendars). */
export default function HolidayCalendarsScreen() {
  return (
    <MasterScreenGate screen={SCREEN} title="Holiday calendars">
      <HolidayCalendars />
    </MasterScreenGate>
  );
}

function HolidayCalendars() {
  const router = useRouter();
  const [viewId, setViewId] = useState(null);
  const [search, setSearch] = useState('');
  const qc = useQueryClient();
  // Web LeaveMasterTab (holidays) in Master Data: + Calendar = Create, Bulk upload, Edit, Delete.
  const gate = useScreenGate(SCREEN);
  const canCreate = gate.can('Create');
  const canEdit = gate.can('Edit');
  const canDelete = gate.can('Delete');
  const q = useQuery({ queryKey: ['admin', 'masters', 'holiday-calendars'], queryFn: listHolidayCalendars });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'masters', 'holiday-calendars'] });
    qc.invalidateQueries({ queryKey: ['holidays'] }); // the employees' Holidays screen
  };
  const remove = useMutation({
    mutationFn: (id) => deleteHolidayCalendar(id),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Unable to delete the holiday calendar.')),
  });
  const confirmDelete = (id, name) =>
    Alert.alert('Delete holiday calendar?', `Are you sure you want to delete "${name}"? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(id) },
    ]);
  const edit = (id) => router.push(`/admin/masters/holiday-calendars/form?id=${encodeURIComponent(id)}`);
  const row = (q.data ?? []).find((x) => x.id === viewId);
  // GET /{id}: the latest copy; the card's own data is shown until (or unless) it arrives.
  const fresh = useQuery({
    queryKey: ['admin', 'masters', 'holiday-calendar', viewId],
    queryFn: () => getHolidayCalendar(viewId),
    enabled: !!viewId,
    refetchOnMount: 'always',
    retry: false,
  });
  const view = row ? (fresh.data?.id ? fresh.data : row) : null;
  const term = search.trim().toLowerCase();
  const list = {
    ...q,
    data: (q.data ?? []).filter((x) => `${x.name} ${x.type} ${x.year} ${x.payType}`.toLowerCase().includes(term)),
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Holiday calendars" />
      <QueryList
        fab={canCreate}
        query={list}
        empty={term ? 'No matching holiday calendars found.' : 'No holiday calendars found.'}
        header={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <CompanyScopeNotice />
            <ListToolbar
              icon="calendar-outline"
              label="Total holiday calendars"
              note="National, state/regional and optional/restricted — each uploaded separately and marked paid or unpaid."
              total={q.data?.length}
              shown={list.data.length}
              search={search}
              onSearch={setSearch}
              placeholder="Search holiday calendars">
              {gate.can('Bulk Upload') ? (
                <Button
                  size="sm"
                  icon="cloud-upload-outline"
                  title="Import Excel"
                  variant="outline"
                  onPress={() => router.push('/admin/masters/import?key=holiday-calendars')}
                />
              ) : null}
            </ListToolbar>
          </View>
        }
        renderItem={(cal) => (
          <ItemCard
            title={cal.name || '—'}
            badge={<Badge label={cal.payType} tone={cal.payType === 'Paid' ? 'success' : 'muted'} />}
            lines={[
              cal.type,
              `${cal.year} · ${cal.holidays.length} holidays · ${cal.payType}`,
              cal.uploadedFile ? `Uploaded: ${cal.uploadedFile}` : 'Not uploaded',
            ]}
            onPress={() => setViewId(cal.id)}>
            <RowActions
              name={cal.name}
              onView={() => setViewId(cal.id)}
              onEdit={canEdit ? () => edit(cal.id) : undefined}
              onDelete={canDelete ? () => confirmDelete(cal.id, cal.name) : undefined}
              deleting={remove.isPending && remove.variables === cal.id}
            />
          </ItemCard>
        )}
      />
      {canCreate ? (
        <Fab label="Add holiday calendar" onPress={() => router.push('/admin/masters/holiday-calendars/form')} />
      ) : null}
      {view ? (
        <RecordSheet
          visible
          title={view.name}
          subtitle="Holiday calendar detail"
          onClose={() => setViewId(null)}
          action={canEdit ? 'Edit' : undefined}
          onAction={() => {
            setViewId(null);
            edit(view.id);
          }}
          sections={[
            {
              items: [
                ['Type', view.type],
                ['Year', view.year],
                ['Paid / Unpaid', view.payType],
                ['Holidays', view.holidays.length],
                ['Uploaded file', view.uploadedFile || 'Not uploaded'],
                ['Status', 'Active'],
              ],
            },
            ...(view.holidays.length
              ? [
                  {
                    title: 'Holidays',
                    items: [...view.holidays]
                      .sort((a, b) => a.date.localeCompare(b.date))
                      .map((h) => [`${fmtDate(h.date)} · ${dayOf(h.date)}`, h.name]),
                  },
                ]
              : []),
          ]}
        />
      ) : null}
    </View>
  );
}
