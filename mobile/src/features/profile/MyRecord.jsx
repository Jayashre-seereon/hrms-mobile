import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { Alert, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { getMyDocuments, resolveApiUrl } from '@/api/documents';
import { money } from '@/api/payslips';
import { errorMessage } from '@/lib/api';
import { Button, Card, Loading, Muted } from '@/ui/components';
import { isNoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { maritalLabel } from '@/web/features/employees/data/profile-fields';
import { day, Fields, join, Line, Person, range, Section } from './parts';
import { AttendanceTab, CasesTab, PayrollTab, TimelineTab } from './RecordTabs';

const WORK_MODE = { office: 'On-site', remote: 'Remote', hybrid: 'Hybrid' };
const PLACEMENT = { organisation: 'Organisation level', company: 'Company', branch: 'Branch' };
const ACCOUNT_TYPE = { savings: 'Savings', current: 'Current', salary: 'Salary' };
const PREV_DOCS = [
  ['relieving_letter', 'Relieving letter'],
  ['experience_letter', 'Experience letter'],
  ['payslip_1', 'Payslip 1'],
  ['payslip_2', 'Payslip 2'],
  ['payslip_3', 'Payslip 3'],
  ['form16', 'Form 16'],
];
/**
 * The record's tabs, grouped the way Edit Profile is: Personal (Personal + Previous Employment there), IDs & bank
 * (Legal + Bank Details), Documents, Job. Then what HR and the modules keep about you. Performance, Training and
 * Assets stay off until the backend returns them.
 */
export const RECORD_TABS = [
  { value: 'personal', label: 'Personal' },
  { value: 'job', label: 'Job' },
  { value: 'ids', label: 'IDs & bank' },
  { value: 'documents', label: 'Documents' },
  { value: 'payroll', label: 'Payroll' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'history', label: 'History' },
];
const recordOf = (res) => res?.record ?? res;

async function preview(doc) {
  const url = resolveApiUrl(doc?.view_url);
  if (!url) return Alert.alert('Document', 'This document is not available to preview.');
  await WebBrowser.openBrowserAsync(url);
}

/**
 * Employee "My record" (web MyRecord.jsx): GET /me/record plus the payroll, attendance and movement tabs. `tab` is
 * one of RECORD_TABS; My Profile draws the tab row. Changes go through the one "Edit profile" button on My Profile.
 */
export function MyRecord({ tab }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['me', 'record'], queryFn: () => getMyRecord() });
  if (q.isLoading) return <Loading />;
  if (!q.data) {
    const missing = q.error?.response?.status === 404 || isNoEmployeeProfile(q.error);
    return (
      <Card>
        <Muted>
          {missing
            ? 'No employee profile is linked to your account yet. Please contact HR.'
            : errorMessage(q.error, 'Could not load your record.')}
        </Muted>
        {missing ? null : <Button title="Try again" variant="outline" onPress={() => q.refetch()} />}
      </Card>
    );
  }
  const r = recordOf(q.data);
  const docs = q.data.documents ?? r.documents ?? [];
  const education = r.education ?? [];
  const prev = r.previous_employments ?? [];
  // view_url is signed (~15 min): fetched again right before every preview (web does the same).
  const guarded = (fn) => async () => {
    try {
      await fn();
    } catch (e) {
      Alert.alert('Document', errorMessage(e, 'Could not load the document.'));
    }
  };
  const openDoc = (type) =>
    guarded(async () => {
      const list = await qc.fetchQuery({ queryKey: ['documents', 'mine'], queryFn: getMyDocuments, staleTime: 0 });
      await preview(list.find((d) => d.document_type === type));
    });
  const openPrev = (index, key) =>
    guarded(async () => {
      const fresh = recordOf(await getMyRecord(['profile']));
      await preview(fresh?.previous_employments?.[index]?.documents?.[key]);
    });
  const shift = r.shift ? join(r.shift.name, range(r.shift.start_time, r.shift.end_time)) : null;
  const contacts = [
    ['Reporting manager', r.reporting_manager],
    ['HR partner', r.hr_partner],
  ].filter(([, p]) => p);
  return (
    <View style={{ gap: 16 }}>
      {tab === 'personal' ? (
        <>
          <Section title="Basic information">
            <Fields
              items={[
                ['Full name', r.full_name || [r.first_name, r.last_name].filter(Boolean).join(' ')],
                ['Date of birth', day(r.date_of_birth)],
                ['Gender', r.gender],
                ['Marital status', maritalLabel(r.marital_status)],
                ['Blood group', r.blood_group],
                ['Nationality', r.nationality],
                ['Religion', r.religion],
                ['Father / mother / spouse', r.father_spouse_name],
                ['Place of birth', r.place_of_birth],
                ['Identification mark', r.identification_mark],
              ]}
            />
          </Section>
          <Section title="Contact">
            <Fields
              items={[
                ['Personal email', r.personal_email],
                ['Work email', r.work_email],
                ['Mobile', r.phone],
                ['WhatsApp', r.whatsapp_number],
                [
                  'Emergency contact',
                  join(r.emergency_contact_name, r.emergency_contact_relationship, r.emergency_contact_phone),
                ],
              ]}
            />
          </Section>
          <Section title="Address">
            <Fields
              empty="No address on record."
              items={[
                ['Current', r.current_address],
                ['Permanent', r.permanent_address],
              ]}
            />
          </Section>
          <Section title="Social profiles">
            <Fields
              empty="No links added."
              items={[
                ['LinkedIn', r.linkedin_url],
                ['GitHub', r.github_url],
                ['X / Twitter', r.twitter_url],
                ['Website', r.website_url],
              ]}
            />
          </Section>
          <Section title="Education">
            {education.length ? null : <Muted>No education details on record.</Muted>}
            {education.map((e, i) => (
              <Line
                key={e.id ?? i}
                first={i === 0}
                title={e.qualification || '—'}
                sub={[join(e.institution, e.university, e.specialization), join(e.year_of_passing, e.percentage)]}
              />
            ))}
          </Section>
          <Section title="Previous employment">
            {prev.length ? null : <Muted>No previous employment on record.</Muted>}
            {prev.map((e, i) => {
              const files = PREV_DOCS.filter(([k]) => e.documents?.[k]);
              return (
                <Line
                  key={e.id ?? i}
                  first={i === 0}
                  title={join(e.role, e.company) || '—'}
                  sub={[
                    range(day(e.from_date), day(e.to_date)),
                    e.ctc != null && e.ctc !== '' ? `CTC ${e.ctc}` : '',
                    e.reason_for_leaving,
                  ]}>
                  {files.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                      {files.map(([k, l]) => (
                        <Button key={k} title={l} size="sm" variant="outline" icon="eye-outline" onPress={openPrev(i, k)} />
                      ))}
                    </View>
                  ) : null}
                </Line>
              );
            })}
          </Section>
        </>
      ) : null}
      {tab === 'job' ? (
        <>
          <Section title="Employment">
            <Fields
              items={[
                ['Employee code', r.employee_code],
                ['Company', r.company_name],
                ['Branch / office', r.branch_name],
                ['Placement level', PLACEMENT[r.company_placement]],
                ['Department', r.department],
                ['Designation', r.designation],
                ['Date of joining', day(r.date_of_joining)],
                ['Confirmation date', day(r.confirmation_date)],
                ['Employment type', r.employment_type],
                ['Status', r.status],
              ]}
            />
          </Section>
          <Section title="Work">
            <Fields
              items={[
                ['Shift', shift],
                ['Work mode', WORK_MODE[r.work_mode] || r.work_mode],
                ['Work location', r.work_location],
                ['Notice period', r.notice_period_days != null ? `${r.notice_period_days} days` : null],
                ['Probation', r.probation_months != null ? `${r.probation_months} months` : null],
                ['Salary grade', r.grade],
                // CTC is only returned when the company lets employees see it.
                ['Annual CTC', r.ctc != null ? money(r.ctc) : null],
                ['Wage type', r.wage_type],
              ]}
            />
          </Section>
          {contacts.length ? (
            <Section title="Your contacts">
              {contacts.map(([label, person], i) => (
                <View key={label}>
                  <Muted style={{ fontSize: 12, marginTop: i ? 8 : 0 }}>{label}</Muted>
                  <Person person={person} first />
                </View>
              ))}
            </Section>
          ) : null}
          <Muted style={{ fontSize: 12, textAlign: 'center' }}>
            Job details are kept by HR. If something is wrong, raise a Helpdesk ticket.
          </Muted>
        </>
      ) : null}
      {tab === 'ids' ? (
        <>
          <Section title="Government IDs">
            <Fields
              empty="No ID numbers on record."
              items={[
                ['Aadhaar', r.aadhaar_number],
                ['PAN', r.pan_number],
                ['Driving licence', r.driving_license_number],
                ['Passport', r.passport_number],
                ['UAN', r.uan_number],
                ['ESIC', r.esic_number],
                ['PF member ID', r.pf_member_id],
              ]}
            />
          </Section>
          <Section title="Nomination & service record">
            <Fields
              empty="Nothing on record yet."
              items={[
                ['Nominee', r.nominee_name],
                ['Family details', r.family_details],
                ['Pension scheme', r.pension_scheme],
                ['Service book no.', r.service_book_number],
                ['Biometric code', r.biometric_code],
              ]}
            />
          </Section>
          <Section title="Salary account">
            <Fields
              empty="No bank account on record."
              items={[
                ['Account holder', r.bank_account_holder_name],
                ['Bank', r.bank_name],
                ['Account number', r.bank_account_number],
                ['IFSC', r.ifsc_code],
                ['Branch', r.bank_branch],
                ['Account type', ACCOUNT_TYPE[r.bank_account_type] || r.bank_account_type],
                ['Payment mode', r.payment_mode],
              ]}
            />
          </Section>
          {r.sensitive_masked ? (
            <Muted style={{ fontSize: 12, textAlign: 'center' }}>
              ID and account numbers are masked here. Edit profile shows them in full.
            </Muted>
          ) : null}
        </>
      ) : null}
      {tab === 'documents' ? (
        <Section title="My documents">
          {docs.length ? null : <Muted>No documents uploaded yet. Add them from Edit profile.</Muted>}
          {docs.map((d, i) => (
            <Line
              key={d.document_type}
              first={i === 0}
              title={d.label || d.document_type}
              sub={join(d.file_name, d.uploaded_at ? day(d.uploaded_at) : '')}
              onPress={openDoc(d.document_type)}
            />
          ))}
        </Section>
      ) : null}
      {tab === 'payroll' ? <PayrollTab record={r} /> : null}
      {tab === 'attendance' ? <AttendanceTab /> : null}
      {tab === 'history' ? (
        <>
          <CasesTab />
          <TimelineTab record={r} />
        </>
      ) : null}
    </View>
  );
}
