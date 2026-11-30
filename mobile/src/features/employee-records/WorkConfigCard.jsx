/** Web WorkConfigCard: attendance pattern, workday override and statutory profile of one employee. */
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import {
  BRANCH_WORKDAY_DEFAULT,
  saveWorkConfig,
  usePatterns,
  useWorkConfigs,
  workConfigOf,
} from '@/web/features/attendance/data/attendance-pattern';
import { can, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useInsurancePlans } from '@/web/features/organization/data/hr-masters';
import {
  saveStatutoryProfile,
  statutoryProfileOf,
  useStatutoryProfiles,
} from '@/web/features/payroll/data/contributions-data';
import { computePayslipFor } from '@/web/features/payroll/data/payroll-engine';
import { stateOfBranch } from '@/web/features/payroll/data/statutory-data';
import { inr } from '@/web/lib/store';
import { Heading, SwitchRow } from './parts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const ESI_OPTIONS = [
  { value: 'Auto', label: 'Auto (gross threshold)' },
  { value: 'Covered', label: 'Covered (period lock)' },
  { value: 'Not covered', label: 'Not covered' },
];
const PF_OPTIONS = [
  { value: 'Org default', label: 'Org default (Payroll Config)' },
  { value: 'Capped', label: 'Capped — 12% of ₹15,000' },
  { value: 'Full', label: 'Statutory 12% on full basic' },
];

/** Several choices at once, as the web's toggle buttons. */
function Toggles({ options, selected, onToggle }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {options.map((o) => {
        const on = selected.includes(o.value);
        return (
          <Text
            key={o.value}
            onPress={() => onToggle(o.value, on)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={{
              borderWidth: 1,
              borderRadius: 999,
              overflow: 'hidden',
              paddingHorizontal: 12,
              paddingVertical: 7,
              fontSize: 13,
              fontWeight: '600',
              borderColor: on ? c.primary : c.border,
              backgroundColor: on ? c.primary : c.card,
              color: on ? c.primaryText : c.text,
            }}>
            {o.label}
          </Text>
        );
      })}
    </View>
  );
}

export default function WorkConfigCard({ empId, branch }) {
  const c = useColors();
  const me = useCurrentUser();
  const insurancePlans = useInsurancePlans();
  const editable = can(me.role, 'employee.manage');
  useWorkConfigs();
  useStatutoryProfiles();
  const patterns = usePatterns();
  const cfg = workConfigOf(empId);
  const pattern = patterns.find((p) => p.id === cfg.patternId) ?? patterns[0];
  const sp = statutoryProfileOf(empId);
  const slip = computePayslipFor(empId, '2026-08');
  const [open, setOpen] = useState(false);
  const [patternId, setPatternId] = useState(cfg.patternId);
  const [override, setOverride] = useState(Boolean(cfg.workday));
  const [wd, setWd] = useState(cfg.workday ?? { ...BRANCH_WORKDAY_DEFAULT, note: '' });
  const [prof, setProf] = useState(sp);

  const configure = () => {
    setPatternId(cfg.patternId);
    setOverride(Boolean(cfg.workday));
    setWd(cfg.workday ?? { ...BRANCH_WORKDAY_DEFAULT, note: '' });
    setProf(sp);
    setOpen(true);
  };
  const save = () => {
    // The number fields hold text while typing; the web stores numbers.
    const workday = { ...wd, daysPerWeek: Number(wd.daysPerWeek), hoursPerDay: Number(wd.hoursPerDay) };
    saveWorkConfig({ empId, patternId, workday: override ? workday : null, updatedBy: me.name });
    saveStatutoryProfile(prof);
    setOpen(false);
    Alert.alert('Employment Configuration', 'Employment configuration saved — reflected in the next payroll check');
  };

  const items = [
    [
      'Attendance pattern',
      `${pattern.name} · ${pattern.workingDays} days, ${pattern.paidLeaveDays} paid, ${pattern.lopEnabled ? 'LOP applies' : 'no LOP'}`,
    ],
    [
      'Workday configuration',
      cfg.workday
        ? `${cfg.workday.daysPerWeek} days/week · ${cfg.workday.hoursPerDay} h/day · timesheet ${cfg.workday.timesheetRequired ? 'required' : 'not required'} · off ${cfg.workday.weekOffs.join(', ')}${cfg.workday.note ? ` · ${cfg.workday.note}` : ''}`
        : `Branch default · ${BRANCH_WORKDAY_DEFAULT.daysPerWeek} days/week · ${BRANCH_WORKDAY_DEFAULT.hoursPerDay} h/day · timesheet required`,
    ],
    ['Payroll state', `${stateOfBranch(branch)} (from branch ${branch})`],
    ['Tax regime', sp.regime],
    [
      'PF',
      `${sp.pfApplicable ? 'Member' : 'Exempt (Form 11)'}${sp.pfInternationalWorker ? ' · international worker' : ''}`,
    ],
    [
      'ESI',
      sp.esiOverride === 'Auto'
        ? `Auto by gross threshold${slip ? ` → ${slip.esi.applicable ? 'covered' : 'not covered'}` : ''}`
        : sp.esiOverride,
    ],
    [
      'Projected this month',
      slip
        ? `Earned ${inr(slip.earnedGross)} · deductions ${inr(slip.totalDeductions)} · net ${inr(slip.net)}${slip.lop.lopDays ? ` · ${slip.lop.lopDays} LOP` : ''}`
        : '—',
    ],
  ];

  return (
    <>
      <Heading>Employment Configuration</Heading>
      <Card style={{ gap: 0 }}>
        <View style={{ alignSelf: 'flex-start', paddingBottom: 6 }}>
          <Badge label={`updated ${cfg.updatedOn} · ${cfg.updatedBy}`} tone="muted" />
        </View>
        {items.map(([k, v]) => (
          <Row key={k} label={k} value={v} />
        ))}
        {editable ? (
          <View style={{ paddingTop: 12 }}>
            <Button title="Configure" variant="outline" onPress={configure} />
          </View>
        ) : null}
      </Card>

      <Sheet
        visible={open}
        title="Employment configuration"
        hint="Attendance pattern and per-employee workday override layered on the branch default; statutory profile used by payroll."
        action="Save"
        onAction={save}
        onClose={() => setOpen(false)}>
        <Select
          label="Attendance pattern (drives LOP)"
          value={patternId}
          onChange={setPatternId}
          options={patterns.map((p) => ({ value: p.id, label: p.name }))}
        />
        <Muted style={{ fontSize: 12 }}>{patterns.find((p) => p.id === patternId)?.description}</Muted>

        <SwitchRow label="Override branch workday" value={override} onChange={setOverride} />
        <Muted style={{ fontSize: 12 }}>
          Branch default: {BRANCH_WORKDAY_DEFAULT.daysPerWeek} days · {BRANCH_WORKDAY_DEFAULT.hoursPerDay} h ·
          timesheet required · off {BRANCH_WORKDAY_DEFAULT.weekOffs.join(', ')}
        </Muted>
        {override ? (
          <>
            <Field
              label="Days / week"
              value={String(wd.daysPerWeek)}
              onChangeText={(v) => setWd({ ...wd, daysPerWeek: v.replace(/[^\d]/g, '') })}
              keyboardType="number-pad"
            />
            <Field
              label="Hours / day"
              value={String(wd.hoursPerDay)}
              onChangeText={(v) => setWd({ ...wd, hoursPerDay: v.replace(/[^\d.]/g, '') })}
              keyboardType="decimal-pad"
            />
            <SwitchRow
              label="Timesheet required"
              value={wd.timesheetRequired}
              onChange={(v) => setWd({ ...wd, timesheetRequired: v })}
            />
            <Muted style={{ fontSize: 12 }}>Weekly offs</Muted>
            <Toggles
              options={DAYS.map((d) => ({ value: d, label: d }))}
              selected={wd.weekOffs}
              onToggle={(d, on) =>
                setWd({ ...wd, weekOffs: on ? wd.weekOffs.filter((x) => x !== d) : [...wd.weekOffs, d] })
              }
            />
            <Field
              label="Note"
              value={wd.note}
              onChangeText={(v) => setWd({ ...wd, note: v })}
              placeholder="e.g. Rotational shift roster, site posting"
            />
          </>
        ) : null}

        <Text style={{ color: c.text, fontWeight: '800', fontSize: 15 }}>Statutory profile</Text>
        <Field label="Tax regime" value="New Regime (s.115BAC) — organisation-wide" editable={false} />
        <Select
          label="ESI coverage"
          value={prof.esiOverride}
          onChange={(v) => setProf({ ...prof, esiOverride: v })}
          options={ESI_OPTIONS}
        />
        <SwitchRow
          label="PF member"
          value={prof.pfApplicable}
          onChange={(v) => setProf({ ...prof, pfApplicable: v })}
        />
        <Select
          label="PF basis (employee-specific · item 13)"
          value={prof.pfMode ?? 'Org default'}
          onChange={(v) => setProf({ ...prof, pfMode: v })}
          options={PF_OPTIONS}
        />
        <Muted style={{ fontSize: 12 }}>Insurance plans (Master Data)</Muted>
        {insurancePlans.some((p) => p.active) ? (
          <Toggles
            options={insurancePlans.filter((p) => p.active).map((p) => ({ value: p.id, label: p.name }))}
            selected={prof.insurancePlanIds ?? []}
            onToggle={(id, on) =>
              setProf({
                ...prof,
                insurancePlanIds: on
                  ? (prof.insurancePlanIds ?? []).filter((x) => x !== id)
                  : [...(prof.insurancePlanIds ?? []), id],
              })
            }
          />
        ) : null}
        <SwitchRow
          label="International worker (no ceiling)"
          value={prof.pfInternationalWorker}
          onChange={(v) => setProf({ ...prof, pfInternationalWorker: v })}
        />
        <SwitchRow
          label="Person with disability (ESI ₹25k)"
          value={prof.personWithDisability}
          onChange={(v) => setProf({ ...prof, personWithDisability: v })}
        />
        <SwitchRow
          label="PAN verified"
          value={prof.panVerified}
          onChange={(v) => setProf({ ...prof, panVerified: v })}
        />
      </Sheet>
    </>
  );
}
