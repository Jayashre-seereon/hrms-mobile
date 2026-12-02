import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Button, Card, Field, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { renderTemplate, useDocTemplates } from '@/web/features/organization/data/doc-master';
import { acknowledgeHandbook, useHandbook } from '@/web/features/organization/data/handbook-data';

const dueDate = (v) =>
  new Date(new Date(v.publishedOn).getTime() + v.ackDueDays * 86400000).toISOString().slice(0, 10);

/** Employee Handbook (web /emp/handbook): read the current version and sign it. */
export default function HandbookScreen() {
  const c = useColors();
  const me = useCurrentUser();
  const { versions, acks } = useHandbook();
  const current = versions[0];
  const mine = current ? acks.find((a) => a.empId === me.id && a.version === current.version) : null;
  const [signature, setSignature] = useState('');
  const [read, setRead] = useState(false);
  const [open, setOpen] = useState({ 0: true });
  const templates = useDocTemplates().filter((t) => t.docType === 'Employee Handbook' && t.active);
  const template = templates.find((t) => t.id === current?.templateId) ?? templates[0];

  const download = () => {
    if (template && current.source === 'Doc Master template')
      renderTemplate(template, {
        version: current.version,
        date: current.publishedOn,
        entity: 'Seereon Consulting & IT Services Pvt. Ltd.',
      });
    else Alert.alert('Employee Handbook', `Opening ${current.fileName}`);
    setRead(true);
  };

  return (
    <Page>
      <Header title="Employee Handbook" />
      <Muted>Policies you agreed to at joining. Each new version must be read and acknowledged.</Muted>
      {!current ? (
        <Card>
          <Muted>No handbook has been published yet.</Muted>
        </Card>
      ) : (
        <>
          <Card style={{ gap: 10 }}>
            <Text style={{ color: c.text, fontSize: 17, fontWeight: '800' }}>
              Employee Handbook v{current.version}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Badge label={`Published ${current.publishedOn}`} tone="muted" />
              {mine ? (
                <Badge label={`Acknowledged ${mine.acknowledgedOn}`} tone="success" />
              ) : current.requireAck ? (
                <Badge label={`Acknowledgement due by ${dueDate(current)}`} tone="warning" />
              ) : null}
            </View>
            <Muted>{current.summary}</Muted>
            {current.changeNotes ? <Muted>What changed: {current.changeNotes}</Muted> : null}
            <Button title={`Open / download (${current.fileName})`} variant="outline" onPress={download} />
          </Card>
          {(template?.sections ?? []).map((section, i) => (
            <Card key={section.heading} style={{ gap: 8 }}>
              <Pressable
                onPress={() => {
                  setOpen((o) => ({ ...o, [i]: !o[i] }));
                  if (i > 0 && !open[i]) setRead(true);
                }}
                accessibilityState={{ expanded: Boolean(open[i]) }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: c.text, fontWeight: '700', flex: 1 }}>
                  {i + 1}. {section.heading}
                </Text>
                <Ionicons name={open[i] ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
              </Pressable>
              {open[i] ? <Muted>{section.body}</Muted> : null}
            </Card>
          ))}
          {!mine && current.requireAck ? (
            <Card style={{ gap: 10 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>Acknowledge</Text>
              <Muted>
                I confirm that I have read and understood the Employee Handbook v{current.version} and agree to abide by
                its policies.
              </Muted>
              <Field label="Type your full name to e-sign" value={signature} onChangeText={setSignature} placeholder={me.name} />
              <Button
                title="Acknowledge handbook"
                disabled={!signature.trim() || !read}
                onPress={() => {
                  const result = acknowledgeHandbook(me.id, me.name, current.version, signature);
                  Alert.alert('Employee Handbook', result.message);
                }}
              />
              {read ? null : <Muted>Open the handbook (or expand its sections) before acknowledging.</Muted>}
            </Card>
          ) : null}
          {versions.length > 1 ? (
            <Muted>
              Previous versions:{' '}
              {versions
                .slice(1)
                .map(
                  (v) =>
                    `v${v.version} (${v.publishedOn}${acks.some((a) => a.empId === me.id && a.version === v.version) ? ', acknowledged' : ''})`,
                )
                .join(' · ')}
            </Muted>
          ) : null}
        </>
      )}
    </Page>
  );
}
