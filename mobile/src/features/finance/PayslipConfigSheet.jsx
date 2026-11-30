import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { Field } from '@/ui/components';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { payslipConfigStore } from './payslips';
import { Strong } from './parts';

/** Branding and the fields printed on every generated payslip. Mounted only while open, so it starts from the saved copy. */
export function PayslipConfigSheet({ onClose }) {
  const c = useColors();
  const config = payslipConfigStore.use();
  const [draft, setDraft] = useState(config);
  const set = (key) => (v) => setDraft((d) => ({ ...d, [key]: v }));
  return (
    <Sheet
      visible
      title="Payslip Configuration"
      hint="Branding and the fields printed on every generated payslip."
      action="Save"
      onClose={onClose}
      onAction={() => {
        payslipConfigStore.set(draft);
        onClose();
        Alert.alert('Payslips', 'Payslip configuration saved');
      }}>
      <Field label="Title" value={draft.title} onChangeText={set('title')} />
      <Field label="Brand name" value={draft.brandName} onChangeText={set('brandName')} />
      <Field label="Logo file" value={draft.brandLogo} onChangeText={set('brandLogo')} autoCapitalize="none" />
      <Strong>Printed fields</Strong>
      {draft.fields.map((f) => (
        <View
          key={f.key}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderWidth: 1,
            borderColor: c.border,
            borderRadius: 10,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}>
          <Strong style={{ fontWeight: '400' }}>{f.label}</Strong>
          <Switch
            value={f.enabled}
            accessibilityLabel={f.label}
            onValueChange={(v) =>
              setDraft((d) => ({ ...d, fields: d.fields.map((x) => (x.key === f.key ? { ...x, enabled: v } : x)) }))
            }
          />
        </View>
      ))}
    </Sheet>
  );
}
