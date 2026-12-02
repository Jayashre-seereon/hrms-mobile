import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useWebAccess } from '@/features/finance/access';
import { Buttons, NoAccess, Panel } from '@/features/finance/parts';
import { PayslipConfigSheet } from '@/features/finance/PayslipConfigSheet';
import {
  downloadPayslip,
  payslipConfigStore,
  payslipExportOpts,
  usePayslipEmployees,
  PAYSLIP_SCREEN,
  usePayslipRuns,
} from '@/features/finance/payslips';
import { useScreenAccess } from '@/lib/access';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { periodLabel } from '@/web/features/payroll/data/payroll-engine';
import { exportCsv, exportPayslipsBundlePdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

const CSV_COLUMNS = ['Employee', 'ID', 'Period', 'Payable days', 'LOP', 'Earned gross', 'Deductions', 'Net pay'];

function Payslips() {
  const router = useRouter();
  const runs = usePayslipRuns();
  // Web PayslipsTab: downloads need Export, Payslip Configuration needs Edit on payroll.finance.payslips.
  const payslipAccess = useScreenAccess(PAYSLIP_SCREEN);
  const canExport = payslipAccess.can('Export');
  const canEditConfig = payslipAccess.can('Edit');
  // Real name / department / designation / branch from GET /employees on every slip.
  const { enrich, error: employeesError } = usePayslipEmployees();
  const config = payslipConfigStore.use();
  const [configOpen, setConfigOpen] = useState(false);
  const [runId, setRunId] = useState('');
  const [q, setQ] = useState('');
  const run = runs.find((r) => r.id === runId) ?? runs[0];
  const rows = useMemo(
    () => (run?.lines ?? []).map(enrich).filter((l) => `${l.name} ${l.empId}`.toLowerCase().includes(q.toLowerCase())),
    [run, q, enrich],
  );
  const slipStatus = run?.status === 'Paid' ? 'Paid' : 'Processed';

  return (
    <Page>
      <Header title="Payslips" />
      <Panel
        title={`${config.title} — ${config.brandName}`}
        subtitle={`Available for processed or paid payroll runs · ${runs.length} run(s) available · Logo: ${config.brandLogo || '—'}`}>
        {employeesError ? <ErrorText>Employee API: {employeesError}</ErrorText> : null}
        <Select
          label="Payroll run"
          placeholder="Select processed run"
          value={run?.id ?? ''}
          onChange={setRunId}
          options={runs.map((r) => ({ value: r.id, label: `${r.title} · ${r.status}` }))}
        />
        {canExport ? (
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
        ) : null}
        {canEditConfig ? (
          <Button title="Payslip Configuration" variant="outline" onPress={() => setConfigOpen(true)} />
        ) : null}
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
                  {canExport ? <Button title="PDF" onPress={() => downloadPayslip(l, slipStatus, config)} /> : null}
                </Buttons>
              </View>
            </ItemCard>
          ))}
        </>
      ) : (
        <Card style={{ gap: 10 }}>
          <Muted>
            No processed or paid payroll runs are available for this organisation yet. Payslips are generated after
            final payroll is run.
          </Muted>
          {/* Server payroll runs publish their slips from the run itself. */}
          <Button title="Open payroll runs" variant="outline" onPress={() => router.push('/admin/payroll-runs')} />
        </Card>
      )}
      {configOpen && canEditConfig ? <PayslipConfigSheet onClose={() => setConfigOpen(false)} /> : null}
    </Page>
  );
}

/** Payslips (web /org/finance, "Payslips" tab). */
export default function AdminPayslipsScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/org/finance', 'payroll');
  // Web FinanceView: the Payslips tab needs View on its screen.
  const canView = useScreenAccess(PAYSLIP_SCREEN).can('View');
  if (!access.ok) return <NoAccess title="Payslips" reason={access.reason} role={me.role} />;
  if (!canView) return <NoAccess title="Payslips" reason="permission" role={me.role} />;
  return <Payslips />;
}
