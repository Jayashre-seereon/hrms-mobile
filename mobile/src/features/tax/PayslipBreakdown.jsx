import { Text, View } from 'react-native';
import { Figures, Line, Panel, Strong } from '@/features/finance/parts';
import { Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { inr } from '@/web/lib/store';

/* One month's payslip working (web payroll/components/PayslipBreakdown.jsx). */
export function LopExplainer({ slip }) {
  const c = useColors();
  const { lop } = slip;
  const a = lop.attendance;
  const stats = [
    ['Days in month', a.daysInMonth],
    ['Present', a.present],
    ['Paid leave', a.paidLeave],
    ['Absent', a.absent],
    ['Weekly offs', a.weeklyOffs],
    ['Pattern paid days', lop.pattern.paidLeaveDays],
    ['LOP days', lop.lopDays, lop.lopDays > 0],
    ['Payable days', `${lop.payableDays} / ${lop.pattern.workingDays}`],
  ];
  return (
    <Card style={{ gap: 8, borderColor: lop.lopDays > 0 ? c.danger : c.primary }}>
      <Strong>Attendance → Pay · {lop.pattern.name}</Strong>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>
        {stats.map(([label, value, bad]) => (
          <View key={label} style={{ width: '50%' }}>
            <Muted style={{ fontSize: 12 }}>{label}</Muted>
            <Text style={{ color: bad ? c.danger : c.text, fontWeight: '700' }}>{value}</Text>
          </View>
        ))}
      </View>
      <Muted style={{ fontSize: 12 }}>
        {lop.explanation} Source: {a.source}.
      </Muted>
    </Card>
  );
}

export function PayslipBreakdown({ slip, showStatutory = true }) {
  const member = (on, yes, no) => <Badge label={on ? yes : no} tone={on ? 'primary' : 'muted'} />;
  return (
    <>
      <Figures
        items={[
          ['Structure gross', inr(slip.structureGross)],
          ['Loss of pay', slip.lop.lopAmount ? `− ${inr(slip.lop.lopAmount)}` : '—'],
          ['Total deductions', inr(slip.totalDeductions)],
          ['Net pay', inr(slip.net), null, 'primary'],
        ]}
      />
      <LopExplainer slip={slip} />
      <Panel title="Earnings">
        <View>
          {slip.earnings.map((e) => (
            <Line key={e.label} k={e.note ? `${e.label} (${e.note})` : e.label} v={inr(e.amount)} />
          ))}
          <Line k="Gross earned" v={inr(slip.earnedGross)} strong />
        </View>
      </Panel>
      <Panel title="Deductions">
        <View>
          {slip.deductions.map((d) => (
            <Line key={d.label} k={d.label} v={inr(d.amount)} />
          ))}
          {slip.deductions.length === 0 ? <Muted style={{ fontSize: 12 }}>No deductions this month.</Muted> : null}
          <Line k="Total deductions" v={inr(slip.totalDeductions)} strong />
        </View>
      </Panel>

      {showStatutory ? (
        <>
          <Panel title="Provident Fund" right={member(slip.pf.applicable, 'Member', 'Not applicable')}>
            <View>
              <Line k="EPF wages" v={inr(slip.pf.wages)} />
              <Line k="Employee 12%" v={inr(slip.pf.employee)} />
              {slip.pf.vpf > 0 ? <Line k="VPF" v={inr(slip.pf.vpf)} /> : null}
              <Line k="Employer EPF (3.67%)" v={inr(slip.pf.employerEpf)} />
              <Line k="Employer EPS (8.33%)" v={inr(slip.pf.employerEps)} />
              <Line k="EDLI 0.5% + Admin 0.5%" v={inr(slip.pf.edli + slip.pf.admin)} />
              <Line k="NCP days (ECR)" v={String(slip.pf.ncpDays)} />
            </View>
            <Muted style={{ fontSize: 12 }}>{slip.pf.reason}</Muted>
          </Panel>
          <Panel title="ESI · State levies" right={member(slip.esi.applicable, 'Covered', 'Not covered')}>
            <View>
              <Line k="ESI wages" v={inr(slip.esi.wages)} />
              <Line k="Employee 0.75%" v={inr(slip.esi.employee)} />
              <Line k="Employer 3.25%" v={inr(slip.esi.employer)} />
              <Line k={`Professional Tax · ${slip.state}`} v={inr(slip.pt)} />
              <Line k={`LWF · ${slip.state} (EE / ER)`} v={`${inr(slip.lwf.employee)} / ${inr(slip.lwf.employer)}`} />
              {slip.nps.employee + slip.nps.employer > 0 ? (
                <Line
                  k={`NPS (EE / ER) · ${slip.nps.pran}`}
                  v={`${inr(slip.nps.employee)} / ${inr(slip.nps.employer)}`}
                />
              ) : null}
            </View>
            <Muted style={{ fontSize: 12 }}>
              {slip.esi.reason} · contribution period {slip.esi.period}.
            </Muted>
          </Panel>
          <Panel title="TDS working" right={<Badge label={slip.tds.regime} tone="muted" />}>
            <View>
              <Line k="Projected annual gross" v={inr(slip.tds.annualGross)} />
              <Line k="Exemptions" v={`− ${inr(slip.tds.exemptions)}`} />
              <Line k="Standard deduction" v={`− ${inr(slip.tds.standardDeduction)}`} />
              <Line k="Chapter VI-A" v={`− ${inr(slip.tds.chapterVia)}`} />
              <Line k="Taxable income" v={inr(slip.tds.taxable)} strong />
              <Line k="Slab tax" v={inr(slip.tds.slab)} />
              <Line k="Rebate 87A" v={`− ${inr(slip.tds.rebate)}`} />
              {(slip.tds.surcharge ?? 0) > 0 ? <Line k="Surcharge" v={inr(slip.tds.surcharge)} /> : null}
              <Line k="Cess 4%" v={inr(slip.tds.cess)} />
              <Line k={`Annual tax ÷ ${slip.tds.months ?? 12}`} v={inr(slip.tds.monthly)} strong />
            </View>
          </Panel>
        </>
      ) : null}
      <Card style={{ gap: 4 }}>
        <Muted style={{ fontSize: 12 }}>Employer cost to company: {inr(slip.employerCost)}</Muted>
        <Muted style={{ fontSize: 12 }}>
          Bank: {slip.bank.bankName} {slip.bank.accountNo}
        </Muted>
        <Muted style={{ fontSize: 12 }}>
          PAN {slip.statutory.pan || '—'} · UAN {slip.statutory.uan || '—'} · ESI {slip.statutory.esiNo || '—'}
        </Muted>
      </Card>
    </>
  );
}
