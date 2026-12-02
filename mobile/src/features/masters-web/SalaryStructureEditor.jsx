/** Web SalaryConfigTab → "Salary structure — {grade}" dialog. */
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, Card, ErrorText, Field } from '@/ui/components';
import { Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { saveStructure, WAGE_TYPES } from '@/web/features/payroll/data/salary-engine';
import { NumberField, optionsOf, SwitchRow } from './parts';

const SECTIONS = ['Inclusion', 'Exclusion'];
const BASES = ['% of CTC', '% of Basic', 'Fixed monthly', 'Balancing'];

let rowKey = 0;
/** Rows carry a local key so removing one does not move the typed text of the others. */
const keyed = (component) => ({ ...component, _k: (rowKey += 1) });

/**
 * `from` = grade the structure was opened from (null = new): saving under another existing grade is refused.
 */
export function SalaryStructureEditor({ structure, from, structures, onClose, onSaved }) {
  const c = useColors();
  const [draft, setDraft] = useState(() => ({ ...structure, components: structure.components.map(keyed) }));
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setComp = (k, patch) =>
    setDraft((d) => ({ ...d, components: d.components.map((x) => (x._k === k ? { ...x, ...patch } : x)) }));
  const gradeClash = draft.grade.trim() !== from && structures.some((x) => x.grade === draft.grade.trim());
  const invalid =
    !draft.grade.trim() ||
    !draft.name.trim() ||
    gradeClash ||
    draft.components.some((x) => x.value < 0 || !x.label.trim());

  const save = () => {
    const row = {
      ...draft,
      grade: draft.grade.trim(),
      components: draft.components.map((x) => {
        const component = { ...x };
        delete component._k;
        return component;
      }),
    };
    saveStructure(row);
    onSaved(row.grade);
  };

  return (
    <Sheet
      visible
      title={`Salary structure — ${draft.grade}`}
      hint="Inclusions must leave room for the balancing component; exclusions are employer-side."
      action="Save"
      disabled={invalid}
      onAction={save}
      onClose={onClose}>
      <Field
        label="Grade code"
        value={draft.grade}
        onChangeText={(v) => set({ grade: v.toUpperCase() })}
        autoCapitalize="characters"
      />
      <Field label="Name" value={draft.name} onChangeText={(name) => set({ name })} />
      <Select
        label="Wage type"
        value={draft.wageType}
        options={optionsOf(WAGE_TYPES)}
        onChange={(wageType) => set({ wageType })}
      />
      {draft.components.map((x) => (
        <Card key={x._k} style={{ gap: 10 }}>
          <Select
            label="Section"
            value={x.section}
            options={optionsOf(SECTIONS)}
            onChange={(section) => setComp(x._k, { section })}
          />
          <Field label="Component" value={x.label} onChangeText={(label) => setComp(x._k, { label })} />
          <Select
            label="Basis"
            value={x.basis}
            options={optionsOf(BASES)}
            onChange={(basis) => setComp(x._k, { basis })}
          />
          <NumberField
            label="Value"
            value={x.value}
            editable={x.basis !== 'Balancing'}
            onChange={(value) => setComp(x._k, { value })}
          />
          <NumberField
            label="Cap"
            placeholder="cap"
            value={x.cap}
            onChange={(cap) => setComp(x._k, { cap: cap || undefined })}
          />
          <SwitchRow label="Tax" value={x.taxable} onChange={(taxable) => setComp(x._k, { taxable })} />
          <SwitchRow
            label="Slip"
            value={x.showOnPayslip}
            onChange={(showOnPayslip) => setComp(x._k, { showOnPayslip })}
          />
          <Pressable
            onPress={() => set({ components: draft.components.filter((o) => o._k !== x._k) })}
            accessibilityRole="button"
            style={{ alignSelf: 'flex-end' }}>
            <Text style={{ color: c.danger, fontWeight: '700' }}>Remove component</Text>
          </Pressable>
        </Card>
      ))}
      <View>
        <Button
          title="+ Component"
          variant="outline"
          onPress={() =>
            set({
              components: [
                ...draft.components,
                keyed({
                  code: `C${draft.components.length + 1}`,
                  label: 'New component',
                  section: 'Inclusion',
                  basis: 'Fixed monthly',
                  value: 0,
                  taxable: true,
                  showOnPayslip: true,
                }),
              ],
            })
          }
        />
      </View>
      <Field label="Notes" value={draft.notes} onChangeText={(notes) => set({ notes })} />
      <ErrorText>{gradeClash ? `Grade ${draft.grade} already has a structure — choose another code.` : ''}</ErrorText>
    </Sheet>
  );
}
