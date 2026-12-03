/** The web record's "Profile" and "Job & Org" sections. Only what the server holds; anything else shows "—". */
import { Muted, Row } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Section } from './parts';

const WORK_MODE = { office: 'On-site', remote: 'Remote', hybrid: 'Hybrid' };
const dt = (v) => (v ? fmtDate(v) : null);
const masked = (v) => (v ? `XXXX XXXX ${String(v).slice(-4)}` : null);

/** Small list for the education / previous-employment tables (web: DataTable). */
function ListRows({ rows, empty, render }) {
  if (!Array.isArray(rows) || !rows.length) return <Muted style={{ paddingVertical: 10 }}>{empty}</Muted>;
  return rows.map((r, i) => {
    const [title, sub] = render(r);
    return <Row key={r.id ?? i} label={title || '—'} value={sub} />;
  });
}

export function ProfileDetails({ record }) {
  const { merged: e, workEmail, phone } = record;
  return (
    <>
      <Section title="Personal Information" icon="person-outline">
        <Row label="Date of birth" value={dt(e.date_of_birth)} />
        <Row label="Gender" value={e.gender} />
        <Row label="Marital status" value={e.marital_status} />
        <Row label="Blood group" value={e.blood_group} />
        <Row label="Nationality" value={e.nationality} />
        <Row label="Religion" value={e.religion} />
        <Row label="Father / Mother / Spouse" value={e.father_spouse_name} />
        <Row label="Place of birth" value={e.place_of_birth} />
        <Row label="Identification mark" value={e.identification_mark} />
      </Section>

      <Section title="Contact" icon="call-outline">
        <Row label="Personal email" value={e.personal_email} />
        <Row label="Work email" value={workEmail} />
        <Row label="Phone" value={phone} />
        <Row label="WhatsApp" value={e.whatsapp_number} />
        <Row
          label="Emergency contact"
          value={[e.emergency_contact_name, e.emergency_contact_relationship, e.emergency_contact_phone]
            .filter(Boolean)
            .join(' · ')}
        />
      </Section>

      <Section title="Address & Social" icon="location-outline">
        <Row label="Current address" value={e.current_address} />
        <Row label="Permanent address" value={e.permanent_address} />
        <Row label="LinkedIn" value={e.linkedin_url} />
        <Row label="GitHub" value={e.github_url} />
        <Row label="Twitter / X" value={e.twitter_url} />
        <Row label="Website" value={e.website_url} />
      </Section>

      <Section title="Education" icon="school-outline">
        <ListRows
          rows={e.education}
          empty="No education on record."
          render={(x) => [x.qualification, [x.institution, x.year_of_passing, x.score].filter(Boolean).join(' · ')]}
        />
      </Section>

      <Section title="Previous Experience" icon="briefcase-outline">
        <ListRows
          rows={e.previous_employments}
          empty="No previous employment on record."
          render={(x) => [
            x.company_name,
            [x.designation, [x.from_month, x.to_month].filter(Boolean).join(' – ')].filter(Boolean).join(' · '),
          ]}
        />
      </Section>
    </>
  );
}

export function EmploymentDetails({ record }) {
  const { merged: e, employee, companyName, branchName, dept, role, doj, grade, wageType, status } = record;
  const probation = record.probationMonths;
  return (
    <Section title="Employment Details" icon="business-outline">
      <Row label="Employee code" value={e.employee_code} />
      <Row label="Employee profile ID" value={employee.id} />
      <Row label="Login user account ID" value={e.user_id} />
      <Row label="Company" value={companyName} />
      <Row label="Branch / Office" value={branchName} />
      <Row label="Placement level" value={e.placement_level} />
      <Row label="Department" value={dept} />
      <Row label="Designation" value={role} />
      <Row label="Date of joining" value={dt(doj)} />
      <Row label="Confirmation date" value={dt(e.confirmation_date)} />
      <Row label="Employment type" value={e.employment_type} />
      <Row label="Role (access)" value={e.role} />
      <Row label="Reporting manager" value={e.manager_name} />
      <Row label="HR" value={e.hr_partner_name} />
      <Row label="Shift" value={e.shift_name} />
      <Row label="Work location" value={WORK_MODE[e.work_mode] || e.work_mode} />
      <Row label="Notice period" value={e.notice_period_days != null ? `${e.notice_period_days} days` : null} />
      <Row label="Probation" value={probation != null && probation !== '' ? `${probation} months` : null} />
      <Row label="Salary grade" value={grade} />
      <Row label="Wage type" value={wageType} />
      <Row label="Skill category" value={e.skill_category} />
      <Row label="Status" value={status} />
    </Section>
  );
}

export function StatutoryDetails({ record }) {
  const { merged: e } = record;
  return (
    <Section title="Statutory & Banking Details" icon="shield-checkmark-outline">
      <Row label="PAN" value={e.pan_number} />
      <Row label="Aadhaar" value={masked(e.aadhaar_number)} />
      <Row label="UAN" value={e.uan_number} />
      <Row label="ESIC" value={e.esic_number} />
      <Row label="Pension scheme" value={e.pension_scheme} />
      <Row label="Nominee" value={e.nominee_name} />
      <Row label="Family details" value={e.family_details} />
      <Row label="Service book no." value={e.service_book_number} />
      <Row label="Driving license no." value={e.driving_license_number} />
      <Row label="Passport no." value={e.passport_number} />
      <Row label="Account holder" value={e.bank_account_holder_name} />
      <Row label="Bank" value={e.bank_name} />
      <Row label="Account number" value={e.bank_account_number} />
      <Row label="IFSC" value={e.ifsc_code} />
      <Row label="Bank branch" value={e.bank_branch} />
      <Row label="Account type" value={e.bank_account_type} />
      <Row label="Payment mode" value={e.payment_mode} />
      <Row label="Pay frequency" value={e.pay_frequency} />
    </Section>
  );
}
