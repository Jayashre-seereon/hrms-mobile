/**
 * Reimbursements (web /emp/growth-reimbursements and /emp/reimbursements, MyReimbursementsView): the employee's own
 * claims with what is pending, approved and paid. A person whose role does a step of the approval flow also gets the
 * Approvals tab.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { getMyClaims, getReimbursementFlow, listClaims } from '@/api/reimbursements';
import { ClaimActionSheet, ClaimCard, money } from '@/features/reimbursements/claimKit';
import { ApprovalDesk, useFreshOnFocus } from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote, FilterChips, StatTile, TileGrid } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { Header, Page, Segments } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const STATS = [
  { status: 'Pending', label: 'Pending', icon: 'hourglass-outline', toneName: 'gold' },
  { status: 'Approved', label: 'To be paid', icon: 'checkmark-circle-outline', toneName: 'blue' },
  { status: 'Paid', label: 'Paid', icon: 'wallet-outline', toneName: 'green' },
  { status: 'Rejected', label: 'Rejected', icon: 'close-circle-outline', toneName: 'red' },
];
const STATUSES = ['Pending', 'Approved', 'Paid', 'Rejected', 'Cancelled'];
const sumOf = (counts) => Object.values(counts ?? {}).reduce((sum, n) => sum + n, 0);
// All first, as on the web: an approved claim still has work on it (Mark as paid) for the final approver.
const DESK_FILTERS = [
  { key: 'All', label: 'All', params: {}, count: (d) => sumOf(d.counts) },
  ...STATUSES.map((s) => ({ key: s, label: s, params: { status: s }, count: (d) => d.counts?.[s] ?? 0 })),
];
/** What the web list search looks in: the category, claim type and bill; here also the reason and the number. */
const matches = (row, term) =>
  [row.request_no, row.description, row.category, row.claim_type, row.bill_no].some((v) =>
    String(v ?? '').toLowerCase().includes(term),
  );

/** `desk`: only the requests of others, as "Assigned modules" opens it (reimbursements/approvals). */
export default function ReimbursementsScreen({ desk = false }) {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const [tab, setTab] = useState('mine');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [acting, setActing] = useState(null);
  useFreshOnFocus('reimbursements');
  const mine = useQuery({ queryKey: ['reimbursements', 'mine'], queryFn: getMyClaims });
  const flow = useQuery({ queryKey: ['reimbursements', 'flow'], queryFn: getReimbursementFlow });
  const approver = (flow.data?.my_steps ?? []).length > 0;
  const claims = mine.data ?? [];
  const of = (status) => claims.filter((r) => r.status === status);
  const term = search.trim().toLowerCase();
  const rows = (filter === 'All' ? claims : of(filter)).filter((r) => !term || matches(r, term));
  const isOwn = (row) => claims.some((r) => r.id === row.id);
  const reload = () => qc.invalidateQueries({ queryKey: ['reimbursements'] });
  const open = (row) => router.push(`/reimbursements/${row.id}`);

  return (
    <>
      <Header title={desk ? 'Reimbursement Requests' : 'Reimbursements'} />
      <Page onRefresh={reload} refreshing={mine.isRefetching}>
        {approver && !desk ? (
          <Segments
            value={tab}
            onChange={setTab}
            options={[
              { value: 'mine', label: 'My claims' },
              { value: 'team', label: 'Approvals' },
            ]}
          />
        ) : null}

        {desk || (approver && tab === 'team') ? (
          <ApprovalDesk
            scope="reimbursements"
            title="Reimbursement claims"
            subtitle="Buttons show on the claims waiting for your role"
            list={listClaims}
            filters={DESK_FILTERS}
            flow={flow.data}
            placeholder="Search employee, category or bill"
            action={(data) =>
              // Web: only its Reimbursement Requests page has "New claim"; there it can be for an employee.
              desk && (data.can_request || data.can_claim) ? (
                <Button
                  title="New claim"
                  icon="add"
                  onPress={() => router.push(data.can_request ? '/reimbursements/new-for' : '/reimbursements/new')}
                />
              ) : null
            }
            render={(row) => (
              <ClaimCard
                key={row.id}
                row={row}
                person
                own={isOwn(row)}
                onOpen={() => open(row)}
                onAction={(action) => setActing({ row, action })}
              />
            )}
          />
        ) : (
          <>
            <Text style={{ color: c.muted, fontSize: 13.5, lineHeight: 19 }}>
              Claim what you spent for work. An approved claim is paid to you separately, not on your payslip.
            </Text>
            <Button title="New reimbursement" icon="add" onPress={() => router.push('/reimbursements/new')} />
            {mine.isLoading ? (
              <Loading />
            ) : mine.error ? (
              <DashPanel>
                <ErrorText>{errorMessage(mine.error, 'Could not load your reimbursements.')}</ErrorText>
              </DashPanel>
            ) : (
              <>
                <TileGrid>
                  {STATS.map((s) => {
                    const list = of(s.status);
                    return (
                      <StatTile
                        key={s.status}
                        icon={s.icon}
                        toneName={s.toneName}
                        label={s.label}
                        value={money(list.reduce((sum, r) => sum + Number(r.amount || 0), 0))}
                        note={`${list.length} claim${list.length === 1 ? '' : 's'}`}
                        active={filter === s.status}
                        onPress={() => setFilter(filter === s.status ? 'All' : s.status)}
                      />
                    );
                  })}
                </TileGrid>
                <DashPanel title="My claims" subtitle="Newest first. Tap one to follow its approval.">
                  <FilterChips
                    value={filter}
                    onChange={setFilter}
                    options={[
                      { key: 'All', label: 'All', count: claims.length },
                      ...STATUSES.map((s) => ({ key: s, label: s, count: of(s).length })),
                    ]}
                  />
                  {claims.length ? (
                    <Field
                      value={search}
                      onChangeText={setSearch}
                      maxLength={100}
                      placeholder="Search reason, category or bill"
                      autoCapitalize="none"
                    />
                  ) : null}
                  {rows.length ? (
                    <View style={{ gap: 10 }}>
                      {rows.map((row) => (
                        <ClaimCard
                          key={row.id}
                          row={row}
                          own
                          onOpen={() => open(row)}
                          onAction={(action) => setActing({ row, action })}
                        />
                      ))}
                    </View>
                  ) : (
                    <EmptyNote
                      icon="receipt-outline"
                      title={claims.length ? 'Nothing here' : 'No claims yet'}
                      text={claims.length ? 'No claims match this filter or search.' : 'Your claims and their approval show here.'}
                    />
                  )}
                </DashPanel>
              </>
            )}
          </>
        )}
      </Page>
      <ClaimActionSheet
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
