/** The dialogs of web Step 2 · Candidates (CvDialog, EditDialog, AddApplicantDialog, reject prompt, Schedule). */
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { useScopedEmployees } from '@/features/finance/access';
import { pickAttachments } from '@/features/ops/files';
import { FileChips, Heading, NumberField, ReadOnly, Wrap } from '@/features/ops/parts';
import { escapeHtml } from '@/lib/export';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, DateField, Segments, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  INTERVIEW_TYPE_MASTER_SEED,
  INTERVIEW_TYPES,
  SOURCE_MASTER_SEED,
} from '@/web/features/recruitment/data/recruitment-data';
import {
  addApplicant,
  findDuplicateApplicant,
  rejectApplicant,
  ROUNDS,
  scheduleInterview,
  updateApplicant,
  useScopedJobPosts,
} from '@/web/features/recruitment/data/recruitment-engine';
import { exportLetterPdf } from '@/web/lib/export-utils';
import { act, EMAIL, Fact, FieldLabel, PHONE, postStatus, useMasterNames } from './shared';

const rupees = (n) => `₹${Number(n ?? 0).toLocaleString('en-IN')}`;
const opts = (list) => list.map((o) => ({ value: o, label: o }));
const splitSkills = (t) =>
  t
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
const fail = (message) => Alert.alert('Check the form', message);
/** Today in IST — interviews are scheduled on Indian working days; evaluated in the click handler only. */
const istToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** Picks one file (the CV) and returns its name, or '' when cancelled. */
const pickOne = async () => (await pickAttachments())[0] ?? '';

/* ------------------------------------ CV ------------------------------------ */
export function CvSheet({ a, onClose }) {
  const c = useColors();
  const download = () => {
    const e = escapeHtml;
    exportLetterPdf({
      title: `CV — ${a.name}`,
      reference: a.id,
      bodyHtml: `<p><b>${e(a.jobTitle)}</b> · ${e(a.source)} · ${e(a.email)} · ${e(a.phone)}</p><p>${e(a.coverNote || '')}</p><p><b>Skills:</b> ${e(a.skills.join(', '))}</p><p><b>Experience:</b> ${a.experienceYears} yrs · ${e(a.currentCompany)}<br/><b>Education:</b> ${e(a.education)}<br/><b>CTC:</b> ${rupees(a.currentCtc)} → ${rupees(a.expectedCtc)} · notice ${a.noticeDays} days</p>${a.ats ? `<p><b>ATS ${a.ats.score}</b> — ${e(a.ats.remarks)}<br/>${a.ats.reasons.map(e).join('<br/>')}</p>` : ''}`,
    });
  };
  return (
    <Sheet
      visible={!!a}
      title={a ? `${a.name} — CV` : ''}
      hint={a ? `Applied ${a.appliedOn} via ${a.source} for ${a.jobTitle}` : ''}
      action="Download PDF"
      onAction={download}
      closeLabel="Close"
      onClose={onClose}>
      {a ? (
        <>
          {a.cvFile ? <FileChips names={[a.cvFile]} context={`CV · ${a.name}`} /> : <Muted>No file uploaded</Muted>}
          <Card style={{ gap: 12 }}>
            <View style={{ gap: 2 }}>
              <Heading style={{ fontSize: 18 }}>{a.name}</Heading>
              <Muted style={{ fontSize: 13 }}>{[a.email, a.phone, a.location].filter(Boolean).join(' · ')}</Muted>
            </View>
            <Fact label="Profile">
              {a.coverNote ||
                `${a.experienceYears} years of experience, currently at ${a.currentCompany}. ${a.education}.`}
            </Fact>
            <View style={{ gap: 4 }}>
              <Muted style={{ fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                Skills
              </Muted>
              <Wrap gap={6}>
                {a.skills.map((s) => (
                  <Badge key={s} label={s} tone="muted" />
                ))}
              </Wrap>
            </View>
            <Wrap gap={12}>
              <Fact label="Experience">
                {a.experienceYears} yrs · {a.currentCompany}
              </Fact>
              <Fact label="Education">{a.education || '—'}</Fact>
              <Fact label="Compensation">
                {rupees(a.currentCtc)} → {rupees(a.expectedCtc)}
              </Fact>
              <Fact label="Notice">{a.noticeDays} days</Fact>
            </Wrap>
            {a.ats ? (
              <View style={{ borderWidth: 1, borderColor: c.primary, borderRadius: 10, padding: 10, gap: 4 }}>
                <Text style={{ color: c.text, fontWeight: '700' }}>
                  ATS score {a.ats.score} — {a.ats.remarks}
                </Text>
                {a.ats.reasons.map((r) => (
                  <Muted key={r} style={{ fontSize: 12 }}>
                    • {r}
                  </Muted>
                ))}
              </View>
            ) : null}
          </Card>
          <View style={{ gap: 2 }}>
            {a.history.map((h, i) => (
              <Muted key={i} style={{ fontSize: 12 }}>
                {h.at} · {h.by} — {h.action}
              </Muted>
            ))}
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------------ Edit ------------------------------------ */
export function EditApplicantSheet({ a, onClose }) {
  const me = useCurrentUser();
  const [f, setF] = useState(a);
  if (a && (!f || f.id !== a.id)) setF(a);
  // Drop the draft on close so cancelled edits do not resurface the next time the same candidate is opened.
  const close = () => {
    setF(null);
    onClose();
  };
  const ok = Boolean(f && f.name.trim() && EMAIL.test(f.email));
  const save = () => {
    // Patch only the profile fields: saving the whole snapshot overwrote stage / interviews / offer changes made while the dialog was open.
    const {
      name,
      email,
      phone,
      currentCompany,
      education,
      location,
      experienceYears,
      currentCtc,
      expectedCtc,
      noticeDays,
      skills,
      cvFile,
    } = f;
    if ([experienceYears, currentCtc, expectedCtc, noticeDays].some((n) => n < 0)) {
      fail('Experience, CTC and notice cannot be negative.');
      return;
    }
    updateApplicant(
      f.id,
      {
        name: name.trim(),
        email: email.trim(),
        phone,
        currentCompany,
        education,
        location,
        experienceYears,
        currentCtc,
        expectedCtc,
        noticeDays,
        skills,
        cvFile,
      },
      me.name,
    );
    Alert.alert('Recruitment', 'Candidate updated');
    close();
  };
  const shown = a && f;
  return (
    <Sheet
      visible={!!a}
      title="Edit candidate"
      hint={shown ? `${f.id} · ${f.jobTitle}` : ''}
      action="Save"
      disabled={!ok}
      onAction={save}
      onClose={close}>
      {shown ? (
        <>
          {[
            ['name', 'Name'],
            ['email', 'E-mail'],
            ['phone', 'Phone'],
            ['currentCompany', 'Current company'],
            ['education', 'Education'],
            ['location', 'Location'],
          ].map(([k, l]) => (
            <Field key={k} label={l} value={String(f[k] ?? '')} onChangeText={(v) => setF({ ...f, [k]: v })} />
          ))}
          {[
            ['experienceYears', 'Experience (yrs)'],
            ['currentCtc', 'Current CTC'],
            ['expectedCtc', 'Expected CTC'],
            ['noticeDays', 'Notice (days)'],
          ].map(([k, l]) => (
            <NumberField key={k} label={l} value={Number(f[k] ?? 0)} onChange={(n) => setF({ ...f, [k]: n })} />
          ))}
          <Field
            label="Skills (comma separated)"
            value={f.skills.join(', ')}
            onChangeText={(v) => setF({ ...f, skills: splitSkills(v) })}
          />
          <View style={{ gap: 8 }}>
            <FieldLabel>Replace CV</FieldLabel>
            <Button
              size="sm"
              variant="outline"
              icon="cloud-upload-outline"
              title="Choose file"
              onPress={async () => {
                const name = await pickOne();
                if (name) setF((p) => ({ ...p, cvFile: name }));
              }}
            />
            <FileChips names={f.cvFile} context={`CV · ${f.name}`} />
          </View>
        </>
      ) : null}
    </Sheet>
  );
}

/* ------------------------------------ Add ------------------------------------ */
export function AddApplicantSheet({ open, onClose, lockedJobId }) {
  const sourceNames = useMasterNames('CS', 'Candidate Sources', SOURCE_MASTER_SEED);
  const me = useCurrentUser();
  // Only open posts of the entity in view accept new applicants.
  const jobs = useScopedJobPosts().filter((j) => postStatus(j) === 'Open');
  const blank = () => ({
    jobId: lockedJobId ?? jobs[0]?.id ?? '',
    name: '',
    email: '',
    phone: '',
    source: 'Career Portal',
    currentCompany: '',
    experienceYears: 3,
    currentCtc: 800000,
    expectedCtc: 1100000,
    skills: '',
    education: '',
    noticeDays: 30,
    location: '',
    cvFile: '',
    coverNote: '',
  });
  const [f, setF] = useState(blank);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const lockedJob = lockedJobId ? jobs.find((j) => j.id === lockedJobId) : null;

  const add = () => {
    const job = jobs.find((j) => j.id === f.jobId);
    if (!job) return fail('Pick a job post');
    if (!PHONE.test(f.phone.trim())) return fail('Enter a valid phone number (10 digits, +91 optional).');
    if (!f.skills.split(',').some((x) => x.trim())) return fail('List at least one skill.');
    if (!f.cvFile) return fail("Attach the candidate's CV.");
    if ([f.experienceYears, f.currentCtc, f.expectedCtc, f.noticeDays].some((n) => n < 0))
      return fail('Experience, CTC and notice cannot be negative.');
    const dup = findDuplicateApplicant(f.email, f.jobId);
    if (dup) return fail(`${dup.name} already applied for this post (${dup.id}).`);
    addApplicant({ ...f, jobTitle: job.title, skills: splitSkills(f.skills) }, me.name);
    Alert.alert('Recruitment', 'Applicant added');
    setF(blank());
    onClose();
  };

  return (
    <Sheet
      visible={open}
      title="Add applicant"
      hint="Walk-in, agency or e-mail applications that did not come through the careers portal."
      action="Add"
      disabled={!f.name.trim() || !EMAIL.test(f.email) || !f.jobId}
      onAction={add}
      onClose={onClose}>
      {lockedJobId ? (
        <ReadOnly label="Job post" value={lockedJob ? `${lockedJob.title} · ${lockedJob.id}` : lockedJobId} />
      ) : (
        <Select
          label="Job post"
          value={f.jobId}
          options={jobs.map((j) => ({ value: j.id, label: j.title }))}
          onChange={(v) => set('jobId', v)}
        />
      )}
      <Field label="Name *" value={f.name} onChangeText={(v) => set('name', v)} />
      <Field
        label="E-mail *"
        value={f.email}
        onChangeText={(v) => set('email', v)}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Field
        label="Phone *"
        value={f.phone}
        onChangeText={(v) => set('phone', v)}
        placeholder="+91 98XXXXXXXX"
        keyboardType="phone-pad"
      />
      <Select label="Source" value={f.source} options={opts(sourceNames)} onChange={(v) => set('source', v)} />
      <Field label="Current company" value={f.currentCompany} onChangeText={(v) => set('currentCompany', v)} />
      <Field label="Education" value={f.education} onChangeText={(v) => set('education', v)} />
      <NumberField label="Experience (yrs)" value={f.experienceYears} onChange={(n) => set('experienceYears', n)} />
      <NumberField label="Notice (days)" value={f.noticeDays} onChange={(n) => set('noticeDays', n)} />
      <NumberField label="Current CTC" value={f.currentCtc} onChange={(n) => set('currentCtc', n)} />
      <NumberField label="Expected CTC" value={f.expectedCtc} onChange={(n) => set('expectedCtc', n)} />
      <Field label="Skills (comma separated) *" value={f.skills} onChangeText={(v) => set('skills', v)} />
      <View style={{ gap: 8 }}>
        <FieldLabel>CV *</FieldLabel>
        <Button
          size="sm"
          variant="outline"
          icon="cloud-upload-outline"
          title={f.cvFile ? 'Replace CV' : 'Attach CV'}
          onPress={async () => {
            const name = await pickOne();
            if (name) set('cvFile', name);
          }}
        />
        <FileChips names={f.cvFile} context="CV" />
      </View>
      <Field label="Location" value={f.location} onChangeText={(v) => set('location', v)} />
      <Field label="Cover note" value={f.coverNote} onChangeText={(v) => set('coverNote', v)} multiline />
    </Sheet>
  );
}

/* ------------------------------------ Reject ------------------------------------ */
export function RejectSheet({ a, onClose }) {
  const me = useCurrentUser();
  const [reason, setReason] = useState('');
  const close = () => {
    setReason('');
    onClose();
  };
  return (
    <Sheet
      visible={!!a}
      title={a ? `Reject ${a.name}` : ''}
      hint="A regret e-mail is queued for the candidate."
      action="Reject"
      disabled={!reason.trim()}
      onAction={() => {
        act(rejectApplicant(a.id, me, reason.trim()));
        close();
      }}
      onClose={close}>
      <Field label="Reason for rejection" value={reason} onChangeText={setReason} multiline />
    </Sheet>
  );
}

/* ------------------------------------ Schedule (web InterviewDialogs ScheduleInterviewDialog) ------------------------------------ */
export function ScheduleSheet({ applicant, onClose, defaultRound }) {
  const me = useCurrentUser();
  // Panel members come from the employee directory of the active entity.
  const people = useScopedEmployees();
  const PANEL = Array.from(new Set(people.map((e) => `${e.name} (${e.role})`)));
  const defaultPanel = PANEL.find((p) => p.startsWith(`${me.name} (`)) ?? PANEL[0] ?? '';
  const done = applicant.interviews.map((i) => i.round);
  const nextRound = defaultRound || ROUNDS.find((r) => !done.includes(r)) || ROUNDS[0];
  const interviewTypes = useMasterNames('IT', 'Interview Types', INTERVIEW_TYPE_MASTER_SEED);
  const [f, setF] = useState({
    round: nextRound,
    type: INTERVIEW_TYPES[1],
    mode: 'Online',
    date: '',
    time: '10:30',
    durationMin: 45,
    panel: defaultPanel,
    link: 'https://meet.google.com/seereon-' + applicant.id.toLowerCase(),
    venue: 'Seereon HQ, Khandagiri — Meeting room 2',
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const schedule = () => {
    if (f.date && f.date < istToday()) return fail('Pick today or a future date for the interview.');
    if (!f.panel) return fail('Choose the interviewer / panel.');
    if (!(f.durationMin > 0)) return fail('Duration must be at least a few minutes.');
    const r = scheduleInterview(
      applicant.id,
      { ...f, link: f.mode === 'Online' ? f.link : '', venue: f.mode === 'In-person' ? f.venue : '' },
      me,
    );
    act(r);
    if (r.ok) onClose();
  };
  return (
    <Sheet
      visible
      title={`Schedule interview — ${applicant.name}`}
      hint={`${applicant.jobTitle} · ${applicant.interviews.length} round(s) so far. Calendar invites go to the candidate and the panel.`}
      action="Schedule & send invites"
      onAction={schedule}
      onClose={onClose}>
      <Select
        label="Round / stage"
        value={f.round}
        options={ROUNDS.map((r) => ({ value: r, label: `${r}${done.includes(r) ? ' (done)' : ''}` }))}
        onChange={(v) => set('round', v)}
      />
      <Select
        label="Interview type (Master Data)"
        value={f.type}
        options={opts(Array.from(new Set([...interviewTypes, f.type])).filter(Boolean))}
        onChange={(v) => set('type', v)}
      />
      <View style={{ gap: 6 }}>
        <FieldLabel>Mode</FieldLabel>
        <Segments value={f.mode} options={opts(['Online', 'In-person'])} onChange={(v) => set('mode', v)} />
      </View>
      <DateField label="Date *" value={f.date} onChange={(v) => set('date', v)} minimumDate={new Date()} />
      <DateField label="Time *" mode="time" value={f.time} onChange={(v) => set('time', v)} />
      <NumberField label="Duration (min)" value={f.durationMin} onChange={(n) => set('durationMin', n)} />
      <Select label="Panel / interviewer" value={f.panel} options={opts(PANEL)} onChange={(v) => set('panel', v)} />
      {f.mode === 'Online' ? (
        <Field label="Meeting link *" value={f.link} onChangeText={(v) => set('link', v)} autoCapitalize="none" />
      ) : (
        <Field label="Venue *" value={f.venue} onChangeText={(v) => set('venue', v)} />
      )}
    </Sheet>
  );
}
