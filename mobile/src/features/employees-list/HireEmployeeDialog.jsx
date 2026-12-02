/**
 * Web "Hire / Re-hire" (employees/components/HireEmployeeDialog.jsx). As on the web it works on the sample hiring
 * register (hiring-data) only: nothing is sent to the server, and the screen says so.
 */
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, Card, ErrorText, Field, Muted, Row } from '@/ui/components';
import { Badge, DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { usePatterns } from '@/web/features/attendance/data/attendance-pattern';
import { allUsers, hireableRoles, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { findEmployee } from '@/web/features/employees/data/employee-directory';
import { useDepartments } from '@/web/features/organization/data/dept-data';
import {
  accessibleOrgs,
  getOrg,
  useActiveOrgId,
  useOrgs,
  visibleBranches,
} from '@/web/features/organization/data/group-data';
import { setManager } from '@/web/features/organization/data/manager-data';
import { useScope } from '@/web/features/organization/data/tenancy';
import { computeSalaryBreakup, useSalaryStructures } from '@/web/features/payroll/data/salary-engine';
import {
  domainForOrg,
  generateWorkEmail,
  hireEmployee,
  searchPastEmployees,
  temporaryPassword,
  validateHireInput,
} from '@/web/features/recruitment/data/hiring-data';
import { inr } from '@/web/lib/store';

const EMPLOYMENT_TYPES = ['Full-time', 'Part-time', 'Contract', 'Intern'];
const PROBATION = [
  { value: '0', label: 'None' },
  { value: '3', label: '3 months' },
  { value: '6', label: '6 months' },
];
const opts = (list) => list.map((x) => ({ value: x, label: x }));

function SampleNotice({ ownCompanyMissing }) {
  const c = useColors();
  return (
    <View style={{ borderWidth: 1, borderColor: c.warning, borderRadius: 12, padding: 12, gap: 4 }}>
      <Text style={{ color: c.warning, fontWeight: '700', fontSize: 14 }}>Sample data only</Text>
      <Muted>
        As on the web, this dialog saves to a sample hiring register on this phone. It does not create an employee or a
        login on the server, and the person will not appear in the Employees list. To add a real employee, use the +
        button.
      </Muted>
      {ownCompanyMissing ? (
        <Muted>
          Your company is not in the sample register, so the sample companies and sample past records are offered.
        </Muted>
      ) : null}
    </View>
  );
}

function HireSheet({ onClose }) {
  const c = useColors();
  const [step, setStep] = useState('search');
  const [query, setQuery] = useState('');
  const [rehireOf, setRehireOf] = useState(null);

  const activeOrgId = useActiveOrgId();
  const allOrgs = useOrgs();
  // Only the companies this user may hire into. A server sign-in has none in the sample register (the web list is then
  // empty and the form cannot be sent), so the sample companies are offered instead.
  const accessible = accessibleOrgs();
  const orgs = accessible.length ? accessible : allOrgs;
  const allDepartments = useDepartments();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [personalEmail, setPersonalEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [orgId, setOrgId] = useState(() => (orgs.some((o) => o.id === activeOrgId) ? activeOrgId : ''));
  const scope = useScope();
  const me = useCurrentUser();
  const lockedBranch = me.role === 'BranchAdmin' ? me.branch : null;
  // Only access roles the hirer could manage themselves.
  const roles = hireableRoles(me.role);
  const [branch, setBranch] = useState(scope.branch?.name ?? '');
  const branchOptions = visibleBranches(getOrg(orgId));
  const departments = allDepartments.filter((d) => d.orgId === orgId);
  const [dept, setDept] = useState('');
  const [designation, setDesignation] = useState('');
  const [role, setRole] = useState('Employee');
  const [employmentType, setEmploymentType] = useState('Full-time');
  const [managerId, setManagerId] = useState('');
  const [doj, setDoj] = useState(() => new Date().toISOString().slice(0, 10));
  const [probationMonths, setProbationMonths] = useState('3');
  const [ctc, setCtc] = useState('');
  const [grade, setGrade] = useState('G3');
  const structures = useSalaryStructures().filter((x) => x.active);
  const structure = structures.find((x) => x.grade === grade);
  const wageType = structure?.wageType ?? 'Salaried';
  const preview = ctc && Number(ctc) > 0 ? computeSalaryBreakup(Number(ctc), grade) : null;
  const [patternId, setPatternId] = useState('PAT-01');
  const patterns = usePatterns();
  const [workEmailOverride, setWorkEmailOverride] = useState('');
  const [workEmailTouched, setWorkEmailTouched] = useState(false);

  // Re-hire is for people who have left, within the companies offered above.
  const results = searchPastEmployees(query).filter(
    (r) => orgs.some((o) => o.id === r.orgId) && ['Exited', 'Retired'].includes(findEmployee(r.id)?.status ?? ''),
  );

  const suggestedEmail = firstName.trim() && lastName.trim() ? generateWorkEmail(firstName, lastName, orgId) : '';
  const effectiveEmail = workEmailTouched ? workEmailOverride : suggestedEmail;

  const startFresh = () => {
    setRehireOf(null);
    setStep('form');
  };

  const startRehire = (match) => {
    const [first, ...rest] = match.name.split(' ');
    setRehireOf(match);
    setFirstName(first ?? '');
    setLastName(rest.join(' '));
    setDept(match.dept);
    setOrgId(match.orgId);
    // Only real access roles are carried over; otherwise the old `role` is the designation.
    setRole(roles.includes(match.role) ? match.role : 'Employee');
    if (!roles.includes(match.role)) setDesignation(match.role);
    setStep('form');
  };

  const validationError = validateHireInput({
    firstName,
    lastName,
    personalEmail,
    phone,
    dob,
    doj,
    ctc: Number(ctc),
    workEmail: workEmailTouched ? workEmailOverride : undefined,
  });
  const valid = Boolean(
    firstName.trim() &&
      lastName.trim() &&
      (branchOptions.length === 0 || !!(lockedBranch || branch)) &&
      dept &&
      designation.trim() &&
      orgId &&
      ctc &&
      Number(ctc) > 0 &&
      !validationError,
  );

  const submit = () => {
    const hire = hireEmployee({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      personalEmail: personalEmail.trim(),
      phone: phone.trim(),
      dob,
      gender,
      orgId,
      branch:
        lockedBranch ||
        branch ||
        departments.find((d) => d.name === dept)?.location ||
        getOrg(orgId)?.branches?.[0]?.name ||
        getOrg(orgId)?.name ||
        '',
      dept,
      designation: designation.trim(),
      role,
      employmentType,
      managerId: managerId || null,
      doj,
      probationMonths: Number(probationMonths),
      ctc: Number(ctc),
      patternId,
      grade,
      wageType,
      workEmail: workEmailTouched ? workEmailOverride : undefined,
      rehireOfId: rehireOf?.id,
    });
    if (hire.managerId) setManager(hire.id, hire.managerId);
    onClose();
    Alert.alert(
      'Sample data only',
      `${hire.firstName} ${hire.lastName} ${rehireOf ? 're-hired' : 'hired'} as ${hire.id} — login ${hire.workEmail} · temporary password ${temporaryPassword(hire)}\n\nSaved on this phone only. No employee or login was created on the server.`,
    );
  };

  const searching = step === 'search';
  return (
    <Sheet
      visible
      title={searching ? 'Hire an employee' : rehireOf ? `Re-hire ${rehireOf.name}` : 'New employee details'}
      hint={
        searching
          ? 'First, check whether this person has worked here before — re-hiring preserves their prior history instead of creating a duplicate record.'
          : rehireOf
            ? "Prior details are pre-filled from their earlier record. Update anything that's changed."
            : 'Work email is generated automatically from the name and organisation domain.'
      }
      action={searching ? undefined : rehireOf ? 'Confirm re-hire' : 'Create employee'}
      disabled={!valid}
      onAction={submit}
      onClose={onClose}>
      <SampleNotice ownCompanyMissing={!accessible.length} />
      {searching ? (
        <>
          <Field
            label="Search past records"
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name or email…"
            autoCapitalize="none"
          />
          {results.map((r) => (
            <Card key={r.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <Text style={{ color: c.text, fontWeight: '600', fontSize: 15, flexShrink: 1 }}>{r.name}</Text>
                <Badge label={r.source === 'new-hire' ? 'Sample · New hire' : 'Sample'} tone="warning" />
              </View>
              <Muted>
                {r.email} · {r.dept} · {getOrg(r.orgId)?.name ?? r.orgId}
              </Muted>
              <Button title="Re-hire" variant="outline" onPress={() => startRehire(r)} />
            </Card>
          ))}
          {query.trim().length >= 2 && results.length === 0 ? <Muted>No matching past record found.</Muted> : null}
          <Button title="No match — hire as new employee" onPress={startFresh} />
        </>
      ) : (
        <>
          <Field label="First name *" value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
          <Field label="Last name *" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
          <Field
            label="Personal email"
            value={personalEmail}
            onChangeText={setPersonalEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <DateField label="Date of birth" value={dob} onChange={setDob} />
          <Select label="Gender" value={gender} options={opts(['Female', 'Male', 'Other'])} onChange={setGender} />
          <Field
            label="Auto-generated work email"
            value={effectiveEmail}
            onChangeText={(v) => {
              setWorkEmailOverride(v);
              setWorkEmailTouched(true);
            }}
            placeholder={suggestedEmail || 'firstname-lastname@domain.com'}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Muted>Editable — collisions are handled automatically (a number is appended).</Muted>
          <Select
            label="Organisation *"
            value={orgId}
            options={orgs.map((o) => ({ value: o.id, label: o.name }))}
            onChange={(v) => {
              setOrgId(v);
              setDept('');
              setManagerId('');
              setBranch('');
            }}
          />
          {orgId ? <Muted>Domain: {domainForOrg(orgId)}</Muted> : null}
          {branchOptions.length > 0 ? (
            lockedBranch ? (
              <Row label="Branch *" value={lockedBranch} />
            ) : (
              <Select
                label="Branch *"
                value={branch}
                placeholder="Select branch"
                options={opts(branchOptions.map((b) => b.name))}
                onChange={setBranch}
              />
            )
          ) : null}
          <Select label="Department *" value={dept} options={opts(departments.map((d) => d.name))} onChange={setDept} />
          <Field
            label="Designation *"
            value={designation}
            onChangeText={setDesignation}
            placeholder="e.g. SAP ABAP Consultant"
          />
          <Select label="Role (system access)" value={role} options={opts(roles)} onChange={setRole} />
          <Select
            label="Employment type"
            value={employmentType}
            options={opts(EMPLOYMENT_TYPES)}
            onChange={setEmploymentType}
          />
          <Select
            label="Reporting manager"
            placeholder="Optional"
            value={managerId}
            options={allUsers()
              .filter((u) => u.orgId === orgId && u.role !== 'Employee' && u.role !== 'BranchAdmin')
              .map((u) => ({ value: u.id, label: `${u.name} — ${u.designation}` }))}
            onChange={setManagerId}
          />
          <DateField label="Date of joining" value={doj} onChange={setDoj} />
          <Select
            label="Probation (months)"
            value={probationMonths}
            options={PROBATION}
            onChange={setProbationMonths}
          />
          <Field
            label="Annual CTC (₹) *"
            value={ctc}
            onChangeText={setCtc}
            placeholder="1200000"
            keyboardType="numeric"
          />
          <Select
            label="Grade → salary structure *"
            value={grade}
            options={structures.map((x) => ({ value: x.grade, label: `${x.grade} · ${x.name}` }))}
            onChange={setGrade}
          />
          <Row label="Wage type (from structure)" value={wageType} />
          <Card style={{ gap: 4 }}>
            {preview ? (
              <>
                <Text style={{ color: c.text, fontWeight: '600', fontSize: 13 }}>
                  Auto-computed: gross {inr(preview.monthlyGross)}/mo · basic {inr(preview.basic)}
                  {wageType === 'Daily wage' ? ` · ${inr(preview.dailyRate)}/day` : ''}
                </Text>
                <Muted>{preview.earnings.map((x) => `${x.label} ${inr(x.monthly)}`).join(' · ')}</Muted>
              </>
            ) : (
              <Muted>
                Enter CTC to preview the annexure computed from the grade's structure (Master Data → Salary
                configuration).
              </Muted>
            )}
          </Card>
          <Select
            label="Attendance pattern (pay-as-you-go / LOP rule)"
            value={patternId}
            options={patterns.map((p) => ({ value: p.id, label: p.name }))}
            onChange={setPatternId}
          />
          <Muted>{patterns.find((p) => p.id === patternId)?.description}</Muted>
          {validationError && (firstName || ctc) ? <ErrorText>{validationError}</ErrorText> : null}
          <Button title="← Back" variant="outline" onPress={() => setStep('search')} />
        </>
      )}
    </Sheet>
  );
}

/** The "Hire / Re-hire" button with its dialog. Closing it clears the form, as on the web. */
export function HireEmployeeDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button title="Hire / Re-hire" variant="outline" onPress={() => setOpen(true)} />
      {open ? <HireSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}
