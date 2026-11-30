import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { MastersGate } from '@/features/masters-web/access';
import { DesignStyleDialog } from '@/features/masters-web/DesignStyleDialog';
import { newStyle, previewTemplate } from '@/features/masters-web/doc-master';
import { Body, Panel } from '@/features/masters-web/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  cloneTemplate,
  DOC_TYPES,
  removeTemplate,
  useDesignStyles,
  useDocTemplates,
} from '@/web/features/organization/data/doc-master';

function Action({ label, danger, onPress }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button">
      <Text style={{ color: danger ? c.danger : c.primary, fontWeight: '700', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

/** Master Data → Doc Master: templates and design styles (web DocMasterTab). */
export default function DocMasterScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  const templates = useDocTemplates();
  const styles = useDesignStyles();
  const [type, setType] = useState('all');
  const [styleEdit, setStyleEdit] = useState(null);
  const rows = templates.filter((t) => type === 'all' || t.docType === type);

  const edit = (id) => router.push(`/admin/masters/doc-master/template?id=${encodeURIComponent(id)}`);
  const remove = (t) =>
    Alert.alert('Delete template', `Delete template "${t.name}"? It moves to the System Archive.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeTemplate(t.id);
          Alert.alert('Doc Master', `${t.name} moved to the archive`);
        },
      },
    ]);

  return (
    <MastersGate section="docmaster" title="Document Master">
      <Page>
        <Header title="Document Master" />
        <Muted>
          Multiple templates per document type, each on a design style (header, footer, watermark, font). Used by offers,
          appointments, F&F, forms, handbook and every letter.
        </Muted>
        <Select
          label="Document type"
          value={type}
          onChange={setType}
          options={[{ value: 'all', label: 'All document types' }, ...DOC_TYPES.map((d) => ({ value: d, label: d }))]}
        />
        <Button
          title="New template"
          onPress={() => router.push(`/admin/masters/doc-master/template?type=${encodeURIComponent(type)}`)}
        />
        <Muted>
          {rows.length} template{rows.length === 1 ? '' : 's'}
        </Muted>
        {rows.map((t) => (
          <ItemCard
            key={t.id}
            title={t.name}
            badge={<Badge label={t.active ? 'Active' : 'Draft'} tone={t.active ? 'success' : 'muted'} />}
            lines={[
              `${t.docType} · ${t.id}`,
              `Style: ${styles.find((s) => s.id === t.styleId)?.name ?? '—'} · Entity: ${t.entity}`,
              `v${t.version} · ${t.updatedOn} · ${t.updatedBy}`,
              t.fields
                ? `${t.fields.length} form fields`
                : t.sections
                  ? `${t.sections.length} sections`
                  : 'letter',
            ]}
            onPress={() => edit(t.id)}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, paddingTop: 8 }}>
              <Action label="Preview" onPress={() => previewTemplate(t)} />
              <Action label="Edit" onPress={() => edit(t.id)} />
              <Action
                label="Copy"
                onPress={() => {
                  cloneTemplate(t.id, me.name);
                  Alert.alert('Doc Master', 'Template copied as draft');
                }}
              />
              <Action label="Delete" danger onPress={() => remove(t)} />
            </View>
          </ItemCard>
        ))}
        {rows.length ? null : <Muted>No templates of this type yet.</Muted>}

        <Panel title="Design styles (header · footer · watermark)">
          <Button title="+ Style" variant="outline" onPress={() => setStyleEdit(newStyle())} />
          {styles.map((s) => (
            <Pressable key={s.id} onPress={() => setStyleEdit(s)} accessibilityRole="button">
              <Card style={{ gap: 6 }}>
                <View style={{ height: 22, borderRadius: 6, backgroundColor: s.accent }} />
                <Body bold>{s.name}</Body>
                <Muted style={{ fontSize: 12 }}>
                  {s.headerStyle} · {s.footerStyle}
                  {s.watermark ? ` · ${s.watermark}` : ''} · {s.font} {s.fontSize}pt
                </Muted>
                <Muted style={{ fontSize: 12 }}>
                  used by {templates.filter((t) => t.styleId === s.id).length} template(s)
                </Muted>
              </Card>
            </Pressable>
          ))}
        </Panel>
        <DesignStyleDialog style={styleEdit} onChange={setStyleEdit} onClose={() => setStyleEdit(null)} />
      </Page>
    </MastersGate>
  );
}
