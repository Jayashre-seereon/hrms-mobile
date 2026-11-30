import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { CheckRow, Heading } from '@/features/travel/shared';
import { options } from '@/features/travel/tour-parts';
import { Field, Muted, Row } from '@/ui/components';
import { DateField, Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useColors } from '@/ui/theme';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { createAndAssignTour, TOUR_MODES } from '@/web/features/travel/data/tour-data';

const COST_CENTRES = ['CC-SAP-DEL', 'CC-CLOUD', 'CC-PRODUCTS', 'CC-SALES', 'CC-HR', 'CC-EXEC'];
const paymentMethodName = (value) =>
  ({
    company_direct: 'Company pays directly',
    advance: 'Company gives an advance',
    employee_reimbursement: 'Employee pays personally',
  })[value] ?? 'Employee pays personally';

/** Employees visible in the current tenant scope (web useScopedEmployees). */
function useScopedEmployees() {
  const dir = useDirectory();
  const inScope = useScopeMatch();
  return dir.filter((e) => inScope(e.orgId, null, e.branch));
}

/** HR / Admin: create and assign a tour. Kept mounted so that a half-filled form survives Cancel, as on the web. */
export function CreateTourSheet({ visible, onClose, initialPaymentMethod = 'employee_reimbursement' }) {
  const c = useColors();
  const me = useCurrentUser();
  const employees = useScopedEmployees();
  const [form, setForm] = useState({
    employeeId: '',
    travellers: [],
    purpose: '',
    destination: '',
    startDate: '',
    endDate: '',
    mode: 'Air',
    estimatedCost: '',
    costCentre: COST_CENTRES[0],
    advancePaid: '0',
    client: '',
    project: '',
    itinerary: '',
    accommodation: '',
    bookingRefs: '',
    vendor: '',
    note: '',
  });
  const [q, setQ] = useState('');
  const paymentMethod = initialPaymentMethod;
  const company = paymentMethod === 'company_direct';
  const advance = paymentMethod === 'advance';
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const input = (key, label, props) => <Field label={label} value={form[key]} onChangeText={set(key)} {...props} />;

  const submit = () => {
    const r = createAndAssignTour(
      {
        ...form,
        estimatedCost: Number(form.estimatedCost) || 0,
        advancePaid: Number(form.advancePaid) || 0,
        paymentMethod,
      },
      me,
    );
    Alert.alert('Tours & Travel', r.message);
    if (r.ok) onClose();
  };

  if (!visible) return null;
  const list = employees.filter(
    (e) => !q || [e.name, e.dept, e.role].join(' ').toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <Sheet
      visible
      title={company ? 'Create company-paid tour' : advance ? 'Create tour with advance' : 'Create & assign a tour'}
      hint={
        company
          ? 'Record company bookings. Finance approves the budget before the employee is notified.'
          : advance
            ? 'Set the advance amount. Finance approves it before the employee is notified.'
            : 'Finance approval is required before this assignment is sent to the employee.'
      }
      action={company ? 'Send booking for approval' : advance ? 'Send advance for approval' : 'Create & assign tour'}
      onAction={submit}
      onClose={onClose}>
      <Heading>1 · Traveller(s)</Heading>
      <Select
        label="Primary traveller *"
        placeholder="Select employee"
        value={form.employeeId}
        onChange={set('employeeId')}
        options={employees.map((e) => ({ value: e.id, label: `${e.name} · ${e.dept}` }))}
      />
      <View style={{ gap: 6 }}>
        <Field
          label={`Co-travellers (${form.travellers.length})`}
          value={q}
          onChangeText={setQ}
          placeholder="Search…"
        />
        <ScrollView
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 160, borderWidth: 1, borderColor: c.border, borderRadius: 10, paddingHorizontal: 10 }}>
          {list
            .filter((e) => e.id !== form.employeeId)
            .map((e) => (
              <CheckRow
                key={e.id}
                label={e.name}
                checked={form.travellers.includes(e.id)}
                onToggle={(on) =>
                  set('travellers')(on ? [...form.travellers, e.id] : form.travellers.filter((x) => x !== e.id))
                }
              />
            ))}
        </ScrollView>
      </View>

      <Heading>2 · Tour details</Heading>
      {input('destination', 'Destination *', { placeholder: 'City / client site' })}
      <DateField
        label="From *"
        value={form.startDate}
        onChange={(v) =>
          setForm((f) => ({ ...f, startDate: v, endDate: !f.endDate || f.endDate < v ? v : f.endDate }))
        }
      />
      <DateField
        label="To *"
        value={form.endDate}
        onChange={set('endDate')}
        minimumDate={form.startDate ? new Date(`${form.startDate}T00:00:00`) : undefined}
      />
      {input('purpose', 'Purpose *', {
        multiline: true,
        placeholder: 'Client visit, go-live support, audit, conference…',
      })}
      {input('client', 'Client', { placeholder: 'Semtech / RCU / ZooPlus…' })}
      {input('project', 'Project')}
      <Select label="Mode of travel" value={form.mode} onChange={set('mode')} options={options(TOUR_MODES)} />
      <Select
        label="Cost centre"
        value={form.costCentre}
        onChange={set('costCentre')}
        options={options(COST_CENTRES)}
      />
      {input('itinerary', 'Itinerary', { multiline: true, placeholder: 'Day-wise plan, meetings, sites' })}
      {company ? (
        <>
          {input('vendor', 'Travel vendor', { placeholder: 'Airline, railway or travel agency' })}
          {input('accommodation', 'Accommodation', { placeholder: 'Hotel / guest house' })}
          {input('bookingRefs', 'Booking references', { placeholder: 'PNR / hotel booking IDs' })}
        </>
      ) : null}

      <Heading>3 · {company ? 'Company booking budget' : 'Advance & budget'}</Heading>
      {input('estimatedCost', 'Estimated cost (₹)', { keyboardType: 'numeric' })}
      <View>
        <Row label="Payment method" value={paymentMethodName(paymentMethod)} />
      </View>
      {advance ? (
        <View style={{ gap: 4 }}>
          {input('advancePaid', 'Travel advance (₹) *', { keyboardType: 'numeric' })}
          <Muted style={{ fontSize: 12 }}>Finance reconciles the advance against approved bills after the trip.</Muted>
        </View>
      ) : null}
      {input('note', 'Note to traveller')}
    </Sheet>
  );
}
