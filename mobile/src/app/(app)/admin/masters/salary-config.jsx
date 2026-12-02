import { useState } from 'react';
import { Alert } from 'react-native';
import { MastersGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { Panel, RecordSheet } from '@/features/masters-web/parts';
import { PayrollProcessingPolicy } from '@/features/masters-web/PayrollProcessingPolicy';
import { SalaryStructureEditor } from '@/features/masters-web/SalaryStructureEditor';
import { Button, Field, Muted, Row } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { inr } from '@/web/lib/store';
import { computeSalaryBreakup, useSalaryStructures } from '@/web/features/payroll/data/salary-engine';

const sectionBadge = (section) => <Badge label={section} tone={section === 'Inclusion' ? 'primary' : 'muted'} />;
const valueText = (x, residual = 'residual') =>
  x.basis === 'Fixed monthly' ? inr(x.value) : x.basis === 'Balancing' ? residual : `${x.value} %`;

function Structures() {
  // Web SalaryConfigTab in Master Data: Edit structure = Edit, New = Create.
  const gate = useScreenGate(masterScreen('salary-configuration'));
  const structures = useSalaryStructures();
  const [grade, setGrade] = useState(structures[0]?.grade ?? 'G3');
  const [ctc, setCtc] = useState('1800000');
  const [editing, setEditing] = useState(null); // { structure, from }
  const [detail, setDetail] = useState(null);
  const s = structures.find((x) => x.grade === grade) ?? structures[0];
  const bk = computeSalaryBreakup(Number(ctc) || 0, grade, structures);
  const monthlyOf = (code) => [...bk.earnings, ...bk.exclusions].find((x) => x.code === code)?.monthly ?? 0;
  const nextGrade = () => {
    let n = structures.length + 1;
    while (structures.some((x) => x.grade === `G${n}`)) n += 1;
    return `G${n}`;
  };

  return (
    <>
      <Panel
        title="Salary Configuration — structures by grade"
        subtitle="Inclusions form the monthly gross; exclusions are employer cost inside CTC. Enter a CTC to see every component computed.">
        <Select
          label="Structure"
          value={s.grade}
          onChange={setGrade}
          options={structures.map((x) => ({ value: x.grade, label: `${x.grade} — ${x.name} (${x.wageType})` }))}
        />
        {gate.can('Edit') ? (
          <Button
            title="Edit structure"
            variant="outline"
            onPress={() => setEditing({ structure: s, from: s.grade })}
          />
        ) : null}
        {gate.can('Create') ? (
          <Button
            title="New"
            onPress={() =>
              setEditing({
                from: null,
                structure: {
                  grade: nextGrade(),
                  name: 'New structure',
                  wageType: 'Salaried',
                  components: [...s.components],
                  workingDays: 26,
                  notes: '',
                  active: true,
                },
              })
            }
          />
        ) : null}
      </Panel>

      <Panel title="Salary calculator">
        <Field label="Annual CTC (₹)" value={ctc} onChangeText={setCtc} keyboardType="number-pad" />
        <Row label="Wage type" value={bk.wageType} />
        <Row label="Basic" value={inr(bk.basic)} />
        <Row label="Monthly gross" value={inr(bk.monthlyGross)} />
        <Row label={`Daily rate (${bk.workingDays} d)`} value={inr(bk.dailyRate)} />
        <Row label="Employer PF / month" value={inr(bk.exclusions.find((e) => e.code === 'EPF_ER')?.monthly ?? 0)} />
        {s.notes ? <Muted style={{ fontSize: 12 }}>{s.notes}</Muted> : null}
      </Panel>

      {s.components.map((x) => (
        <ItemCard
          key={x.code}
          title={x.label}
          badge={sectionBadge(x.section)}
          lines={[
            `${x.code}${x.statutory ? ` · ${x.statutory}` : ''}`,
            `Basis: ${x.basis} · Value: ${valueText(x)} · Cap: ${x.cap ? inr(x.cap) : '—'}`,
            `Taxable: ${x.taxable ? 'Yes' : 'No'} · Payslip: ${x.showOnPayslip ? 'Yes' : 'No'}`,
            `Monthly @ CTC: ${inr(monthlyOf(x.code))}`,
          ]}
          onPress={() => setDetail(x)}
        />
      ))}
      <Panel title="Totals">
        <Row label="Monthly gross (inclusions)" value={inr(bk.monthlyGross)} />
        <Row label={`Employer cost = CTC ÷ 12\n(gross + exclusions)`} value={inr(bk.employerCostMonthly)} />
      </Panel>

      {editing ? (
        <SalaryStructureEditor
          structure={editing.structure}
          from={editing.from}
          structures={structures}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setGrade(saved);
            setEditing(null);
            Alert.alert('Salary configuration', 'Structure saved — used by offers, appointments and payroll');
          }}
        />
      ) : null}
      {detail ? (
        <RecordSheet
          visible
          title={detail.label}
          subtitle={`${detail.code} · ${s.grade} — ${s.name} (${s.wageType})`}
          badges={sectionBadge(detail.section)}
          onClose={() => setDetail(null)}
          sections={[
            {
              title: 'Component',
              items: [
                ['Component code', detail.code],
                ['Component', detail.label],
                ['Section', detail.section],
                ['Statutory mapping', detail.statutory ?? '—'],
              ],
            },
            {
              title: 'Computation',
              items: [
                ['Basis', detail.basis],
                ['Value', valueText(detail, 'Residual')],
                ['Cap', detail.cap ? inr(detail.cap) : '—'],
                ['Taxable', detail.taxable],
                ['Show on payslip', detail.showOnPayslip],
              ],
            },
            {
              title: 'At current CTC',
              items: [
                ['Structure', `${s.grade} — ${s.name}`],
                ['Wage type', s.wageType],
                ['Annual CTC (calculator)', inr(Number(ctc) || 0)],
                ['Monthly @ CTC', inr(monthlyOf(detail.code))],
              ],
            },
          ]}
        />
      ) : null}
    </>
  );
}

/** Master Data → Salary configuration & payroll policy (web SalaryConfigTab). */
export default function SalaryConfigScreen() {
  return (
    <MastersGate section="salaryconfig" title="Salary configuration">
      <Page>
        <Header title="Salary configuration" />
        <Structures />
        <PayrollProcessingPolicy />
      </Page>
    </MastersGate>
  );
}
