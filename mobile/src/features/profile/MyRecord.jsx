import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { getMyRecord } from '@/api/auth';
import { getMyDocuments, resolveApiUrl } from '@/api/documents';
import { getMyHierarchy } from '@/api/profile';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Loading, Muted, Row } from '@/ui/components';
import { fmtDate, initials } from '@/ui/format';
import { Segments } from '@/ui/kit';
import { isNoEmployeeProfile } from '@/ui/NoEmployeeProfile';
import { useColors } from '@/ui/theme';
const WORK_MODE = { office: 'On-site', remote: 'Remote', hybrid: 'Hybrid' };
const PLACEMENT = { organisation: 'Organisation level', company: 'Company', branch: 'Branch' };
const PREV_DOCS = [
  ['relieving_letter', 'Relieving letter'],
  ['experience_letter', 'Experience letter'],
  ['payslip_1', 'Payslip 1'],
  ['payslip_2', 'Payslip 2'],
  ['payslip_3', 'Payslip 3'],
  ['form16', 'Form 16'],
];
const join = (...v) => v.filter(Boolean).join(' · ');
const range = (...v) => v.filter(Boolean).join(' – ');
const recordOf = (res) => res?.record ?? res;
function Section({ title, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 4 }}>
      <Text style={{ color: c.text, fontWeight: '700', fontSize: 16 }}>{title}</Text>
      {children}
    </Card>
  );
}
const Rows = ({ items }) => items.map(([k, v]) => <Row key={k} label={k} value={v} />);
function Link({ label, onPress }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={6} style={{ paddingVertical: 4 }}>
      <Text style={{ color: c.primary, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}
function Person({ person }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  const uri = resolveApiUrl(person.photo_url);
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 8 }}>
      {uri && !failed ? (
        <Image source={{ uri }} onError={() => setFailed(true)} style={{ width: 40, height: 40, borderRadius: 20 }} />
      ) : (
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ color: c.primary, fontWeight: '700' }}>{initials(person.name || '?')}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <Text style={{ color: c.text, fontWeight: '600' }}>{person.name}</Text>
        <Muted>{join(person.designation, person.department)}</Muted>
        {person.email || person.phone ? <Muted>{join(person.email, person.phone)}</Muted> : null}
      </View>
    </View>
  );
}
function People({ title, people, empty }) {
  return (
    <Section title={title}>
      {people?.length ? people.map((p) => <Person key={p.id} person={p} />) : <Muted>{empty}</Muted>}
    </Section>
  );
}
function Hierarchy() {
  const q = useQuery({ queryKey: ['me', 'hierarchy'], queryFn: getMyHierarchy });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorText>{errorMessage(q.error, 'Could not load the hierarchy.')}</ErrorText>;
  const h = q.data ?? {};
  return (
    <>
      <People
        title="Reporting line (direct manager first)"
        people={h.manager_chain}
        empty="You do not report to anyone."
      />
      <People title="Peers" people={h.peers} empty="No peers to show." />
      <People title="Direct reports" people={h.direct_reports} empty="No direct reports." />
    </>
  );
}
async function preview(doc) {
  const url = resolveApiUrl(doc?.view_url);
  if (!url) return Alert.alert('Document', 'This document is not available to preview.');
  await WebBrowser.openBrowserAsync(url);
}
/** Employee "My record" (web MyRecord.jsx): GET /me/record, view only. */
export function MyRecord() {
  const c = useColors();
  const qc = useQueryClient();
  const [tab, setTab] = useState('profile');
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
  return (
    <View style={{ gap: 16 }}>
      <Segments
        value={tab}
        onChange={setTab}
        options={[
          { value: 'profile', label: 'Profile' },
          { value: 'job', label: 'Job' },
          { value: 'hierarchy', label: 'Hierarchy' },
          { value: 'documents', label: 'Documents' },
        ]}
      />
      {tab === 'profile' ? (
        <>
          <Section title="Personal information">
            <Rows
              items={[
                ['Full name', r.full_name || [r.first_name, r.last_name].filter(Boolean).join(' ')],
                ['Date of birth', r.date_of_birth],
                ['Gender', r.gender],
                ['Marital status', r.marital_status],
                ['Blood group', r.blood_group],
                ['Nationality', r.nationality],
                ['Religion', r.religion],
                ['Work email', r.work_email],
                ['Personal email', r.personal_email],
                ['Phone', r.phone],
                ['WhatsApp', r.whatsapp_number],
                [
                  'Emergency contact',
                  join(r.emergency_contact_name, r.emergency_contact_relationship, r.emergency_contact_phone),
                ],
                ['Current address', r.current_address],
                ['Permanent address', r.permanent_address],
                ['LinkedIn', r.linkedin_url],
                ['GitHub', r.github_url],
                ['Twitter / X', r.twitter_url],
                ['Website', r.website_url],
              ]}
            />
          </Section>
          <Section title="Education">
            {education.length ? null : <Muted>No education details on record.</Muted>}
            {education.map((e, i) => (
              <View key={i} style={{ paddingVertical: 6 }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{e.qualification || '—'}</Text>
                <Muted>{join(e.institution, e.university, e.specialization)}</Muted>
                <Muted>{join(e.year_of_passing, e.percentage)}</Muted>
              </View>
            ))}
          </Section>
          <Section title="Previous experience">
            {prev.length ? null : <Muted>No previous employment on record.</Muted>}
            {prev.map((e, i) => (
              <View key={i} style={{ paddingVertical: 6 }}>
                <Text style={{ color: c.text, fontWeight: '600' }}>{join(e.company, e.role) || '—'}</Text>
                <Muted>{range(e.from_date, e.to_date)}</Muted>
                {e.ctc != null && e.ctc !== '' ? <Muted>CTC {e.ctc}</Muted> : null}
                {e.reason_for_leaving ? <Muted>{e.reason_for_leaving}</Muted> : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {PREV_DOCS.filter(([k]) => e.documents?.[k]).map(([k, l]) => (
                    <Link key={k} label={l} onPress={openPrev(i, k)} />
                  ))}
                </View>
              </View>
            ))}
          </Section>
          <Section title="Statutory & banking">
            <Rows
              items={[
                ['PAN', r.pan_number],
                ['Aadhaar', r.aadhaar_number],
                ['UAN', r.uan_number],
                ['ESIC', r.esic_number],
                ['Driving licence', r.driving_license_number],
                ['Passport', r.passport_number],
                ['Account holder', r.bank_account_holder_name],
                ['Bank', r.bank_name],
                ['Account number', r.bank_account_number],
                ['IFSC', r.ifsc_code],
                ['Bank branch', r.bank_branch],
                ['Account type', r.bank_account_type],
                ['Payment mode', r.payment_mode],
                ['Pay frequency', r.pay_frequency],
              ]}
            />
            {r.sensitive_masked ? <Muted>Sensitive numbers are masked for your security.</Muted> : null}
          </Section>
        </>
      ) : null}
      {tab === 'job' ? (
        <>
          <Section title="Employment details">
            <Rows
              items={[
                ['Employee code', r.employee_code],
                ['Company', r.company_name],
                ['Branch / office', r.branch_name],
                ['Placement level', PLACEMENT[r.company_placement]],
                ['Department', r.department],
                ['Designation', r.designation],
                ['Date of joining', r.date_of_joining],
                ['Confirmation date', r.confirmation_date],
                ['Employment type', r.employment_type],
                ['Shift', shift],
                ['Work mode', WORK_MODE[r.work_mode] || r.work_mode],
                ['Work location', r.work_location],
                ['Notice period', r.notice_period_days != null ? `${r.notice_period_days} days` : null],
                ['Probation', r.probation_months != null ? `${r.probation_months} months` : null],
                ['Salary grade', r.grade],
                // CTC is only returned when the company lets employees see it.
                ...(r.ctc != null ? [['Annual CTC', `₹ ${Number(r.ctc).toLocaleString('en-IN')}`]] : []),
                ['Wage type', r.wage_type],
                ['Status', r.status],
              ]}
            />
          </Section>
          {r.reporting_manager ? <People title="Reporting manager" people={[r.reporting_manager]} /> : null}
          {r.hr_partner ? <People title="HR partner" people={[r.hr_partner]} /> : null}
        </>
      ) : null}
      {tab === 'hierarchy' ? <Hierarchy /> : null}
      {tab === 'documents' ? (
        <Section title="My documents">
          {docs.length ? null : <Muted>No documents uploaded yet.</Muted>}
          {docs.map((d) => (
            <View key={d.document_type} style={{ paddingVertical: 6 }}>
              <Text style={{ color: c.text, fontWeight: '600' }}>{d.label || d.document_type}</Text>
              <Muted>{join(d.file_name, d.uploaded_at ? fmtDate(d.uploaded_at) : '')}</Muted>
              <Link label="Preview" onPress={openDoc(d.document_type)} />
            </View>
          ))}
        </Section>
      ) : null}
    </View>
  );
}
