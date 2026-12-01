import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams } from 'expo-router';
import { Alert, Text, View } from 'react-native';
import { MASTER_IMPORTS } from '@/api/admin/master-imports';
import { errorMessage } from '@/lib/api';
import { useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { readXlsxRows, saveXlsx, XLSX_MIME } from '@/lib/files';
import { Button, Card, ErrorText, Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** One numbered step of the upload (web "Bulk Upload" popup). */
function Step({ number, icon, title, text, children }) {
  const c = useColors();
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.primarySoft,
          }}>
          <Ionicons name={icon} size={20} color={c.primary} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>
            {number}. {title}
          </Text>
          <Muted style={{ fontSize: 12.5 }}>{text}</Muted>
        </View>
      </View>
      {children}
    </Card>
  );
}
/** Excel import for departments / designations / leave types: /admin/masters/import?key=… */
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
      <Step
        number={1}
        icon="cloud-upload-outline"
        title="Upload Excel file"
        text="Choose the filled .xlsx file. Rows with a problem are listed below.">
        <View style={{ gap: 4 }}>
          {cfg.notes.map((n) => (
            <Muted key={n} style={{ fontSize: 12.5 }}>
              • {n}
            </Muted>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Button
            size="sm"
            icon="cloud-upload-outline"
            title="Choose .xlsx file"
            onPress={() => run.mutate()}
            loading={run.isPending}
            disabled={needsCompany}
          />
        </View>
        <ErrorText>{run.error ? errorMessage(run.error, 'Could not import the file.') : ''}</ErrorText>
      </Step>
      <Step
        number={2}
        icon="document-text-outline"
        title="Need the format? Export template"
        text="Download an Excel file with all the headers ready — just fill in your data.">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {cfg.headers.map((h) => (
            <View
              key={h}
              style={{ backgroundColor: c.mutedBg, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 }}>
              <Text style={{ color: c.muted, fontSize: 12 }}>{h}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <Button size="sm" icon="download-outline" title="Export Template" variant="outline" onPress={template} />
        </View>
      </Step>
      {r ? (
        <Card style={{ borderColor: r.errors.length ? c.danger : c.success }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons
              name={r.errors.length ? 'alert-circle-outline' : 'checkmark-circle-outline'}
              size={20}
              color={r.errors.length ? c.danger : c.success}
            />
            <Text style={{ color: c.text, fontWeight: '700', flex: 1 }}>
              {r.created} of {r.total} row(s) imported
              {r.errors.length ? ` · ${r.errors.length} problem(s)` : ''}
            </Text>
          </View>
          {r.errors.map((e, i) => (
            <ErrorText key={i}>{e}</ErrorText>
          ))}
        </Card>
      ) : null}
    </Page>
  );
}
