/**
 * The screens behind the /team routes. The web opens these as dialogs on My Team, so each one re-reads the team of
 * the manager being viewed (`manager` param) and only opens records that belong to it.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { goBack } from '@/features/projects/logic';
import { Guard, Missing } from '@/features/projects/parts';
import { TaskDetailScreen } from '@/features/projects/TaskDetail';
import { TaskCreateScreen } from '@/features/projects/TaskForms';
import { GoalDetail } from './GoalDetail';
import { GoalForm } from './GoalForm';
import { useTeam } from './logic';
import { ReviewDetail } from './ReviewDetail';
import { ReviewForm } from './ReviewForm';
import { TeamScreen } from './TeamScreen';

/** Web: /org/team belongs to the "employee" company module. */
function TeamGuard({ title = 'My Team', children }) {
  return (
    <Guard path="/org/team" module="employee" title={title}>
      {children}
    </Guard>
  );
}

const useParam = (name) => {
  const value = useLocalSearchParams()[name];
  return value ? String(value) : '';
};

function useTeamRoute() {
  const router = useRouter();
  const team = useTeam(useParam('manager'));
  return { team, back: () => goBack(router, '/team') };
}

export function TeamRoute() {
  return (
    <TeamGuard>
      <TeamScreen />
    </TeamGuard>
  );
}

function NewTask() {
  const { team, back } = useTeamRoute();
  const preset = useParam('preset');
  // Same detailed form as Tasks, with assignees limited to this team.
  return (
    <TaskCreateScreen
      restrictAssignees={team.teamIds}
      presetAssignees={team.teamIds.includes(preset) ? [preset] : []}
      onDone={back}
    />
  );
}

export function TeamNewTaskRoute() {
  return (
    <TeamGuard title="Create task">
      <NewTask />
    </TeamGuard>
  );
}

function TeamTask() {
  const { team } = useTeamRoute();
  const id = useParam('id');
  const task = team.teamTasks.find((t) => t.id === id);
  if (!task) return <Missing title="Task" text={`Task ${id} not found in this team.`} />;
  return <TaskDetailScreen key={task.id} task={task} mode="manage" />;
}

export function TeamTaskRoute() {
  return (
    <TeamGuard title="Task">
      <TeamTask />
    </TeamGuard>
  );
}

function Review() {
  const { team, back } = useTeamRoute();
  const empId = useParam('empId');
  const reviewId = useParam('reviewId');
  const { me, activeManager, myEmpId, managerRecord } = team;
  const existing = reviewId ? team.teamReviews.find((r) => r.id === reviewId) : undefined;
  // Decided once, on opening: completing the review must not swap the form out while the screen closes.
  const [blocked] = useState(() => !!reviewId && (!existing || existing.status === 'Completed'));
  if (blocked) return <Missing title="Performance review" text={`Review ${reviewId} cannot be continued.`} />;
  const reviewFor = existing?.empId ?? (team.teamIds.includes(empId) ? empId : '');
  return (
    <ReviewForm
      key={existing?.id ?? reviewFor}
      empId={reviewFor || undefined}
      employee={team.team.find((t) => t.id === reviewFor)?.name}
      managerId={existing?.managerId ?? (activeManager === myEmpId ? myEmpId : me.id)}
      manager={existing?.manager ?? (activeManager === myEmpId ? (managerRecord?.name ?? me.name) : me.name)}
      existing={existing}
      teamOptions={team.team.map((t) => ({ id: t.id, name: t.name }))}
      onDone={back}
    />
  );
}

export function TeamReviewFormRoute() {
  return (
    <TeamGuard title="Performance review">
      <Review />
    </TeamGuard>
  );
}

function ViewReview() {
  const { team } = useTeamRoute();
  const id = useParam('id');
  const review = team.teamReviews.find((r) => r.id === id);
  if (!review) return <Missing title="Performance review" text={`Review ${id} not found in this team.`} />;
  return <ReviewDetail r={review} />;
}

export function TeamReviewRoute() {
  return (
    <TeamGuard title="Performance review">
      <ViewReview />
    </TeamGuard>
  );
}

function NewGoal() {
  const { team, back } = useTeamRoute();
  return <GoalForm restrictTo={team.teamIds} onDone={back} />;
}

export function TeamNewGoalRoute() {
  return (
    <TeamGuard title="Assign a goal">
      <NewGoal />
    </TeamGuard>
  );
}

function Goal() {
  const { team } = useTeamRoute();
  const id = useParam('id');
  const goal = team.teamGoals.find((g) => g.id === id);
  if (!goal) return <Missing title="Goal" text={`Goal ${id} not found in this team.`} />;
  return <GoalDetail key={goal.id} goal={goal} mode="manage" />;
}

export function TeamGoalRoute() {
  return (
    <TeamGuard title="Goal">
      <Goal />
    </TeamGuard>
  );
}
