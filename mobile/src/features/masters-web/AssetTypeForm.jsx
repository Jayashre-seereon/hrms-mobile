/** Web AssetMasterTab → "Add asset type" / "Edit …" dialog. */
import { useState } from 'react';
import { Alert } from 'react-native';
import { errorMessage } from '@/lib/api';
import { ErrorText, Field, Muted } from '@/ui/components';
import { Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useAssets } from '@/web/features/assets/data/asset-data';
import { saveAssetType } from './asset-types';
import { NumberField, optionsOf, SwitchRow } from './parts';

const blank = () => ({
  code: '',
  name: '',
  kind: 'Hardware',
  description: '',
  requiresSerial: true,
  usefulLifeYears: 3,
  depreciationPct: 33.33,
  custodianDept: 'IT & Systems',
  checklist: [],
  accessories: [],
  defaultReturnDays: 0,
  active: true,
});

export function AssetTypeForm({ existing, all, kinds, onClose, onSaved }) {
  const assets = useAssets();
  const [f, setF] = useState(() => (existing ? { ...existing } : blank()));
  const [checklist, setChecklist] = useState(() => f.checklist.join('\n'));
  const [accessories, setAccessories] = useState(() => f.accessories.join(', '));
  const [saving, setSaving] = useState(false);
  const set = (patch) => setF((v) => ({ ...v, ...patch }));
  // Keep the current category selectable even if it is not in the dropdown list.
  const kindOptions = f.kind && !kinds.includes(f.kind) ? [f.kind, ...kinds] : kinds;
  const clash = all.find(
    (r) =>
      r.id !== existing?.id &&
      (r.code.toLowerCase() === f.code.trim().toLowerCase() || r.name.toLowerCase() === f.name.trim().toLowerCase()),
  );
  // Assets reference their type by name — renaming a type in use would orphan them.
  const renameBlocked =
    !!existing &&
    existing.name !== f.name.trim() &&
    (assets.some((a) => a.type === existing.name) || (existing.inRegister ?? 0) > 0);
  const valid =
    f.code.trim() &&
    f.name.trim() &&
    !clash &&
    !renameBlocked &&
    f.usefulLifeYears >= 1 &&
    f.depreciationPct >= 0 &&
    f.depreciationPct <= 100;

  const save = async () => {
    setSaving(true);
    try {
      await saveAssetType(existing, {
        ...f,
        code: f.code.trim(),
        name: f.name.trim(),
        checklist: checklist
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        accessories: accessories
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      onSaved();
      Alert.alert('Asset Master', existing ? 'Asset type updated' : 'Asset type added');
    } catch (e) {
      setSaving(false);
      Alert.alert('Asset Master', errorMessage(e, 'Unable to save the asset type.'));
    }
  };

  return (
    <Sheet
      visible
      title={existing ? `Edit ${existing.name}` : 'Add asset type'}
      hint="Rules here drive the Asset Lifecycle screens — the register, issue form and return check."
      action={existing ? 'Save' : 'Add type'}
      disabled={!valid || saving}
      onAction={save}
      onClose={onClose}>
      <Field
        label="Code *"
        value={f.code}
        onChangeText={(v) => set({ code: v.toUpperCase() })}
        autoCapitalize="characters"
        placeholder="LT"
      />
      <Field label="Type name *" value={f.name} onChangeText={(name) => set({ name })} placeholder="Laptop" />
      <Select label="Category" value={f.kind} options={optionsOf(kindOptions)} onChange={(kind) => set({ kind })} />
      <Field label="Description" value={f.description} onChangeText={(description) => set({ description })} />
      <NumberField
        label="Useful life (years)"
        value={f.usefulLifeYears}
        onChange={(n) => {
          const years = n || 1;
          set({ usefulLifeYears: years, depreciationPct: Math.round((100 / years) * 100) / 100 });
        }}
      />
      <NumberField
        label="Depreciation % p.a."
        value={f.depreciationPct}
        onChange={(depreciationPct) => set({ depreciationPct })}
      />
      <Field
        label="Custodian department"
        value={f.custodianDept}
        onChangeText={(custodianDept) => set({ custodianDept })}
      />
      <NumberField
        label="Default return period (days, 0 = until separation)"
        value={f.defaultReturnDays}
        onChange={(defaultReturnDays) => set({ defaultReturnDays })}
      />
      <SwitchRow
        label="Serial / IMEI / registration number is mandatory and verified at issue and return"
        value={f.requiresSerial}
        onChange={(requiresSerial) => set({ requiresSerial })}
      />
      <SwitchRow
        label="Active (available in the register and requests)"
        value={f.active}
        onChange={(active) => set({ active })}
      />
      <Field label="Condition checklist — one item per line" value={checklist} onChangeText={setChecklist} multiline />
      <Muted style={{ fontSize: 12 }}>Checked at issue and again at return</Muted>
      <Field label="Default accessories — comma separated" value={accessories} onChangeText={setAccessories} multiline />
      <ErrorText>
        {clash
          ? `Code or name already used by ${clash.name} (${clash.code}).`
          : renameBlocked
            ? `Assets are registered under "${existing?.name}" — deactivate it and add a new type instead of renaming.`
            : ''}
      </ErrorText>
    </Sheet>
  );
}
