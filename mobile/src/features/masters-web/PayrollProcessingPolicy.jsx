/** Web SalaryConfigTab → "Payroll processing policy". */
import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Muted } from '@/ui/components';
import { Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { processingDateFor, savePayrollPolicy, usePayrollPolicy } from '@/web/features/payroll/data/salary-engine';
import { masterScreen, useScreenGate } from './access';
import { NumberField, optionsOf, Panel } from './parts';

export function PayrollProcessingPolicy() {
  const me = useCurrentUser();
  // Web: Save needs Edit on the Salary Configuration & Payroll screen.
  const gate = useScreenGate(masterScreen('salary-configuration'));
  const policy = usePayrollPolicy();
  const [pol, setPol] = useState(policy);
  // Follow the saved policy, so Save never writes an old draft back.
  const [seen, setSeen] = useState(policy);
  if (seen !== policy) {
    setSeen(policy);
    setPol(policy);
  }
  const set = (patch) => setPol((p) => ({ ...p, ...patch }));
  return (
    <Panel title="Payroll processing policy">
      <Select
        label="Salary processed on"
        value={pol.processingDay}
        options={optionsOf(['Last day of month', 'Last working day', 'Fixed day'])}
        onChange={(processingDay) => set({ processingDay })}
      />
      <NumberField
        label="Fixed day"
        value={pol.fixedDay}
        editable={pol.processingDay === 'Fixed day'}
        onChange={(fixedDay) => set({ fixedDay })}
      />
      <NumberField label="Input cut-off day" value={pol.cutoffDay} onChange={(cutoffDay) => set({ cutoffDay })} />
      <NumberField
        label="HR-head evaluation (days before)"
        value={pol.evaluationLeadDays}
        onChange={(evaluationLeadDays) => set({ evaluationLeadDays })}
      />
      <Select
        label="Evaluator"
        value={pol.evaluatorRole}
        options={optionsOf(['HR', 'CHRO', 'CFO'])}
        onChange={(evaluatorRole) => set({ evaluatorRole })}
      />
      <Muted style={{ fontSize: 12 }}>
        This month processes on {processingDateFor(new Date().toISOString().slice(0, 7), pol)}; evaluation window opens{' '}
        {pol.evaluationLeadDays} day(s) earlier; attendance inputs close on the {pol.cutoffDay}th.
      </Muted>
      {gate.can('Edit') ? (
        <Button
          title="Save"
          onPress={() => {
            savePayrollPolicy(pol, me.name);
            Alert.alert('Payroll policy', 'Payroll policy saved');
          }}
        />
      ) : null}
    </Panel>
  );
}
