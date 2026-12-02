import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, Heading, ReadOnly } from '@/features/ops/parts';
import { useWageAccess } from '@/features/ops/wages';
import { Field, Muted } from '@/ui/components';
import { DateField, Header, Page, Select, toISODate } from '@/ui/kit';
import { useShifts } from '@/web/features/attendance/data/attendance-data';
import { addWageWorker, WAGE_TRADES } from '@/web/features/employees/data/wage-workers';
import { useWorkOrders } from '@/web/features/employees/data/work-order-data';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';

/** Add wage worker (web: DailyWagesTab → Add worker). */
function AddWorker() {
  const router = useRouter();
  const orgId = useActiveOrgId();
  const shifts = useShifts();
  // Work orders of this entity only — a worker could be deployed on another entity's work order.
  const workOrders = useWorkOrders().filter((w) => w.orgId === orgId && w.status !== 'Completed');
  const [name, setName] = useState('');
  const [wageType, setWageType] = useState('Daily wage');
  const [trade, setTrade] = useState(WAGE_TRADES[0]);
  const [contractor, setContractor] = useState('Direct');
  const [workOrderId, setWorkOrderId] = useState('none');
  const [site, setSite] = useState('Bhubaneswar HQ');
  const [shiftId, setShiftId] = useState('SHF-01');
  const [phone, setPhone] = useState('');
  const [idProof, setIdProof] = useState('');
  const [joinedOn, setJoinedOn] = useState(() => toISODate(new Date()));

  const submit = () => {
    const fail = (message) => Alert.alert('Add worker', message);
    if (!name.trim()) return fail('Worker name is required.');
    if (phone.trim() && !/^\+?[\d\s-]{10,15}$/.test(phone.trim())) return fail('Enter a valid phone number.');
    if (!joinedOn) return fail('Joining date is required.');
    const wo = workOrders.find((w) => w.id === workOrderId);
    addWageWorker({
      name,
      wageType,
      trade,
      contractor,
      workOrderId: wo?.id ?? null,
      site: wo?.clientSite ?? site,
      shiftId,
      phone,
      idProof,
      joinedOn,
      status: 'Active',
      orgId,
    });
    Alert.alert('Add worker', `${name} added to the wage-worker register.`);
    router.back();
  };

  return (
    <Page>
      <Header title="Add worker" />
      <Heading>Add wage worker</Heading>
      <Muted>
        Contract labour, site crew or support staff paid per day / per month. Rates are configured in Payroll, not here.
      </Muted>
      <Field label="Name *" value={name} onChangeText={setName} />
      <Select
        label="Wage type *"
        value={wageType}
        onChange={setWageType}
        options={['Daily wage', 'Monthly wage'].map((v) => ({ value: v, label: v }))}
      />
      <Select
        label="Trade / skill"
        value={trade}
        onChange={setTrade}
        options={WAGE_TRADES.map((v) => ({ value: v, label: v }))}
      />
      <Field
        label="Contractor / agency"
        value={contractor}
        onChangeText={setContractor}
        placeholder="Direct or agency name"
      />
      <Select
        label="Work order"
        value={workOrderId}
        onChange={setWorkOrderId}
        options={[
          { value: 'none', label: 'None (office site)' },
          ...workOrders.map((w) => ({ value: w.id, label: `${w.id} · ${w.name}` })),
        ]}
      />
      {workOrderId === 'none' ? (
        <Field label="Site" value={site} onChangeText={setSite} />
      ) : (
        <ReadOnly label="Site" value={site} />
      )}
      <Select
        label="Shift"
        value={shiftId}
        onChange={setShiftId}
        options={shifts.map((s) => ({ value: s.id, label: `${s.name} (${s.start}–${s.end})` }))}
      />
      <DateField label="Joined on" value={joinedOn} onChange={setJoinedOn} />
      <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Field
        label="ID proof"
        value={idProof}
        onChangeText={setIdProof}
        placeholder="Aadhaar (last 4) / DL / voter ID"
      />
      <Actions
        actions={[
          { title: 'Cancel', onPress: () => router.back() },
          { title: 'Add worker', variant: 'primary', onPress: submit },
        ]}
      />
    </Page>
  );
}

export default function AddWageWorkerScreen() {
  const page = useOrgPage('/org/attendance', 'attendance');
  const { canView, canCreate } = useWageAccess();
  return (
    <Gate page={page} title="Add worker" allow={canView && canCreate}>
      <AddWorker />
    </Gate>
  );
}
