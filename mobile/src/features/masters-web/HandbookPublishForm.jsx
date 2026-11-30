/** Web HandbookTab → current version and "Publish a new version". */
import * as DocumentPicker from 'expo-document-picker';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { Segments, Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { renderTemplate, useDocTemplates } from '@/web/features/organization/data/doc-master';
import { publishHandbook } from '@/web/features/organization/data/handbook-data';
import { Body, NumberField, Panel, SwitchRow } from './parts';

const DOC_MASTER = 'Doc Master template';
const UPLOAD = 'Uploaded file';
const FILE_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

/** `employees` = the active employees of the company, who are asked to acknowledge. */
export function HandbookPublishForm({ versions, employees }) {
  const me = useCurrentUser();
  const current = versions[0];
  // Templates saved in Doc Master show up here without a reload.
  const templates = useDocTemplates().filter((t) => t.docType === 'Employee Handbook' && t.active);
  const [source, setSource] = useState(DOC_MASTER);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? '');
  const [file, setFile] = useState(null);
  const nextVersion = current ? `${(parseFloat(current.version) + 0.1).toFixed(1)}` : '1.0';
  const [version, setVersion] = useState(nextVersion);
  // Re-propose the next number after a publish.
  const [seenVersion, setSeenVersion] = useState(current?.version);
  if (seenVersion !== current?.version) {
    setSeenVersion(current?.version);
    setVersion(nextVersion);
  }
  const versionTaken = versions.some((v) => v.version === version.trim());
  const [summary, setSummary] = useState('');
  const [notes, setNotes] = useState('');
  const [requireAck, setRequireAck] = useState(true);
  const [dueDays, setDueDays] = useState(14);

  const open = () => {
    const t = templates.find((x) => x.id === current.templateId) ?? templates[0];
    if (t) renderTemplate(t, { version: current.version, date: current.publishedOn, entity: 'the Company' });
    else Alert.alert('Employee Handbook', `Opening ${current.fileName}`);
  };
  const pick = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: FILE_TYPES, copyToCacheDirectory: true });
      const asset = res.canceled ? null : res.assets?.[0];
      if (!asset) return;
      if (!/\.(pdf|docx)$/i.test(asset.name)) return Alert.alert('Employee Handbook', 'Choose a PDF or DOCX file.');
      setFile(asset);
    } catch (e) {
      Alert.alert('Employee Handbook', errorMessage(e, 'Could not read the file.'));
    }
  };
  const publish = () => {
    publishHandbook(
      {
        version: version.trim(),
        publishedBy: me.name,
        source,
        fileName: source === UPLOAD ? file.name : `Seereon-Employee-Handbook-v${version}.pdf`,
        templateId: source === DOC_MASTER ? templateId : undefined,
        summary,
        requireAck,
        ackDueDays: dueDays,
        changeNotes: notes,
      },
      employees.map((e) => ({ id: e.id, name: e.name })),
    );
    Alert.alert(
      'Employee Handbook',
      `Handbook v${version} published${requireAck ? ` — ${employees.length} employees notified to acknowledge` : ''}`,
    );
    setSummary('');
    setNotes('');
    setFile(null);
  };

  return (
    <Panel
      title="Employee Handbook"
      subtitle={current ? `current v${current.version} · ${current.publishedOn}` : undefined}>
      {current ? (
        <Card style={{ gap: 6 }}>
          <Body bold>{current.fileName}</Body>
          <Muted style={{ fontSize: 12 }}>
            {current.source} · by {current.publishedBy}
          </Muted>
          <Muted style={{ fontSize: 12 }}>{current.summary}</Muted>
          <Button title="Open handbook" variant="outline" onPress={open} />
        </Card>
      ) : null}
      <Muted style={{ fontSize: 12, fontWeight: '700' }}>PUBLISH A NEW VERSION</Muted>
      <Segments
        value={source}
        onChange={setSource}
        options={[
          { value: DOC_MASTER, label: 'Doc Master template' },
          { value: UPLOAD, label: 'Upload PDF / DOCX' },
        ]}
      />
      {source === DOC_MASTER ? (
        <Select
          label="Template"
          value={templateId}
          onChange={setTemplateId}
          placeholder="Choose"
          options={templates.map((t) => ({ value: t.id, label: `${t.name} · v${t.version}` }))}
        />
      ) : (
        <View style={{ gap: 6 }}>
          <Button title={file ? 'Change file' : 'Choose file'} variant="outline" onPress={pick} />
          <Muted style={{ fontSize: 12 }}>{file ? file.name : 'No file chosen'}</Muted>
        </View>
      )}
      <Field label="Version" value={version} onChangeText={setVersion} keyboardType="decimal-pad" />
      <ErrorText>
        {versionTaken ? `v${version.trim()} is already published — use a new version number.` : ''}
      </ErrorText>
      <NumberField label="Acknowledgement due (days)" value={dueDays} onChange={setDueDays} />
      <Field
        label="Summary shown to employees"
        value={summary}
        onChangeText={setSummary}
        placeholder="Working hours, leave, code of conduct, POSH, IT security…"
      />
      <Field label="What changed" value={notes} onChangeText={setNotes} multiline />
      <SwitchRow label="Require every employee to read & acknowledge" value={requireAck} onChange={setRequireAck} />
      <Button
        title={`Publish v${version}`}
        disabled={!version.trim() || versionTaken || (source === UPLOAD ? !file : !templateId)}
        onPress={publish}
      />
    </Panel>
  );
}
