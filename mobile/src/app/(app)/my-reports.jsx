import { useState } from 'react';
import { useWebAccess } from '@/features/finance/access';
import { useMyReports } from '@/features/finance/my-reports';
import { Buttons, NoAccess, Panel, Wrap } from '@/features/finance/parts';
import { ChipRow } from '@/ui/ChipRow';
import { Button, Card, Muted, Row } from '@/ui/components';
import { Pill } from '@/ui/dashboard';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';

function MyReports() {
  const me = useCurrentUser();
  const reports = useMyReports(me);
  const [active, setActive] = useState('payslips');
  const r = reports.find((x) => x.key === active) ?? reports[0];
  return (
    <Page>
      <Header title="My Reports" />
      <Muted>Your personal reports — export any of them as PDF or CSV.</Muted>
      <ChipRow
        value={active}
        onChange={setActive}
        options={reports.map((x) => ({ value: x.key, label: `${x.name} · ${x.rows.length} rows` }))}
      />
      <Panel title={r.name} subtitle={r.description}>
        {r.summary.length > 0 ? (
          <Wrap>
            {r.summary.map((s) => (
              <Pill key={s.label} label={`${s.label}: ${s.value}`} />
            ))}
          </Wrap>
        ) : null}
        <Buttons>
          <Button title="CSV" variant="outline" onPress={() => exportCsv(`${r.key}-${me.id}`, r.columns, r.rows)} />
          <Button
            title="PDF"
            onPress={() =>
              exportReportPdf({
                title: `${r.name} — ${me.name}`,
                subtitle: r.description,
                summary: r.summary,
                columns: r.columns,
                rows: r.rows,
              })
            }
          />
        </Buttons>
      </Panel>
      {r.rows.length === 0 ? (
        <Card>
          <Muted>Nothing to report yet.</Muted>
        </Card>
      ) : null}
      {r.rows.map((row, i) => (
        <Card key={`${r.key}-${i}`} style={{ gap: 0 }}>
          {row.map((value, k) => (
            <Row key={r.columns[k]} label={r.columns[k]} value={value} />
          ))}
        </Card>
      ))}
    </Page>
  );
}

/** My Reports (web /emp/reports). */
export default function MyReportsScreen() {
  const me = useCurrentUser();
  const access = useWebAccess('/emp/reports', 'payroll');
  if (!access.ok) return <NoAccess title="My Reports" reason={access.reason} role={me.role} />;
  return <MyReports />;
}
