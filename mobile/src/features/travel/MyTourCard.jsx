import { useState } from 'react';
import { Alert, Pressable } from 'react-native';
import { Body, Chips, Small, Strong } from '@/features/travel/shared';
import { AttachedBills, ChainBadges, OutcomeOfVisit, StatusBadge } from '@/features/travel/tour-parts';
import { Button, Card, Field } from '@/ui/components';
import { Badge, toISODate } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { submitTourOutcome, withdrawTour } from '@/web/features/travel/data/tour-data';
import { inr } from '@/web/lib/store';

const paymentMethodLabel = (value) =>
  ({
    company_direct: 'Company pays directly',
    advance: 'Company advance',
    employee_reimbursement: 'You pay & claim',
  })[value] ?? 'You pay & claim';

/** Outcomes, expenses and bills open for approved tours the person travels on. */
export const canWorkOnTour = (t, me) =>
  ['Approved', 'Completed', 'Closed'].includes(t.status) &&
  (t.employeeId === me.id || Boolean(t.travellers?.some((traveller) => traveller.id === me.id)));

function SubmitOutcome({ tourId, startDate }) {
  const [open, setOpen] = useState(false);
  const started = toISODate(new Date()) >= startDate;
  const [outcome, setOutcome] = useState('');
  const [fileName, setFileName] = useState('');
  return (
    <>
      <Button title="Submit Outcome" disabled={!started} onPress={() => setOpen(true)} />
      {started ? null : <Small>Available once the tour starts on {startDate}</Small>}
      <Sheet
        visible={open}
        title="Outcome of visit"
        hint="Summarise the visit and attach proof of document (receipts, visit report)."
        action="Submit"
        disabled={!outcome.trim()}
        onClose={() => setOpen(false)}
        onAction={() => {
          submitTourOutcome(
            tourId,
            outcome.trim(),
            fileName.trim() ? [{ name: fileName.trim(), url: '#' }] : [],
          );
          Alert.alert('My Tours', 'Outcome submitted');
          setOpen(false);
          setOutcome('');
          setFileName('');
        }}>
        <Field
          label="Outcome"
          multiline
          value={outcome}
          onChangeText={setOutcome}
          placeholder="What was achieved during this tour?"
        />
        <Field
          label="Proof of document (file name — upload is presentation-only in this prototype)"
          value={fileName}
          onChangeText={setFileName}
          placeholder="e.g. hotel-receipt.pdf"
          autoCapitalize="none"
        />
      </Sheet>
    </>
  );
}

/** One of my tours: status, approval trail, bills and (for the requester) withdraw / submit outcome. */
export function MyTourCard({ tour: t, me, onOpen }) {
  const c = useColors();
  const own = t.employeeId === me.id;
  const untouched = !t.chain.some((s) => s.status === 'Approved' || s.status === 'Rejected');
  return (
    <Card style={{ gap: 8 }}>
      <Strong style={{ fontSize: 15 }}>{t.destination}</Strong>
      <Chips>
        <StatusBadge status={t.status} />
        <Badge label={paymentMethodLabel(t.paymentMethod)} tone="muted" />
        {own ? null : <Badge label={`Co-traveller · requested by ${t.employeeName}`} tone="muted" />}
      </Chips>
      <Small>
        {t.id} · {t.startDate} → {t.endDate} · {t.mode} · {inr(t.estimatedCost)}
      </Small>
      <Body>{t.purpose}</Body>
      {own && t.status === 'Pending Approval' && untouched ? (
        <Button
          title="Withdraw"
          variant="outline"
          onPress={() => {
            withdrawTour(t.id);
            Alert.alert('My Tours', 'Tour request withdrawn');
          }}
        />
      ) : null}
      {own && t.status === 'Approved' ? <SubmitOutcome tourId={t.id} startDate={t.startDate} /> : null}
      <ChainBadges chain={t.chain} />
      <AttachedBills tour={t} />
      <OutcomeOfVisit tour={t} />
      {onOpen && canWorkOnTour(t, me) ? (
        <Pressable onPress={onOpen} hitSlop={6}>
          <Strong style={{ color: c.primary }}>Outcomes, expenses & bills ›</Strong>
        </Pressable>
      ) : null}
    </Card>
  );
}
