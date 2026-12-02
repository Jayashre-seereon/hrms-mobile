/** My Team (web /org/team): members, performance reviews, assigned tasks and team goals. */
import { useState } from 'react';
import { Card, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { Kpis } from '@/features/projects/parts';
import { useTabEnabled } from '@/web/lib/feature-gate';
import { GoalsTab } from './GoalsTab';
import { useTeam } from './logic';
import { MembersTab } from './MembersTab';
import { ReviewsTab } from './ReviewsTab';
import { TasksTab } from './TasksTab';

export function TeamScreen() {
  const [selected, setSelected] = useState('');
  const [picked, setTab] = useState('members');
  const t = useTeam(selected);
  const membersOn = useTabEnabled('/org/team', 'members');
  const reviewsOn = useTabEnabled('/org/team', 'reviews');
  const tasksOn = useTabEnabled('/org/team', 'tasks');
  const goalsOn = useTabEnabled('/org/team', 'goals');
  const tabs = [
    membersOn && { value: 'members', label: 'Team Members' },
    reviewsOn && { value: 'reviews', label: 'Performance Reviews' },
    tasksOn && { value: 'tasks', label: 'Assigned Tasks' },
    goalsOn && { value: 'goals', label: 'Team Goals' },
  ].filter(Boolean);
  const tab = tabs.some((x) => x.value === picked) ? picked : tabs[0]?.value;
  const notActive = t.team.filter((m) => m.status !== 'Active').length;

  return (
    <Page>
      <Header title="My Team" />
      <Muted>
        Add members to your team, review their performance and assign work. Everything here is visible to HR and the Org
        Admin instantly.
      </Muted>

      {t.isOverseer ? (
        <Card style={{ gap: 10 }}>
          <Badge label="HR / Admin oversight view" tone="muted" />
          <Select
            label="Viewing team of"
            value={t.activeManager}
            onChange={setSelected}
            options={t.managerIds.map((id) => {
              const e = t.employees.find((x) => x.id === id);
              return { value: id, label: e ? `${e.name} · ${e.role}` : id };
            })}
          />
        </Card>
      ) : null}

      <Kpis
        items={[
          { icon: 'people-outline', label: 'Direct reports', value: t.team.length, hint: 'Reporting into you' },
          {
            icon: 'star-outline',
            label: 'Reviews on record',
            value: t.teamReviews.length,
            hint: `${t.teamReviews.filter((r) => r.status === 'Completed').length} completed`,
            tone: 'gold',
          },
          {
            icon: 'clipboard-outline',
            label: 'Assigned tasks',
            value: t.teamTasks.length,
            hint: `${t.teamTasks.filter((x) => x.status !== 'Completed').length} open`,
            tone: 'info',
          },
          {
            icon: 'person-add-outline',
            label: 'On notice / leave',
            value: notActive,
            hint: 'Needs attention',
            tone: notActive ? 'warning' : 'primary',
          },
        ]}
      />

      <ChipRow value={tab} onChange={setTab} options={tabs} />
      {tab === 'members' ? <MembersTab key={t.activeManager} t={t} /> : null}
      {tab === 'reviews' ? <ReviewsTab t={t} /> : null}
      {tab === 'tasks' ? <TasksTab t={t} /> : null}
      {tab === 'goals' ? <GoalsTab t={t} /> : null}
    </Page>
  );
}
