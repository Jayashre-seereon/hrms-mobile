import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useWebAccess } from '@/features/finance/access';
import { Buttons, NoAccess, Panel } from '@/features/finance/parts';
import { PayslipConfigSheet } from '@/features/finance/PayslipConfigSheet';
import { downloadPayslip, payslipConfigStore, payslipExportOpts, usePayslipRuns } from '@/features/finance/payslips';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { periodLabel } from '@/web/features/payroll/data/payroll-engine';
import { exportCsv, exportPayslipsBundlePdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

const CSV_COLUMNS = [
  'Employee',
  'ID',
  'Period',
  'Payable days',
  'LOP',
  'Earned gross',
  'Deductions',
  'Net pay',
];

function Payslips() {
  const router = useRouter();
  const runs = usePayslipRuns();
  const config = payslipConfigStore.use();
  const [configOpen, setConfigOpen] = useState(false);
  const [runId, setRunId] = useState('');
  const [q, setQ] = useState('');
  const run = runs.find((r) => r.id === runId) ?? runs[0];
  const rows = (run?.lines ?? []).filter((l) => `${l.name} ${l.empId}`.toLowerCase().includes(q.toLowerCase()));
  const slipStatus = run?.status === 'Paid' ? 'Paid' : 'Processed';

  return (
    <Page>
      <Header title="Payslips" />
      <Panel
        title={`${config.title} — ${config.brandName}`}
        subtitle={`Available for processed or paid payroll runs · ${runs.length} run(s) available · Logo: ${config.brandLogo || '—'}`}>
        <Select
          label="Payroll run"
          placeholder="Select processed run"
          value={run?.id ?? ''}
          onChange={setRunId}
          options={runs.map((r) => ({ value: r.id, label: `${r.title} · ${r.status}` }))}
        />
        <Buttons>
          <Button
            title="All payslips (PDF)"
            variant="outline"
            disabled={!run}
            onPress={() =>
              exportPayslipsBundlePdf(
                rows.map((l) => payslipExportOpts(l, slipStatus, config)),
                periodLabel(run.period),
              )
            }
          />
          <Button
            title="CSV"
            variant="outline"
            disabled={!run}
            onPress={() =>
              exportCsv(
                `payslips-${run.period}.csv`,
                CSV_COLUMNS,
                rows.map((l) => [
                  l.name,
                  l.empId,
                  periodLabel(run.period),
                  l.lop.payableDays,
                  l.lop.lopDays,
                  l.earnedGross,
                  l.totalDeductions,
                  l.net,
                ]),
              )
            }
          />
        </Buttons>
        <Button title="Payslip Configuration" variant="outline" onPress={() => setConfigOpen(true)} />
      </Panel>

      {run ? (
        <>
          <Panel
            title={run.title}
            subtitle={`Processed ${run.processedOn} by ${run.processedBy} · ${run.lines.length} payslips · net ${inr(run.totals.net)}`}
            right={<Badge label={run.status} tone="primary" />}>
            <Field label="Search" value={q} onChangeText={setQ} placeholder="Search…" />
          </Panel>
          {rows.map((l) => (
            <ItemCard
              key={l.empId}
              title={l.name}
              lines={[
                `${l.empId} · ${periodLabel(run.period)}`,
                `Payable days ${l.lop.payableDays}${l.lop.lopDays ? ` (${l.lop.lopDays} LOP)` : ''}`,
                `Earned gross ${inr(l.earnedGross)} · Deductions − ${inr(l.totalDeductions)}`,
                `Net pay ${inr(l.net)}`,
              ]}>
              <View style={{ marginTop: 6 }}>
                <Buttons>
                  <Button
                    title="View"
                    variant="outline"
                    onPress={() =>
                      router.push({ pathname: '/admin/payslips/[id]', params: { id: l.empId, run: run.id } })
                    }
                  />
                  <Button title="PDF" onPress={() => downloadPayslip(l, slipStatus, config)} />
                </Buttons>
              </View>
            </ItemCard>
          ))}
        </>
      ) : (
        <Card style={{ gap: 10 }}>
          <Muted>
            No processed or paid payroll runs are available for this organisation yet. Payslips are generated after final
            payroll is run.
          </Muted>
          {/* Server payroll runs publish their slips from the run itself. */}
          <Button title="Open payroll runs" variant="outline" onPress={() => router.push('/admin/payroll-runs')} />
        </Card>
      )}
      {configOpen ? <PayslipConfigSheet onClose={() => setConfigOpen(false)} /> : null}
    </Page>
  );
}

/** Payslips (web /org/finance, "Payslips" tab). */
export default function AdminPayslipsScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  if (!access.ok) return <NoAccess title="Payslips" reason={access.reason} role={me.role} />;
  return <Payslips />;
}
