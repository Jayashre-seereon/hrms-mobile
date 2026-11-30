import { useState } from 'react';
import { Alert, View } from 'react-native';
import { errorMessage } from '@/lib/api';
import { exportCsv, exportPdf } from '@/lib/export';
import { useSession } from '@/store/session';
import { companyBranding } from './brand';
import { Button } from './components';

/**
 * "Export CSV" / "Export PDF" buttons.
 * `getData` (may be async) → { name, title, subtitle?, summary?, columns, rows }.
 */
export function ExportBar({ getData, formats = ['csv', 'pdf'], disabled }) {
  const company = useSession((s) => companyBranding(s.me).name ?? s.scopeCompanyName);
  const [busy, setBusy] = useState('');
  const run = async (format) => {
    setBusy(format);
    try {
      const data = await getData();
      if (!data.rows.length) Alert.alert('Export', 'There is nothing to export.');
      else if (format === 'csv') await exportCsv(data.name, data.columns, data.rows);
      else await exportPdf({ company, ...data });
    } catch (e) {
      Alert.alert('Export', errorMessage(e, 'Could not export.'));
    } finally {
      setBusy('');
    }
  };
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {formats.map((f) => (
        <View key={f} style={{ flex: 1 }}>
          <Button
            title={`Export ${f.toUpperCase()}`}
            variant="outline"
            onPress={() => run(f)}
            loading={busy === f}
            disabled={disabled || !!busy}
          />
        </View>
      ))}
    </View>
  );
}
