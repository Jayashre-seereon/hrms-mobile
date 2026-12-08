/** Create / edit task screens (web TaskPieces → TaskForm and TaskEditForm). */
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { todayIso } from '@/web/features/projects/data/task-data';
import { blankTaskDraft, createTaskFromDraft, nameOf, taskDraftValid } from './logic';
import { Buttons } from './parts';
import { TaskFields } from './TaskFields';

function Footer({ action, onAction, onCancel }) {
  return (
    <View style={{ gap: 8 }}>
      <Muted style={{ fontSize: 12 }}>* Required</Muted>
      <Buttons>
        <Button key="cancel" title="Cancel" variant="outline" onPress={onCancel} />
        <Button key="save" title={action} onPress={onAction} />
      </Buttons>
    </View>
  );
}

export function TaskCreateScreen({ projectId, lockProject, restrictAssignees, presetAssignees, onDone }) {
  const me = useCurrentUser();
  const [d, setD] = useState(() => ({
    ...blankTaskDraft(projectId ?? null),
    assignees: presetAssignees ?? [],
    startDate: todayIso(),
  }));
  const set = (patch) => setD((p) => ({ ...p, ...patch }));
  const [submitted, setSubmitted] = useState(false);
  return (
    <Page>
      <Header title="Create task" />
      <Muted>
        What the task is, why, who owns it, the concerned manager / person, timeline and estimated delivery. It appears
        in Tasks, in the project&apos;s Tasks tab and on each assignee&apos;s portal.
      </Muted>
      <TaskFields
        d={d}
        set={set}
        lockProject={lockProject}
        restrictAssignees={restrictAssignees}
        showErrors={submitted}
      />
      <Footer
        action="Create & assign"
        onCancel={() => onDone()}
        onAction={() => {
          if (!taskDraftValid(d)) {
            setSubmitted(true);
            Alert.alert('Tasks', 'Please fix the highlighted fields');
            return;
          }
          const id = createTaskFromDraft(d, me);
          Alert.alert('Tasks', `${id} created and assigned to ${d.assignees.map(nameOf).join(', ')}`);
          onDone(id);
        }}
      />
    </Page>
  );
}
