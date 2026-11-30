import { useState } from 'react';
import { Text, View } from 'react-native';
import { MastersGate } from '@/features/masters-web/access';
import { Body, MONTHS_SHORT, optionsOf, Panel } from '@/features/masters-web/parts';
import { Card, Field, Muted, Row } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { inr } from '@/web/lib/store';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import { INDIAN_STATES, professionalTax, STATE_POLICIES } from '@/web/features/payroll/data/statutory-data';

/** Per-state totals of the latest payroll run that has lines. */
function usageOf(run) {
  const m = new Map();
  run?.lines.forEach((l) => {
    const cur = m.get(l.state) ?? { employees: 0, pt: 0, lwf: 0, esi: 0 };
    cur.employees += 1;
    cur.pt += l.pt;
    cur.lwf += l.lwf.employee + l.lwf.employer;
    cur.esi += l.esi.applicable ? 1 : 0;
    m.set(l.state, cur);
  });
  return [...m.entries()];
}

function StatePolicy() {
  const c = useColors();
  const [state, setState] = useState('Karnataka');
  const [gross, setGross] = useState('25000');
  const p = STATE_POLICIES.find((x) => x.state === state);
  const inScope = useScopeMatch();
  const latest = usePayrollRuns()
    .filter((r) => inScope(r.orgId) && r.lines.length)
    .sort((a, b) => (a.period < b.period ? 1 : -1))[0];
  const usage = usageOf(latest);
  return (
    <>
      <Panel
        title="States in the current payroll"
        subtitle="Every branch resolves to a state; payroll applies that state's Professional Tax slabs, LWF cycle and minimum-wage floor automatically.">
        {usage.length ? null : <Muted>No payroll lines yet.</Muted>}
      </Panel>
      {usage.map(([name, u]) => {
        const pol = STATE_POLICIES.find((x) => x.state === name);
        return (
          <ItemCard
            key={name}
            title={name}
            badge={name === state ? <Badge label="Selected" /> : null}
            lines={[
              `Employees: ${u.employees} · ESI covered: ${u.esi}`,
              `PT (month): ${inr(u.pt)} · LWF (EE+ER): ${inr(u.lwf)}`,
              `PT regime: ${pol.ptApplicable ? `${pol.ptSlabs.length} slab(s)` : 'Not levied'} · LWF cycle: ${pol.lwf.frequency}`,
            ]}
            onPress={() => setState(name)}
          />
        );
      })}

      <Panel title="PT calculator">
        <Select label="State" value={state} options={optionsOf(INDIAN_STATES)} onChange={setState} />
        <Field label="Monthly gross (₹)" value={gross} onChangeText={setGross} keyboardType="number-pad" />
        <Card style={{ gap: 4 }}>
          <Muted style={{ fontSize: 12 }}>Professional tax this month</Muted>
          <Text style={{ color: c.primary, fontSize: 24, fontWeight: '800' }}>
            {inr(professionalTax(state, Number(gross) || 0, new Date().getMonth()))}
          </Text>
          {p.ptAdjustMonth ? (
            <Muted style={{ fontSize: 12 }}>
              Top slab pays {inr(p.ptAdjustMonth.amount)} in {MONTHS_SHORT[p.ptAdjustMonth.month]} so the annual total is
              ₹2,500.
            </Muted>
          ) : null}
        </Card>
      </Panel>

      <Panel
        title={`${p.state} — statutory policy`}
        subtitle={`Read by payroll for every employee whose branch is in ${p.state}.`}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Badge label={`Min. wage ${inr(p.minimumWage)}/mo`} tone="muted" />
          <Badge label={`ESI ${p.esiZone}`} tone="muted" />
        </View>
        <Card style={{ gap: 0 }}>
          <Body bold>
            {p.ptHalfYearly
              ? 'Professional Tax slabs (half-yearly income → half-yearly PT, deducted Sep & Mar)'
              : 'Professional Tax slabs (monthly gross → PT)'}
          </Body>
          {p.ptApplicable ? (
            p.ptSlabs.map((s, i) => (
              <Row
                key={i}
                label={`${
                  s.upTo === null ? `Above ${inr(p.ptSlabs[i - 1]?.upTo ?? 0)}` : `Up to ${inr(s.upTo)}`
                }${s.note ? `\n${s.note}` : ''}`}
                value={inr(s.amount)}
              />
            ))
          ) : (
            <Muted>No Professional Tax is levied in {p.state}.</Muted>
          )}
        </Card>
        <Card style={{ gap: 6 }}>
          <Body bold>Labour Welfare Fund</Body>
          <Muted>
            {p.lwf.frequency === 'Not applicable'
              ? `No LWF in ${p.state}.`
              : `Employee ${inr(p.lwf.employee)} · Employer ${inr(p.lwf.employer)} · ${p.lwf.frequency}, deducted in ${p.lwf.months.map((m) => MONTHS_SHORT[m]).join(', ')}`}
          </Muted>
          <Body bold>Minimum wage pre-check</Body>
          <Muted>
            Payroll raises a warning when an employee&apos;s earned gross for a full month falls below{' '}
            {inr(p.minimumWage)}.
          </Muted>
          <Body bold>Central levies</Body>
          <Muted>
            PF, ESI and TDS are central — configured once under Statutory Configuration and applied in every state.
          </Muted>
        </Card>
      </Panel>
    </>
  );
}

/** Master Data → State policies (web StatePolicyTab). */
export default function StatePoliciesScreen() {
  return (
    <MastersGate section="states" title="State policies">
      <Page>
        <Header title="State policies — PT, LWF, minimum wage" />
        <StatePolicy />
      </Page>
    </MastersGate>
  );
}
