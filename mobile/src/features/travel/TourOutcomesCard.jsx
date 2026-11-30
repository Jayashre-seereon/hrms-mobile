import { useState } from 'react';
import { View } from 'react-native';
import { FilePick } from '@/features/travel/attachments';
import { Box, Heading, Small, Strong } from '@/features/travel/shared';
import { HEADS, options, toast } from '@/features/travel/tour-parts';
import { Button, Card, Field, Muted, Row } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { addReimbursement, reimbursementStore } from '@/web/features/finance/data/claims-data';
import {
  addTourExpense,
  markEncashed,
  submitTourOutcomes,
  tourExpenseTotals,
  tourRoi,
} from '@/web/features/travel/data/tour-data';
import { inr } from '@/web/lib/store';

const BLANK = {
  revenueGenerated: 0,
  revenueSaved: 0,
  targetRevenue: 0,
  targetSavings: 0,
  dealsClosed: 0,
  leads: 0,
  notes: '',
};

const NUMBER_FIELDS = [
  ['targetRevenue', 'Target revenue (₹)'],
  ['revenueGenerated', 'Revenue generated (₹)'],
  ['targetSavings', 'Target savings (₹)'],
  ['revenueSaved', 'Revenue / cost saved (₹)'],
  ['dealsClosed', 'Deals closed'],
  ['leads', 'Leads'],
];

/** Target / actual / variance for one measure. */
function Compare({ label, actual, target }) {
  const c = useColors();
  const d = actual - target;
  return (
    <Box>
      <Small style={{ fontWeight: '700', textTransform: 'uppercase' }}>{label}</Small>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[
          ['Target', inr(target), c.text],
          ['Actual', inr(actual), c.text],
          ['Variance', `${d >= 0 ? '+' : '−'}${inr(Math.abs(d))}`, d >= 0 ? c.primary : c.danger],
        ].map(([k, v, color]) => (
          <View key={k} style={{ flex: 1 }}>
            <Small>{k}</Small>
            <Strong style={{ color, fontSize: 13 }}>{v}</Strong>
          </View>
        ))}
      </View>
    </Box>
  );
}

/** Tour outcomes (revenue vs target) and the petty-cash encashment of approved expenses. */
export function TourOutcomesCard({ tour, canEdit }) {
  const [open, setOpen] = useState(false);
  const [o, setO] = useState(tour.outcomes ?? BLANK);
  const [exp, setExp] = useState(false);
  const [e, setE] = useState({ head: 'Travel', amount: '', date: tour.endDate, receipt: '' });
  const t = tourExpenseTotals(tour);
  const roi = tourRoi(tour);
  const editable = canEdit && ['Completed', 'Closed', 'Approved'].includes(tour.status);

  const encash = () => {
    const d = new Date();
    addReimbursement({
      empId: tour.employeeId,
      employee: tour.employeeName,
      name: `Tour ${tour.id} expenses`,
      type: 'Petty Cash',
      category: 'Travel',
      amount: t.encashable,
      date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      document: (tour.expenses ?? [])
        .map((x) => x.receipt)
        .filter(Boolean)
        .join(', '),
      description: `Petty cash encashment for ${tour.destination} (${tour.startDate} → ${tour.endDate}); approved expenses ${inr(t.approved)} less advance ${inr(t.advance)}.`,
    });
    // Record the id of the claim that was actually raised.
    const claimId = reimbursementStore.get()[0]?.id ?? '—';
    markEncashed(tour.id, t.encashable, claimId);
    toast(`Petty cash claim raised for ${inr(t.encashable)} — routed Manager → HR → Accounts`);
  };

  return (
    <>
      <Card style={{ gap: 10 }}>
        <Heading>Tour outcomes — revenue generated / saved</Heading>
        {tour.outcomes ? (
          <>
            <Compare
              label="Revenue generated"
              actual={tour.outcomes.revenueGenerated}
              target={tour.outcomes.targetRevenue}
            />
            <Compare
              label="Revenue / cost saved"
              actual={tour.outcomes.revenueSaved}
              target={tour.outcomes.targetSavings}
            />
            <View>
              <Row label="Tour cost (approved)" value={inr(roi.cost)} />
              <Row label="Total gain" value={inr(roi.gain)} />
              <Row label="ROI" value={`${roi.roi} %`} />
              <Row label="Deals / leads" value={`${tour.outcomes.dealsClosed} / ${tour.outcomes.leads}`} />
            </View>
            {tour.outcomes.notes ? <Small>{tour.outcomes.notes}</Small> : null}
          </>
        ) : (
          <Muted>No outcomes recorded yet.</Muted>
        )}
        {editable ? (
          <Button
            title={tour.outcomes ? 'Update' : 'Record outcomes'}
            variant="outline"
            onPress={() => {
              setO(tour.outcomes ?? BLANK);
              setOpen(true);
            }}
          />
        ) : null}
      </Card>

      <Card style={{ gap: 10 }}>
        <Heading>Travel & tour expenses → petty cash encashment</Heading>
        <View>
          <Row label="Claimed" value={inr(t.all)} />
          <Row label="Approved" value={inr(t.approved)} />
          <Row label="Advance paid" value={inr(t.advance)} />
          <Row label="Encashable (petty cash)" value={inr(t.encashable)} />
          <Row label="Refund to company" value={inr(t.refundable)} />
        </View>
        {canEdit && !tour.encashment ? (
          <Button title="Add expense" variant="outline" onPress={() => setExp(true)} />
        ) : null}
        {tour.encashment ? (
          <Strong>
            Encashed {inr(tour.encashment.amount)} via petty cash claim {tour.encashment.claimId} on{' '}
            {tour.encashment.on}.
          </Strong>
        ) : canEdit && t.encashable > 0 ? (
          <Button title={`Encash ${inr(t.encashable)} as petty cash`} onPress={encash} />
        ) : null}
      </Card>

      <Sheet
        visible={open}
        title="Tour outcomes"
        hint="Revenue generated / saved against the target set at approval. Feeds the tour ROI report."
        action="Save"
        onClose={() => setOpen(false)}
        onAction={() => {
          const numbers = Object.fromEntries(NUMBER_FIELDS.map(([k]) => [k, Math.max(0, Number(o[k]) || 0)]));
          submitTourOutcomes(tour.id, { ...o, ...numbers });
          setOpen(false);
          toast('Outcomes recorded');
        }}>
        {NUMBER_FIELDS.map(([k, label]) => (
          <Field
            key={k}
            label={label}
            keyboardType="numeric"
            value={String(o[k] ?? '')}
            onChangeText={(v) => setO((cur) => ({ ...cur, [k]: v.replace(/^0+(?=\d)/, '') }))}
          />
        ))}
        <Field label="Notes" multiline value={o.notes} onChangeText={(v) => setO((cur) => ({ ...cur, notes: v }))} />
      </Sheet>

      <Sheet
        visible={exp}
        title="Add tour expense"
        hint="Attach the receipt; approved expenses less any advance become the petty-cash encashment."
        action="Add"
        disabled={!(Number(e.amount) > 0)}
        onClose={() => setExp(false)}
        onAction={() => {
          addTourExpense(tour.id, { ...e, amount: Number(e.amount) });
          setExp(false);
          toast('Expense added');
        }}>
        <Select label="Head" value={e.head} onChange={(v) => setE({ ...e, head: v })} options={options(HEADS)} />
        <Field
          label="Amount (₹)"
          keyboardType="numeric"
          value={e.amount}
          onChangeText={(v) => setE({ ...e, amount: v })}
        />
        <DateField label="Date" value={e.date} onChange={(v) => setE({ ...e, date: v })} />
        <FilePick label="Receipt" value={e.receipt} onChange={(v) => setE((cur) => ({ ...cur, receipt: v }))} />
      </Sheet>
    </>
  );
}
