import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { MASTER_IMPORTS } from '@/api/admin/master-imports';
import { getMaster, pluralOf } from '@/features/masters/registry';
import { useMasterActions } from '@/features/masters-web/access';
import { errorMessage } from '@/lib/api';
import { useScope } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { EXCEL_MIMES, readXlsxRows, saveXlsx, XLSX_MIME } from '@/lib/files';
import { Button, Card, ErrorText, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const MAX_MB = 5;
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
/** The outcome of an upload: what was created, then what went wrong. */
function Result({ title, lines = [], errors = [] }) {
  const c = useColors();
  return (
    <Card style={{ borderColor: errors.length ? c.danger : c.success }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons
          name={errors.length ? 'alert-circle-outline' : 'checkmark-circle-outline'}
          size={20}
          color={errors.length ? c.danger : c.success}
        />
        <Text style={{ color: c.text, fontWeight: '700', flex: 1 }}>{title}</Text>
      </View>
      {lines.map((x, i) => (
        <Muted key={i} style={{ fontSize: 12.5 }}>
          {x}
        </Muted>
      ))}
      {errors.map((e, i) => (
        <ErrorText key={i}>{e}</ErrorText>
      ))}
    </Card>
  );
}
/** The checked rows of the file, before anything is sent (web preview table). */
function Preview({ cfg, rows, uploading, onUpload, onCancel }) {
  const c = useColors();
  const bad = rows.filter((r) => r.errors.length);
  const good = rows.length - bad.length;
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
        <Badge label={`${rows.length} rows`} tone="muted" />
        <Badge label={`${good} valid`} tone="success" />
        {bad.length ? <Badge label={`${bad.length} with errors`} tone="danger" /> : null}
        {cfg.summary ? <Muted style={{ fontSize: 12.5 }}>→ {cfg.summary(rows)}</Muted> : null}
      </View>
      {rows.map((r) => (
        <View
          key={r.rowNo}
          style={{ flexDirection: 'row', gap: 10, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
          <Muted style={{ fontSize: 12, width: 28 }}>{r.rowNo}</Muted>
          <View style={{ flex: 1, gap: 2 }}>
            {cfg.lines(r).map((line, i) => (
              <Text key={i} style={{ color: i ? c.muted : c.text, fontSize: i ? 12.5 : 14, fontWeight: i ? '400' : '600' }}>
                {line}
              </Text>
            ))}
            <ErrorText>{r.errors.join('; ')}</ErrorText>
          </View>
          <Ionicons
            name={r.errors.length ? 'warning-outline' : 'checkmark-circle-outline'}
            size={18}
            color={r.errors.length ? c.danger : c.success}
          />
        </View>
      ))}
      {bad.length ? <ErrorText>{cfg.fixText(bad.length)}</ErrorText> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}>
        <Button size="sm" title="Cancel" variant="outline" onPress={onCancel} disabled={uploading} />
        <Button
          size="sm"
          icon="cloud-upload-outline"
          title={cfg.uploadLabel(good)}
          onPress={onUpload}
          loading={uploading}
          disabled={!good || !!bad.length}
        />
      </View>
    </Card>
  );
}
/**
 * Excel import of a master: /admin/masters/import?key=… Departments and designations are sent as soon as the file is
 * chosen; leave types and holiday calendars are checked and shown first (as on the web).
 */
export default function MasterImportScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { key } = useLocalSearchParams();
  const { needsCompany } = useScope();
  const cfg = MASTER_IMPORTS[String(key)];
  const master = getMaster(String(key));
  const actions = useMasterActions(master);
  const [checked, setChecked] = useState(null); // { asset, rows }
  const refresh = () => {
    (cfg.refresh ?? [['admin', 'master', String(key)], ['admin', 'master-options']]).forEach((queryKey) =>
      qc.invalidateQueries({ queryKey }),
    );
  };
  const choose = useMutation({
    mutationFn: async () => {
      const res = await DocumentPicker.getDocumentAsync({
        type: cfg.check ? EXCEL_MIMES : XLSX_MIME,
        copyToCacheDirectory: true,
      });
      const asset = res.canceled ? null : res.assets?.[0];
      if (!asset) return null;
      if (!cfg.check) {
        if (!/\.xlsx$/i.test(asset.name)) throw new Error('Please choose an .xlsx file.');
        return cfg.run(await readXlsxRows(asset));
      }
      if (!/\.(xlsx|xls)$/i.test(asset.name)) throw new Error('Only Excel files (.xlsx or .xls) can be uploaded');
      if (asset.size > MAX_MB * 1024 * 1024) throw new Error(`File is larger than ${MAX_MB} MB`);
      upload.reset();
      setChecked({ asset, rows: await cfg.check(asset) });
      return null;
    },
    onSettled: () => {
      if (!cfg.check) refresh();
    },
  });
  const upload = useMutation({
    mutationFn: ({ asset, rows }) => cfg.upload(rows, asset),
    onSuccess: (r) => {
      if (!r.errors?.length) setChecked(null);
    },
    onSettled: refresh,
  });
  if (!cfg) return <Muted>Nothing to import here.</Muted>;
  // Web: the Bulk Upload button needs the master screen's "Bulk Upload" action.
  if (master && !actions.upload) {
    return (
      <Page>
        <Header title={cfg.title} />
        <Card>
          <Muted>Your role does not have permission to bulk upload {pluralOf(master)}.</Muted>
        </Card>
      </Page>
    );
  }
  const template = () =>
    saveXlsx([cfg.headers, ...(cfg.examples ?? [])], cfg.sheet, cfg.file).catch((e) =>
      Alert.alert('Template', errorMessage(e, 'Could not save the template.')),
    );
  const r = choose.data;
  const uploadError = upload.error ? errorMessage(upload.error, cfg.uploadError) : '';
  return (
    <Page>
      <Header title={cfg.title} />
      <CompanyScopeNotice />
      <Step
        number={1}
        icon="cloud-upload-outline"
        title="Upload Excel file"
        text={
          cfg.check
            ? `Choose the filled file (.xlsx or .xls · max ${MAX_MB} MB). You see every row before anything is sent.`
            : 'Choose the filled .xlsx file. Rows with a problem are listed below.'
        }>
        <View style={{ gap: 4 }}>
          {cfg.notes.map((n) => (
            <Muted key={n} style={{ fontSize: 12.5 }}>
              • {n}
            </Muted>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <Button
            size="sm"
            icon="cloud-upload-outline"
            title="Choose Excel file"
            onPress={() => choose.mutate()}
            loading={choose.isPending}
            disabled={needsCompany || upload.isPending}
          />
          {checked ? <Muted style={{ fontSize: 12.5 }}>{checked.asset.name}</Muted> : null}
        </View>
        <ErrorText>{choose.error ? errorMessage(choose.error, 'Unable to read this Excel file') : ''}</ErrorText>
      </Step>
      {checked ? (
        <Preview
          cfg={cfg}
          rows={checked.rows}
          uploading={upload.isPending}
          onUpload={() => upload.mutate(checked)}
          onCancel={() => {
            setChecked(null);
            upload.reset();
          }}
        />
      ) : null}
      {uploadError ? <Result title="Upload failed" errors={[uploadError]} /> : null}
      {upload.data ? (
        <>
          <Result {...upload.data} />
          {upload.data.errors?.length ? null : (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <Button size="sm" title="Close" variant="outline" onPress={() => router.back()} />
            </View>
          )}
        </>
      ) : null}
      {r ? (
        <Result
          title={`${r.created} of ${r.total} row(s) imported${r.errors.length ? ` · ${r.errors.length} problem(s)` : ''}`}
          errors={r.errors}
        />
      ) : null}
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
    </Page>
  );
}
