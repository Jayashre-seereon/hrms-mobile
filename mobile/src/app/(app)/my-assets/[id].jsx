/**
 * One asset request or assignment (web DetailDialog): what was asked for or assigned, each approval step, the return,
 * and what the signed-in person may still do with it (`actions` from the server).
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { getMyAssetRequests } from '@/api/assets';
import { AssetActionSheet, AssetButtons, HandoverButton, assetTitle, isAsk } from '@/features/assets/assetKit';
import { Fact, FactBand, PersonRow, Quote, StatusPill, Timeline, dayText } from '@/features/exit/exitKit';
import { REQUEST_TONE, cancelledNode, statusLabel, stepNodes, useRequestRow } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const RETURN_EVENTS = {
  return_asked: { title: 'Asked to return', state: 'current' },
  return_requested: { title: 'Returned by the employee', state: 'done', icon: 'arrow-undo' },
  return_rejected: { title: 'Return rejected', state: 'failed' },
  returned: { title: 'Return accepted', state: 'done' },
};

function requestNodes(row) {
  const nodes = [
    {
      key: 'submitted',
      title: 'Requested',
      state: 'done',
      icon: 'paper-plane',
      note: `By ${row.requested_by_name} · ${dayText(row.created_at)}`,
    },
    ...stepNodes(row),
  ];
  if (row.status === 'Approved')
    nodes.push(
      isAsk(row)
        ? { key: 'issue', title: 'Issue from stock', state: 'current', note: 'The asset shows in My Assets once it is issued.' }
        : { key: 'issue', title: `Assigned to ${row.employee?.name}`, state: 'done', icon: 'cube' },
    );
  else if (row.status === 'Pending')
    nodes.push({ key: 'issue', title: isAsk(row) ? 'Issue from stock' : 'Assigned', state: 'waiting', note: 'After the final approval' });
  const events = (row.history ?? []).filter((h) => RETURN_EVENTS[h.action]);
  events.forEach((h, i) => {
    const look = RETURN_EVENTS[h.action];
    nodes.push({
      key: `${h.action}-${h.at}`,
      ...look,
      // an "asked" that has been answered since is no longer the open step
      state: look.state === 'current' && i < events.length - 1 ? 'done' : look.state,
      note: [`By ${h.by_name}`, dayText(h.at)].join(' · '),
      remark: h.remarks,
    });
  });
  const cancelled = cancelledNode(row);
  if (cancelled) nodes.push(cancelled);
  return nodes;
}

export default function AssetRequestScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const { row, isMine, query, saved } = useRequestRow('assets', String(id), getMyAssetRequests);
  const [acting, setActing] = useState(null);
  const act = (action) => setActing({ row, action });

  return (
    <>
      <Header title={row?.request_no ?? 'Asset request'} />
      <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
        {!row ? (
          query.isLoading ? (
            <Loading />
          ) : query.error ? (
            <ErrorText>{errorMessage(query.error, 'Could not load the request.')}</ErrorText>
          ) : (
            <EmptyNote icon="cube-outline" title="Request not found" text="Go back and open it from the list again." />
          )
        ) : (
          <>
            <DashPanel>
              <PersonRow
                name={isMine ? assetTitle(row) : row.employee?.name}
                sub={isMine ? row.request_no : [row.employee?.code, row.employee?.department].filter(Boolean).join(' · ')}
                right={
                  <StatusPill
                    status={row.returned_on ? 'Cancelled' : row.status}
                    label={row.returned_on ? 'Returned' : statusLabel(row)}
                    tones={REQUEST_TONE}
                  />
                }
              />
              <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{row.status_message}</Text>
              <FactBand>
                {isMine ? null : <Fact label={isAsk(row) ? 'Asset requested' : 'Asset'} value={assetTitle(row)} wide />}
                {isAsk(row) ? (
                  <>
                    <Fact label="Urgency" value={row.urgency} />
                    <Fact label="Needed by" value={dayText(row.needed_by)} />
                    <Fact label="Purpose" value={row.purpose} />
                    <Fact label="Duration" value={row.duration} />
                    <Fact label="Project" value={row.project} wide />
                    <Fact label="Preferred specifications" value={row.specifications} wide />
                  </>
                ) : (
                  <>
                    <Fact label="Tag" value={row.asset_tag} />
                    <Fact label="Type" value={row.asset_type} />
                    <Fact label="Serial number" value={row.serial_number} />
                    <Fact label="Return by" value={dayText(row.expected_return_date) || 'Until separation'} />
                    <Fact label="Purpose" value={row.purpose} wide />
                    <Fact label="Returned on" value={dayText(row.returned_on)} />
                  </>
                )}
              </FactBand>
              <Quote>{row.notes}</Quote>
            </DashPanel>

            <DashPanel title="Progress">
              <Timeline nodes={requestNodes(row)} />
            </DashPanel>

            <AssetButtons row={row} onAction={act} />
            {row.status === 'Approved' && !isAsk(row) ? <HandoverButton id={row.id} tag={row.asset_tag} /> : null}
            {row.actions?.can_cancel ? (
              <Button
                title={isMine ? 'Withdraw request' : 'Cancel request'}
                variant="outline"
                icon="arrow-undo-outline"
                onPress={() => act(isMine ? 'withdraw' : 'cancel')}
              />
            ) : null}
          </>
        )}
      </Page>
      <AssetActionSheet
        acting={acting}
        onClose={() => setActing(null)}
        onDone={(after) => {
          setActing(null);
          saved(after);
        }}
      />
    </>
  );
}
