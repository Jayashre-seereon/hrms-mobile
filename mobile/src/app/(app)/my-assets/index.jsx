/**
 * My Assets (web /emp/assets, MyAssets): what the employee holds with its handover form and return, and their
 * requests for an asset with the three approval steps. A person whose role does a step of the asset approval flow also
 * gets the Approvals tab (web Asset Lifecycle → requests): approve / reject, and check returns.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { getAssetFlow, getMyAssetRequests, getMyAssetTypes, getMyAssets, listAssetRequests } from '@/api/assets';
import { AssetActionSheet, AssetRequestCard, HeldAssetCard } from '@/features/assets/assetKit';
import { Notice } from '@/features/exit/exitKit';
import { ApprovalDesk } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote, FilterChips } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Loading } from '@/ui/components';
import { Header, Page, Segments } from '@/ui/kit';

const STATUSES = ['Pending', 'Approved', 'Rejected', 'Cancelled'];
const LABEL = { Cancelled: 'Withdrawn' };
const DESK_FILTERS = [
  { key: 'Pending', label: 'Pending', params: { status: 'Pending' }, count: (d) => d.counts?.Pending ?? 0 },
  { key: 'returns', label: 'Returns to check', params: { returns: true }, count: (d) => d.return_requests ?? 0 },
  ...STATUSES.slice(1).map((s) => ({ key: s, label: s, params: { status: s }, count: (d) => d.counts?.[s] ?? 0 })),
  { key: 'All', label: 'All', params: {}, count: (d) => Object.values(d.counts ?? {}).reduce((sum, n) => sum + n, 0) },
];

/** `desk`: only the requests of others, as "Assigned modules" opens it (my-assets/approvals). */
export default function MyAssetsScreen({ desk = false }) {
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState('mine');
  const [filter, setFilter] = useState('All');
  const [acting, setActing] = useState(null);
  const held = useQuery({ queryKey: ['assets', 'held'], queryFn: getMyAssets });
  const mine = useQuery({ queryKey: ['assets', 'mine'], queryFn: getMyAssetRequests });
  const types = useQuery({ queryKey: ['assets', 'types'], queryFn: getMyAssetTypes, retry: false });
  const flow = useQuery({ queryKey: ['assets', 'flow'], queryFn: getAssetFlow, retry: false });
  const approver = (flow.data?.my_steps ?? []).length > 0;
  const onNotice = Boolean(types.data?.on_notice);
  const requests = mine.data ?? [];
  const of = (status) => requests.filter((r) => r.status === status);
  const rows = filter === 'All' ? requests : of(filter);
  const reload = () => qc.invalidateQueries({ queryKey: ['assets'] });
  const open = (row) => router.push(`/my-assets/${row.id}`);

  return (
    <>
      <Header title={desk ? 'Assignment Requests' : 'My Assets'} />
      <Page onRefresh={reload} refreshing={held.isRefetching || mine.isRefetching}>
        {approver && !desk ? (
          <Segments
            value={tab}
            onChange={setTab}
            options={[
              { value: 'mine', label: 'My assets' },
              { value: 'team', label: 'Approvals' },
            ]}
          />
        ) : null}

        {desk || (approver && tab === 'team') ? (
          <ApprovalDesk
            scope="assets"
            title="Asset requests"
            subtitle="Buttons show on the requests waiting for your role"
            list={listAssetRequests}
            filters={DESK_FILTERS}
            flow={flow.data}
            placeholder="Search employee or asset"
            render={(row) => (
              <AssetRequestCard
                key={row.id}
                row={row}
                person
                onOpen={() => open(row)}
                onAction={(action) => setActing({ row, action })}
              />
            )}
          />
        ) : (
          <>
            {onNotice ? (
              <Notice toneName="gold">
                {`${types.data.notice_message ?? 'You are in your notice period, so you cannot request new assets.'} You can still return your assets and view the assets assigned to you.`}
              </Notice>
            ) : (
              <Button title="Request an asset" icon="add" onPress={() => router.push('/my-assets/new')} />
            )}

            <DashPanel title="With you" subtitle="Assets issued to you that are not returned yet">
              {held.isLoading ? (
                <Loading />
              ) : held.error ? (
                <ErrorText>{errorMessage(held.error, 'Could not load your assets.')}</ErrorText>
              ) : held.data?.length ? (
                held.data.map((asset) => (
                  <HeldAssetCard key={asset.id} asset={asset} onReturn={() => setActing({ row: asset, action: 'giveBack' })} />
                ))
              ) : (
                <EmptyNote icon="cube-outline" title="No assets with you" text="An asset shows here once it is issued to you." />
              )}
            </DashPanel>

            <DashPanel title="My requests" subtitle="Newest first. Tap one to follow its approval.">
              {mine.isLoading ? (
                <Loading />
              ) : mine.error ? (
                <ErrorText>{errorMessage(mine.error, 'Could not load your requests.')}</ErrorText>
              ) : !requests.length ? (
                <EmptyNote icon="file-tray-outline" title="No requests yet" text="Your asset requests and their approval show here." />
              ) : (
                <>
                  <FilterChips
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { key: 'All', label: 'All', count: requests.length },
                      ...STATUSES.map((s) => ({ key: s, label: LABEL[s] ?? s, count: of(s).length })),
                    ]}
                  />
                  {rows.length ? (
                    rows.map((row) => <AssetRequestCard key={row.id} row={row} onOpen={() => open(row)} />)
                  ) : (
                    <EmptyNote title="Nothing here" text="You have no requests with this status." />
                  )}
                </>
              )}
            </DashPanel>
          </>
        )}
      </Page>
      <AssetActionSheet
        acting={acting}
        onClose={() => setActing(null)}
        onDone={() => {
          setActing(null);
          reload();
        }}
      />
    </>
  );
}
