// Org-side Tours workspace: every tour request for this organisation. Employee requests go HR → Finance; HR
// assignments go Finance → HR dispatch.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CreateTourSheet } from '@/features/travel/CreateTourSheet';
import { Actions, Body, Box, Chips, Heading, ReasonSheet, Small, Strong, TileGrid } from '@/features/travel/shared';
import { options, StatusBadge, toast, AttachedBills } from '@/features/travel/tour-parts';
import { TourCard } from '@/features/travel/TourCard';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Badge, Select } from '@/ui/kit';
import { chainSummary, currentStep } from '@/web/features/administration/data/approval-chain';
import { canDecideTour, decideTour, tourExpenseTotals } from '@/web/features/travel/data/tour-data';
import { exportCsv, exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

export const tourHref = (id) => `/admin/tours/${encodeURIComponent(id)}`;

const paymentModeName = (value) =>
  ({
    company_direct: 'Company pays directly',
    advance: 'Company advance',
    employee_reimbursement: 'Employee reimbursement',
  })[value] ?? 'Employee reimbursement';

const STATUSES = ['Pending Approval', 'Pending HR Dispatch', 'Approved', 'Completed', 'Closed', 'Rejected'];

const PAY_MODES = [
  { key: 'employee_reimbursement', label: 'Employee pays personally', createLabel: null },
  { key: 'company_direct', label: 'Company pays directly', createLabel: 'Create company booking' },
  { key: 'advance', label: 'Company gives advance', createLabel: 'Issue travel advance' },
];

/** Admin: tours split by who pays, with the matching "create" button. */
function PayModes({ tours, onCreate, onOpen }) {
  const [tab, setTab] = useState('employee_reimbursement');
  const rowsOf = (key) =>
    tours.filter((t) => t.paymentMethod === key && (key !== 'employee_reimbursement' || !t.assignedBy));
  const mode = PAY_MODES.find((m) => m.key === tab);
  const rows = rowsOf(tab);
  return (
    <Card style={{ gap: 10 }}>
      <ChipRow
        value={tab}
        onChange={setTab}
        options={PAY_MODES.map((m) => ({ value: m.key, label: `${m.label} (${rowsOf(m.key).length})` }))}
      />
      <Heading>{mode.label}</Heading>
      {mode.createLabel ? <Button title={mode.createLabel} onPress={() => onCreate(mode.key)} /> : null}
      {rows.map((t) =>
        tab === 'employee_reimbursement' ? (
          <Box key={t.id} onPress={() => onOpen(t.id)}>
            <Strong>{t.employeeName}</Strong>
            <Small>
              {t.id} · {t.destination}
            </Small>
            <Small>{t.purpose}</Small>
            <View>
              <Row label="Travel dates" value={`${t.startDate} → ${t.endDate}`} />
              <Row label="Estimate" value={inr(t.estimatedCost)} />
            </View>
            <Chips>
              <StatusBadge status={t.status} />
            </Chips>
          </Box>
        ) : (
          <Box key={t.id} onPress={() => onOpen(t.id)}>
            <Strong>{t.employeeName}</Strong>
            <Small>
              {t.id} · {t.destination} · {t.startDate} → {t.endDate}
            </Small>
            <Chips>
              <StatusBadge status={t.status} />
            </Chips>
          </Box>
        ),
      )}
      {rows.length ? null : (
        <Muted>{tab === 'employee_reimbursement' ? 'No employee requests yet.' : 'No assignments yet.'}</Muted>
      )}
    </Card>
  );
}

/** HR / Finance: the requests waiting for this desk. */
function RequestQueue({ finance, tours, me, canApprove, canReject }) {
  const [rejecting, setRejecting] = useState(null);
  const decide = (id, decision, reason) => toast(decideTour(id, me.id, decision, reason).message);
  return (
    <Card style={{ gap: 10 }}>
      <Heading>{finance ? 'Employee requests forwarded by HR' : 'Employee requests awaiting HR'}</Heading>
      <Chips>
        <Badge label={`${tours.length} pending`} tone="muted" />
      </Chips>
      {tours.length === 0 ? (
        <Muted>
          {finance ? 'No employee requests are waiting for Finance.' : 'No employee tour requests are waiting for HR.'}
        </Muted>
      ) : null}
      {tours.map((t) => (
        <Box key={t.id}>
          <Strong>
            {t.employeeName} · {t.destination}
          </Strong>
          <Small>
            {t.id} · {t.startDate} → {t.endDate} · {t.mode}
            {finance ? '' : ` · Estimate ${inr(t.estimatedCost)}`}
          </Small>
          <Body>{t.purpose}</Body>
          <Chips>
            {finance ? <Badge label={`Requested budget ${inr(t.estimatedCost)}`} tone="muted" /> : null}
            <Badge label={paymentModeName(t.paymentMethod)} tone="muted" />
          </Chips>
          {finance ? null : <AttachedBills tour={t} />}
          <Actions
            items={[
              canApprove && {
                title: finance ? 'Approve request' : 'Approve & send to Finance',
                onPress: () => decide(t.id, 'Approved'),
              },
              canReject && { title: 'Reject', variant: 'outline', onPress: () => setRejecting(t.id) },
            ]}
          />
        </Box>
      ))}
      {rejecting ? (
        <ReasonSheet
          title="Reason for rejecting this tour request?"
          onClose={() => setRejecting(null)}
          onSubmit={(reason) => decide(rejecting, 'Rejected', reason)}
        />
      ) : null}
    </Card>
  );
}

/** HR / Finance: claim and settlement KPIs with the cost snapshot of the first eight tours. */
function Overview({ audience, tours, onOpen }) {
  const hr = audience === 'hr';
  const finance = audience === 'finance';
  const expenseLines = tours.flatMap((tour) => (tour.expenses ?? []).map((expense) => ({ tour, expense })));
  const pendingExpenses = expenseLines.filter(({ expense }) => !expense.approved && !expense.rejected);
  const hrQueueCount = pendingExpenses.filter(({ expense }) => !expense.hrVerified).length;
  const financeQueueCount = pendingExpenses.filter(({ expense }) => expense.hrVerified).length;
  const pendingSettlement = tours.filter(
    (tour) =>
      tour.status === 'Completed' &&
      !tour.encashment &&
      !tour.settlement &&
      (tourExpenseTotals(tour).encashable > 0 || tourExpenseTotals(tour).refundable > 0),
  );
  const companyPaid = (tour) => tourExpenseTotals(tour).companyPaid;
  const employeeClaims = (tour) =>
    (tour.expenses ?? [])
      .filter((expense) => expense.paidBy === 'Employee')
      .reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
  const sum = (list, pick) => list.reduce((s, tour) => s + pick(tour), 0);

  const tiles = [
    hr
      ? { label: 'Claims to verify', value: String(hrQueueCount), hint: 'Waiting for HR receipt verification' }
      : finance
        ? { label: 'Claims to approve', value: String(financeQueueCount), hint: 'HR verified; awaiting Finance' }
        : { label: 'Claims in review', value: String(pendingExpenses.length), hint: 'Waiting for HR or Finance' },
    hr
      ? { label: 'With Finance', value: String(financeQueueCount), hint: 'HR review is complete' }
      : finance
        ? {
            label: 'Reimbursement due',
            value: inr(sum(pendingSettlement, (t) => tourExpenseTotals(t).encashable)),
            hint: 'Approved employee expenses less unused advance',
          }
        : {
            label: 'Approved expenses',
            value: inr(sum(tours, (t) => tourExpenseTotals(t).approved)),
            hint: 'Approved across visible tours',
          },
    finance
      ? {
          label: 'Advance refunds',
          value: inr(sum(pendingSettlement, (t) => tourExpenseTotals(t).refundable)),
          hint: 'Unused advance to recover',
        }
      : {
          label: 'Settlement due',
          value: inr(sum(pendingSettlement, (t) => tourExpenseTotals(t).encashable + tourExpenseTotals(t).refundable)),
          hint: `${pendingSettlement.length} tour(s) with balance due`,
        },
    { label: 'Company paid', value: inr(sum(tours, companyPaid)), hint: 'Company card and vendor paid' },
  ];
  const icons = ['receipt-outline', 'checkmark-outline', 'cash-outline', 'wallet-outline'];

  return (
    <>
      <Card style={{ gap: 8 }}>
        <Heading>
          {hr
            ? 'HR expense verification queue'
            : finance
              ? 'Finance approval & settlement queue'
              : 'Travel administration overview'}
        </Heading>
        <Muted>
          {hr
            ? 'Open a tour below, verify each receipt, or reject with a reason. Verified claims move to Finance.'
            : finance
              ? 'Only HR-verified claims can be approved. Reconcile advances, then record payroll or bank settlement.'
              : 'Create and assign tours, follow review progress, and monitor company costs and employee settlements.'}
        </Muted>
        <Chips>
          <Badge label={`${tours.length} tours in scope`} tone="muted" />
        </Chips>
      </Card>
      <TileGrid tiles={tiles.map((t, i) => ({ ...t, icon: icons[i] }))} />
      <Card style={{ gap: 10 }}>
        <Heading>Tour cost and settlement snapshot</Heading>
        {tours.length === 0 ? <Muted>No tours available in your scope.</Muted> : null}
        {tours.slice(0, 8).map((tour) => {
          const totals = tourExpenseTotals(tour);
          const settlementStatus =
            tour.settlement || tour.encashment
              ? 'Settled'
              : tour.status !== 'Completed'
                ? 'Travel not completed'
                : totals.encashable > 0
                  ? 'Awaiting settlement'
                  : totals.refundable > 0
                    ? 'Refund due'
                    : 'No balance due';
          return (
            <Box key={tour.id} onPress={() => onOpen(tour.id)}>
              <Strong>{tour.destination}</Strong>
              <Small>
                {tour.id} · {tour.employeeName} · {tour.startDate} → {tour.endDate}
              </Small>
              <Small style={{ fontSize: 11 }}>{paymentModeName(tour.paymentMethod)}</Small>
              <View>
                <Row label="Estimated" value={inr(tour.estimatedCost)} />
                <Row label="Company paid" value={inr(companyPaid(tour))} />
                <Row label="Employee claims" value={inr(employeeClaims(tour))} />
                <Row label="Approved" value={inr(totals.approved)} />
                <Row label="Advance" value={inr(totals.advance)} />
                <Row label="Balance due" value={inr(totals.encashable || totals.refundable)} />
              </View>
              <Chips>
                <Badge label={settlementStatus} tone={tour.encashment ? 'success' : 'muted'} />
              </Chips>
            </Box>
          );
        })}
        {tours.length > 8 ? (
          <Small>Showing 8 of {tours.length}. Use the tour register below to search and filter the full list.</Small>
        ) : null}
      </Card>
    </>
  );
}

/** Organisation-wide audit export of every tour's expenses and bills. */
function TourAuditButtons({ tours }) {
  const rows = tours.flatMap((t) => [
    ...(t.expenses ?? []).map((x) => [
      t.id,
      t.employeeName,
      t.destination,
      `${t.startDate} → ${t.endDate}`,
      t.costCentre,
      'Expense',
      x.id,
      x.date,
      x.head,
      x.vendor ?? '',
      x.invoiceNo ?? '',
      x.paidBy ?? 'Employee',
      x.amount,
      0,
      x.receipt || '',
      x.approved ? 'Finance approved' : x.rejected ? 'Rejected' : x.hrVerified ? 'Awaiting Finance' : 'Awaiting HR',
    ]),
    ...(t.bills ?? []).map((x) => [
      t.id,
      t.employeeName,
      t.destination,
      `${t.startDate} → ${t.endDate}`,
      t.costCentre,
      'Bill',
      x.id,
      x.date,
      x.category,
      x.vendor,
      x.invoiceNo,
      x.paidBy,
      x.amount,
      x.gst,
      x.file,
      x.linkedExpenseId ? `Claimed ${x.linkedExpenseId}` : 'Attached',
    ]),
  ]);
  const cols = [
    'Tour',
    'Employee',
    'Destination',
    'Dates',
    'Cost centre',
    'Kind',
    'Ref',
    'Date',
    'Head',
    'Vendor',
    'Invoice',
    'Paid by',
    'Amount',
    'GST',
    'File',
    'Status',
  ];
  const total = tours.reduce((s, t) => s + tourExpenseTotals(t).approved, 0);
  return (
    <Actions
      items={[
        {
          title: 'Audit CSV',
          variant: 'outline',
          disabled: !rows.length,
          // The share sheet is the confirmation on a phone (web: toast "Audit CSV exported").
          onPress: () => exportCsv('tour-expense-audit', cols, rows),
        },
        {
          title: 'Audit register PDF',
          variant: 'outline',
          disabled: !rows.length,
          onPress: () =>
            exportReportPdf({
              title: 'Tour expenses & bills — audit register',
              subtitle: `${tours.length} tours · ${rows.length} lines · approved expenses ${inr(total)}`,
              summary: [
                { label: 'Tours', value: String(tours.length) },
                { label: 'Approved expenses', value: inr(total) },
                { label: 'Bills on file', value: String(tours.reduce((s, t) => s + (t.bills?.length ?? 0), 0)) },
                { label: 'Advances', value: inr(tours.reduce((s, t) => s + (t.advancePaid ?? 0), 0)) },
              ],
              columns: cols,
              rows: rows.map((r) => r.map((v, i) => (i === 12 || i === 13 ? inr(Number(v)) : v))),
            }),
        },
      ]}
    />
  );
}

export function TourWorkspace({ access }) {
  const router = useRouter();
  const { me, tours, audience, canCreateTour, canApproveTour, canRejectTour, canExportTours } = access;
  const [q, setQ] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [create, setCreate] = useState(false);
  const [createMethod, setCreateMethod] = useState('company_direct');
  const openTour = (id) => router.push(tourHref(id));

  const filtered = tours.filter((t) => {
    const matchesQ = [t.id, t.employeeName, t.destination, t.purpose].join(' ').toLowerCase().includes(q.toLowerCase());
    const matchesStage = stageFilter === 'all' || t.status === stageFilter;
    return matchesQ && matchesStage;
  });
  const pendingMine = tours.filter((t) => canDecideTour(t, me)).length;
  const queueFor = (roles) =>
    tours.filter(
      (t) => t.status === 'Pending Approval' && roles.includes(currentStep(t.chain)?.role) && canDecideTour(t, me),
    );
  const spend = tours.reduce((s, t) => s + t.estimatedCost, 0);

  return (
    <>
      {audience === 'admin' && canCreateTour ? (
        <PayModes
          tours={tours}
          onOpen={openTour}
          onCreate={(method) => {
            setCreateMethod(method);
            setCreate(true);
          }}
        />
      ) : null}
      {audience === 'hr' ? (
        <RequestQueue
          tours={queueFor(['HR', 'HR Manager'])}
          me={me}
          canApprove={canApproveTour}
          canReject={canRejectTour}
        />
      ) : null}
      {audience === 'finance' ? (
        <RequestQueue
          finance
          tours={queueFor(['CFO', 'Finance Manager'])}
          me={me}
          canApprove={canApproveTour}
          canReject={canRejectTour}
        />
      ) : null}
      {audience !== 'admin' ? <Overview audience={audience} tours={tours} onOpen={openTour} /> : null}
      {audience !== 'admin' ? (
        <TileGrid
          tiles={[
            { icon: 'airplane-outline', label: 'Total tours', value: String(tours.length) },
            { icon: 'time-outline', label: 'Pending my approval', value: String(pendingMine), tone: 'warning' },
            {
              icon: 'checkmark-done-outline',
              label: 'Completed',
              value: String(tours.filter((t) => t.status === 'Completed' || t.status === 'Closed').length),
              tone: 'info',
            },
            { icon: 'cash-outline', label: 'Total estimated spend', value: inr(spend), tone: 'gold' },
          ]}
        />
      ) : null}

      <View style={{ gap: 4 }}>
        <Heading>All Tours</Heading>
        <Muted>Every request across the organisation, filterable by stage.</Muted>
      </View>
      {canCreateTour && audience !== 'admin' ? (
        <Button title="Create & assign tour" onPress={() => setCreate(true)} />
      ) : null}
      {canExportTours ? <TourAuditButtons tours={tours} /> : null}
      {canExportTours ? (
        <Button
          title="Tours PDF"
          variant="outline"
          onPress={() =>
            exportReportPdf({
              title: 'Tour Requests',
              subtitle: 'All tours and current approval stage',
              columns: ['Tour', 'Employee', 'Destination', 'Dates', 'Estimated', 'Expenses', 'Stage', 'Status'],
              rows: tours.map((t) => [
                t.id,
                t.employeeName,
                t.destination,
                `${t.startDate} to ${t.endDate}`,
                inr(t.estimatedCost),
                inr((t.expenses ?? []).reduce((s, x) => s + x.amount, 0)),
                chainSummary(t.chain),
                t.status,
              ]),
            })
          }
        />
      ) : null}
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Search employee, destination, purpose…" />
      <Select
        label="Status"
        value={stageFilter}
        onChange={setStageFilter}
        options={[{ value: 'all', label: 'All statuses' }, ...options(STATUSES)]}
      />
      {filtered.length === 0 ? <Muted>No tours match this filter.</Muted> : null}
      {filtered.map((t) => (
        <TourCard key={t.id} tour={t} access={access} onOpen={() => openTour(t.id)} />
      ))}
      <CreateTourSheet
        key={createMethod}
        visible={create}
        onClose={() => setCreate(false)}
        initialPaymentMethod={createMethod}
      />
    </>
  );
}
