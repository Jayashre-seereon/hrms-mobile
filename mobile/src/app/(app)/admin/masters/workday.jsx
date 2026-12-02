import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { defaultMatrix, loadWorkdayConfig, saveWorkdayConfig, WEEKDAYS, WEEKS } from '@/api/admin/masters-more';
import { MasterScreenGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];
const KEY = ['admin', 'masters', 'workday'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function Cell({ on, label, onPress, disabled }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={{
        flex: 1,
        alignItems: 'center',
        paddingVertical: 10,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: on ? c.primary : c.border,
        backgroundColor: on ? c.primary : c.card,
      }}>
      <Text style={{ color: on ? c.primaryText : c.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
const SCREEN = masterScreen('workday-configuration');
/** Workday configuration (web MastersView WorkdayConfigTab): which occurrences of each weekday are worked. */
export default function WorkdayScreen() {
  return (
    <MasterScreenGate screen={SCREEN} title="Workday configuration">
      <Workday />
    </MasterScreenGate>
  );
}

function Workday() {
  const c = useColors();
  const qc = useQueryClient();
  const { isOrgMode } = useAccess();
  // Web: Save, All / Reset and the day cells need Edit on the Workday Configuration screen.
  const canEdit = useScreenGate(SCREEN).can('Edit');
  const q = useQuery({ queryKey: KEY, queryFn: loadWorkdayConfig, enabled: !isOrgMode });
  // Edits only; until something is touched the saved (or default) matrix is shown.
  const [draft, setDraft] = useState(null);
  const saved = q.data?.matrix ?? null;
  const matrix = draft ?? saved ?? defaultMatrix();
  const dirty = !saved || JSON.stringify(matrix) !== JSON.stringify(saved);
  const save = useMutation({
    mutationFn: async () => {
      if (!WEEKDAYS.some((d) => matrix[d].some(Boolean))) throw new Error('At least one working day must be enabled.');
      return saveWorkdayConfig(matrix);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: KEY });
      setDraft(null);
      Alert.alert('Workday configuration', 'Saved.');
    },
    onError: (err) => Alert.alert('Workday configuration', errorMessage(err, 'Unable to save.')),
  });
  const total = WEEKDAYS.length * WEEKS;
  const fill = (on) => Object.fromEntries(WEEKDAYS.map((d) => [d, Array.from({ length: WEEKS }, () => on(d))]));
  // Web "Reset": whole weeks of the days that are worked in the saved configuration (Monday to Friday until one is saved).
  const workedDay = (d) => (saved ?? defaultMatrix())[d].some(Boolean);
  const setDay = (day, values) => setDraft({ ...matrix, [day]: values });
  const working = WEEKDAYS.reduce((n, d) => n + matrix[d].filter(Boolean).length, 0);
  return (
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title="Workday configuration" />
      <CompanyScopeNotice />
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Unable to load workday configuration.')}</ErrorText> : null}
      {/* Nothing is editable until the load succeeded, so defaults can never overwrite a saved configuration. */}
      {q.isSuccess ? (
        <>
          <Muted>
            Select the working days per week for attendance and payroll calculations. Tap the weeks of the month each
            day is worked.
          </Muted>
          <Card style={{ flexDirection: 'row', gap: 8 }}>
            {[
              [working, 'Working rules', c.primary],
              [total - working, 'Holiday rules', c.danger],
              [total, 'Possible cells', c.text],
            ].map(([n, label, color]) => (
              <View key={label} style={{ flex: 1 }}>
                <Text style={{ color, fontSize: 20, fontWeight: '800' }}>{n}</Text>
                <Muted style={{ fontSize: 12 }}>{label}</Muted>
              </View>
            ))}
          </Card>
          {canEdit ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Button size="sm" title="All Working" variant="outline" onPress={() => setDraft(fill(() => true))} />
              <Button size="sm" title="All Holidays" variant="outline" onPress={() => setDraft(fill(() => false))} />
              <Button size="sm" title="Reset" variant="outline" onPress={() => setDraft(fill((d) => workedDay(d)))} />
            </View>
          ) : null}
          {saved ? null : <Muted>Nothing saved yet. Monday to Friday is suggested.</Muted>}
          {WEEKDAYS.map((day) => {
            const all = matrix[day].every(Boolean);
            return (
              <Card key={day} style={{ gap: 8, padding: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ color: c.text, fontWeight: '600' }}>{cap(day)}</Text>
                  {canEdit ? (
                    <Pressable hitSlop={8} onPress={() => setDay(day, matrix[day].map(() => !all))}>
                      <Text style={{ color: c.primary, fontWeight: '600' }}>{all ? 'Clear' : 'All'}</Text>
                    </Pressable>
                  ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {ORDINALS.map((o, i) => (
                    <Cell
                      key={o}
                      label={o}
                      on={matrix[day][i]}
                      disabled={!canEdit}
                      onPress={() => setDay(day, matrix[day].map((v, j) => (j === i ? !v : v)))}
                    />
                  ))}
                </View>
              </Card>
            );
          })}
          {canEdit ? (
            <Button title="Save Configuration" onPress={() => save.mutate()} loading={save.isPending} disabled={!dirty} />
          ) : null}
        </>
      ) : null}
    </Page>
  );
}
