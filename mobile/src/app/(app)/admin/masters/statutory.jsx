import { useState } from 'react';
import { Alert } from 'react-native';
import { MastersGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { Body, NumberField, optionsOf, Panel, SwitchRow } from '@/features/masters-web/parts';
import { Button, Card, ErrorText, Field, Muted, Row } from '@/ui/components';
import { Header, Page, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  INDIAN_STATES,
  NEW_REGIME_RULES,
  NEW_REGIME_SLAB_ROWS,
  saveStatutoryConfig,
  useStatutoryConfig,
} from '@/web/features/payroll/data/statutory-data';

const pctOk = (n) => Number.isFinite(n) && n >= 0 && n <= 100;
const dayOk = (n) => Number.isInteger(n) && n >= 1 && n <= 28;

/** The web guard rails: a policy with any of these cannot be saved. */
function errorsOf(d) {
  return [
    ![
      d.pf.employeeRate,
      d.pf.employerRate,
      d.pf.epsRate,
      d.pf.edliRate,
      d.pf.adminRate,
      d.esi.employeeRate,
      d.esi.employerRate,
      d.tds.cessRate,
      d.tds.npsEmployerDeductionCapNewPct,
    ].every(pctOk) && 'Rates must be between 0 and 100 %.',
    d.pf.epsRate > d.pf.employerRate && 'EPS share cannot exceed the employer PF rate.',
    !(d.pf.wageCeiling > 0 && d.esi.wageThreshold > 0 && d.esi.disabledThreshold >= d.esi.wageThreshold) &&
      'Wage ceilings must be positive (PWD threshold ≥ ESI threshold).',
    ![d.pf.remittanceDueDay, d.esi.remittanceDueDay, d.tds.remittanceDueDay, d.payroll.payDay].every(dayOk) &&
      'Due days / pay day must be between 1 and 28.',
    !(d.tds.standardDeductionNew >= 0 && d.tds.rebate87aLimitNew >= 0 && d.tds.rebate87aMaxNew >= 0) &&
      'Tax amounts cannot be negative.',
    !/^[A-Z]{4}\d{5}[A-Z]$/.test(d.establishment.tan) && 'TAN must be 10 characters (AAAA99999A).',
    !/^[A-Z]{5}\d{4}[A-Z]$/.test(d.establishment.pan) && 'PAN must be 10 characters (AAAAA9999A).',
  ].filter(Boolean);
}

function StatutoryForm() {
  const me = useCurrentUser();
  const saved = useStatutoryConfig();
  const [d, setD] = useState(saved);
  // Web StatutoryConfigTab in Master Data: every field, Discard and Save need Edit on Statutory Configuration.
  const editable = useScreenGate(masterScreen('statutory-configuration')).can('Edit');
  const set = (section, patch) => setD((p) => ({ ...p, [section]: { ...p[section], ...patch } }));
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const errors = errorsOf(d);

  // Field builders bound to one section of the policy.
  const num = (section, key, label, suffix) => (
    <NumberField
      label={`${label}${suffix ? ` (${suffix})` : ''}`}
      value={d[section][key]}
      editable={editable}
      onChange={(v) => set(section, { [key]: v })}
    />
  );
  const txt = (key, label) => (
    <Field
      label={label}
      value={d.establishment[key]}
      editable={editable}
      autoCapitalize="characters"
      autoCorrect={false}
      onChangeText={(v) => set('establishment', { [key]: v })}
    />
  );
  const tog = (section, key, label, hint) => (
    <SwitchRow
      label={label}
      hint={hint}
      value={d[section][key]}
      disabled={!editable}
      onChange={(v) => set(section, { [key]: v })}
    />
  );
  const save = () => {
    if (errors.length) return Alert.alert('Statutory Configuration', errors[0]);
    saveStatutoryConfig(d, `${me.name} (${me.role})`);
    Alert.alert('Statutory Configuration', 'Statutory policy saved — re-run compliance checks on open payroll drafts');
  };
  // Web: hidden (not disabled) without Edit.
  const buttons = editable ? (
    <>
      <Button title="Save policy" disabled={!dirty} onPress={save} />
      <Button title="Discard" variant="outline" disabled={!dirty} onPress={() => setD(saved)} />
    </>
  ) : null;

  return (
    <>
      <Panel
        title="Statutory Configuration"
        subtitle={`Last updated ${saved.updatedOn} by ${saved.updatedBy}. ${
          editable
            ? "Changes apply to the next payroll run's compliance checks."
            : 'Your role can view but not edit this policy.'
        }`}>
        {buttons}
      </Panel>

      <Panel title="Establishment registrations">
        {txt('pfCode', 'EPFO establishment code')}
        {txt('esiCode', 'ESIC employer code')}
        {txt('tan', 'TAN')}
        {txt('pan', 'PAN')}
        {txt('ptRegistration', 'PT registration (PTRC)')}
        <Select
          label="Registered state"
          value={d.establishment.registeredState}
          options={optionsOf(INDIAN_STATES)}
          onChange={(v) => (editable ? set('establishment', { registeredState: v }) : null)}
        />
      </Panel>

      <Panel title="Payroll processing flow">
        <Card style={{ gap: 4 }}>
          <Body bold>
            Create payroll → Select employees → Compliance checks → Payroll Admin approval → Final payroll run → Record
            payment
          </Body>
          <Muted style={{ fontSize: 12 }}>
            Create a run, select employees, resolve compliance issues and submit for approval. After Payroll Admin
            approval, an Accountant finalizes payroll and generates payslips.
          </Muted>
        </Card>
        {tog(
          'payroll',
          'enforceMakerChecker',
          'Enforce maker–checker on statutory filings',
          'The user who generated or verified a statutory filing cannot approve the same filing.',
        )}
        {tog(
          'payroll',
          'blockOnErrors',
          'Block processing on errors',
          'Payroll cannot be run while compliance errors remain; acknowledge warnings before finalizing.',
        )}
        {num('payroll', 'payDay', 'Default pay day (of following month)')}
      </Panel>

      <Panel title="Provident Fund (EPF / EPS / EDLI)">
        {tog('pf', 'enabled', 'Enabled')}
        {num('pf', 'employeeRate', 'Employee', '%')}
        {num('pf', 'employerRate', 'Employer', '%')}
        {num('pf', 'epsRate', 'EPS share of employer', '%')}
        {num('pf', 'edliRate', 'EDLI (A/C 21)', '%')}
        {num('pf', 'adminRate', 'Admin charges (A/C 2)', '%')}
        {num('pf', 'wageCeiling', 'Wage ceiling', '₹')}
        {num('pf', 'remittanceDueDay', 'ECR remittance due day')}
        {tog(
          'pf',
          'restrictToCeiling',
          'Restrict contributions to ceiling',
          'Compute on ₹15,000 when Basic exceeds it (EPS is always ceiling-restricted).',
        )}
        {tog(
          'pf',
          'employerOnActual',
          'Employer contributes on actual Basic',
          'Voluntary higher employer share even when the ceiling applies.',
        )}
      </Panel>

      <Panel title="Employees' State Insurance">
        {tog('esi', 'enabled', 'Enabled')}
        {num('esi', 'employeeRate', 'Employee', '%')}
        {num('esi', 'employerRate', 'Employer', '%')}
        {num('esi', 'wageThreshold', 'Gross wage threshold', '₹')}
        {num('esi', 'disabledThreshold', 'Threshold — persons with disability', '₹')}
        {num('esi', 'remittanceDueDay', 'Remittance due day')}
        {tog(
          'esi',
          'lockMembershipToPeriod',
          'Lock membership to contribution period',
          'An employee crossing the threshold mid-period stays covered until Sep / Mar.',
        )}
      </Panel>

      <Panel title="TDS on salary (Section 192) — New Tax Regime only">
        <Field label="Tax regime" value="New Regime (s.115BAC) — applies to all employees" editable={false} />
        {num('tds', 'standardDeductionNew', 'Standard deduction u/s 16(ia)', '₹')}
        {num('tds', 'cessRate', 'Health & Education Cess', '%')}
        {num('tds', 'remittanceDueDay', 'Challan 281 due day')}
        {num('tds', 'rebate87aLimitNew', '87A rebate — taxable income limit', '₹')}
        {num('tds', 'rebate87aMaxNew', '87A rebate — maximum', '₹')}
        {num('tds', 'npsEmployerDeductionCapNewPct', '80CCD(2) employer NPS cap', '% of Basic')}
        <Card style={{ gap: 0 }}>
          <Body bold>Slabs — FY 2026-27 (new regime)</Body>
          {NEW_REGIME_SLAB_ROWS.map((r) => (
            <Row key={r.range} label={r.range} value={r.rate} />
          ))}
          <Muted style={{ fontSize: 12, paddingTop: 8 }}>{NEW_REGIME_RULES.surcharge}</Muted>
        </Card>
        <Card style={{ gap: 4 }}>
          <Body bold>Allowed under the new regime</Body>
          {NEW_REGIME_RULES.allowed.map((a) => (
            <Muted key={a} style={{ fontSize: 12 }}>
              • {a}
            </Muted>
          ))}
          <Body bold style={{ paddingTop: 6 }}>
            Not applicable (not collected)
          </Body>
          {NEW_REGIME_RULES.notAllowed.map((a) => (
            <Muted key={a} style={{ fontSize: 12 }}>
              • {a}
            </Muted>
          ))}
        </Card>
        <Muted style={{ fontSize: 12 }}>
          TDS is projected annually from each month&apos;s earned gross plus declared previous-employer and other income
          (Form 12BB, new-regime fields only), less standard deduction and 80CCD(2), then spread across remaining months.
          Verify slab rates against the latest Finance Act before each FY.
        </Muted>
      </Panel>

      {dirty ? (
        <Card style={{ gap: 8 }}>
          <Muted>Unsaved changes.</Muted>
          {errors.map((e) => (
            <ErrorText key={e}>{e}</ErrorText>
          ))}
          {buttons}
        </Card>
      ) : null}
    </>
  );
}

/** Master Data → Statutory configuration (web StatutoryConfigTab). */
export default function StatutoryScreen() {
  return (
    <MastersGate section="statutory" title="Statutory Configuration">
      <Page>
        <Header title="Statutory Configuration" />
        <StatutoryForm />
      </Page>
    </MastersGate>
  );
}
