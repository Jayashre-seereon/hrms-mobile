import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { deletePattern, getPattern, listPatterns } from '@/api/admin/compliance';
import { MasterScreenGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { RecordSheet } from '@/features/masters-web/parts';
import { usePatternUsage, useStoredPatterns } from '@/features/masters-web/patterns';
import { errorMessage } from '@/lib/api';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { ErrorText } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
const KEY = ['admin', 'compliance', 'patterns'];
const SCREEN = masterScreen('attendance-patterns-overrides');
function PatternView({ pattern, editable, onClose, onEdit }) {
  // GET /{id}; the row is shown until (or unless) the server answers.
  const q = useQuery({
    queryKey: ['admin', 'compliance', 'pattern', pattern.id],
    queryFn: () => getPattern(pattern.id),
    refetchOnMount: 'always',
    retry: false,
  });
  const p = q.data ?? pattern;
  return (
    <RecordSheet
      visible
      title="View attendance pattern"
      subtitle="Attendance pattern details. Use Edit to make changes."
      onClose={onClose}
      action={editable ? 'Edit' : undefined}
      onAction={onEdit}
      sections={[
        {
          items: [
            ['Name', p.name],
            ['Working days / month', p.workingDays],
            ['Weekly offs / month', p.weeklyOffs],
            ['Deduct beyond paid days (Loss of Pay)', p.lopEnabled],
            ['Description', p.description],
          ],
        },
      ]}>
      {q.error ? <ErrorText>{errorMessage(q.error, 'Unable to load pattern details')}</ErrorText> : null}
    </RecordSheet>
  );
}
/** Attendance patterns (web PatternsTab): View / Edit / Delete on each row, + to create. */
export default function PatternsScreen() {
  return (
    <MasterScreenGate screen={SCREEN} title="Attendance patterns">
      <Patterns />
    </MasterScreenGate>
  );
}

function Patterns() {
  const router = useRouter();
  const qc = useQueryClient();
  // Web PatternsTab in Master Data: New pattern = Create, Edit, Delete on Attendance Patterns & Overrides.
  const gate = useScreenGate(SCREEN);
  const canCreate = gate.can('Create');
  const editable = gate.can('Edit');
  const canDelete = gate.can('Delete');
  const [view, setView] = useState(null);
  const [search, setSearch] = useState('');
  const q = useQuery({ queryKey: KEY, queryFn: listPatterns });
  useStoredPatterns(q.data);
  const { usageOf } = usePatternUsage();
  const assignedTo = (p) => Math.max(usageOf(p.id), p.employees);
  const remove = useMutation({
    mutationFn: (id) => deletePattern(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Unable to delete attendance pattern')),
  });
  const edit = (id) => router.push(`/admin/compliance/pattern-form?id=${encodeURIComponent(id)}`);
  const confirmDelete = (p) => {
    // The server does not check this: its employees would be left on a pattern that no longer exists.
    if (assignedTo(p)) {
      const message = `Cannot delete this pattern. ${assignedTo(p)} employee(s) are assigned to it. Reassign them first.`;
      return Alert.alert('Delete attendance pattern', message);
    }
    Alert.alert(
      'Delete attendance pattern?',
      `Are you sure you want to delete "${p.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(p.id) },
      ],
    );
  };
  const term = search.trim().toLowerCase();
  const list = {
    ...q,
    data: (q.data ?? []).filter((p) => `${p.name} ${p.code} ${p.description}`.toLowerCase().includes(term)),
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title="Attendance patterns" />
      <QueryList
        fab={canCreate}
        query={list}
        empty={term ? 'No matching attendance patterns found.' : 'No attendance patterns found.'}
        header={
          <View style={{ gap: 10 }}>
            <CompanyScopeNotice />
            <ListToolbar
              icon="calendar-number-outline"
              label="Total attendance patterns"
              note="How many days are payable, how many absences are paid, and whether extra absences deduct pay."
              total={q.data?.length}
              shown={list.data.length}
              search={search}
              onSearch={setSearch}
              placeholder="Search attendance patterns"
            />
          </View>
        }
        renderItem={(p) => (
          <ItemCard
            title={p.name || '—'}
            badge={<Badge label={p.lopEnabled ? 'LOP applies' : 'No LOP'} tone={p.lopEnabled ? 'danger' : 'success'} />}
            lines={[`Working days: ${p.workingDays} · Assigned: ${assignedTo(p)} emp.`, p.description]}
            onPress={() => setView(p)}>
            <RowActions
              name={p.name}
              onView={() => setView(p)}
              onEdit={editable ? () => edit(p.id) : undefined}
              onDelete={canDelete ? () => confirmDelete(p) : undefined}
              deleting={remove.isPending && remove.variables === p.id}
            />
          </ItemCard>
        )}
      />
      {canCreate ? <Fab label="New pattern" onPress={() => router.push('/admin/compliance/pattern-form')} /> : null}
      {view ? (
        <PatternView
          pattern={view}
          editable={editable}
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
