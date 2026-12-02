import { useState } from 'react';
import { Alert, View } from 'react-native';
import { FilePick } from '@/features/travel/attachments';
import { Box, Heading, Small, Strong } from '@/features/travel/shared';
import { options } from '@/features/travel/tour-parts';
import { Button, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { departmentByName } from '@/web/features/organization/data/dept-data';
import { submitTour, TOUR_MODES, validateTourInput } from '@/web/features/travel/data/tour-data';
import { inr } from '@/web/lib/store';

const BILL_HEADS = ['Travel', 'Lodging', 'Food', 'Local conveyance', 'Other'];
let billKey = 0;
const blankTourBill = () => ({
  key: ++billKey,
  head: 'Travel',
  date: '',
  vendor: '',
  amount: '',
  receipt: '',
  note: '',
});

/** "Request Tour" (employee). Kept mounted so that a half-filled request survives Cancel, as on the web. */
export function RequestTourSheet({ visible, onClose }) {
  const me = useCurrentUser();
  const [purpose, setPurpose] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [mode, setMode] = useState('Road');
  const [bills, setBills] = useState(() => [blankTourBill()]);
  const setBill = (key, patch) =>
    setBills((current) => current.map((bill) => (bill.key === key ? { ...bill, ...patch } : bill)));
  const billRows = bills.filter((bill) =>
    [bill.date, bill.vendor, bill.amount, bill.receipt, bill.note].some((value) => String(value ?? '').trim()),
  );
  const invalidBill = billRows.some(
    (bill) => !bill.date || !bill.vendor.trim() || !(Number(bill.amount) > 0) || !bill.receipt,
  );
  const billTotal = billRows.reduce((sum, bill) => sum + (Number(bill.amount) || 0), 0);
  const problem = validateTourInput({
    purpose,
    destination,
    startDate,
    endDate,
    mode,
    estimatedCost: billTotal,
    costCentre: departmentByName(me.dept, me.orgId)?.costCentre ?? '',
  });
  const valid = !problem && billRows.length > 0;

  const submit = () => {
    try {
      submitTour({
        employeeId: me.id,
        purpose: purpose.trim(),
        destination: destination.trim(),
        startDate,
        endDate,
        mode,
        estimatedCost: billTotal,
        costCentre: departmentByName(me.dept, me.orgId)?.costCentre ?? '—',
        expenses: billRows.map((bill) => ({
          head: bill.head,
          date: bill.date,
          vendor: bill.vendor.trim(),
          amount: Number(bill.amount),
          receipt: bill.receipt,
          paidBy: 'Employee',
          note: bill.note.trim(),
        })),
      });
    } catch (err) {
      Alert.alert('My Tours', err.message);
      return;
    }
    Alert.alert('My Tours', 'Tour request submitted — tracking approvals now');
    onClose();
    setPurpose('');
    setDestination('');
    setStartDate('');
    setEndDate('');
    setBills([blankTourBill()]);
  };

  return (
    <Sheet
      visible={visible}
      title="Request a business tour"
      hint="Attach train, flight, hotel, or other travel bills now, or add them later from your tour."
      action="Submit request"
      disabled={!valid || invalidBill}
      onAction={submit}
      onClose={onClose}>
      <Field
        label="Purpose of visit"
        multiline
        value={purpose}
        onChangeText={setPurpose}
        placeholder="Why is this tour needed?"
      />
      <Field label="Destination" value={destination} onChangeText={setDestination} placeholder="Site / city, state" />
      <DateField
        label="Start date"
        value={startDate}
        onChange={(v) => {
          setStartDate(v);
          if (!endDate || endDate < v) setEndDate(v);
        }}
      />
      <DateField
        label="End date"
        value={endDate}
        onChange={setEndDate}
        minimumDate={startDate ? new Date(`${startDate}T00:00:00`) : undefined}
      />
      <Select label="Mode of travel" value={mode} onChange={setMode} options={options(TOUR_MODES)} />

      <View>
        <Heading>Bills and receipts</Heading>
        <Muted style={{ fontSize: 12 }}>Add one row per ticket or bill and attach its receipt.</Muted>
      </View>
      {bills.map((bill) => (
        <Box key={bill.key} style={{ gap: 12 }}>
          <Select
            label="Expense type"
            value={bill.head}
            onChange={(head) => setBill(bill.key, { head })}
            options={options(BILL_HEADS)}
          />
          <DateField label="Bill date" value={bill.date} onChange={(date) => setBill(bill.key, { date })} />
          <Field
            label="Vendor / description"
            value={bill.vendor}
            onChangeText={(vendor) => setBill(bill.key, { vendor })}
            placeholder="e.g. IRCTC train ticket"
          />
          <Field
            label="Amount (₹)"
            keyboardType="numeric"
            value={bill.amount}
            onChangeText={(amount) => setBill(bill.key, { amount })}
            placeholder="0"
          />
          <FilePick
            label="Receipt / ticket"
            button="Attach bill (PDF or image)"
            type={['image/*', 'application/pdf']}
            value={bill.receipt}
            onChange={(receipt) => setBill(bill.key, { receipt })}
            hint={bill.receipt ? 'Receipt attached' : 'Receipt required when this row is filled'}
          />
          <Button
            title="Remove"
            variant="outline"
            disabled={bills.length === 1}
            onPress={() => setBills((current) => current.filter((x) => x.key !== bill.key))}
          />
        </Box>
      ))}
      <Button title="Add bill" variant="outline" onPress={() => setBills((cur) => [...cur, blankTourBill()])} />
      <Strong>Tour estimated cost {inr(billTotal)}</Strong>
      {billRows.length === 0 ? <Small>Add at least one bill to set the tour cost.</Small> : null}
      {invalidBill ? <ErrorText>Complete each started bill row and attach its receipt.</ErrorText> : null}
      {problem && (purpose || destination || startDate || endDate || billRows.length > 0) ? (
        <ErrorText>{problem}</ErrorText>
      ) : null}
    </Sheet>
  );
}
