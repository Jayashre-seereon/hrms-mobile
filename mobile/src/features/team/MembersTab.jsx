import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Buttons, Facts, Heading, SearchSelect, Strong, TextButton } from '@/features/projects/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { getEmployeeProfile, initials } from '@/web/features/employees/data/employee-directory';
import { setManager } from '@/web/features/organization/data/manager-data';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';
import { TEAM_COLUMNS } from './logic';

export function MembersTab({ t }) {
  const c = useColors();
  const router = useRouter();
  const [addId, setAddId] = useState('');
  const { team, teamTasks, teamReviews, available, activeManager, managerRecord } = t;

  const add = () => {
    const e = t.employees.find((x) => x.id === addId);
    setManager(addId, activeManager);
    setAddId('');
    Alert.alert('My Team', `${e?.name} now reports to ${managerRecord?.name}`);
  };
  const downloadPdf = () =>
    exportReportPdf({
      title: 'My Team Register',
      subtitle: `${managerRecord?.name ?? 'Manager'} · ${team.length} direct report(s)`,
      summary: [
        { label: 'Direct reports', value: String(team.length) },
        { label: 'Reviews on record', value: String(teamReviews.length) },
        { label: 'Assigned tasks', value: String(teamTasks.length) },
      ],
      columns: TEAM_COLUMNS,
      rows: t.teamRows(),
    });
  const remove = (m) =>
    Alert.alert('Remove from team', `Remove ${m.name} from ${managerRecord?.name ?? 'this'}'s team?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setManager(m.id, '');
          Alert.alert('My Team', `${m.name} removed from the team`);
        },
      },
    ]);

  return (
    <>
      <Card style={{ gap: 10 }}>
        <Heading>Add a team member</Heading>
        <Muted style={{ fontSize: 12 }}>
          The employee starts reporting to {managerRecord?.name ?? 'this manager'} and appears in HR&apos;s hierarchy
          view.
        </Muted>
        <SearchSelect
          label="Employee"
          placeholder="Select an employee"
          value={addId}
          onChange={setAddId}
          options={available.map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` }))}
        />
        <Button title="Add to my team" disabled={!addId} onPress={add} />
        <Buttons>
          <Button
            key="csv"
            title="CSV"
            variant="outline"
            disabled={!team.length}
            onPress={() => exportCsv('my-team-register', TEAM_COLUMNS, t.teamRows())}
          />
          <Button key="pdf" title="PDF" variant="outline" disabled={!team.length} onPress={downloadPdf} />
        </Buttons>
      </Card>

      {team.map((m) => {
        const p = getEmployeeProfile(m.id);
        return (
          <Card key={m.id} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 21,
                  backgroundColor: c.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 }}>{initials(m.name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Strong numberOfLines={1}>{m.name}</Strong>
                <Muted style={{ fontSize: 12 }}>
                  {m.role} · {m.dept}
                </Muted>
              </View>
              <Badge label={m.status} tone={m.status === 'Active' ? 'primary' : 'warning'} />
            </View>
            <Facts
              items={[
                ['Rating', p.performance.overallRating],
                ['Avg hrs', `${p.attendance.avgHours}`],
                ['Tasks', String(teamTasks.filter((k) => k.assignees.includes(m.id)).length)],
              ]}
            />
            <Buttons>
              <Button
                key="review"
                title="Review"
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/team/review-form', params: { manager: activeManager, empId: m.id } })
                }
              />
              <Button
                key="task"
                title="Assign task"
                variant="outline"
                onPress={() =>
                  router.push({ pathname: '/team/new-task', params: { manager: activeManager, preset: m.id } })
                }
              />
            </Buttons>
            <TextButton danger icon="trash-outline" label="Remove from team" onPress={() => remove(m)} />
          </Card>
        );
      })}
      {team.length === 0 ? <Muted>No team members yet — add someone above to start building your team.</Muted> : null}
    </>
  );
}
