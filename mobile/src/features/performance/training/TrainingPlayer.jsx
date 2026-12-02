// Web MyTrainingView.jsx Player: modules, assignment upload and submission for review.
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Muted } from '@/ui/components';
import { Progress } from '@/ui/dashboard';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { submitAssignment, toggleAssignmentModule } from '@/web/features/performance/data/training-assign';
import { Box, Buttons, CheckRow, FileChips, Label, notify, openUrl, pickFiles, Txt } from '../parts';

const kindIcon = (k) =>
  k === 'Video'
    ? 'play-outline'
    : k === 'Document'
      ? 'document-text-outline'
      : k === 'Quiz'
        ? 'help-circle-outline'
        : 'cloud-upload-outline';

export function TrainingPlayer({ a, onClose }) {
  const c = useColors();
  const me = useCurrentUser();
  const [file, setFile] = useState(a.submission);
  // Completed / submitted trainings are locked: re-submitting used to flip a certified assignment back to "Submitted".
  const locked = a.status === 'Completed' || a.status === 'Submitted' || a.status === 'Under Review';
  const openModule = (m) => {
    if (m.url && m.url !== '#' && /^https?:\/\//i.test(m.url)) openUrl(m.url);
    else notify(`“${m.title}” has no online link — use the materials shared by your trainer.`, 'My Trainings');
  };

  return (
    <>
      <Card>
        <Txt bold style={{ fontSize: 17 }}>
          {a.training}
        </Txt>
        <Muted style={{ fontSize: 12.5 }}>
          Due {a.dueDate} · {a.progress}% complete
        </Muted>
        <Progress value={a.progress / 100} />
      </Card>
      {a.modules.map((m) => (
        <Card key={m.id}>
          <CheckRow
            checked={m.done}
            disabled={locked}
            label={m.title}
            onPress={() => toggleAssignmentModule(a.id, m.id)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name={kindIcon(m.kind)} size={18} color={c.primary} />
              <View style={{ flex: 1 }}>
                <Txt>{m.title}</Txt>
                <Muted style={{ fontSize: 12 }}>
                  {m.kind} · {m.duration}
                </Muted>
              </View>
            </View>
          </CheckRow>
          <Button
            title={m.kind === 'Video' ? 'Watch' : m.kind === 'Document' ? 'Read' : 'Open'}
            variant="outline"
            onPress={() => openModule(m)}
          />
        </Card>
      ))}
      <Box>
        <Label>Upload assignment</Label>
        <Button
          title="Choose file"
          variant="outline"
          disabled={locked}
          onPress={async () => {
            const [name] = await pickFiles(false);
            if (name) setFile(name);
          }}
        />
        <FileChips files={file ? [file] : []} />
      </Box>
      <Buttons>
        <Button title="Close" variant="outline" onPress={onClose} />
        <Button
          title={a.status === 'Completed' ? 'Completed' : locked ? 'Awaiting review' : 'Submit for review'}
          disabled={locked}
          onPress={() => {
            const r = submitAssignment(a.id, file, me);
            notify(r.message, 'My Trainings');
            if (r.ok) onClose();
          }}
        />
      </Buttons>
    </>
  );
}
