/** Web ConfigHubTabs → LeavePolicyCard (clubbing, encashment, comp-off validity). */
import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Field, Muted } from '@/ui/components';
import { Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { saveLeavePolicy, useLeavePolicy } from '@/web/features/organization/data/hr-masters';
import { masterScreen, useScreenGate } from './access';
import { NumberField, optionsOf, Panel, SwitchRow } from './parts';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const SWITCHES = [
  ['allowClubSLCLWithHoliday', 'Allow SL / CL clubbed with holidays & weekly offs'],
  ['allowClubSLCLWithEL', 'Allow SL / CL clubbed with Earned Leave'],
  ['sandwichRule', 'Sandwich rule (holidays between leaves count)'],
];

export function LeavePolicyCard() {
  const me = useCurrentUser();
  // Web: Save policy needs Edit on the Leave Master & Leave Policy screen.
  const gate = useScreenGate(masterScreen('leave-master-policy'));
  const cur = useLeavePolicy();
  const [p, setP] = useState(cur);
  // Follow the saved policy, so Save never writes an old draft back.
  const [seen, setSeen] = useState(cur);
  if (seen !== cur) {
    setSeen(cur);
    setP(cur);
  }
  const set = (patch) => setP((v) => ({ ...v, ...patch }));
  return (
    <Panel
      title="Leave policy (clubbing, encashment, comp-off validity)"
      subtitle="Q3 — clubbing SL/CL with holidays or EL · item 22 — EL encashed at year end on gross as a separate IT-linked component · item 19 — comp-off validity.">
      {SWITCHES.map(([key, label]) => (
        <SwitchRow key={key} label={label} value={p[key]} onChange={(v) => set({ [key]: v })} />
      ))}
      <Select
        label="EL encashment month"
        value={String(p.elEncashmentMonth)}
        options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
        onChange={(v) => set({ elEncashmentMonth: Number(v) })}
      />
      <NumberField
        label="Max EL days encashable"
        value={p.elEncashMaxDays}
        onChange={(elEncashMaxDays) => set({ elEncashMaxDays })}
      />
      <Select
        label="Encash on"
        value={p.elEncashBasis}
        options={optionsOf(['Gross', 'Basic'])}
        onChange={(elEncashBasis) => set({ elEncashBasis })}
      />
      <Field
        label="Salary component name"
        value={p.elEncashComponent}
        onChangeText={(elEncashComponent) => set({ elEncashComponent })}
      />
      <NumberField
        label="Comp-off validity (days)"
        value={p.compOffValidityDays}
        onChange={(compOffValidityDays) => set({ compOffValidityDays })}
      />
      <Muted style={{ fontSize: 12 }}>
        Updated {cur.updatedOn} by {cur.updatedBy}. The policy is kept on this phone; leave types are on the server.
      </Muted>
      {gate.can('Edit') ? (
        <Button
          title="Save policy"
          onPress={() => {
            saveLeavePolicy(p, me.name);
            Alert.alert('Leave policy', 'Leave policy saved — applies to new applications and the year-end payroll run');
          }}
        />
      ) : null}
    </Panel>
  );
}
