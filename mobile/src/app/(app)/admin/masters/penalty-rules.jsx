import { useState } from 'react';
import { Alert, View } from 'react-native';
import { MastersGate } from '@/features/masters-web/access';
import { NumberField, Panel, SwitchRow } from '@/features/masters-web/parts';
import { OvertimeRules, PenaltyRules, usePenaltyGate } from '@/features/masters-web/PenaltyRules';
import { Button, Field, Muted, Row } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { halfDayPolicyStore } from '@/web/features/attendance/data/attendance-data';
import { dailyWageOf, STANDARD_WORKING_DAYS_PER_MONTH } from '@/web/features/attendance/data/shift-timing';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';

/** Per-day wage reference — the figure "% of Daily Wage" deductions are based on. */
function WageReference() {
  const directory = useDirectory();
  const inScope = useScopeMatch();
  const employees = directory.filter((e) => inScope(e.orgId, null, e.branch));
  return (
    <Panel
      title="Per-Day Wage Reference"
      subtitle={`Effective daily wage = gross monthly salary ÷ ${STANDARD_WORKING_DAYS_PER_MONTH} working days. This is the same figure used wherever "% of Daily Wage" deductions apply below, and on each employee's own attendance screen.`}>
      <View>
        {employees.slice(0, 6).map((u) => (
          <Row
            key={u.id}
            label={`${u.name}\n${u.role}`}
            value={`₹ ${dailyWageOf(u.id).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`}
          />
        ))}
        {employees.length ? null : <Muted>No employees in this company.</Muted>}
      </View>
    </Panel>
  );
}

function WorkHourPolicy() {
  const gate = usePenaltyGate();
  const saved = halfDayPolicyStore.use();
  const [policy, setPolicy] = useState(saved);
  // Keep the form in step with the saved policy.
  const [seen, setSeen] = useState(saved);
  if (seen !== saved) {
    setSeen(saved);
    setPolicy(saved);
  }
  const set = (patch) => setPolicy((p) => ({ ...p, ...patch }));
  const save = () => {
    if (
      !(policy.minHoursHalfDay > 0) ||
      !(policy.minHoursFullDay > policy.minHoursHalfDay) ||
      policy.minHoursFullDay > 24
    )
      return Alert.alert('Work hour policy', 'Full-day hours must be greater than half-day hours (and at most 24).');
    if (policy.maxPerMonth < 0)
      return Alert.alert('Work hour policy', 'Max half-days per month cannot be negative.');
    halfDayPolicyStore.set(policy);
    Alert.alert('Work hour policy', 'Work hour policy saved');
  };
  return (
    <Panel title="Half-Day & Work Hour Policy" subtitle="Defines when a day is treated as full, half or absent.">
      <NumberField
        label="Minimum hours for a full day"
        value={policy.minHoursFullDay}
        onChange={(minHoursFullDay) => set({ minHoursFullDay })}
      />
      <NumberField
        label="Minimum hours for a half day"
        value={policy.minHoursHalfDay}
        onChange={(minHoursHalfDay) => set({ minHoursHalfDay })}
      />
      <NumberField
        label="Max half-days per month"
        value={policy.maxPerMonth}
        onChange={(maxPerMonth) => set({ maxPerMonth })}
      />
      <Field
        label="First-half window"
        value={policy.firstHalfWindow}
        onChangeText={(firstHalfWindow) => set({ firstHalfWindow })}
      />
      <Field
        label="Second-half window"
        value={policy.secondHalfWindow}
        onChangeText={(secondHalfWindow) => set({ secondHalfWindow })}
      />
      <SwitchRow
        label="Deduct half-day from leave balance"
        value={policy.countsAgainstLeave}
        onChange={(countsAgainstLeave) => set({ countsAgainstLeave })}
      />
      {/* Web: disabled without Edit. */}
      <Button title="Save Policy" onPress={save} disabled={!gate.can('Edit')} />
    </Panel>
  );
}

/** Master Data → Penalty & overtime rules (web PenaltyConfigTab). */
export default function PenaltyRulesScreen() {
  return (
    <MastersGate section="rules" title="Penalty & overtime rules">
      <Page>
        <Header title="Penalty & overtime rules" />
        <WageReference />
        <WorkHourPolicy />
        <PenaltyRules />
        <OvertimeRules />
      </Page>
    </MastersGate>
  );
}
