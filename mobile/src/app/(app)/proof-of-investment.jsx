import { useState } from 'react';
import { View } from 'react-native';
import { useWebAccess } from '@/features/finance/access';
import { downloadAttachment } from '@/features/finance/files';
import { Buttons, NoAccess, opt, Panel, Strong } from '@/features/finance/parts';
import { TaxUploadSheet } from '@/features/tax/TaxUploadSheet';
import { Button, Card, Muted, Row } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { downloadForm12B } from '@/web/features/payroll/data/form12b';
import { FINANCIAL_YEARS, logTaxAction, renderForm16Pdf, useTaxDocs } from '@/web/features/payroll/data/tax-data';

const tone = (s) =>
  s === 'Verified' || s === 'Generated' || s === 'Issued' ? 'primary' : s === 'Uploaded' ? 'warning' : 'muted';

function ProofOfInvestment() {
  const me = useCurrentEmployee();
  // Employer-generated certificates reach the employee only once HR has signed & issued them; own uploads always show.
  const docs = useTaxDocs().filter((d) => d.empId === me.id && (d.source === 'Uploaded' || d.status === 'Issued'));
  const [fy, setFy] = useState('All');
  const [history, setHistory] = useState(null);
  const [uploading, setUploading] = useState(false);
  const rows = docs.filter((d) => fy === 'All' || d.fy === fy);

  const download = (d) => {
    if (d.working) renderForm16Pdf(d);
    else downloadAttachment(d.fileName, `${d.form} · ${d.fy}`);
    logTaxAction(d.id, me.name, 'Downloaded by employee');
  };

  return (
    <Page>
      <Header title="Proof of Investment" />
      <Muted>Your Form 16 issued by payroll and the Form 12BB investment declarations you submit.</Muted>
      <Select
        label="Financial year"
        value={fy}
        onChange={setFy}
        options={[{ value: 'All', label: 'All financial years' }, ...opt(FINANCIAL_YEARS)]}
      />
      <Button title="Upload document" onPress={() => setUploading(true)} />

      {rows.map((d) => (
        <Card key={d.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Badge label={d.form} tone="muted" />
            <Badge label={d.status} tone={tone(d.status)} />
            <Muted style={{ fontSize: 12 }}>{d.fy}</Muted>
          </View>
          <Strong>{d.fileName}</Strong>
          <View>
            <Row label="Gross" value={d.grossSalary} />
            <Row label="TDS" value={d.taxDeducted} />
            <Row label="Issued" value={d.issuedOn} />
            <Row label="Source" value={d.source} />
          </View>
          <Buttons>
            <Button title="Download" variant="outline" onPress={() => download(d)} />
            <Button title="History" variant="outline" onPress={() => setHistory(d)} />
          </Buttons>
        </Card>
      ))}
      {rows.length === 0 ? (
        <Card>
          <Muted>No tax documents for this financial year yet.</Muted>
        </Card>
      ) : null}

      <Panel
        title="Other Documents"
        subtitle="Statutory forms you can download, complete and submit back to payroll.">
        <Strong>Form 12B</Strong>
        <Muted style={{ fontSize: 12 }}>
          Details of income from previous employment (Rule 26A) — submit on joining mid-year.
        </Muted>
        <Button
          title="Download Form 12B"
          variant="outline"
          onPress={() =>
            downloadForm12B(
              { id: me.id, name: me.name, dept: me.dept, role: me.role },
              fy === 'All' ? FINANCIAL_YEARS[0] : fy,
            )
          }
        />
      </Panel>

      <Sheet
        visible={!!history}
        title="Document history"
        hint={history ? `${history.form} · ${history.fy}` : ''}
        onClose={() => setHistory(null)}>
        {history?.history.map((h, i) => (
          <Card key={i} style={{ gap: 4 }}>
            <Strong>{h.action}</Strong>
            <Muted style={{ fontSize: 12 }}>
              {h.by} · {h.at}
            </Muted>
          </Card>
        ))}
      </Sheet>
      <TaxUploadSheet visible={uploading} onClose={() => setUploading(false)} empId={me.id} empName={me.name} />
    </Page>
  );
}

/** Proof of Investment (web /emp/tax). */
export default function ProofOfInvestmentScreen() {
  const user = useCurrentUser();
  const access = useWebAccess('/emp/tax', 'payroll');
  if (!access.ok) return <NoAccess title="Proof of Investment" reason={access.reason} role={user.role} />;
  return <ProofOfInvestment />;
}
