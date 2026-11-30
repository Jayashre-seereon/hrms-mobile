import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { Alert, Text } from 'react-native';
import { MASTER_IMPORTS } from '@/api/admin/master-imports';
import { errorMessage } from '@/lib/api';
import { useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { readXlsxRows, saveXlsx, XLSX_MIME } from '@/lib/files';
import { Button, Card, ErrorText, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** Excel import for departments / designations: /admin/masters/import?key=… */
export default function MasterImportScreen() {
  const c = useColors();
  const qc = useQueryClient();
  const { key } = useLocalSearchParams();
  const { needsCompany } = useScope();
  const cfg = MASTER_IMPORTS[String(key)];
  const run = useMutation({
    mutationFn: async () => {
      const res = await DocumentPicker.getDocumentAsync({ type: XLSX_MIME, copyToCacheDirectory: true });
      const asset = res.canceled ? null : res.assets?.[0];
      if (!asset) return null;
      if (!/\.xlsx$/i.test(asset.name)) throw new Error('Please choose an .xlsx file.');
      return cfg.run(await readXlsxRows(asset));
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'master', String(key)] });
      qc.invalidateQueries({ queryKey: ['admin', 'master-options'] });
    },
  });
  if (!cfg) return <Muted>Nothing to import here.</Muted>;
  const template = () =>
    saveXlsx([cfg.headers, ...(cfg.examples ?? [])], cfg.sheet, `${key}_template.xlsx`).catch((e) =>
      Alert.alert('Template', errorMessage(e, 'Could not save the template.')),
    );
  const r = run.data;
  return (
    <Page>
      <Header title={cfg.title} />
      <CompanyScopeNotice />
      <Card>
        <Muted>Columns: {cfg.headers.join(', ')}</Muted>
        {cfg.notes.map((n) => (
          <Muted key={n}>• {n}</Muted>
        ))}
        <Button title="Download template" variant="outline" onPress={template} />
        <Button
          title="Choose Excel file and import"
          onPress={() => run.mutate()}
          loading={run.isPending}
          disabled={needsCompany}
        />
        <ErrorText>{run.error ? errorMessage(run.error, 'Could not import the file.') : ''}</ErrorText>
      </Card>
      {r ? (
        <Card>
          <Text style={{ color: c.text, fontWeight: '700' }}>
            {r.created} of {r.total} row(s) imported
          </Text>
          {r.errors.map((e, i) => (
            <ErrorText key={i}>{e}</ErrorText>
          ))}
        </Card>
      ) : null}
    </Page>
  );
}
