/** The web record's header chips and the stat cards the server has data for. */
import { View } from 'react-native';
import { Muted } from '@/ui/components';
import { fmtDate } from '@/ui/format';
import { Badge } from '@/ui/kit';
import { StatGrid } from './parts';

export default function RecordSummary({ record }) {
  const { merged, workEmail, phone, branchName, companyName, dept, role, status, grade, wageType, doj } = record;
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
          {grade ? <Badge label={[`Grade ${grade}`, wageType].filter(Boolean).join(' · ')} tone="muted" /> : null}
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
            icon: 'briefcase-outline',
            label: 'Tenure',
            value: doj ? `Since ${fmtDate(doj)}` : '—',
            hint: merged.employment_type || undefined,
          },
        ]}
      />
    </>
  );
}
