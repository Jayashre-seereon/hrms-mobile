import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { pickAttachments } from '@/features/ops/files';
import { Actions, Heading, RemovableChip, Wrap } from '@/features/ops/parts';
import { useWorkOrderAccess } from '@/features/ops/work-orders';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select, toISODate } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useShifts } from '@/web/features/attendance/data/attendance-data';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { OFFICES } from '@/web/features/employees/data/hr-data';
import { addWorkOrder, WO_PURPOSES } from '@/web/features/employees/data/work-order-data';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';

const opt = (list) => list.map((v) => ({ value: v, label: v }));
const DEMAND_ROLES = ['Project Manager', 'Delivery Head', 'Account Manager', 'Department Head', 'Client', 'Management'];
const APPROVER_ROLES = ['CEO', 'COO', 'CFO', 'Delivery Head', 'Department Head'];
/** People are stored by name (as in the web), so each name is offered once. */
const byName = (list) => [
  ...new Map(list.map((e) => [e.name, { value: e.name, label: `${e.name} · ${e.role}` }])).values(),
];

/** Numbered form section. */
function Section({ n, title, sub, children }) {
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <Heading>
          {n} · {title}
        </Heading>
        {sub ? <Muted style={{ fontSize: 12 }}>{sub}</Muted> : null}
      </View>
      {children}
    </Card>
  );
}

/** A date that may stay empty: pick it, or clear it again. */
function OptionalDate({ label, value, onChange }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <DateField label={label} value={value} onChange={onChange} />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8} accessibilityLabel={`Clear ${label}`}>
          <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '700' }}>Clear date</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Create work order (web: WorkOrdersTab → New work order). */
function NewWorkOrder() {
  const router = useRouter();
  const me = useCurrentUser();
  const orgId = useActiveOrgId();
  const SHIFTS = useShifts();
  const people = useDirectory().filter((e) => e.orgId === orgId);
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState(WO_PURPOSES[0]);
  const [clientSite, setClientSite] = useState('');
  const [office, setOffice] = useState('');
  const [details, setDetails] = useState('');
  const [demandedByName, setDemandedByName] = useState('');
  const [demandedByRole, setDemandedByRole] = useState('Project Manager');
  const [approvedByName, setApprovedByName] = useState('');
  const [approvedByRole, setApprovedByRole] = useState('CEO');
  const [approvedOn, setApprovedOn] = useState('');
  const [locations, setLocations] = useState(['']);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [headcount, setHeadcount] = useState('4');
  const [priority, setPriority] = useState('Normal');
  const [clientContact, setClientContact] = useState('');
  const [billingType, setBillingType] = useState('Time & material');
  const [poNumber, setPoNumber] = useState('');
  const [rateBasis, setRateBasis] = useState('Per engineer-day');
  const [budget, setBudget] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [paymentTerms, setPaymentTerms] = useState('Net 30');
  const [invoicingCycle, setInvoicingCycle] = useState('Monthly');
  const [costCentre, setCostCentre] = useState('');
  // Headcount is kept as typed text and turned into a number when saved.
  const [shifts, setShifts] = useState([{ shiftId: SHIFTS[0]?.id ?? 'SHF-01', headcount: '4', days: 'Mon–Sat' }]);
  const [attachments, setAttachments] = useState([]);
  const [notes, setNotes] = useState('');

  const setShift = (i, patch) => setShifts(shifts.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const dateError = endDate && startDate && endDate < startDate ? 'End date cannot be before the start date.' : '';
  const numError =
    Number(budget) < 0 || Number(headcount) < 0 || shifts.some((x) => Number(x.headcount) < 0)
      ? 'Budget and headcounts cannot be negative.'
      : '';
  const valid =
    name.trim() &&
    clientSite.trim() &&
    office &&
    startDate &&
    shifts.length > 0 &&
    demandedByName &&
    !dateError &&
    !numError;

  const attach = async () => {
    try {
      const names = await pickAttachments();
      if (names.length) setAttachments((list) => Array.from(new Set([...list, ...names])));
    } catch (e) {
      Alert.alert('Attachments', errorMessage(e, 'The file could not be added.'));
    }
  };

  const submit = () => {
    const rows = shifts.map((s) => ({ ...s, headcount: Number(s.headcount) || 0 }));
    addWorkOrder({
      orgId,
      name: name.trim(),
      clientSite: clientSite.trim(),
      office,
      shiftId: rows[0].shiftId,
      startDate,
      endDate: endDate || null,
      status: approvedByName ? 'Active' : 'On Hold',
      notes: notes.trim() || undefined,
      purpose,
      demandedBy: { name: demandedByName, role: demandedByRole },
      approvedBy: approvedByName
        ? { name: approvedByName, role: approvedByRole, on: approvedOn || toISODate(new Date()) }
        : undefined,
      details,
      locations: [clientSite.trim(), ...locations.map((l) => l.trim()).filter(Boolean)],
      headcount: Number(headcount) || 0,
      priority,
      clientContact,
      payment: {
        billingType,
        poNumber,
        rateBasis,
        budget: Number(budget) || 0,
        currency,
        paymentTerms,
        invoicingCycle,
        costCentre,
      },
      shifts: rows,
      attachments,
      createdBy: me.name,
      createdOn: toISODate(new Date()),
    });
    Alert.alert(
      'Work orders',
      approvedByName ? 'Work order created (Active)' : 'Work order created — on hold until approved',
    );
    router.back();
  };

  return (
    <Page>
      <Header title="New work order" />
      <Heading>Create work order</Heading>
      <Muted>
        Purpose, who demanded and approved it, scope, locations, payment terms and the shift plan. Employees and wage
        workers deployed to it follow its shifts.
      </Muted>

      <Section n={1} title="Work order & purpose">
        <Field
          label="Work order name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Seereon Cloud Services — Night Crew"
        />
        <Select label="Purpose *" value={purpose} onChange={setPurpose} options={opt(WO_PURPOSES)} />
        <Field
          label="Details / scope of work"
          value={details}
          onChangeText={setDetails}
          multiline
          placeholder="Deliverables, SLAs, deployment plan…"
        />
        <Select
          label="Priority"
          value={priority}
          onChange={setPriority}
          options={opt(['Low', 'Normal', 'High', 'Critical'])}
        />
        <Field label="Headcount required" value={headcount} onChangeText={setHeadcount} keyboardType="number-pad" />
        <Field
          label="Client contact"
          value={clientContact}
          onChangeText={setClientContact}
          placeholder="Name · phone / e-mail"
        />
      </Section>

      <Section n={2} title="Demand & approval" sub="Who asked for this work order and who approved it">
        <Select
          label="Demanded by *"
          placeholder="Person"
          value={demandedByName}
          onChange={setDemandedByName}
          options={byName(people)}
        />
        <Select
          label="Demander's role"
          value={demandedByRole}
          onChange={setDemandedByRole}
          options={opt(DEMAND_ROLES)}
        />
        <Select
          label="Approved by"
          placeholder="Approver"
          value={approvedByName}
          onChange={setApprovedByName}
          options={byName(people.filter((e) => /Chief|Head|Director|Manager|CEO|COO|CFO/i.test(e.role)))}
        />
        <Muted style={{ fontSize: 12 }}>Leave blank → work order stays on hold</Muted>
        <Select
          label="Approver's role"
          value={approvedByRole}
          onChange={setApprovedByRole}
          options={opt(APPROVER_ROLES)}
        />
        <OptionalDate label="Approved on" value={approvedOn} onChange={setApprovedOn} />
      </Section>

      <Section n={3} title="Locations & timeline">
        <Field
          label="Primary client site *"
          value={clientSite}
          onChangeText={setClientSite}
          placeholder="Site name and city"
        />
        <Select label="Home office *" placeholder="Office" value={office} onChange={setOffice} options={opt(OFFICES)} />
        <DateField label="Start *" value={startDate} onChange={setStartDate} />
        <OptionalDate label="End" value={endDate} onChange={setEndDate} />
        {locations.map((l, i) => (
          <View key={i} style={{ gap: 6 }}>
            <Field
              label={`Additional location ${i + 1}`}
              value={l}
              onChangeText={(t) => setLocations(locations.map((x, j) => (j === i ? t : x)))}
              placeholder="Warehouse / secondary site / remote"
            />
            <Button
              title="Remove location"
              variant="outline"
              onPress={() => setLocations(locations.filter((_, j) => j !== i))}
            />
          </View>
        ))}
        <Button title="Add location" variant="outline" onPress={() => setLocations([...locations, ''])} />
      </Section>

      <Section n={4} title="Payment">
        <Select
          label="Billing type"
          value={billingType}
          onChange={setBillingType}
          options={opt(['Fixed price', 'Time & material', 'Per day / per shift', 'Milestone'])}
        />
        <Field
          label="Rate basis"
          value={rateBasis}
          onChangeText={setRateBasis}
          placeholder="Per engineer-day / per shift / lump sum"
        />
        <Field label="PO number" value={poNumber} onChangeText={setPoNumber} />
        <Field label="Budget" value={budget} onChangeText={setBudget} keyboardType="numbers-and-punctuation" />
        <Select label="Currency" value={currency} onChange={setCurrency} options={opt(['INR', 'USD', 'EUR', 'SAR'])} />
        <Select
          label="Payment terms"
          value={paymentTerms}
          onChange={setPaymentTerms}
          options={opt(['Advance', 'Net 15', 'Net 30', 'Net 45', 'Net 60'])}
        />
        <Select
          label="Invoicing cycle"
          value={invoicingCycle}
          onChange={setInvoicingCycle}
          options={opt(['Weekly', 'Fortnightly', 'Monthly', 'On milestone'])}
        />
        <Field label="Cost centre" value={costCentre} onChangeText={setCostCentre} placeholder="CC-…" />
      </Section>

      <Section n={5} title="Shift plan" sub="One or more shifts with headcount and working days">
        {shifts.map((s, i) => (
          <View key={i} style={{ gap: 8 }}>
            <Select
              label={`Shift ${i + 1}`}
              value={s.shiftId}
              onChange={(v) => setShift(i, { shiftId: v })}
              options={SHIFTS.map((sh) => ({ value: sh.id, label: `${sh.name} (${sh.start}–${sh.end})` }))}
            />
            <Field
              label="Headcount"
              value={s.headcount}
              onChangeText={(t) => setShift(i, { headcount: t })}
              keyboardType="numbers-and-punctuation"
            />
            <Field label="Days" value={s.days} onChangeText={(t) => setShift(i, { days: t })} placeholder="Mon–Sat" />
            <Button
              title="Remove shift"
              variant="outline"
              disabled={shifts.length === 1}
              onPress={() => setShifts(shifts.filter((_, j) => j !== i))}
            />
          </View>
        ))}
        <Button
          title="Add shift"
          variant="outline"
          onPress={() =>
            setShifts([...shifts, { shiftId: SHIFTS[1]?.id ?? 'SHF-02', headcount: '2', days: 'All days' }])
          }
        />
      </Section>

      <Card style={{ gap: 10 }}>
        <Heading>Attachments (PO, SOW, client e-mail)</Heading>
        <Muted style={{ fontSize: 12 }}>PDF / DOCX / images · file names are recorded in this UI-only build</Muted>
        <Button title="Add file" variant="outline" onPress={attach} />
        {attachments.length ? (
          <Wrap>
            {attachments.map((f) => (
              <RemovableChip key={f} label={f} onRemove={() => setAttachments(attachments.filter((x) => x !== f))} />
            ))}
          </Wrap>
        ) : null}
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
      </Card>

      <ErrorText>{dateError || numError}</ErrorText>
      <Actions
        actions={[
          { title: 'Cancel', onPress: () => router.back() },
          { title: 'Create work order', variant: 'primary', disabled: !valid, onPress: submit },
        ]}
      />
    </Page>
  );
}

export default function NewWorkOrderScreen() {
  const page = useOrgPage('/org/attendance', 'attendance');
  // Web WorkOrdersTab: "New work order" needs Create.
  const { canView, canCreate } = useWorkOrderAccess();
  return (
    <Gate page={page} title="New work order" allow={canView && canCreate}>
      <NewWorkOrder />
    </Gate>
  );
}
