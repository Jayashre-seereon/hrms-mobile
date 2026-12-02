/**
 * Port of web Step 2 · Candidates applied (CandidatesWorkspace). `lockedJobId` (web /org/recruitment/candidates/:jobId,
 * the "View applicants" button of a job post) shows only that job's applicants: job header + back link, no job
 * picker, no job line on the cards, and new applicants go to that job.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Heading, NumberField, Wrap } from '@/features/ops/parts';
import { Button, Card, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Fab, ItemCard, Page, Select } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  runAutoShortlist,
  shortlistManually,
  useScopedApplicants,
  useScopedJobPosts,
} from '@/web/features/recruitment/data/recruitment-engine';
import { AddApplicantSheet, CvSheet, EditApplicantSheet, RejectSheet, ScheduleSheet } from './CandidateSheets';
import { act, MONO, postStatus, stageTone, statusTone } from './shared';

const STAGES = ['Applied', 'Shortlisted', 'Interviewing', 'Finalised', 'Offered', 'Rejected', 'all'];
const POSTINGS = '/admin/recruitment/postings';
const rupees = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;

/** Header of the per-job applicants page: which job, its key facts, back to Step 1 (the count is the toolbar's). */
function JobHeader({ job }) {
  const c = useColors();
  const router = useRouter();
  const st = postStatus(job);
  const facts = [
    job.jobType,
    job.location + (job.branch ? ` · ${job.branch}` : ''),
    job.department,
    job.positions && `${job.positions} position(s)`,
    job.deadline && `Apply by ${job.deadline}`,
  ].filter(Boolean);
  return (
    <View style={{ gap: 10 }}>
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace(POSTINGS))}
        accessibilityRole="link"
        accessibilityLabel="All job posts"
        style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
        <Ionicons name="arrow-back" size={16} color={c.muted} />
        <Text style={{ color: c.muted, fontSize: 14 }}>All job posts</Text>
      </Pressable>
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: c.primary,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Ionicons name="briefcase-outline" size={20} color={c.primaryText} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Heading style={{ fontSize: 17 }}>{job.title}</Heading>
            <Wrap gap={6}>
              <Badge label={job.id} tone="muted" />
              <Badge label={st} tone={statusTone(st)} />
            </Wrap>
          </View>
        </View>
        <Muted style={{ fontSize: 12.5 }}>{facts.join(' · ')}</Muted>
        {st !== 'Open' ? <Muted style={{ fontSize: 12 }}>Only open job posts accept new applicants.</Muted> : null}
      </Card>
    </View>
  );
}

function ApplicantCard({ a, locked, onCv, onEdit, onSchedule, onReject, onShortlist }) {
  const c = useColors();
  const score = a.ats?.score;
  return (
    <ItemCard
      title={a.name}
      badge={<Badge label={a.stage} tone={stageTone(a.stage)} />}
      lines={[
        [a.currentCompany, a.education].filter(Boolean).join(' · ') || null,
        `${a.email} · ${a.phone}`,
        locked ? null : `Job post: ${a.jobTitle} · ${a.jobId}`,
        `Applied on ${a.appliedOn} · ${a.source}`,
        `${a.experienceYears} yrs · ${a.noticeDays} days notice`,
        `CTC ${rupees(a.currentCtc)} → ${rupees(a.expectedCtc)}`,
        a.skills.length ? `Skills: ${a.skills.join(', ')}` : null,
        a.shortlist ? `${a.shortlist.how} shortlist · ${a.shortlist.on}` : null,
      ]}
      onPress={onCv}>
      {a.ats ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text
            style={{
              fontSize: 18,
              fontWeight: '800',
              color: score >= 80 ? c.primary : score >= 65 ? c.text : c.danger,
            }}>
            {score}
          </Text>
          <Muted style={{ fontSize: 12, flex: 1 }}>ATS · {a.ats.remarks}</Muted>
        </View>
      ) : null}
      <RowActions
        name={a.name}
        left={
          a.stage === 'Applied' ? (
            <Button size="sm" icon="person-add-outline" title="Shortlist" onPress={onShortlist} />
          ) : a.stage === 'Shortlisted' || a.stage === 'Interviewing' ? (
            <Button size="sm" variant="outline" icon="calendar-outline" title="Schedule" onPress={onSchedule} />
          ) : null
        }
        onView={onCv}
        onEdit={onEdit}
        extra={
          a.stage === 'Applied'
            ? [{ icon: 'close-circle-outline', label: `Reject ${a.name}`, danger: true, onPress: onReject }]
            : []
        }
      />
    </ItemCard>
  );
}

export function Candidates({ lockedJobId } = {}) {
  const c = useColors();
  const me = useCurrentUser();
  const router = useRouter();
  // Scoped to the entity in view (applicants of every entity were listed and could be shortlisted by any entity).
  const jobs = useScopedJobPosts();
  const all = useScopedApplicants();
  const [pickedJobId, setJobId] = useState(jobs[0]?.id ?? 'all');
  const jobId = lockedJobId ?? pickedJobId;
  // A job id from another entity (after switching entity) would leave the list empty with no matching option.
  if (!lockedJobId && jobId !== 'all' && jobs.length && !jobs.some((j) => j.id === jobId)) setJobId('all');
  const [q, setQ] = useState('');
  const [stage, setStage] = useState(lockedJobId ? 'all' : 'Applied');
  const [cv, setCv] = useState(null);
  const [edit, setEdit] = useState(null);
  const [schedule, setSchedule] = useState(null);
  const [reject, setReject] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [cutoff, setCutoff] = useState(65);
  const rows = useMemo(
    () =>
      all
        .filter(
          (a) =>
            (jobId === 'all' || a.jobId === jobId) &&
            (stage === 'all' || a.stage === stage) &&
            (!q ||
              [a.name, a.email, a.currentCompany, a.skills.join(' '), a.source]
                .join(' ')
                .toLowerCase()
                .includes(q.toLowerCase())),
        )
        .sort((a, b) => (b.ats?.score ?? -1) - (a.ats?.score ?? -1)),
    [all, jobId, stage, q],
  );
  const job = jobs.find((j) => j.id === jobId);
  const counts = (s) =>
    all.filter((a) => (jobId === 'all' || a.jobId === jobId) && (s === 'all' || a.stage === s)).length;
  // Re-read from the store so a sheet shows the applicant as just changed.
  const live = (a) => (a ? (all.find((x) => x.id === a.id) ?? a) : null);

  if (lockedJobId && !job)
    return (
      <Page>
        <Card style={{ gap: 12, alignItems: 'center', paddingVertical: 28 }}>
          <Muted style={{ textAlign: 'center' }}>
            Job post <Text style={{ fontWeight: '700', fontFamily: MONO }}>{lockedJobId}</Text> was not found for
            this company.
          </Muted>
          <Wrap>
            <Button
              size="sm"
              variant="outline"
              icon="arrow-back"
              title="Back to job posts"
              onPress={() => router.replace(POSTINGS)}
            />
          </Wrap>
        </Card>
      </Page>
    );

  const canAdd = lockedJobId ? postStatus(job) === 'Open' : true;
  return (
    <View style={{ flex: 1 }}>
      <Page fab={canAdd}>
        {lockedJobId ? (
          <JobHeader job={job} />
        ) : (
          <View style={{ gap: 4 }}>
            <Heading style={{ fontSize: 17 }}>Step 2 · Candidates applied</Heading>
            <Muted style={{ fontSize: 12.5 }}>
              Applicants from the careers portal, LinkedIn, Naukri, referrals and agencies. Shortlist manually or run
              the ATS engine; shortlisted candidates move to Step 3.
            </Muted>
          </View>
        )}
        {lockedJobId ? null : (
          <Select
            label="Job post"
            value={jobId}
            options={[
              { value: 'all', label: 'All job posts' },
              ...jobs.map((j) => ({ value: j.id, label: `${j.title} · ${j.id}` })),
            ]}
            onChange={setJobId}
          />
        )}
        <ListToolbar
          icon="people-outline"
          label={lockedJobId ? 'Applicants for this job' : 'Applicants'}
          total={counts('all')}
          shown={rows.length}
          search={q}
          onSearch={setQ}
          placeholder="Search name, company, skill, source…">
          <View style={{ width: '100%', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <View style={{ width: 110 }}>
                <NumberField
                  label="ATS cut-off"
                  value={cutoff}
                  onChange={(n) => setCutoff(Math.min(100, Math.max(0, n || 0)))}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  icon="sparkles-outline"
                  title="Run shortlisting"
                  disabled={jobId === 'all'}
                  onPress={() => {
                    const r = runAutoShortlist(jobId, me, cutoff);
                    act(r);
                    if (r.ok) setStage('all');
                  }}
                />
              </View>
            </View>
            {jobId === 'all' ? <Muted style={{ fontSize: 12 }}>Pick a job post to run the ATS.</Muted> : null}
          </View>
        </ListToolbar>
        <ChipRow
          value={stage}
          onChange={setStage}
          options={STAGES.map((s) => ({ value: s, label: `${s === 'all' ? 'All' : s} (${counts(s)})` }))}
        />
        {job ? (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Ionicons name="information-circle-outline" size={15} color={c.muted} style={{ marginTop: 1 }} />
            <Muted style={{ fontSize: 12, flex: 1 }}>
              ATS matches against the JD: skills <Text style={{ fontWeight: '700' }}>{job.skills}</Text> · {job.minExp}–
              {job.maxExp} yrs · budget {rupees(job.minSalary)}–{rupees(job.maxSalary)} ·{' '}
              {job.jdFile ? `JD ${job.jdFile}` : 'no JD uploaded'}
            </Muted>
          </View>
        ) : null}
        {rows.length === 0 ? (
          <Muted>
            {lockedJobId && counts('all') === 0
              ? 'No one has applied for this job yet — add an applicant or share the career link.'
              : 'No candidates in this view.'}
          </Muted>
        ) : null}
        {rows.map((a) => (
          <ApplicantCard
            key={a.id}
            a={a}
            locked={Boolean(lockedJobId)}
            onCv={() => setCv(a)}
            onEdit={() => setEdit(a)}
            onSchedule={() => setSchedule(a)}
            onReject={() => setReject(a)}
            onShortlist={() => act(shortlistManually(a.id, me))}
          />
        ))}
        <Muted style={{ fontSize: 12 }}>
          {'Shortlisted candidates appear in Step 3 · Interview stages & assessment with a Schedule button.'}
        </Muted>
      </Page>
      {canAdd ? <Fab label="Add applicant" onPress={() => setAddOpen(true)} /> : null}

      <CvSheet a={live(cv)} onClose={() => setCv(null)} />
      <EditApplicantSheet a={edit} onClose={() => setEdit(null)} />
      {schedule ? <ScheduleSheet applicant={live(schedule)} onClose={() => setSchedule(null)} /> : null}
      <RejectSheet a={reject} onClose={() => setReject(null)} />
      <AddApplicantSheet
        key={lockedJobId ?? 'any'}
        open={addOpen}
        onClose={() => setAddOpen(false)}
        lockedJobId={lockedJobId}
      />
    </View>
  );
}
