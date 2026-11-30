import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { MastersGate } from '@/features/masters-web/access';
import { newTemplate, previewTemplate, readLetter } from '@/features/masters-web/doc-master';
import { Panel, SwitchRow } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  aiDraftTemplate,
  DOC_TOKENS,
  DOC_TYPES,
  parseUploadedTemplate,
  saveTemplate,
  templateById,
  useDesignStyles,
} from '@/web/features/organization/data/doc-master';
import { useOrgs } from '@/web/features/organization/data/group-data';
import { companiesOf, useCurrentTenant } from '@/web/features/organization/data/tenancy';

const LETTER_TYPES = ['application/pdf', 'text/plain', 'text/html'];

/** The web template dialog: /admin/masters/doc-master/template?id=… (edit) or ?type=… (new). */
export default function TemplateScreen() {
  const c = useColors();
  const router = useRouter();
  const { id, type } = useLocalSearchParams();
  const me = useCurrentUser();
  const tenant = useCurrentTenant();
  const orgs = useOrgs();
  const companies = tenant ? companiesOf(tenant, orgs) : [];
  const styles = useDesignStyles();
  const [edit, setEdit] = useState(() =>
    id ? templateById(String(id)) : newTemplate(type ? String(type) : 'all', styles[0].id),
  );
  const title = edit?.name || 'New template';

  if (!edit) {
    return (
      <MastersGate section="docmaster" title="Template">
        <Page>
          <Header title="Template" />
          <Muted>This template is no longer in the Doc Master.</Muted>
        </Page>
      </MastersGate>
    );
  }
  const set = (patch) => setEdit((t) => ({ ...t, ...patch }));
  const setSection = (i, patch) =>
    set({ sections: edit.sections.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const entities = [
    { value: 'All entities', label: 'All companies (shared)' },
    ...companies.map((o) => ({ value: o.legalName || o.name, label: o.name })),
  ];
  if (!entities.some((o) => o.value === edit.entity)) entities.push({ value: edit.entity, label: edit.entity });

  const generate = () => {
    const d = aiDraftTemplate(edit.docType);
    set({ subject: edit.subject || d.subject, body: d.body });
    Alert.alert('Generate with AI', 'Draft generated — review the tokens and wording before saving');
  };
  const importLetter = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: LETTER_TYPES, copyToCacheDirectory: true });
      const file = res.canceled ? null : res.assets?.[0];
      if (!file) return;
      if (!/\.(pdf|txt|html?)$/i.test(file.name))
        return Alert.alert('Import PDF / letter', 'Choose a .pdf, .txt or .html file.');
      const r = parseUploadedTemplate(await readLetter(file), file.name);
      setEdit((t) => ({
        ...t,
        subject: t.subject || r.subject,
        body: r.body,
        name: t.name || file.name.replace(/\.[^.]+$/, ''),
      }));
      Alert.alert(
        'Import PDF / letter',
        r.ok
          ? `${file.name} parsed — dates and amounts replaced with tokens`
          : `${file.name} has no readable text layer — a stub was inserted`,
      );
    } catch (e) {
      Alert.alert('Import PDF / letter', errorMessage(e, 'Could not read the file.'));
    }
  };
  const save = () => {
    saveTemplate(edit, me.name);
    router.back();
    Alert.alert('Doc Master', 'Template saved (new version)');
  };

  return (
    <MastersGate section="docmaster" title={title}>
      <Page>
        <Header title={title} />
        <Muted style={{ fontSize: 12 }}>Tokens: {DOC_TOKENS.map((t) => `{{${t}}}`).join(' ')}</Muted>
        <Card style={{ gap: 14 }}>
          <Select
            label="Document type"
            value={edit.docType}
            options={DOC_TYPES.map((d) => ({ value: d, label: d }))}
            onChange={(docType) => set({ docType })}
          />
          <Field label="Template name" value={edit.name} onChangeText={(name) => set({ name })} />
          <Select
            label="Design style"
            value={edit.styleId}
            options={styles.map((s) => ({ value: s.id, label: s.name }))}
            onChange={(styleId) => set({ styleId })}
          />
          <Select
            label="Company (template applies to)"
            value={edit.entity}
            options={entities}
            onChange={(entity) => set({ entity })}
          />
          <Muted style={{ fontSize: 12 }}>Letters pick the company&apos;s own template first, then the shared one.</Muted>
          <Field label="Subject / title" value={edit.subject} onChangeText={(subject) => set({ subject })} />
        </Card>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button title="Generate with AI" variant="outline" onPress={generate} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Import PDF / letter" variant="outline" onPress={importLetter} />
            </View>
          </View>
          <Field
            label="Body"
            value={edit.body}
            onChangeText={(body) => set({ body })}
            multiline
            numberOfLines={10}
          />
        </Card>
        {edit.sections ? (
          <Panel title="Sections">
            {edit.sections.map((s, i) => (
              <Card key={i} style={{ gap: 10 }}>
                <Field label={`Heading ${i + 1}`} value={s.heading} onChangeText={(heading) => setSection(i, { heading })} />
                <Field label="Text" value={s.body} onChangeText={(body) => setSection(i, { body })} multiline />
              </Card>
            ))}
            <Pressable
              onPress={() => set({ sections: [...edit.sections, { heading: 'New section', body: '' }] })}
              accessibilityRole="button">
              <Text style={{ color: c.primary, fontWeight: '700' }}>+ Section</Text>
            </Pressable>
          </Panel>
        ) : null}
        {edit.fields ? (
          <Panel title="Form fields">
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {edit.fields.map((f) => (
                <Badge key={f.key} tone="muted" label={`${f.label} · ${f.type}${f.required ? ' *' : ''}`} />
              ))}
            </View>
          </Panel>
        ) : null}
        <Card style={{ gap: 14 }}>
          <Field label="Signatory" value={edit.signatory} onChangeText={(signatory) => set({ signatory })} />
          <Field
            label="Designation"
            value={edit.signatoryDesignation}
            onChangeText={(signatoryDesignation) => set({ signatoryDesignation })}
          />
          <SwitchRow label="Active (available to modules)" value={edit.active} onChange={(active) => set({ active })} />
        </Card>
        <Button title="Preview" variant="outline" onPress={() => previewTemplate(edit)} />
        <Button title="Save" disabled={!edit.name.trim() || !edit.subject.trim()} onPress={save} />
      </Page>
    </MastersGate>
  );
}
