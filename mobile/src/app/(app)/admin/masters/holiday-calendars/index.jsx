import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deleteHolidayCalendar, listHolidayCalendars, uploadHolidayCalendars } from '@/api/admin/masters-extra';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { saveXlsx } from '@/lib/files';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
const EXCEL_TYPES = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'];
const MAX_FILE_MB = 5;
/** Same headings and sample rows as the web template (HolidayBulkUploadDialog). */
function downloadTemplate() {
  const year = new Date().getFullYear();
  const rows = [
    ['Holiday Title', 'Type', 'Year', 'Leave Category', 'Holiday Date', 'Holiday Name'],
    ['National Holidays', 'National', year, 'Paid', `${year}-01-26`, 'Republic Day'],
    ['National Holidays', 'National', year, 'Paid', `${year}-08-15`, 'Independence Day'],
  ];
  saveXlsx(rows, 'Holidays', 'holiday_calendar_template.xlsx').catch((e) =>
    Alert.alert('Template', errorMessage(e, 'Could not save the template.')),
  );
}
/** Holiday calendars (web: Leave master → Holiday calendars). */
export default function HolidayCalendarsScreen() {
  const router = useRouter();
  const [viewId, setViewId] = useState(null);
  const qc = useQueryClient();
  const { can } = useAccess();
  const canEdit = can('attendance.edit');
  const canDelete = can('attendance.delete');
  const q = useQuery({ queryKey: ['admin', 'masters', 'holiday-calendars'], queryFn: listHolidayCalendars });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'masters', 'holiday-calendars'] });
  const remove = useMutation({
    mutationFn: (id) => deleteHolidayCalendar(id),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Unable to delete the holiday calendar.')),
  });
  // POST /attendance/holiday-calendars/upload — the backend reads the Excel file and creates the calendars.
  const upload = useMutation({
    mutationFn: async () => {
      const res = await DocumentPicker.getDocumentAsync({ type: EXCEL_TYPES, copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.length) return null;
      const file = res.assets[0];
      if (!/\.(xlsx|xls)$/i.test(file.name)) throw new Error('Only Excel files (.xlsx or .xls) can be uploaded');
      if (file.size && file.size > MAX_FILE_MB * 1024 * 1024)
        throw new Error(`The file is larger than ${MAX_FILE_MB} MB`);
      return uploadHolidayCalendars(file);
    },
    onSuccess: (calendars) => {
      if (!calendars) return;
      refresh();
      Alert.alert('Upload', `${calendars.length} holiday calendar(s) uploaded`);
    },
    onError: (err) =>
      Alert.alert(
        'Upload',
        err?.response ? errorMessage(err, 'Unable to upload the holiday calendars.') : String(err?.message ?? err),
      ),
  });
  const confirmDelete = (id, name) =>
    Alert.alert('Delete holiday calendar', `Delete "${name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(id) },
    ]);
  const edit = (id) => router.push(`/admin/masters/holiday-calendars/form?id=${encodeURIComponent(id)}`);
  const view = (q.data ?? []).find((x) => x.id === viewId);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Holiday calendars" />
      <QueryList
        fab={canEdit}
        query={q}
        empty="No holiday calendars yet."
        header={
          <View style={{ gap: 10, marginBottom: 4 }}>
            <CompanyScopeNotice />
            <ListToolbar
              icon="calendar-outline"
              label="Holiday calendars"
              total={q.data?.length}>
              {canEdit ? (
                <>
                  <Button
                    size="sm"
                    icon="cloud-upload-outline"
                    title="Import Excel"
                    variant="outline"
                    onPress={() => upload.mutate()}
                    loading={upload.isPending}
                  />
                  <Button
                    size="sm"
                    icon="download-outline"
                    title="Template"
                    variant="outline"
                    onPress={downloadTemplate}
                  />
                </>
              ) : null}
            </ListToolbar>
            <Muted>Calendars are visible on Holidays for employees.</Muted>
          </View>
        }
        renderItem={(cal) => (
          <ItemCard
            title={cal.name || '—'}
            badge={<Badge label={cal.payType} tone={cal.payType === 'Paid' ? 'success' : 'muted'} />}
            lines={[
              [cal.type, String(cal.year)].filter(Boolean).join(' · '),
              `${cal.holidays.length} holiday${cal.holidays.length === 1 ? '' : 's'}`,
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
      {canEdit ? (
        <Fab label="Add holiday calendar" onPress={() => router.push('/admin/masters/holiday-calendars/form')} />
      ) : null}
      {view ? (
        <RecordSheet
          visible
          title="Holiday Calendar Details"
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
                ['Type', view.type],
                ['Year', view.year],
                ['Leave category', view.payType],
                ['Holidays', view.holidays.length],
              ],
            },
            ...(view.holidays.length
              ? [{ title: 'Holidays', items: view.holidays.map((h) => [fmtDate(h.date), h.name]) }]
              : []),
          ]}
        />
      ) : null}
    </View>
  );
}
