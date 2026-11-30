import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AttachmentChips, FilePick } from '@/features/travel/attachments';
import { Actions, Box, Chips, Heading, ReasonSheet, RecordSheet, Small, Strong } from '@/features/travel/shared';
import { HEADS, options, toast } from '@/features/travel/tour-parts';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { Badge, DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import {
  addBillAsExpense,
  addTourBill,
  addTourExpense,
  recordTourSettlement,
  removeTourBill,
  reviewTourExpense,
  setTourAdvance,
  tourExpenseTotals,
} from '@/web/features/travel/data/tour-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

const paymentMethodName = (value) =>
  ({
    company_direct: 'Company pays directly',
    advance: 'Company gives an advance',
    employee_reimbursement: 'Employee pays personally',
  })[value] ?? 'Employee pays personally';

const reviewLabel = (x) =>
  x.approved ? 'Finance approved' : x.rejected ? 'Rejected' : x.hrVerified ? 'Awaiting Finance' : 'Awaiting HR';

const reviewTone = (x) => (x.approved ? 'success' : x.rejected ? 'danger' : 'warning');

const CHANNELS = [
  { value: 'payroll', label: 'Next payroll' },
  { value: 'bank', label: 'Direct bank transfer' },
];

const isCompanyBill = (x) => x.paidBy === 'Vendor invoice' || x.paidBy === 'Company card';

/** Per-tour expenses & bills ledger: maintain expenses, attach bills, review, settle and set the advance. */
export function TourExpensePanel({ tour, canApprove, canSettle = false, canManageAdvance = false }) {
  const me = useCurrentUser();
  const roleNames = [me.role, ...(me.roles ?? [])].map((role) =>
    String(typeof role === 'string' ? role : (role?.name ?? '')).toLowerCase(),
  );
  const isHrReviewer = canApprove && roleNames.some((role) => /\bhr\b|human resource|chro|admin|superadmin/.test(role));
  const isFinanceReviewer =
    canApprove && roleNames.some((role) => /finance|cfo|accountant|payroll admin|admin|superadmin/.test(role));
  const t = tourExpenseTotals(tour);
  const [expOpen, setExpOpen] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [advance, setAdvance] = useState(String(tour.advancePaid ?? 0));
  const expensePaidBy =
    tour.paymentMethod === 'company_direct'
      ? canApprove
        ? 'Company card'
        : 'Employee'
      : tour.paymentMethod === 'advance' && canApprove
        ? 'Advance'
        : 'Employee';
  const expensePaidByOptions =
    tour.paymentMethod === 'company_direct' && canApprove
      ? ['Company card', 'Employee']
      : tour.paymentMethod === 'advance'
        ? ['Advance', 'Employee']
        : ['Employee'];
  const billPaidByOptions =
    tour.paymentMethod === 'company_direct' && canApprove
      ? ['Vendor invoice', 'Company card', 'Employee']
      : expensePaidByOptions;
  const [e, setE] = useState({
    head: 'Travel',
    amount: '',
    date: tour.endDate,
    receipt: '',
    vendor: '',
    invoiceNo: '',
    paidBy: expensePaidBy,
    note: '',
  });
  const [b, setB] = useState({
    name: '',
    vendor: '',
    invoiceNo: '',
    category: 'Travel',
    amount: '',
    gst: '',
    date: tour.endDate,
    paidBy: tour.paymentMethod === 'company_direct' && canApprove ? 'Vendor invoice' : expensePaidBy,
    file: '',
    note: '',
  });
  const [settlementChannel, setSettlementChannel] = useState('payroll');
  const [settlementReference, setSettlementReference] = useState('');
  const bills = tour.bills ?? [];
  const expenses = tour.expenses ?? [];
  const expensesAwaitingDecision = expenses.some((expense) => !expense.approved && !expense.rejected);
  const billTotal = bills.reduce((s, x) => s + x.amount, 0);
  const expAmount = Math.max(0, Number(e.amount) || 0);
  const billAmount = Math.max(0, Number(b.amount) || 0);
  const billGst = Math.max(0, Number(b.gst) || 0);
  const locked = tour.status === 'Closed' || !!tour.encashment || !!tour.settlement;

  const auditPdf = () =>
    exportReportPdf({
      title: `Tour expense & bill audit — ${tour.id}`,
      subtitle: `${tour.employeeName} · ${tour.destination} · ${tour.startDate} → ${tour.endDate} · cost centre ${tour.costCentre}`,
      summary: [
        { label: 'Estimated', value: inr(tour.estimatedCost) },
        { label: 'Expenses booked', value: inr(t.all) },
        { label: 'Company paid', value: inr(t.companyPaid) },
        { label: 'Employee claim approved', value: inr(t.employeeApproved) },
        { label: 'Advance', value: inr(t.advance) },
        { label: 'Advance used', value: inr(t.advanceUsed) },
        { label: 'Encashable', value: inr(t.encashable) },
        { label: 'Bills attached', value: `${bills.length} · ${inr(billTotal)}` },
      ],
      columns: ['Kind', 'Ref', 'Date', 'Head', 'Vendor', 'Invoice', 'Paid by', 'Amount', 'GST', 'File', 'Status'],
      rows: [
        ...expenses.map((x) => [
          'Expense',
          x.id,
          x.date,
          x.head,
          x.vendor ?? '—',
          x.invoiceNo ?? '—',
          x.paidBy ?? 'Employee',
          inr(x.amount),
          '—',
          x.receipt || '—',
          reviewLabel(x),
        ]),
        ...bills.map((x) => [
          'Bill',
          x.id,
          x.date,
          x.category,
          x.vendor,
          x.invoiceNo,
          x.paidBy,
          inr(x.amount),
          inr(x.gst),
          x.file,
          x.linkedExpenseId ? `Linked ${x.linkedExpenseId}` : 'Attached',
        ]),
      ],
    });

  const review = (expense, stage, decision, reason) => {
    const result = reviewTourExpense(tour.id, expense.id, { stage, decision, reviewer: me.name, reason });
    toast(result.message);
  };

  const isRefund = t.refundable > 0;

  return (
    <Card style={{ gap: 10 }}>
      <Heading>Expenses & bills</Heading>
      <Muted style={{ fontSize: 12 }}>
        booked {inr(t.all)} · approved {inr(t.approved)} · advance {inr(t.advance)} · advance used{' '}
        {inr(t.advanceUsed)} · reimbursement due {inr(t.encashable)}
        {t.refundable ? ` · refundable ${inr(t.refundable)}` : ''} · {bills.length} bill(s) {inr(billTotal)}
      </Muted>
      <Actions
        items={[
          {
            title: 'Add expense',
            variant: 'outline',
            disabled: locked,
            onPress: () => setExpOpen(true),
          },
          {
            title: 'Add bill',
            variant: 'outline',
            disabled: !!tour.settlement || tour.status === 'Closed',
            onPress: () => setBillOpen(true),
          },
          { title: 'Audit PDF', variant: 'outline', onPress: auditPdf },
        ]}
      />
      {tour.encashment ? <Small>Already encashed — raise a separate claim</Small> : null}
      {!tour.encashment && tour.status === 'Closed' ? <Small>Tour is closed</Small> : null}
      <View>
        <Row label="Payment arrangement" value={paymentMethodName(tour.paymentMethod)} />
        <Row label="Company paid" value={inr(t.companyPaid)} />
        <Row label="Approved employee claim" value={inr(t.employeeApproved)} />
        <Row
          label={isRefund ? 'Advance refund due' : 'Reimbursement due'}
          value={inr(isRefund ? t.refundable : t.encashable)}
        />
      </View>

      {tour.settlement ? (
        <Box>
          <Chips>
            <Badge label="Settled" tone="success" />
          </Chips>
          <Muted style={{ fontSize: 12 }}>
            {tour.settlement.direction === 'refund' ? 'Employee refund' : 'Employee reimbursement'} ·{' '}
            {inr(tour.settlement.amount)} ·{' '}
            {tour.settlement.channel === 'payroll'
              ? 'Next payroll'
              : tour.settlement.channel === 'bank'
                ? 'Direct bank transfer'
                : 'Refund recorded'}
            {tour.settlement.reference ? ` · Ref ${tour.settlement.reference}` : ''}
          </Muted>
          <Small>
            by {tour.settlement.by} on {tour.settlement.on}
          </Small>
        </Box>
      ) : canSettle && tour.status === 'Completed' && (t.encashable > 0 || t.refundable > 0) ? (
        <Box>
          <Strong>{isRefund ? 'Record employee refund' : 'Settle employee reimbursement'}</Strong>
          <Small>Amount to settle: {inr(isRefund ? t.refundable : t.encashable)}</Small>
          {isRefund ? (
            <Chips>
              <Badge label="Refund from employee" tone="muted" />
            </Chips>
          ) : (
            <Select
              label="Payment channel"
              value={settlementChannel}
              onChange={setSettlementChannel}
              options={CHANNELS}
            />
          )}
          {!isRefund && settlementChannel === 'bank' ? (
            <Field
              label="Bank transfer reference"
              value={settlementReference}
              onChangeText={setSettlementReference}
              placeholder="Bank transfer reference"
            />
          ) : null}
          {expensesAwaitingDecision ? <Small>Approve or hold every expense before settlement</Small> : null}
          <Button
            title={isRefund ? 'Record refund' : 'Record payment'}
            disabled={
              expensesAwaitingDecision ||
              (t.encashable > 0 && settlementChannel === 'bank' && !settlementReference.trim())
            }
            onPress={() => {
              const result = recordTourSettlement(tour.id, {
                amount: isRefund ? t.refundable : t.encashable,
                direction: isRefund ? 'refund' : 'reimburse',
                channel: isRefund ? 'refund' : settlementChannel,
                reference: settlementReference,
                by: me.name,
              });
              toast(result.message);
            }}
          />
        </Box>
      ) : null}

      {canManageAdvance && (tour.paymentMethod === 'advance' || Number(tour.advancePaid) > 0) ? (
        <Box>
          <Field label="Advance paid (₹)" keyboardType="numeric" value={advance} onChangeText={setAdvance} />
          <Button
            title="Save"
            variant="outline"
            disabled={!!tour.encashment || !!tour.settlement}
            onPress={() => {
              const v = Number(advance);
              if (!(v >= 0)) {
                toast('Advance cannot be negative.');
                return;
              }
              setTourAdvance(tour.id, v);
              toast('Advance updated');
            }}
          />
        </Box>
      ) : null}

      {expenses.length > 0 ? <Small style={{ fontWeight: '700' }}>EXPENSES</Small> : null}
      {expenses.map((x) => {
        const open = !x.approved && !x.rejected && !tour.encashment && !tour.settlement && tour.status !== 'Closed';
        return (
          <Box key={x.id}>
            {/* Only the summary opens the record: the receipt viewer and buttons stay outside the tap area. */}
            <Pressable
              onPress={() => setDetail(x)}
              accessibilityLabel={`View expense ${x.id}`}
              style={({ pressed }) => ({ gap: 4, opacity: pressed ? 0.8 : 1 })}>
              <Chips style={{ justifyContent: 'space-between' }}>
                <Strong>{x.head} ›</Strong>
                <Strong>{inr(x.amount)}</Strong>
              </Chips>
              {x.note ? <Small>{x.note}</Small> : null}
              <Small>
                {x.date} · {x.vendor || '—'}
                {x.invoiceNo ? ` · ${x.invoiceNo}` : ''} · Paid by {x.paidBy ?? 'Employee'}
              </Small>
            </Pressable>
            {x.receipt ? (
              <AttachmentChips names={[x.receipt]} context={`Tour ${tour.id} receipt`} />
            ) : (
              <Small>Receipt —</Small>
            )}
            <Chips>
              <Badge label={reviewLabel(x)} tone={reviewTone(x)} />
            </Chips>
            {open ? (
              <Actions
                items={[
                  !x.hrVerified && isHrReviewer && { title: 'Verify', onPress: () => review(x, 'hr', 'verify') },
                  x.hrVerified &&
                    isFinanceReviewer && {
                      title: x.paidBy === 'Employee' ? 'Approve reimbursement' : 'Approve expense',
                      onPress: () => review(x, 'finance', 'approve'),
                    },
                  ((!x.hrVerified && isHrReviewer) || (x.hrVerified && isFinanceReviewer)) && {
                    title: 'Reject',
                    variant: 'outline',
                    onPress: () => setRejecting(x),
                  },
                ]}
              />
            ) : null}
            {(x.reviewHistory ?? []).map((action, index) => (
              <Small key={`${action.on}-${index}`} style={{ fontSize: 11 }}>
                {action.stage === 'hr' ? 'HR' : 'Finance'} · {action.decision} by {action.reviewer} on {action.on}
                {action.reason ? ` · ${action.reason}` : ''}
              </Small>
            ))}
          </Box>
        );
      })}

      {bills.length > 0 ? <Small style={{ fontWeight: '700' }}>BILLS (AUDIT)</Small> : null}
      {bills.map((x) => (
        <Box key={x.id}>
          <AttachmentChips names={[x.file]} context={`Tour ${tour.id} bill ${x.id}`} />
          <Muted style={{ fontSize: 12 }}>
            {x.vendor} · {x.invoiceNo} · {x.category} · {x.date}
          </Muted>
          <Chips style={{ alignItems: 'center' }}>
            <Strong>{inr(x.amount)}</Strong>
            {x.gst ? <Small>GST {inr(x.gst)}</Small> : null}
            <Badge label={x.paidBy} tone="muted" />
            <Small>by {x.uploadedBy}</Small>
            {x.linkedExpenseId ? <Badge label={`Linked ${x.linkedExpenseId}`} tone="success" /> : null}
          </Chips>
          <Actions
            items={[
              !x.linkedExpenseId && {
                title: isCompanyBill(x) ? 'Record cost' : 'Claim',
                variant: 'outline',
                disabled: !!tour.settlement,
                onPress: () => {
                  addBillAsExpense(tour.id, x.id, me.name);
                  toast(isCompanyBill(x) ? 'Company cost recorded for review' : 'Bill added to the employee claim');
                },
              },
              canApprove &&
                !tour.settlement && {
                  title: 'Remove bill',
                  variant: 'outline',
                  onPress: () => removeTourBill(tour.id, x.id),
                },
            ]}
          />
        </Box>
      ))}

      {expenses.length === 0 && bills.length === 0 ? <Muted>No expenses or bills yet.</Muted> : null}

      {detail ? (
        <RecordSheet
          onClose={() => setDetail(null)}
          title={`${detail.id} · ${detail.head}`}
          subtitle={`${tour.id} · ${tour.employeeName} · ${tour.destination}`}
          badges={<Badge label={detail.approved ? 'Approved' : 'Pending'} tone={detail.approved ? 'success' : 'muted'} />}
          record={{
            ...detail,
            paidBy: detail.paidBy ?? 'Employee',
            tour: tour.id,
            employee: tour.employeeName,
            destination: tour.destination,
            costCentre: tour.costCentre,
          }}
          labels={{
            invoiceNo: 'Invoice / ticket no.',
            paidBy: 'Paid by',
            receipt: 'Receipt file',
            addedBy: 'Added by',
            costCentre: 'Cost centre',
          }}
          sections={[
            { title: 'Expense', keys: ['id', 'head', 'date', 'amount', 'paidBy', 'approved', 'note'] },
            { title: 'Vendor & receipt', keys: ['vendor', 'invoiceNo', 'receipt', 'addedBy'] },
            { title: 'Tour', keys: ['tour', 'employee', 'destination', 'costCentre'] },
          ]}
        />
      ) : null}

      {rejecting ? (
        <ReasonSheet
          title="Reason for rejecting this expense?"
          onClose={() => setRejecting(null)}
          onSubmit={(reason) => review(rejecting, rejecting.hrVerified ? 'finance' : 'hr', 'reject', reason)}
        />
      ) : null}

      <Sheet
        visible={expOpen}
        title={`Add tour expense — ${tour.id}`}
        hint="Approved employee-paid expenses less unused advance become reimbursement due. Company-paid costs are excluded."
        action="Add expense"
        disabled={!(expAmount > 0) || !e.date || (e.paidBy === 'Employee' && !e.receipt)}
        onClose={() => setExpOpen(false)}
        onAction={() => {
          addTourExpense(tour.id, { ...e, amount: expAmount, addedBy: me.name });
          toast('Expense added');
          setExpOpen(false);
          setE({ ...e, amount: '', receipt: '', invoiceNo: '', note: '' });
        }}>
        <Select label="Head" value={e.head} onChange={(v) => setE({ ...e, head: v })} options={options(HEADS)} />
        <DateField label="Date" value={e.date} onChange={(v) => setE({ ...e, date: v })} />
        <Field
          label="Amount (₹) *"
          keyboardType="numeric"
          value={e.amount}
          onChangeText={(v) => setE({ ...e, amount: v })}
        />
        <Select
          label="Paid by"
          value={e.paidBy}
          onChange={(v) => setE({ ...e, paidBy: v })}
          options={options(expensePaidByOptions)}
        />
        <Field label="Vendor" value={e.vendor} onChangeText={(v) => setE({ ...e, vendor: v })} />
        <Field label="Invoice / ticket no." value={e.invoiceNo} onChangeText={(v) => setE({ ...e, invoiceNo: v })} />
        <FilePick
          label={e.paidBy === 'Employee' ? 'Receipt file *' : 'Receipt file'}
          value={e.receipt}
          onChange={(v) => setE((cur) => ({ ...cur, receipt: v }))}
          hint={
            e.paidBy === 'Employee'
              ? 'Required for a personal reimbursement claim.'
              : 'Attach the vendor or advance receipt when available.'
          }
        />
        <Field label="Note" value={e.note} onChangeText={(v) => setE({ ...e, note: v })} />
      </Sheet>

      <Sheet
        visible={billOpen}
        title={`Attach bill — ${tour.id}`}
        hint="Bills are kept on the tour for reimbursement (claim it as an expense) and the financial audit trail."
        action="Attach bill"
        disabled={!b.file || !(billAmount > 0) || !b.vendor.trim() || billGst > billAmount}
        onClose={() => setBillOpen(false)}
        onAction={() => {
          addTourBill(tour.id, { ...b, amount: billAmount, gst: billGst, uploadedBy: me.name });
          toast('Bill attached to the tour');
          setBillOpen(false);
          setB({ ...b, file: '', name: '', invoiceNo: '', amount: '', gst: '', note: '' });
        }}>
        <FilePick
          label="Bill file *"
          button="Upload bill"
          type={['application/pdf', 'image/jpeg', 'image/png']}
          value={b.file}
          onChange={(f) => setB((cur) => ({ ...cur, file: f, name: cur.name || f }))}
        />
        <Field
          label="Vendor *"
          value={b.vendor}
          onChangeText={(v) => setB({ ...b, vendor: v })}
          placeholder="IndiGo / Taj / Uber…"
        />
        <Field label="Invoice no." value={b.invoiceNo} onChangeText={(v) => setB({ ...b, invoiceNo: v })} />
        <Select label="Category" value={b.category} onChange={(v) => setB({ ...b, category: v })} options={options(HEADS)} />
        <DateField label="Date" value={b.date} onChange={(v) => setB({ ...b, date: v })} />
        <Field
          label="Amount (₹) *"
          keyboardType="numeric"
          value={b.amount}
          onChangeText={(v) => setB({ ...b, amount: v })}
        />
        <Field label="GST (₹)" keyboardType="numeric" value={b.gst} onChangeText={(v) => setB({ ...b, gst: v })} />
        <Select
          label="Paid by"
          value={b.paidBy}
          onChange={(v) => setB({ ...b, paidBy: v })}
          options={options(billPaidByOptions)}
        />
        <Field label="Note" value={b.note} onChangeText={(v) => setB({ ...b, note: v })} />
      </Sheet>
    </Card>
  );
}
