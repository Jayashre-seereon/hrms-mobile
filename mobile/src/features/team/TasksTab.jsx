import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { toneOf } from '@/features/projects/logic';
import { Buttons, Heading, ProgressLine, Wrap } from '@/features/projects/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { priorityClass, statusClass } from '@/web/features/projects/data/task-data';
import { exportReportPdf } from '@/web/lib/export-utils';

export function TasksTab({ t }) {
  const router = useRouter();
  const { team, teamTasks, activeManager, managerRecord, nameIn } = t;
  const downloadPdf = () =>
    exportReportPdf({
      title: 'Team Task Assignments',
      subtitle: `${managerRecord?.name ?? 'Manager'} · ${teamTasks.length} task(s)`,
      columns: ['Task ID', 'Task', 'Assignees', 'Priority', 'Status', 'Progress', 'Due'],
      rows: teamTasks.map((k) => [
        k.id,
        k.name,
        k.assignees.map(nameIn).join(', '),
        k.priority,
        k.status,
        `${k.progress}%`,
        k.dueDate,
      ]),
    });

  return (
    <>
      <Card style={{ gap: 10 }}>
        <Heading>Tasks assigned to this team</Heading>
        <Buttons>
          <Button
            key="new"
            title="Assign task"
            disabled={!team.length}
            onPress={() => router.push({ pathname: '/team/new-task', params: { manager: activeManager } })}
          />
          <Button key="pdf" title="PDF" variant="outline" disabled={!teamTasks.length} onPress={downloadPdf} />
        </Buttons>
      </Card>

      {teamTasks.map((k) => (
        <ItemCard
          key={k.id}
          title={k.name}
          badge={<Badge label={k.status} tone={toneOf(statusClass(k.status))} />}
          lines={[k.description, k.assignees.map(nameIn).join(', '), `Due ${k.dueDate}`]}
          onPress={() => router.push({ pathname: '/team/task/[id]', params: { id: k.id, manager: activeManager } })}>
          <View style={{ gap: 6, marginTop: 4 }}>
            <ProgressLine value={k.progress} />
            <Wrap>
              <Badge label={k.priority} tone={toneOf(priorityClass(k.priority))} />
            </Wrap>
          </View>
        </ItemCard>
      ))}
      {teamTasks.length === 0 ? <Muted>No tasks assigned to this team yet.</Muted> : null}
    </>
  );
}
