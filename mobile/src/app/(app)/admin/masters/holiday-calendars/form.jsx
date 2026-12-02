import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { readHolidayExcel } from '@/api/admin/holiday-excel';
import {
  calendarError,
  createHolidayCalendar,
  getHolidayCalendar,
  HOLIDAY_PAY_TYPES,
  HOLIDAY_TYPES,
  updateHolidayCalendar,
} from '@/api/admin/masters-extra';
import { Required } from '@/features/companies/form-parts';
import { nameError } from '@/features/masters/validation';
import { MasterScreenGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { errorMessage } from '@/lib/api';
import { EXCEL_MIMES } from '@/lib/files';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const NEW_CALENDAR = () => ({
  name: '',
  type: 'Regional / State',
  year: new Date().getFullYear(),
  payType: 'Paid',
  holidays: [],
});
const SCREEN = masterScreen('holiday-calendars');
/** Create / edit / view one holiday calendar: /admin/masters/holiday-calendars/form[?id=…] */
export default function HolidayCalendarFormScreen() {
  return (
    <MasterScreenGate screen={SCREEN} title="Holiday calendar">
      <HolidayCalendarForm />
    </MasterScreenGate>
  );
}

function HolidayCalendarForm() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams();
  const editing = !!id;
  const gate = useScreenGate(SCREEN);
  // Web: a new calendar needs Create, changing one needs Edit; without it the calendar is shown read-only.
  const canEdit = gate.can(editing ? 'Edit' : 'Create');
  // GET /{id}: the latest copy before edit (web openCalendar).
  const item = useQuery({
    queryKey: ['admin', 'masters', 'holiday-calendar', id],
    queryFn: () => getHolidayCalendar(String(id)),
    enabled: editing,
    refetchOnMount: 'always',
  });
  const [cal, setCal] = useState(editing ? null : NEW_CALENDAR());
  const [error, setError] = useState('');
  useEffect(() => {
    if (editing && item.data && item.isFetchedAfterMount && !cal) {
      const { id: _id, ...rest } = item.data;
      setCal({ ...rest, payType: rest.payType ?? 'Paid' });
    }
  }, [editing, item.data, item.isFetchedAfterMount, cal]);
  const save = useMutation({
    mutationFn: (draft) => (editing ? updateHolidayCalendar(String(id), draft) : createHolidayCalendar(draft)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'masters', 'holiday-calendars'] });
      qc.invalidateQueries({ queryKey: ['admin', 'masters', 'holiday-calendar', id] });
      qc.invalidateQueries({ queryKey: ['holidays'] });
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Unable to save the holiday calendar.')),
  });
  // Web "Upload Excel": only the date and name columns are read, the form has the rest.
  const upload = useMutation({
    mutationFn: async () => {
      const res = await DocumentPicker.getDocumentAsync({ type: EXCEL_MIMES, copyToCacheDirectory: true });
      const asset = res.canceled ? null : res.assets?.[0];
      if (!asset) return null;
      if (!/\.(xlsx|xls)$/i.test(asset.name)) throw new Error('Only Excel files (.xlsx or .xls) can be uploaded');
      if (asset.size > 5 * 1024 * 1024) throw new Error('File is larger than 5 MB');
      const rows = await readHolidayExcel(asset, ['Holiday Date', 'Holiday Name']);
      return { name: asset.name, rows: rows.filter((r) => r.date && r.name).map((r) => ({ date: r.date, name: r.name })) };
    },
    onSuccess: (file) => {
      if (!file) return;
      setCal((prev) => ({ ...prev, uploadedFile: file.name, holidays: file.rows.length ? file.rows : prev.holidays }));
      Alert.alert('Holiday calendar', `${file.rows.length} holidays read from ${file.name}`);
    },
    onError: (err) => Alert.alert('Holiday calendar', errorMessage(err, 'Unable to read this Excel file')),
  });
  const title = editing && canEdit && cal?.name ? `Edit ${item.data?.name || cal.name}` : 'Holiday calendar';
  if (editing && (item.isLoading || (!cal && !item.error))) {
    return (
      <Page>
        <Header title={title} />
        <Loading />
      </Page>
    );
  }
  if (editing && item.error) {
    return (
      <Page>
        <Header title={title} />
        <ErrorText>{errorMessage(item.error, 'Unable to load the holiday calendar.')}</ErrorText>
      </Page>
    );
  }
  if (!cal) return null;
  const set = (patch) => setCal((prev) => ({ ...prev, ...patch }));
  const setHoliday = (i, patch) =>
    set({ holidays: cal.holidays.map((h, idx) => (idx === i ? { ...h, ...patch } : h)) });
  const addHoliday = () => set({ holidays: [...cal.holidays, { date: `${cal.year}-01-01`, name: '' }] });
  const removeHoliday = (i) => set({ holidays: cal.holidays.filter((_, idx) => idx !== i) });
  const submit = () => {
    if (!cal.name.trim()) return setError('Calendar name is required.');
    const problem = calendarError(cal, nameError);
    if (problem) return setError(problem);
    setError('');
    save.mutate({ ...cal, year: Number(cal.year) });
  };
  if (!canEdit) {
    return (
      <Page>
        <Header title={title} />
        <Card style={{ gap: 4 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{cal.name}</Text>
          <Muted>{[cal.type, String(cal.year), cal.payType].filter(Boolean).join(' · ')}</Muted>
        </Card>
        {cal.holidays.map((h, i) => (
          <Card key={`${h.date}-${i}`} style={{ gap: 2 }}>
            <Text style={{ color: c.text, fontWeight: '600' }}>{h.name}</Text>
            <Muted>{fmtDate(h.date)}</Muted>
          </Card>
        ))}
      </Page>
    );
  }
  return (
    <Page>
      <Header title={title} />
      <Card style={{ gap: 16 }}>
        <Muted>Upload an Excel file (Holiday Date, Holiday Name) or add holidays inline.</Muted>
        <Field
          label={<Required>Name</Required>}
          accessibilityLabel="Name"
          value={cal.name}
          onChangeText={(v) => set({ name: v })}
          placeholder="e.g. India Holidays"
        />
        <Select
          label="Type"
          value={cal.type}
          options={HOLIDAY_TYPES.map((t) => ({ label: t, value: t }))}
          onChange={(v) => set({ type: v })}
        />
        <Field
          label="Year"
          value={String(cal.year)}
          onChangeText={(v) => set({ year: Number(v.replace(/\D/g, '').slice(0, 4)) || '' })}
          keyboardType="number-pad"
        />
        <Select
          label="Holiday Category"
          value={cal.payType}
          options={HOLIDAY_PAY_TYPES.map((t) => ({ label: t, value: t }))}
          onChange={(v) => set({ payType: v })}
        />
        <View style={{ gap: 6 }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Upload Excel</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <Button
              size="sm"
              icon="cloud-upload-outline"
              title="Choose Excel file"
              variant="outline"
              onPress={() => upload.mutate()}
              loading={upload.isPending}
            />
            <Muted style={{ fontSize: 12.5 }}>{cal.uploadedFile || '.xlsx or .xls · max 5 MB'}</Muted>
          </View>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={{ color: c.text, fontWeight: '600', fontSize: 16 }}>Holidays ({cal.holidays.length})</Text>
        <Pressable onPress={addHoliday} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Ionicons name="add-circle-outline" size={20} color={c.primary} />
          <Text style={{ color: c.primary, fontWeight: '600' }}>Add holiday</Text>
        </Pressable>
      </View>
      {cal.holidays.length === 0 ? <Muted>No holidays yet. Tap “Add holiday”.</Muted> : null}
      {cal.holidays.map((h, i) => (
        <Card key={i} style={{ gap: 12 }}>
          <DateField label="Date" value={h.date} onChange={(v) => setHoliday(i, { date: v })} />
          <Field
            label="Holiday name"
            value={h.name}
            onChangeText={(v) => setHoliday(i, { name: v })}
            placeholder="e.g. Republic Day"
          />
          <Pressable onPress={() => removeHoliday(i)} style={{ alignSelf: 'flex-end' }}>
            <Text style={{ color: c.danger, fontWeight: '600' }}>Remove</Text>
          </Pressable>
        </Card>
      ))}

      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <Button size="sm" title="Cancel" variant="outline" onPress={() => router.back()} disabled={save.isPending} />
        <Button size="sm" icon="checkmark" title="Save" onPress={submit} loading={save.isPending} />
      </View>
    </Page>
  );
}
