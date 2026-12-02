/** Port of the web PipelineWorkspace: the stage board and the candidates converted to employees. */
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Actions, Heading, Wrap } from '@/features/ops/parts';
import { Card, Muted, Row } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, ItemCard } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { PIPELINE_STAGES } from '@/web/features/recruitment/data/recruitment-data';
import { moveCandidate, useCandidates, useHires } from '@/web/features/recruitment/data/recruitment-store';

/** One column of the web board. */
function Stage({ stage, items, onMove }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Heading>{stage}</Heading>
        <Badge label={String(items.length)} tone="primary" />
      </View>
      {items.length === 0 ? <Muted style={{ fontSize: 12 }}>No candidates</Muted> : null}
      {items.map((c) => (
        <Card key={c.id} style={{ gap: 6 }}>
          <Heading style={{ fontSize: 14 }}>{c.name}</Heading>
          <Muted style={{ fontSize: 12 }}>{c.position || c.jobType}</Muted>
          <Muted style={{ fontSize: 11.5 }}>
            {c.source} · {c.experience || '—'}
          </Muted>
          <Actions
            actions={[
              {
                title: '← Back to Applied',
                // Only shortlisting can be undone here.
                disabled: stage !== 'Shortlisted',
                onPress: () => onMove(c.id, -1),
              },
              {
                title: stage === 'Applied' ? 'Shortlist →' : 'Next step →',
                variant: 'primary',
                disabled: stage === 'Onboarding',
                onPress: () => onMove(c.id, 1),
              },
            ]}
          />
        </Card>
      ))}
    </View>
  );
}

function Group({ title, rows }) {
  return (
    <View>
      <Heading style={{ fontSize: 13 }}>{title}</Heading>
      {rows.map(([label, value]) => (
        <Row key={label} label={label} value={value} />
      ))}
    </View>
  );
}

export function Pipeline() {
  const candidates = useCandidates();
  const hires = useHires();
  const [shown, setShown] = useState('all');
  const [detail, setDetail] = useState(null);

  const move = (id, dir) => {
    const current = candidates.find((c) => c.id === id);
    if (!current) return;
    const next = PIPELINE_STAGES[PIPELINE_STAGES.indexOf(current.stage) + dir];
    if (!next) return;
    // Only Applied ⇄ Shortlisted is a manual move; later stages come from interviews, offers and the welcome e-mail.
    const r = moveCandidate(id, next);
    Alert.alert('Recruitment', r.message);
  };

  const inStage = (stage) => candidates.filter((c) => c.stage === stage);
  const c = detail ? candidates.find((x) => x.id === detail.joinedFrom) : null;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Heading style={{ fontSize: 17 }}>Pipeline board</Heading>
        <Muted style={{ fontSize: 12.5 }}>
          Shortlist or un-shortlist from here. Later stages follow the flow: interview feedback finalises a candidate,
          the offer composer moves them to Offered, and the welcome e-mail from Step 4 · Offers creates the employee
          record and moves them to Onboarding.
        </Muted>
      </View>
      <ChipRow
        value={shown}
        onChange={setShown}
        options={[
          { value: 'all', label: 'All stages' },
          ...PIPELINE_STAGES.map((s) => ({ value: s, label: `${s} (${inStage(s).length})` })),
        ]}
      />
      {PIPELINE_STAGES.filter((s) => shown === 'all' || s === shown).map((stage) => (
        <Stage key={stage} stage={stage} items={inStage(stage)} onMove={move} />
      ))}

      <View style={{ gap: 2, marginTop: 4 }}>
        <Heading>Converted to Employees</Heading>
        <Muted style={{ fontSize: 12 }}>Candidates that reached the onboarding stage.</Muted>
      </View>
      {hires.length === 0 ? <Muted>No candidates onboarded yet.</Muted> : null}
      {hires.map((h) => (
        <ItemCard
          key={h.joinedFrom}
          title={h.name}
          lines={[`Employee ID: ${h.empId}`, `Position: ${h.position || '—'}`, `From candidate: ${h.joinedFrom}`]}
          onPress={() => setDetail(h)}
        />
      ))}

      <Sheet
        visible={detail !== null}
        title={detail ? `${detail.empId} · ${detail.name}` : ''}
        hint={detail ? `${detail.position || '—'} · converted from candidate ${detail.joinedFrom}` : ''}
        onClose={() => setDetail(null)}>
        {detail ? (
          <>
            <Wrap>
              <Badge label="Onboarding" tone="primary" />
            </Wrap>
            <Group
              title="Employee"
              rows={[
                ['Employee ID', detail.empId],
                ['Name', detail.name],
                ['Position', detail.position || '—'],
                ['Candidate ID', detail.joinedFrom],
              ]}
            />
            <Group
              title="Contact & source"
              rows={[
                ['Email', c?.email ?? '—'],
                ['Phone', c?.phone ?? '—'],
                ['Source', c?.source ?? '—'],
                ['Job type', c?.jobType ?? '—'],
              ]}
            />
            <Group
              title="Candidate profile"
              rows={[
                ['Current company', c?.currentCompany ?? '—'],
                ['Experience', c?.experience ?? '—'],
                ['Current CTC', c?.currentCtc ?? '—'],
                ['Expected CTC', c?.expectedCtc ?? '—'],
                ['Skills', c?.skills ?? '—'],
                ['Education', c?.education ?? '—'],
              ]}
            />
          </>
        ) : null}
      </Sheet>
    </View>
  );
}
