// Self → HOD → HR appraisal cycle (web AppraisalCard / AppraisalStepper / MyAppraisalCycles).
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import {
  APPRAISAL_RATINGS,
  APPRAISAL_STAGES,
  sendBackToSelf,
  stageIndex,
  stageTone,
  submitHodAppraisal,
  submitHrAppraisal,
  submitSelfAppraisal,
  useMyAppraisals,
} from '@/web/features/performance/data/appraisal-workflow-data';
import { useGoals } from '@/web/features/performance/data/goals-data';
import { Box, Buttons, Heading, Label, notify, opt, Stepper, Tags, ToneBadge, Txt } from '../parts';

export function AppraisalStepper({ stage }) {
  return (
    <Stepper
      steps={APPRAISAL_STAGES}
      active={stageIndex(stage)}
      title="Appraisal Workflow"
      badge={<ToneBadge label={stage} cls={stageTone(stage)} />}
    />
  );
}

function StagePanel({ title, record, editable, onSubmit, submitLabel = 'Submit' }) {
  const [rating, setRating] = useState(record.rating);
  const [comments, setComments] = useState(record.comments);
  const submitted = Boolean(record.submittedOn);

  if (submitted && !editable)
    return (
      <Box>
        <Txt bold>{title}</Txt>
        <Tags>
          <Badge label={record.rating} tone="success" />
        </Tags>
        <Muted>{record.comments}</Muted>
        <Muted style={{ fontSize: 12 }}>
          {record.submittedByName} · {record.submittedOn}
        </Muted>
      </Box>
    );

  if (!editable)
    return (
      <Box dashed>
        <Muted>{title} — awaiting this stage.</Muted>
      </Box>
    );

  return (
    <Box>
      <Txt bold>{title}</Txt>
      <Select
        label="Rating"
        placeholder="Select rating"
        value={rating}
        onChange={setRating}
        options={opt(APPRAISAL_RATINGS)}
      />
      <Field label="Comments" multiline value={comments} onChangeText={setComments} />
      <Button
        title={submitLabel}
        disabled={!rating || !comments.trim()}
        onPress={() => onSubmit?.(rating, comments.trim())}
      />
    </Box>
  );
}

export function AppraisalCard({ record, viewerId, viewerRole }) {
  const goals = useGoals().filter((g) => g.ownerId === record.employeeId);
  const [sendBackOpen, setSendBackOpen] = useState(false);
  const [sendBackNote, setSendBackNote] = useState('');
  const say = (message) => notify(message, 'Appraisal');
  const closeSendBack = () => {
    setSendBackOpen(false);
    setSendBackNote('');
  };

  return (
    <Card>
      <View>
        <Txt bold style={{ fontSize: 15 }}>
          {record.employeeName}
        </Txt>
        <Muted style={{ fontSize: 12 }}>
          {record.id} · {record.cycle} · HOD: {record.hodName}
        </Muted>
      </View>

      <AppraisalStepper stage={record.stage} />

      {record.sentBackNote && record.stage === 'Self Appraisal' ? (
        <Box tone="gold">
          <Txt small>Sent back by HOD: {record.sentBackNote}</Txt>
        </Box>
      ) : null}

      {goals.length > 0 ? (
        <Box tone="muted">
          <Label>Goals this cycle</Label>
          {goals.map((g) => (
            <View key={g.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Txt style={{ flex: 1 }}>{g.title}</Txt>
              <Muted style={{ fontSize: 12 }}>
                {g.progress}% · {g.status}
              </Muted>
            </View>
          ))}
        </Box>
      ) : null}

      <StagePanel
        key={`self-${record.stage}`}
        title="Self Appraisal"
        record={record.self}
        editable={viewerRole === 'Self' && record.stage === 'Self Appraisal'}
        submitLabel="Submit self appraisal"
        onSubmit={(rating, comments) => {
          if (submitSelfAppraisal(record.id, viewerId, rating, comments))
            say('Self appraisal submitted — routed to your HOD');
          else say('This appraisal is no longer at the self-appraisal stage.');
        }}
      />
      <StagePanel
        title="HOD Appraisal"
        record={record.hod}
        editable={viewerRole === 'HOD' && record.stage === 'HOD Appraisal'}
        submitLabel="Submit HOD appraisal"
        onSubmit={(rating, comments) => {
          if (submitHodAppraisal(record.id, viewerId, rating, comments)) say('HOD appraisal submitted — routed to HR');
          else say('Cannot submit — the record has moved on, or it is your own appraisal.');
        }}
      />
      <StagePanel
        title="HR Appraisal"
        record={record.hr}
        editable={viewerRole === 'HR' && record.stage === 'HR Appraisal'}
        submitLabel="Finalize appraisal"
        onSubmit={(rating, comments) => {
          if (submitHrAppraisal(record.id, viewerId, rating, comments)) say('Appraisal completed');
          else say('Cannot finalise — the record has moved on, or it is your own appraisal.');
        }}
      />

      {viewerRole === 'HOD' && record.stage === 'HOD Appraisal' ? (
        !sendBackOpen ? (
          <Button title="Send back to employee" variant="outline" onPress={() => setSendBackOpen(true)} />
        ) : (
          <Box>
            <Field label="Reason for sending back" multiline value={sendBackNote} onChangeText={setSendBackNote} />
            <Buttons>
              <Button title="Cancel" variant="outline" onPress={closeSendBack} />
              <Button
                title="Send back"
                disabled={!sendBackNote.trim()}
                onPress={() => {
                  if (sendBackToSelf(record.id, viewerId, sendBackNote.trim()))
                    say('Sent back to employee for revision');
                  else say('The record is no longer at the HOD stage.');
                  closeSendBack();
                }}
              />
            </Buttons>
          </Box>
        )
      ) : null}

      {record.stage === 'Completed' ? (
        <Tags>
          <Badge label="Appraisal cycle complete." tone="success" />
        </Tags>
      ) : null}
    </Card>
  );
}

/** Employee view of HR-started cycles: the Self Appraisal stage is editable here, later stages are read-only. */
export function MyAppraisalCycles({ employeeId }) {
  const rows = useMyAppraisals(employeeId);
  if (rows.length === 0) return null;
  return (
    <>
      <Heading title="Appraisal cycles (Self → HOD → HR)" icon="clipboard-outline" />
      {rows.map((r) => (
        <AppraisalCard key={r.id} record={r} viewerId={employeeId} viewerRole="Self" />
      ))}
    </>
  );
}
