/** Web Doc Master → "Design style" dialog. */
import { Alert } from 'react-native';
import { Field } from '@/ui/components';
import { Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { isValidHex } from '@/web/features/administration/data/appearance';
import { saveStyle } from '@/web/features/organization/data/doc-master';
import { ColorField } from './ColorField';
import { NumberField, SwitchRow } from './parts';

const CHOICES = [
  ['headerStyle', 'Header style', ['Logo left', 'Logo centre', 'Letterhead band', 'Minimal']],
  ['footerStyle', 'Footer style', ['Address + CIN', 'Page number only', 'Confidentiality note', 'None']],
  ['watermark', 'Watermark', ['', 'CONFIDENTIAL', 'DRAFT', 'SEEREON', 'ORIGINAL']],
  ['font', 'Font', ['Calibri', 'Inter', 'Georgia', 'Times New Roman']],
];

/** `style` = the style being edited (null = closed). */
export function DesignStyleDialog({ style, onChange, onClose }) {
  if (!style) return null;
  const set = (patch) => onChange({ ...style, ...patch });
  return (
    <Sheet
      visible
      title="Design style"
      hint="Applied to every template that uses it."
      action="Save"
      disabled={!style.name.trim() || !isValidHex(String(style.accent ?? ''))}
      onClose={onClose}
      onAction={() => {
        saveStyle(style);
        onClose();
        Alert.alert('Doc Master', 'Style saved');
      }}>
      <Field label="Name" value={style.name} onChangeText={(name) => set({ name })} />
      {CHOICES.map(([key, label, list]) => (
        <Select
          key={key}
          label={label}
          value={String(style[key]) || 'none'}
          options={list.map((o) => ({ value: o || 'none', label: o || 'None' }))}
          onChange={(v) => set({ [key]: v === 'none' ? '' : v })}
        />
      ))}
      <ColorField label="Accent colour" value={style.accent} onChange={(accent) => set({ accent })} />
      <NumberField label="Font size (pt)" value={style.fontSize} onChange={(fontSize) => set({ fontSize })} />
      <SwitchRow
        label="Signature block"
        value={style.showSignatureBlock}
        onChange={(showSignatureBlock) => set({ showSignatureBlock })}
      />
    </Sheet>
  );
}
