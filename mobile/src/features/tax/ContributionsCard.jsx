import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Buttons, NumberField, Panel, Strong } from '@/features/finance/parts';
import { Button, Field, Muted, Row } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { getEmployeeProfile } from '@/web/features/employees/data/employee-directory';
import {
  CURRENT_FY,
  emptyDeclaration,
  saveContribution,
  useContributions,
} from '@/web/features/payroll/data/contributions-data';
import { useStatutoryConfig } from '@/web/features/payroll/data/statutory-data';
import { inr } from '@/web/lib/store';

const VPF_MODES = [
  { value: 'Percent of Basic', label: '% of Basic' },
  { value: 'Fixed amount', label: 'Fixed ₹ / month' },
];

function Scheme({ title, enabled, disabled, onToggle, children }) {
  const c = useColors();
  return (
    <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, padding: 12, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Strong style={{ flex: 1 }}>{title}</Strong>
        <Switch value={enabled} disabled={disabled} onValueChange={onToggle} accessibilityLabel={title} />
      </View>
      {children}
    </View>
  );
}

/** Voluntary contributions — VPF & NPS (web payroll/components/ContributionsCard.jsx). */
export function ContributionsCard({ empId, empName }) {
  const all = useContributions();
  const saved = all.find((c) => c.empId === empId && c.fy === CURRENT_FY) ?? emptyDeclaration(empId);
  const [d, setD] = useState(saved);
  const [editing, setEditing] = useState(saved.status === 'Draft');
  const cfg = useStatutoryConfig();
  const basic = getEmployeeProfile(empId).payroll.earnings.find((e) => /basic/i.test(e.label))?.amount ?? 0;
  const locked = saved.status === 'Locked';
  const vpfMonthly = d.vpf.enabled
    ? d.vpf.mode === 'Fixed amount'
      ? d.vpf.value
      : Math.round((basic * d.vpf.value) / 100)
    : 0;
  const npsEe = d.nps.enabled ? Math.round((basic * d.nps.employeePct) / 100) : 0;
  const npsEr = d.nps.enabled ? Math.round((basic * d.nps.employerPct) / 100) : 0;
  const statutoryPf = Math.round(
    (Math.min(basic, cfg.pf.restrictToCeiling ? cfg.pf.wageCeiling : basic) * cfg.pf.employeeRate) / 100,
  );
  const pctOk = (n) => Number.isFinite(n) && n >= 0 && n <= 100;
  const valid =
    (!d.vpf.enabled ||
      (d.vpf.value > 0 && vpfMonthly <= basic && (d.vpf.mode === 'Fixed amount' || pctOk(d.vpf.value)))) &&
    (!d.nps.enabled ||
      (/^\d{12}$/.test(d.nps.pran) &&
        pctOk(d.nps.employeePct) &&
        pctOk(d.nps.employerPct) &&
        d.nps.employeePct + d.nps.employerPct > 0));
  const tone =
    saved.status === 'Approved' || saved.status === 'Locked'
      ? 'primary'
      : saved.status === 'Submitted'
        ? 'warning'
        : 'muted';
  const setVpf = (patch) => setD((x) => ({ ...x, vpf: { ...x.vpf, ...patch } }));
  const setNps = (patch) => setD((x) => ({ ...x, nps: { ...x.nps, ...patch } }));
  const vpfOff = !editing || !d.vpf.enabled;
  const npsOff = !editing || !d.nps.enabled;

  const submit = (status) => {
    const next = saveContribution(
      { ...d, status },
      empName,
      status === 'Submitted' ? 'Submitted for HR approval' : 'Draft saved',
    );
    setD(next);
    setEditing(status === 'Draft');
    Alert.alert(
      'Voluntary contributions',
      status === 'Submitted' ? 'Declaration submitted — HR approval applies it from the next payroll' : 'Draft saved',
    );
  };

  return (
    <Panel
      title={`Voluntary contributions — VPF & NPS · ${CURRENT_FY}`}
      subtitle={`VPF tops up your statutory PF (${cfg.pf.employeeRate} % = ${inr(statutoryPf)}/month) in the same EPF account. NPS is a separate retirement contribution; the employer share is tax-free under 80CCD(2). Both need HR approval before they appear on your payslip.`}>
      <View style={{ flexDirection: 'row' }}>
        <Badge label={saved.status} tone={tone} />
      </View>

      <Scheme
        title="Voluntary Provident Fund"
        enabled={d.vpf.enabled}
        disabled={!editing || locked}
        onToggle={(v) => setVpf({ enabled: v })}>
        {vpfOff ? (
          <View>
            <Row label="Mode" value={VPF_MODES.find((m) => m.value === d.vpf.mode)?.label ?? d.vpf.mode} />
            <Row label={d.vpf.mode === 'Fixed amount' ? 'Amount (₹)' : 'Percent'} value={String(d.vpf.value)} />
          </View>
        ) : (
          <>
            <Select label="Mode" value={d.vpf.mode} onChange={(v) => setVpf({ mode: v })} options={VPF_MODES} />
            <NumberField
              label={d.vpf.mode === 'Fixed amount' ? 'Amount (₹)' : 'Percent'}
              value={d.vpf.value}
              onChange={(v) => setVpf({ value: v })}
            />
          </>
        )}
        <Muted style={{ fontSize: 12 }}>
          Monthly VPF: {inr(vpfMonthly)} · capped at 100 % of Basic ({inr(basic)}) · builds retirement corpus; not
          tax-deductible under the new regime.
        </Muted>
      </Scheme>

      <Scheme
        title="National Pension System (corporate)"
        enabled={d.nps.enabled}
        disabled={!editing || locked}
        onToggle={(v) => setNps({ enabled: v })}>
        <Field
          label="PRAN (12 digits)"
          editable={!npsOff}
          value={d.nps.pran}
          keyboardType="number-pad"
          onChangeText={(v) => setNps({ pran: v.replace(/\D/g, '').slice(0, 12) })}
          placeholder="110012345678"
        />
        <NumberField
          label="Employee % of Basic"
          editable={!npsOff}
          value={d.nps.employeePct}
          onChange={(v) => setNps({ employeePct: v })}
        />
        <NumberField
          label={`Employer % of Basic (≤ ${cfg.tds.npsEmployerDeductionCapNewPct}% deductible)`}
          editable={!npsOff}
          value={d.nps.employerPct}
          onChange={(v) => setNps({ employerPct: v })}
        />
        <Muted style={{ fontSize: 12 }}>
          Monthly: employee {inr(npsEe)} (deducted) · employer {inr(npsEr)} (CTC, 80CCD(2)).
        </Muted>
      </Scheme>

      {editing && !locked ? (
        <Buttons>
          <Button title="Save draft" variant="outline" onPress={() => submit('Draft')} />
          <Button title="Submit for HR approval" disabled={!valid} onPress={() => submit('Submitted')} />
        </Buttons>
      ) : !locked ? (
        <Button
          title="Revise declaration"
          variant="outline"
          onPress={() => {
            setEditing(true);
            setD({ ...saved, status: 'Draft' });
          }}
        />
      ) : null}
      {!locked && saved.approved && !(saved.status === 'Approved') ? (
        <Muted style={{ fontSize: 12 }}>
          Payroll keeps applying your last approved VPF / NPS until HR approves this revision.
        </Muted>
      ) : null}
      {locked ? <Muted style={{ fontSize: 12 }}>Locked for the financial year.</Muted> : null}
      {saved.history[0] ? (
        <Muted style={{ fontSize: 12 }}>
          {saved.history[0].action} · {saved.history[0].by} · {saved.history[0].at}
        </Muted>
      ) : null}
    </Panel>
  );
}
