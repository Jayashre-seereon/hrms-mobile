/**
 * One reimbursement claim (web DetailDialog): the expense, its proof files, each approval step, the payment with its
 * proof and slip, and what the signed-in person may still do with it (`actions` from the server).
 */
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { getMyClaims, listClaims, openClaimProof, openClaimSlip, openPaymentProof } from '@/api/reimbursements';
import { Fact, FactBand, PersonRow, Quote, StatusPill, Timeline, dayText } from '@/features/exit/exitKit';
import { ClaimActionSheet, ClaimButtons, money } from '@/features/reimbursements/claimKit';
import {
  REQUEST_TONE,
  StoredFile,
  cancelledNode,
  statusLabel,
  stepNodes,
  useFileAction,
  useFreshOnFocus,
  useRequestRow,
} from '@/features/requests/requestKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Loading } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

function claimNodes(row) {
  const nodes = [
    {
      key: 'submitted',
      title: 'Submitted',
      state: 'done',
      icon: 'paper-plane',
      note: `By ${row.requested_by_name} · ${dayText(row.created_at)}`,
    },
    ...stepNodes(row),
  ];
  const paid = (row.history ?? []).find((h) => h.action === 'paid');
  const end = {
    Pending: { state: 'waiting', note: 'After the final approval' },
    Approved: { state: 'current', tag: 'To be paid', note: 'Approved. The payment is made separately.' },
    Paid: { state: 'done', icon: 'wallet', note: `${dayText(row.paid?.on)} · ${row.paid?.method}`, remark: paid?.remarks },
  }[row.status];
  if (end) nodes.push({ key: 'payment', title: 'Payment', ...end });
  const cancelled = cancelledNode(row);
  if (cancelled) nodes.push(cancelled);
  return nodes;
}

export default function ReimbursementScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const { row, isMine, query, loading, error, saved } = useRequestRow('reimbursements', String(id), getMyClaims, listClaims);
  useFreshOnFocus('reimbursements');
  const [acting, setActing] = useState(null);
  const [slipBusy, openSlip] = useFileAction('Reimbursement slip', () => openClaimSlip(row));
  const act = (action) => setActing({ row, action });

  return (
    <>
      <Header title={row?.request_no ?? 'Reimbursement'} />
      <Page onRefresh={() => saved()} refreshing={query.isRefetching}>
        {!row ? (
          loading ? (
            <Loading />
          ) : error ? (
            <ErrorText>{errorMessage(error, 'Could not load the claim.')}</ErrorText>
          ) : (
            <EmptyNote icon="receipt-outline" title="Claim not found" text="Go back and open it from the list again." />
          )
        ) : (
          <>
            <DashPanel>
              {isMine ? null : (
                <PersonRow
                  name={row.employee?.name}
                  sub={[row.employee?.code, row.employee?.department].filter(Boolean).join(' · ')}
                />
              )}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <Text style={{ color: c.text, fontSize: 28, fontWeight: '800' }}>{money(row.amount)}</Text>
                <StatusPill status={row.status} label={statusLabel(row)} tones={REQUEST_TONE} />
              </View>
              <Text style={{ color: c.muted, fontSize: 13, fontWeight: '600' }}>{row.status_message}</Text>
              <FactBand>
                <Fact label="Expense date" value={dayText(row.expense_date)} />
                <Fact label="Preferred payment" value={row.payment_mode} />
                <Fact label="Claim type" value={row.claim_type} />
                <Fact label="Category" value={row.category} />
                <Fact label="Bill number" value={row.bill_no} />
              </FactBand>
              <Quote>{row.description}</Quote>
            </DashPanel>

            {row.paid ? (
              <DashPanel title="Payment" subtitle={`${money(row.amount)} paid by ${row.paid.by}`}>
                <FactBand>
                  <Fact label="Paid on" value={dayText(row.paid.on)} />
                  <Fact label="Method" value={row.paid.method} />
                  <Fact label="Reference" value={row.paid.reference} wide />
                </FactBand>
                {(row.paid.proofs ?? []).map((f) => (
                  <StoredFile key={f.index} file={f} onOpen={() => openPaymentProof(row.id, f)} />
                ))}
                {row.actions?.can_download_slip ? (
                  <Button title="Download slip" icon="download-outline" loading={slipBusy} onPress={openSlip} />
                ) : null}
              </DashPanel>
            ) : null}

            <DashPanel title="Proof files">
              {row.proofs?.length ? (
                row.proofs.map((f) => <StoredFile key={f.index} file={f} onOpen={() => openClaimProof(row.id, f)} />)
              ) : (
                <Text style={{ color: c.muted, fontSize: 13 }}>{row.attachments?.join(', ') || 'No files attached.'}</Text>
              )}
            </DashPanel>

            <DashPanel title="Progress">
              <Timeline nodes={claimNodes(row)} />
            </DashPanel>

            <ClaimButtons row={row} own={isMine} slip={false} onAction={act} />
          </>
        )}
      </Page>
      <ClaimActionSheet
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
