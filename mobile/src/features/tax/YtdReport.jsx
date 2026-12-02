import { useState } from 'react';
import { Figures, KV, opt, Panel } from '@/features/finance/parts';
import { Button, Card, Muted, Row } from '@/ui/components';
import { Pill } from '@/ui/dashboard';
import { Badge, ItemCard, Select } from '@/ui/kit';
import { usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import {
  buildEsiYtd,
  buildPfYtd,
  buildYtd,
  fyMonths,
  money,
  REPORT_FYS,
  sliceYtd,
} from '@/web/features/payroll/data/payroll-reports';
import { exportMatrixPdf, exportReportPdf } from '@/web/lib/export-utils';
import { MatrixTable } from './MatrixTable';

export function FySelect({ value, onChange }) {
  return <Select label="Financial year" value={value} onChange={onChange} options={opt(REPORT_FYS)} />;
}

function MonthRange({ months, from, to, onFrom, onTo }) {
  const options = months.map((m, i) => ({ value: i, label: m }));
  return (
    <>
      <Select label="From month" value={from} onChange={onFrom} options={options} />
      <Select label="To month" value={to} onChange={onTo} options={options} />
    </>
  );
}

function DetailCard({ emp, fy }) {
  return (
    <Card style={{ gap: 0 }}>
      <KV
        items={[
          ['Employee', `${emp.name} (${emp.id})`],
          ['Designation', emp.role],
          ['Department', emp.dept],
          ['Location', emp.branch],
          ['Financial Year', fy],
          ['Status', emp.status],
        ]}
      />
    </Card>
  );
}

/** Tab 1 — YTD summary grid (Apr to Mar). */
export function YtdSummary({ emp }) {
  const [fy, setFy] = useState(REPORT_FYS[0]);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(11);
  const allMonths = fyMonths(fy);
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  // Subscribe to payroll runs so a newly processed month shows up.
  usePayrollRuns();
  const { months, groups, netTotal } = sliceYtd(buildYtd(emp.id, fy), lo, hi);

  const download = () =>
    exportMatrixPdf({
      title: 'YTD Summary',
      subtitle: `${fy} · ${months[0]} to ${months.at(-1)}`,
      details: [
        ['Employee', `${emp.name} (${emp.id})`],
        ['Designation', emp.role],
        ['Department', emp.dept],
        ['Location', emp.branch],
        ['Financial Year', fy],
        ['Period', `${months[0]} — ${months.at(-1)}`],
      ].map(([label, value]) => ({ label, value })),
      columns: months,
      totalLabel: 'Total',
      groups: groups.map((g) => ({
        name: g.name,
        rows: g.rows.map((r) => ({
          label: r.label,
          values: r.monthly.map(money),
          total: money(r.total),
          strong: r.strong,
        })),
      })),
    });

  return (
    <>
      <FySelect value={fy} onChange={setFy} />
      <MonthRange months={allMonths} from={from} to={to} onFrom={setFrom} onTo={setTo} />
      <Pill label={`Net paid ₹ ${money(netTotal)}`} />
      <Button title="Download" variant="outline" onPress={download} />
      <DetailCard emp={emp} fy={fy} />
      <MatrixTable
        corner="YTD Summary"
        columns={months}
        totalLabel="Total"
        groups={groups.map((g) => ({
          name: g.name,
          rows: g.rows.map((r) => ({
            label: r.label,
            strong: r.strong,
            values: r.monthly.map(money),
            total: money(r.total),
            zeros: r.monthly.map((v) => v === 0),
          })),
        }))}
      />
    </>
  );
}

const PF_KEYS = ['earnings', 'employeePf', 'vpf', 'employerPf', 'pensionFund'];
const PF_LABELS = ['Earnings In ₹', 'Employee · PF', 'Employee · VPF', "Employer's · PF", "Employer's · Pension Fund"];
const pfFigures = (r) => PF_KEYS.map((k) => money(r[k]));

/** Tab 2 — PF YTD statement. */
export function PfYtdStatement({ emp }) {
  const [fy, setFy] = useState(REPORT_FYS[0]);
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(11);
  const allMonths = fyMonths(fy);
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  usePayrollRuns(); // re-render when a run is processed
  const built = buildPfYtd(emp.id, fy);
  const statutory = built.statutory;
  const rows = built.rows.filter((r) => {
    const i = allMonths.indexOf(r.month);
    return i >= lo && i <= hi;
  });
  const total = rows.reduce(
    (t, r) => ({
      earnings: t.earnings + r.earnings,
      employeePf: t.employeePf + r.employeePf,
      vpf: t.vpf + r.vpf,
      employerPf: t.employerPf + r.employerPf,
      pensionFund: t.pensionFund + r.pensionFund,
    }),
    { earnings: 0, employeePf: 0, vpf: 0, employerPf: 0, pensionFund: 0 },
  );
  const details = [
    ['Name', emp.name],
    ['Employee ID', emp.id],
    ['PAN', statutory.pan],
    ['UAN', statutory.uan],
    ['PF Number', statutory.pfNo],
    ['ESI Number', statutory.esiNo],
  ];

  const download = () =>
    exportMatrixPdf({
      title: 'PF YTD Statement',
      subtitle: `${fy} · ${allMonths[lo]} to ${allMonths[hi]}`,
      details: details.map(([label, value]) => ({ label, value })),
      columns: ['Earnings ₹', 'Employee PF', 'VPF', 'Employer PF', 'Pension Fund'],
      groups: [
        {
          rows: [
            ...rows.map((r) => ({ label: r.month, values: pfFigures(r) })),
            { label: 'Total', strong: true, values: pfFigures(total) },
          ],
        },
      ],
    });

  const card = (title, r) => (
    <Card key={title} style={{ gap: 0 }}>
      <Muted style={{ fontWeight: '800' }}>{title}</Muted>
      {pfFigures(r).map((v, i) => (
        <Row key={PF_LABELS[i]} label={PF_LABELS[i]} value={v} />
      ))}
    </Card>
  );

  return (
    <>
      <FySelect value={fy} onChange={setFy} />
      <MonthRange months={allMonths} from={from} to={to} onFrom={setFrom} onTo={setTo} />
      <Button title="Download" variant="outline" onPress={download} />
      <Panel title="Employee details">
        <KV items={details} />
      </Panel>
      {rows.map((r) => card(r.month, r))}
      {rows.length === 0 ? (
        <Card>
          <Muted>No PF contributions for {fy} yet.</Muted>
        </Card>
      ) : null}
      {card('Total', total)}
    </>
  );
}

/** Tab 3 — ESI YTD statement. */
export function EsiYtdStatement({ emp }) {
  const [fy, setFy] = useState(REPORT_FYS[0]);
  usePayrollRuns();
  const built = buildEsiYtd(emp.id, fy);
  const download = () =>
    exportReportPdf({
      title: 'ESI Year-to-Date Statement',
      subtitle: `${fy} · ${emp.name} (${emp.id}) · IP ${built.esiNo || '—'} · employer code ${built.employerCode}`,
      summary: [
        { label: 'Covered months', value: String(built.total.coveredMonths) },
        { label: 'ESI wages', value: money(built.total.wages) },
        { label: 'Employee 0.75%', value: money(built.total.employee) },
        { label: 'Employer 3.25%', value: money(built.total.employer) },
      ],
      columns: ['Month', 'Contribution period', 'Covered', 'Days paid', 'ESI wages', 'Employee', 'Employer'],
      rows: built.rows.map((r) => [
        r.month,
        r.contributionPeriod,
        r.covered ? 'Yes' : 'No',
        r.daysPaid,
        money(r.wages),
        money(r.employee),
        money(r.employer),
      ]),
    });

  return (
    <>
      <Panel
        title="ESI YTD Statement"
        subtitle={`IP number ${built.esiNo || 'not allotted'} · coverage applies when gross ≤ ₹${built.threshold.toLocaleString('en-IN')} and is locked for the contribution period.`}>
        <FySelect value={fy} onChange={setFy} />
        <Button title="PDF" variant="outline" onPress={download} />
      </Panel>
      <Figures
        items={[
          ['Covered months', String(built.total.coveredMonths)],
          ['ESI wages (YTD)', money(built.total.wages)],
          ['Employee 0.75 %', money(built.total.employee)],
          ['Employer 3.25 %', money(built.total.employer)],
        ]}
      />
      {built.rows.map((r) => (
        <ItemCard
          key={r.period}
          title={r.month}
          badge={<Badge label={r.covered ? 'Covered' : 'Not covered'} tone={r.covered ? 'primary' : 'muted'} />}
          lines={[
            `Contribution period ${r.contributionPeriod} · Days paid ${r.daysPaid}`,
            `ESI wages ${money(r.wages)}`,
            `Employee ${money(r.employee)} · Employer ${money(r.employer)}`,
          ]}
        />
      ))}
      {built.rows.length === 0 ? (
        <Card>
          <Muted>No processed payroll months in this financial year.</Muted>
        </Card>
      ) : null}
    </>
  );
}
