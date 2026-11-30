/** The web record's header chips and its four stat cards. */
import { View } from 'react-native';
import { Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { StatGrid } from './parts';

export default function RecordSummary({ record }) {
  const { merged, p, workEmail, phone, branchName, companyName, dept, role, status, grade, wageType } = record;
  const a = p.attendance;
  return (
    <>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Muted style={{ textAlign: 'center' }}>{[role, dept, companyName].filter(Boolean).join(' · ')}</Muted>
        <Muted style={{ fontSize: 12, textAlign: 'center' }}>
          {[workEmail || '—', phone || '—', branchName].join(' · ')}
        </Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          <Badge label={`Emp ID: ${merged.employee_code || '—'}`} tone="warning" />
          <Badge label={status} />
          {grade ? <Badge label={`Grade ${grade} · ${wageType}`} tone="muted" /> : null}
        </View>
      </View>

      <StatGrid
        items={[
          {
            icon: 'wallet-outline',
            label: 'Annual CTC',
            value: record.ctcDisplay,
            hint: `${record.monthlyGrossDisplay} monthly gross`,
          },
          {
            icon: 'time-outline',
            label: 'Attendance (Jul)',
            value: `${a.present} P · ${a.absent} A`,
            hint: `${a.leave} leave · ${a.halfDays} half-day`,
          },
          {
            icon: 'ribbon-outline',
            label: 'Overall Rating',
            value: p.performance.overallRating,
            hint: `Next review ${p.performance.nextReview}`,
          },
          {
            icon: 'briefcase-outline',
            label: 'Tenure',
            value: `Since ${p.job.dateOfJoining}`,
            hint: p.job.employmentType,
          },
        ]}
      />
    </>
  );
}
