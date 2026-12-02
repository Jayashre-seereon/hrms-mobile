import { useState } from 'react';
import { View } from 'react-native';
import { AttachmentChips } from '@/features/finance/Attachments';
import { MastersGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { HandbookPublishForm } from '@/features/masters-web/HandbookPublishForm';
import { Panel, RecordSheet } from '@/features/masters-web/parts';
import { BarList } from '@/ui/charts';
import { Button, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { directoryEmployees, useDirectory } from '@/web/features/employees/data/employee-directory';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';
import { useHandbook } from '@/web/features/organization/data/handbook-data';
import { exportReportPdf } from '@/web/lib/export-utils';

const statusBadge = (ack) => (
  <Badge label={ack ? 'Acknowledged' : 'Pending'} tone={ack ? 'success' : 'warning'} />
);

/** Master Data → Employee Handbook: publish a version and track acknowledgements (web HandbookTab). */
export default function HandbookPublishingScreen() {
  const orgId = useActiveOrgId();
  const gate = useScreenGate(masterScreen('employee-handbook'));
  useDirectory();
  const employees = directoryEmployees().filter((e) => e.orgId === orgId && e.status === 'Active');
  const { versions, acks } = useHandbook();
  const current = versions[0];
  const status = employees.map((e) => ({
    e,
    a: acks.find((x) => x.empId === e.id && x.version === current?.version),
  }));
  const done = status.filter((s) => s.a).length;
  const [detail, setDetail] = useState(null);

  const report = () =>
    exportReportPdf({
      title: `Employee Handbook v${current?.version} — acknowledgement register`,
      columns: ['Employee', 'ID', 'Department', 'Status', 'Acknowledged on', 'Signature'],
      rows: status.map(({ e, a }) => [
        e.name,
        e.id,
        e.dept,
        a ? 'Acknowledged' : 'Pending',
        a?.acknowledgedOn ?? '—',
        a?.signature ?? '—',
      ]),
    });

  return (
    <MastersGate section="handbook" title="Employee Handbook">
      <Page>
        <Header title="Employee Handbook" />
        {/* Web HandbookTab in Master Data: publishing = Create, the register report = Export (no Print). */}
        {gate.can('Create') ? <HandbookPublishForm versions={versions} employees={employees} /> : null}
        <Panel
          title="Acknowledgement"
          subtitle={current ? `v${current.version} · ${done} of ${employees.length} signed` : 'No version'}>
          <BarList
            data={[
              { name: 'Acknowledged', value: done },
              { name: 'Pending', value: employees.length - done },
            ].filter((d) => d.value)}
          />
        </Panel>
        <Panel title="Acknowledgement register">
          {gate.canPrint() ? <Button title="Report" variant="outline" onPress={report} /> : null}
        </Panel>
        <View style={{ gap: 12 }}>
          {status.map(({ e, a }) => (
            <ItemCard
              key={e.id}
              title={e.name}
              badge={statusBadge(a)}
              lines={[
                `${e.id} · ${e.dept}`,
                `Acknowledged on: ${a?.acknowledgedOn ?? '—'}`,
                `Signature: ${a?.signature ?? '—'}`,
              ]}
              onPress={() => setDetail({ e, a })}
            />
          ))}
          {status.length ? null : <Muted>No active employees in this company.</Muted>}
        </View>
        <Muted style={{ fontSize: 12 }}>
          Version history: {versions.map((v) => `v${v.version} (${v.publishedOn})`).join(' · ')}
        </Muted>
        {detail ? (
          <RecordSheet
            visible
            title={detail.e.name}
            subtitle={`${detail.e.id} · ${detail.e.dept} · handbook v${current?.version ?? '—'}`}
            badges={statusBadge(detail.a)}
            onClose={() => setDetail(null)}
            sections={[
              {
                title: 'Employee',
                items: [
                  ['Name', detail.e.name],
                  ['Employee ID', detail.e.id],
                  ['Department', detail.e.dept],
                  ['Designation', detail.e.role],
                  ['Branch', detail.e.branch],
                ],
              },
              {
                title: 'Handbook',
                items: [
                  ['Handbook version', current ? `v${current.version}` : '—'],
                  ['Published On', current?.publishedOn],
                  ['File', current?.fileName],
                  ['Acknowledgement due', current ? `${current.ackDueDays} day(s) from publish` : '—'],
                ],
              },
              {
                title: 'Acknowledgement',
                items: [
                  ['Status', detail.a ? 'Acknowledged' : 'Pending'],
                  ['Acknowledged On', detail.a?.acknowledgedOn],
                  ['Signature', detail.a?.signature],
                ],
              },
            ]}>
            {current?.fileName ? (
              <AttachmentChips names={[current.fileName]} context={`${detail.e.name} · handbook v${current.version}`} />
            ) : null}
          </RecordSheet>
        ) : null}
      </Page>
    </MastersGate>
  );
}
