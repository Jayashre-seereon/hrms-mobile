/** Web PenaltyConfigTab → "Penalty Configuration" and "Overtime Rewards". */
import { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Field } from '@/ui/components';
import { Badge, ItemCard, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { overtimeRuleStore, penaltyRuleStore } from '@/web/features/attendance/data/attendance-data';
import { OFFICES } from '@/web/features/employees/data/hr-data';
import { masterScreen, useScreenGate } from './access';
import { optionsOf, Panel, RecordSheet, SwitchRow } from './parts';

const TRIGGERS = ['Short Hours', 'Late Arrival', 'Half Day', 'Absent', 'Early Exit'];
const DEDUCTIONS = ['Fixed Amount', '% of Daily Wage', 'Leave Deduction'];
const REWARDS = ['Multiplier of Hourly Rate', 'Fixed Amount / hr', 'Comp Off'];

/** Web PenaltyConfigTab: new rules = Create; Save Policy and the Active switches = Edit (disabled, not hidden). */
export const usePenaltyGate = () => useScreenGate(masterScreen('penalty-overtime-rules'));
const nextSerial = (ids) => ids.reduce((m, id) => Math.max(m, Number(id.replace(/\D/g, '')) || 0), 0) + 1;
const activeBadge = (active) => <Badge label={active ? 'Active' : 'Inactive'} tone={active ? 'success' : 'muted'} />;
const setActive = (store, id, active) => store.set((p) => p.map((x) => (x.id === id ? { ...x, active } : x)));

function NewPenaltyRule({ onClose }) {
  const [pf, setPf] = useState({});
  const set = (patch) => setPf((p) => ({ ...p, ...patch }));
  const create = () => {
    penaltyRuleStore.set((prev) => [
      {
        id: `PEN-${String(nextSerial(prev.map((x) => x.id))).padStart(2, '0')}`,
        name: (pf.name ?? '').trim(),
        trigger: pf.trigger ?? 'Short Hours',
        threshold: pf.threshold ?? '',
        deductionType: pf.deductionType ?? 'Fixed Amount',
        deductionValue: pf.deductionValue ?? '',
        graceCount: Math.max(0, Number(pf.graceCount ?? 0) || 0),
        appliesTo: pf.appliesTo ?? 'All offices',
        active: true,
      },
      ...prev,
    ]);
    onClose();
    Alert.alert('Penalty rules', 'Penalty rule created');
  };
  return (
    <Sheet
      visible
      title="New penalty rule"
      hint="Configure the trigger and the deduction that follows."
      action="Create Rule"
      disabled={
        !pf.name?.trim() ||
        !pf.trigger ||
        !pf.deductionType ||
        !pf.threshold?.trim() ||
        !pf.deductionValue?.trim() ||
        Number(pf.graceCount ?? 0) < 0
      }
      onAction={create}
      onClose={onClose}>
      <Field
        label="Rule name"
        value={pf.name ?? ''}
        onChangeText={(name) => set({ name })}
        placeholder="Short work hours deduction"
      />
      <Select
        label="Trigger"
        value={pf.trigger}
        options={optionsOf(TRIGGERS)}
        onChange={(trigger) => set({ trigger })}
        placeholder="Select trigger"
      />
      <Field
        label="Threshold"
        value={pf.threshold ?? ''}
        onChangeText={(threshold) => set({ threshold })}
        placeholder="< 7.5 hrs / day"
      />
      <Select
        label="Deduction type"
        value={pf.deductionType}
        options={optionsOf(DEDUCTIONS)}
        onChange={(deductionType) => set({ deductionType })}
        placeholder="Select type"
      />
      <Field
        label="Deduction value"
        value={pf.deductionValue ?? ''}
        onChangeText={(deductionValue) => set({ deductionValue })}
        placeholder="25% or ₹ 250"
      />
      <Field
        label="Grace count / month"
        value={pf.graceCount ?? ''}
        onChangeText={(graceCount) => set({ graceCount })}
        keyboardType="number-pad"
        placeholder="2"
      />
      <Select
        label="Applies to"
        value={pf.appliesTo}
        options={optionsOf(['All offices', ...OFFICES])}
        onChange={(appliesTo) => set({ appliesTo })}
        placeholder="All offices"
      />
    </Sheet>
  );
}

function NewOvertimeRule({ onClose }) {
  const [of, setOf] = useState({});
  const set = (patch) => setOf((p) => ({ ...p, ...patch }));
  const create = () => {
    overtimeRuleStore.set((prev) => [
      {
        id: `OTR-${String(nextSerial(prev.map((x) => x.id))).padStart(2, '0')}`,
        name: (of.name ?? '').trim(),
        appliesAfter: of.appliesAfter ?? '',
        rewardType: of.rewardType ?? 'Multiplier of Hourly Rate',
        rewardValue: of.rewardValue ?? '',
        requiresApproval: of.requiresApproval !== 'no',
        monthlyCap: of.monthlyCap ?? 'No cap',
        active: true,
      },
      ...prev,
    ]);
    onClose();
    Alert.alert('Overtime rules', 'Overtime rule created');
  };
  return (
    <Sheet
      visible
      title="New overtime rule"
      hint="Define when overtime kicks in and how it is rewarded."
      action="Create Rule"
      disabled={!of.name?.trim() || !of.rewardType || !of.appliesAfter?.trim() || !of.rewardValue?.trim()}
      onAction={create}
      onClose={onClose}>
      <Field label="Rule name" value={of.name ?? ''} onChangeText={(name) => set({ name })} placeholder="Weekday overtime" />
      <Field
        label="Applies after"
        value={of.appliesAfter ?? ''}
        onChangeText={(appliesAfter) => set({ appliesAfter })}
        placeholder="> 8.5 hrs / day"
      />
      <Select
        label="Reward type"
        value={of.rewardType}
        options={optionsOf(REWARDS)}
        onChange={(rewardType) => set({ rewardType })}
        placeholder="Select type"
      />
      <Field
        label="Reward value"
        value={of.rewardValue ?? ''}
        onChangeText={(rewardValue) => set({ rewardValue })}
        placeholder="1.5× or ₹ 180"
      />
      <Field
        label="Monthly cap"
        value={of.monthlyCap ?? ''}
        onChangeText={(monthlyCap) => set({ monthlyCap })}
        placeholder="30 hrs"
      />
      <Select
        label="Requires manager approval"
        value={of.requiresApproval ?? 'yes'}
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
        onChange={(requiresApproval) => set({ requiresApproval })}
      />
    </Sheet>
  );
}

export function PenaltyRules() {
  const gate = usePenaltyGate();
  const rules = penaltyRuleStore.use();
  const [adding, setAdding] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const detail = rules.find((r) => r.id === detailId);
  return (
    <>
      <Panel title="Penalty Configuration" subtitle="Deductions applied when work hours or timings are not met.">
        {gate.can('Create') ? <Button title="New Penalty Rule" onPress={() => setAdding(true)} /> : null}
      </Panel>
      {rules.map((r) => (
        <ItemCard
          key={r.id}
          title={r.name}
          badge={<Badge label={r.trigger} tone="muted" />}
          lines={[
            r.id,
            `Threshold: ${r.threshold}`,
            `Deduction: ${r.deductionValue} · ${r.deductionType}`,
            `Grace: ${r.graceCount} · Applies to: ${r.appliesTo}`,
          ]}
          onPress={() => setDetailId(r.id)}>
          <SwitchRow
            label="Active"
            value={r.active}
            disabled={!gate.can('Edit')}
            onChange={(v) => setActive(penaltyRuleStore, r.id, v)}
          />
        </ItemCard>
      ))}
      {adding ? <NewPenaltyRule onClose={() => setAdding(false)} /> : null}
      {detail ? (
        <RecordSheet
          visible
          title={detail.name}
          subtitle={`${detail.id} · ${detail.trigger}`}
          badges={
            <>
              <Badge label={detail.trigger} tone="muted" />
              {activeBadge(detail.active)}
            </>
          }
          onClose={() => setDetailId(null)}
          sections={[
            {
              title: 'Rule',
              items: [
                ['Rule ID', detail.id],
                ['Rule', detail.name],
                ['Trigger', detail.trigger],
                ['Threshold', detail.threshold],
                ['Applies to', detail.appliesTo],
                ['Active', detail.active],
              ],
            },
            {
              title: 'Penalty',
              items: [
                ['Deduction type', detail.deductionType],
                ['Deduction', detail.deductionValue],
                ['Grace count', detail.graceCount],
              ],
            },
          ]}
        />
      ) : null}
    </>
  );
}

export function OvertimeRules() {
  const gate = usePenaltyGate();
  const rules = overtimeRuleStore.use();
  const [adding, setAdding] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const detail = rules.find((r) => r.id === detailId);
  return (
    <>
      <Panel title="Overtime Rewards" subtitle="How extra hours are compensated back to employees.">
        {gate.can('Create') ? <Button title="New Overtime Rule" onPress={() => setAdding(true)} /> : null}
      </Panel>
      {rules.map((r) => (
        <ItemCard
          key={r.id}
          title={r.name}
          badge={<Badge label={r.requiresApproval ? 'Required' : 'Automatic'} tone="muted" />}
          lines={[
            r.id,
            `Applies after: ${r.appliesAfter}`,
            `Reward: ${r.rewardValue} · ${r.rewardType}`,
            `Approval: ${r.requiresApproval ? 'Required' : 'Automatic'} · Monthly cap: ${r.monthlyCap}`,
          ]}
          onPress={() => setDetailId(r.id)}>
          <SwitchRow
            label="Active"
            value={r.active}
            disabled={!gate.can('Edit')}
            onChange={(v) => setActive(overtimeRuleStore, r.id, v)}
          />
        </ItemCard>
      ))}
      {adding ? <NewOvertimeRule onClose={() => setAdding(false)} /> : null}
      {detail ? (
        <RecordSheet
          visible
          title={detail.name}
          subtitle={`${detail.id} · applies after ${detail.appliesAfter}`}
          badges={
            <>
              <Badge label={detail.rewardType} tone="muted" />
              {activeBadge(detail.active)}
            </>
          }
          onClose={() => setDetailId(null)}
          sections={[
            {
              items: [
                ['Rule ID', detail.id],
                ['Rule', detail.name],
                ['Applies after', detail.appliesAfter],
                ['Reward type', detail.rewardType],
                ['Reward', detail.rewardValue],
                ['Approval', detail.requiresApproval ? 'Manager approval required' : 'Automatic'],
                ['Monthly cap', detail.monthlyCap],
                ['Active', detail.active],
              ],
            },
          ]}
        />
      ) : null}
    </>
  );
}
