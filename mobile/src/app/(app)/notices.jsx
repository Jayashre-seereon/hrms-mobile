import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';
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

/**
 * Web MyNoticesView toast "<file> ready — save as PDF". The browser opens the print window; a phone opens the share
 * sheet. A failure (pop-ups blocked, no share sheet) is reported by the export helper itself.
 */
const readyText = (a) =>
  `${a.document || a.subject} ready — ${Platform.OS === 'web' ? 'save as PDF' : 'save or share it from the share sheet'}`;

/** Notices & Circulars (web /emp/notices). */
export default function NoticesScreen() {
  const me = useCurrentEmployee();
  const [filter, setFilter] = useState('all');
  const [ready, setReady] = useState({});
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
            badge={
              // Web card header: type badge, then "Acknowledged" once done.
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' }}>
                <Badge label={a.type} tone={TONES[a.type]} />
                {done ? <Badge label="✓ Acknowledged" tone="primary" /> : null}
              </View>
            }
            lines={[
              a.description,
              `${a.id} · ${a.from} → ${a.to}${a.document ? ` · ${a.document}` : ''}`,
              done ? `Acknowledged on ${at}` : null,
            ]}>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1 }}>
                <Button
                  title="Download"
                  variant="outline"
                  onPress={() => {
                    if (download(a)) setReady((s) => ({ ...s, [a.id]: readyText(a) }));
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={done ? 'Acknowledged' : 'Acknowledge'}
                  disabled={done}
                  onPress={() => {
                    acknowledge(a.id, me.id, me.name);
                    Alert.alert('Notices', 'Acknowledgement recorded and emailed to HR');
                  }}
                />
              </View>
            </View>
            {ready[a.id] ? <Muted style={{ fontSize: 12, marginTop: 4 }}>{ready[a.id]}</Muted> : null}
          </ItemCard>
        );
      })}
      {rows.length ? null : <Muted>Nothing published in this category yet.</Muted>}
    </Page>
  );
}
