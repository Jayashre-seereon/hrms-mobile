import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { useCurrentEmployee } from '@/web/features/auth/data/emp-session';
import { acknowledge, hasAcknowledged, useAcks } from '@/web/features/communications/data/ack-data';
import {
  ANNOUNCEMENT_TYPES,
  announcementsForEmployee,
  useAnnouncements,
} from '@/web/features/communications/data/announcement-data';
import { exportLetterPdf } from '@/web/lib/export-utils';

const TONES = { Announcement: 'primary', Notice: 'danger', Event: 'warning', Circular: 'muted' };
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const download = (a) =>
  exportLetterPdf({
    title: `${a.type} — ${a.subject}`,
    reference: a.id,
    bodyHtml: `<p>${esc(a.description)}</p><p>Valid ${esc(a.from)} → ${esc(a.to)}${a.document ? ` · Attachment: ${esc(a.document)}` : ''}</p>`,
    signatory: { name: 'Human Resources', designation: 'People Operations' },
  });

/** Notices & Circulars (web /emp/notices). */
export default function NoticesScreen() {
  const me = useCurrentEmployee();
  const [filter, setFilter] = useState('all');
  // The signed-in person's company notices only, as in the web.
  const all = announcementsForEmployee(useAnnouncements(), me);
  const acks = useAcks();
  const rows = all.filter((a) => filter === 'all' || a.type === filter);

  return (
    <Page>
      <Header title="Notices & Circulars" />
      <Muted>Announcements, notices, events and circulars published for your organization.</Muted>
      <ChipRow
        value={filter}
        onChange={setFilter}
        options={[{ value: 'all', label: 'All' }, ...ANNOUNCEMENT_TYPES.map((t) => ({ value: t, label: `${t}s` }))]}
      />
      {rows.map((a) => {
        const done = hasAcknowledged(a.id, me.id, acks);
        const at = acks.find((x) => x.announcementId === a.id && x.empId === me.id)?.acknowledgedAt;
        return (
          <ItemCard
            key={a.id}
            title={a.subject}
            badge={<Badge label={a.type} tone={TONES[a.type]} />}
            lines={[
              a.description,
              `${a.id} · ${a.from} → ${a.to}${a.document ? ` · ${a.document}` : ''}`,
              done ? `Acknowledged on ${at}` : null,
            ]}>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1 }}>
                <Button title="Download" variant="outline" onPress={() => download(a)} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={done ? 'Acknowledged' : 'Acknowledge'}
                  disabled={done}
                  onPress={() => {
                    acknowledge(a.id, me.id, me.name);
                    Alert.alert('Notices', 'Acknowledgement recorded.');
                  }}
                />
              </View>
            </View>
          </ItemCard>
        );
      })}
      {rows.length ? null : <Muted>Nothing published in this category yet.</Muted>}
    </Page>
  );
}
