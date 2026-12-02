/** "Create job" of web Step 1 · Job posts (PostingsWorkspace CreateJobDialog): same sections, fields and checks. */
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { pickAttachments } from '@/features/ops/files';
import { FileChips, ReadOnly } from '@/features/ops/parts';
import { Button, Field, Muted } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { BRANCHES } from '@/web/features/employees/data/hr-data';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';
import { useSalaryStructures } from '@/web/features/payroll/data/salary-engine';
import { JOB_LOCATIONS, JOB_TYPES, PRIORITIES } from '@/web/features/recruitment/data/recruitment-data';
import { addJobPost, nextJobPostId, useJobPosts } from '@/web/features/recruitment/data/recruitment-engine';
import { FieldLabel, FormSection, postStatus, useMasterNames } from './shared';

const ALL_BRANCHES = Object.values(BRANCHES).flat();
const JD_FILE = /\.(pdf|docx?)$/i;

const EMPTY = {
  title: '',
  jobType: '',
  location: '',
  branch: '',
  positions: '',
  priority: '',
  minExp: '',
  maxExp: '',
  minSalary: '',
  maxSalary: '',
  deadline: '',
  skills: '',
  description: '',
  department: '',
  grade: 'G4',
  jdFile: '',
};

const opts = (list) => list.map((o) => ({ value: o, label: o }));
/** Keeps what can be typed into the web's number box: digits, one dot, a leading minus. */
const numeric = (t) => t.replace(/[^\d.-]/g, '');

function Required({ children }) {
  const c = useColors();
  return (
    <Text>
      {children} <Text style={{ color: c.danger }}>*</Text>
    </Text>
  );
}

/** `rows` = the job posts of the entity in view (duplicate-title check), `me` = web user (createdBy). */
export function CreateJobSheet({ visible, onClose, rows, me }) {
  const locationNames = useMasterNames('JL', 'Job Locations', JOB_LOCATIONS);
  const orgId = useActiveOrgId();
  const structures = useSalaryStructures().filter((x) => x.active);
  // Every entity's posts, not only the scoped ones: ids are unique across the store.
  const nextId = nextJobPostId(useJobPosts());
  const todayIso = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ ...EMPTY });
  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  const rangeError =
    form.minExp !== '' && form.maxExp !== '' && Number(form.minExp) > Number(form.maxExp)
      ? 'Minimum experience cannot exceed the maximum.'
      : form.minSalary !== '' && form.maxSalary !== '' && Number(form.minSalary) > Number(form.maxSalary)
        ? 'Minimum salary cannot exceed the maximum.'
        : form.positions !== '' && Number(form.positions) < 1
          ? 'Number of positions must be at least 1.'
          : [form.minExp, form.maxExp, form.minSalary, form.maxSalary].some((v) => v !== '' && Number(v) < 0)
            ? 'Experience and salary cannot be negative.'
            : form.deadline && form.deadline < todayIso
              ? 'The application deadline cannot be in the past.'
              : rows.some(
                    (r) => r.title.trim().toLowerCase() === form.title.trim().toLowerCase() && postStatus(r) === 'Open',
                  )
                ? 'An open post with this title already exists.'
                : null;
  const valid = Boolean(form.title.trim() && form.jobType && form.location && form.positions !== '' && !rangeError);

  function close() {
    setForm({ ...EMPTY });
    onClose();
  }

  function submit() {
    if (!valid) return;
    // Tagged with the entity in view so each company sees only its own openings.
    const row = addJobPost({ ...form, title: form.title.trim(), status: 'Open', orgId }, me);
    close();
    Alert.alert('Job created', `${row.id} · ${row.title} created — applicants appear under View applicants`);
  }

  async function attachJd() {
    const names = await pickAttachments();
    const name = names[0];
    if (!name) return;
    if (!JD_FILE.test(name)) {
      Alert.alert('Job description', 'Attach the JD as a PDF or DOCX file.');
      return;
    }
    set('jdFile', name);
  }

  return (
    <Sheet
      visible={visible}
      title="Create job"
      hint="Fields marked * are required."
      action="Create job"
      disabled={!valid}
      onAction={submit}
      onClose={close}>
      <FormSection title="Job details">
        <View style={{ gap: 4 }}>
          <ReadOnly label="Job ID" value={nextId} />
          <Muted style={{ fontSize: 11.5 }}>Generated automatically</Muted>
        </View>
        <Field
          label={<Required>Job title</Required>}
          value={form.title}
          onChangeText={(v) => set('title', v)}
          placeholder="e.g. Senior React Developer"
        />
        <Field
          label="Department"
          value={form.department}
          onChangeText={(v) => set('department', v)}
          placeholder="e.g. Engineering"
        />
        <Select
          label={<Required>Job type</Required>}
          value={form.jobType}
          options={opts(JOB_TYPES)}
          onChange={(v) => set('jobType', v)}
          placeholder="Select job type"
        />
        <Select
          label={<Required>Location</Required>}
          value={form.location}
          options={opts(locationNames)}
          onChange={(v) => set('location', v)}
          placeholder={locationNames.length ? 'Select location' : 'Add locations in Master Data'}
        />
        <Select
          label="Branch"
          value={form.branch}
          options={opts(ALL_BRANCHES)}
          onChange={(v) => set('branch', v)}
          placeholder="Select branch"
        />
        <Field
          label={<Required>Number of positions</Required>}
          value={form.positions}
          onChangeText={(v) => set('positions', numeric(v))}
          keyboardType="number-pad"
          inputMode="numeric"
        />
        <Select
          label="Priority"
          value={form.priority}
          options={opts(PRIORITIES)}
          onChange={(v) => set('priority', v)}
          placeholder="Select priority"
        />
        <DateField
          label="Application deadline"
          value={form.deadline}
          onChange={(v) => set('deadline', v)}
          minimumDate={new Date(`${todayIso}T00:00:00`)}
        />
      </FormSection>

      <FormSection title="Requirements">
        <Field
          label="Min experience (yrs)"
          value={form.minExp}
          onChangeText={(v) => set('minExp', numeric(v))}
          keyboardType="numbers-and-punctuation"
          inputMode="decimal"
        />
        <Field
          label="Max experience (yrs)"
          value={form.maxExp}
          onChangeText={(v) => set('maxExp', numeric(v))}
          keyboardType="numbers-and-punctuation"
          inputMode="decimal"
        />
        <Field
          label="Required skills"
          value={form.skills}
          onChangeText={(v) => set('skills', v)}
          placeholder="Comma separated — e.g. React, Node.js, SQL (used for ATS scoring)"
        />
      </FormSection>

      <FormSection title="Compensation">
        <Field
          label="Min salary (₹ / year)"
          value={form.minSalary}
          onChangeText={(v) => set('minSalary', numeric(v))}
          keyboardType="numbers-and-punctuation"
          inputMode="decimal"
        />
        <Field
          label="Max salary (₹ / year)"
          value={form.maxSalary}
          onChangeText={(v) => set('maxSalary', numeric(v))}
          keyboardType="numbers-and-punctuation"
          inputMode="decimal"
        />
        <Select
          label="Grade (salary structure)"
          value={form.grade}
          options={structures.map((x) => ({ value: x.grade, label: `${x.grade} · ${x.name}` }))}
          onChange={(v) => set('grade', v)}
          placeholder="Select grade"
        />
      </FormSection>

      <FormSection title="Description">
        <Field
          label="Job summary (shown on the careers page)"
          value={form.description}
          onChangeText={(v) => set('description', v)}
          multiline
        />
        <View style={{ gap: 8 }}>
          <FieldLabel>Job description (JD) file — PDF / DOCX</FieldLabel>
          <Button
            size="sm"
            variant="outline"
            icon="cloud-upload-outline"
            title={form.jdFile ? 'Replace JD file' : 'Attach JD file'}
            onPress={attachJd}
          />
          <FileChips names={form.jdFile} context="Job description" />
        </View>
      </FormSection>

      {rangeError ? <ErrorLine text={rangeError} /> : null}
    </Sheet>
  );
}

function ErrorLine({ text }) {
  const c = useColors();
  return <Text style={{ color: c.danger, fontSize: 13 }}>{text}</Text>;
}
