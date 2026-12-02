import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { MastersGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { DesignStyleDialog } from '@/features/masters-web/DesignStyleDialog';
import { newStyle, previewTemplate } from '@/features/masters-web/doc-master';
import { Body, Panel } from '@/features/masters-web/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page, Select } from '@/ui/kit';
import { RowActions } from '@/ui/RowActions';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  cloneTemplate,
  DOC_TYPES,
  removeTemplate,
  useDesignStyles,
  useDocTemplates,
} from '@/web/features/organization/data/doc-master';

/** Master Data → Doc Master: templates and design styles (web DocMasterTab). */
export default function DocMasterScreen() {
  const router = useRouter();
  const me = useCurrentUser();
  // Web DocMasterTab in Master Data: New template / Copy / + Style = Create, Edit, Delete.
  const gate = useScreenGate(masterScreen('doc-master'));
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
        {gate.can('Create') ? (
          <Button
            title="New template"
            onPress={() => router.push(`/admin/masters/doc-master/template?type=${encodeURIComponent(type)}`)}
          />
        ) : null}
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
            onPress={() => (gate.can('Edit') ? edit(t.id) : previewTemplate(t))}>
            <RowActions
              name={t.name}
              onView={() => previewTemplate(t)}
              onEdit={gate.can('Edit') ? () => edit(t.id) : undefined}
              extra={
                gate.can('Create')
                  ? [
                      {
                        icon: 'copy-outline',
                        label: `Copy ${t.name}`,
                        onPress: () => {
                          cloneTemplate(t.id, me.name);
                          Alert.alert('Doc Master', 'Template copied as draft');
                        },
                      },
                    ]
                  : []
              }
              onDelete={gate.can('Delete') ? () => remove(t) : undefined}
            />
          </ItemCard>
        ))}
        {rows.length ? null : <Muted>No templates of this type yet.</Muted>}

        <Panel title="Design styles (header · footer · watermark)">
          {gate.can('Create') ? (
            <Button title="+ Style" variant="outline" onPress={() => setStyleEdit(newStyle())} />
          ) : null}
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
