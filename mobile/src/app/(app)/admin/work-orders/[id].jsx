import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { Gate, Notice } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, FileChips, Heading, Wrap } from '@/features/ops/parts';
import { fmtMoney, useWorkOrderAccess, woStatusTone } from '@/features/ops/work-orders';
import { Card, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useShifts } from '@/web/features/attendance/data/attendance-data';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useWageWorkers } from '@/web/features/employees/data/wage-workers';
import { useWorkOrderAssignments, useWorkOrders } from '@/web/features/employees/data/work-order-data';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { exportReportPdf } from '@/web/lib/export-utils';

/** Label over value, for the long texts of a work order. */
function Item({ label, value, children }) {
  const c = useColors();
  return (
    <View style={{ gap: 2 }}>
      <Muted style={{ fontSize: 12 }}>{label}</Muted>
      {children ?? <Text style={{ color: c.text, fontSize: 14 }}>{value || '—'}</Text>}
    </View>
  );
}

/** Work order details (web: WorkOrdersTab → Details). */
function Detail({ id }) {
  const router = useRouter();
  const inScope = useScopeMatch();
  const live = useWorkOrders().find((w) => w.id === id && inScope(w.orgId));
  const assignments = useWorkOrderAssignments();
  const wageWorkers = useWageWorkers();
  const dir = useDirectory();
  const SHIFTS = useShifts();
  const { canExport } = useWorkOrderAccess();
  if (!live) return <Notice title="Work order" text="This work order is not in the current scope." />;

  const shiftText = (live.shifts ?? [])
    .map((s) => `${SHIFTS.find((x) => x.id === s.shiftId)?.name ?? s.shiftId} × ${s.headcount} (${s.days})`)
    .join('; ');
  const attachments = live.attachments ?? [];
  const items = [
    ['Purpose', live.purpose],
    ['Details / scope', live.details],
    ['Demanded by', live.demandedBy ? `${live.demandedBy.name} (${live.demandedBy.role})` : '—'],
    [
      'Approved by',
      live.approvedBy ? `${live.approvedBy.name} (${live.approvedBy.role}) · ${live.approvedBy.on}` : 'Pending',
    ],
    ['Locations', (live.locations ?? [live.clientSite]).join('; ')],
    ['Home office', live.office],
    ['Timeline', `${live.startDate} → ${live.endDate ?? 'open-ended'}`],
    ['Headcount required', live.headcount ? String(live.headcount) : '—'],
    ['Priority', live.priority],
    ['Client contact', live.clientContact],
    ['Billing', live.payment ? `${live.payment.billingType} · ${live.payment.rateBasis}` : '—'],
    [
      'PO / budget',
      live.payment ? `${live.payment.poNumber || '—'} · ${fmtMoney(live.payment.budget, live.payment.currency)}` : '—',
    ],
    [
      'Payment terms',
      live.payment
        ? `${live.payment.paymentTerms} · invoiced ${live.payment.invoicingCycle} · cost centre ${live.payment.costCentre}`
        : '—',
    ],
    ['Shifts', shiftText || SHIFTS.find((x) => x.id === live.shiftId)?.name],
  ];

  const pdf = () =>
    exportReportPdf({
      title: `Work order ${live.id}`,
      subtitle: live.name,
      columns: ['Item', 'Detail'],
      rows: [
        ['Purpose', live.purpose ?? '—'],
        ['Client site', live.clientSite],
        ['Locations', (live.locations ?? []).join('; ')],
        ['Demanded by', live.demandedBy ? `${live.demandedBy.name} (${live.demandedBy.role})` : '—'],
        ['Approved by', live.approvedBy ? `${live.approvedBy.name} · ${live.approvedBy.on}` : 'Pending'],
        ['Timeline', `${live.startDate} → ${live.endDate ?? 'open'}`],
        [
          'Billing',
          live.payment
            ? `${live.payment.billingType} · PO ${live.payment.poNumber} · ${fmtMoney(live.payment.budget, live.payment.currency)} · ${live.payment.paymentTerms} · ${live.payment.invoicingCycle}`
            : '—',
        ],
        ['Shifts', shiftText],
        ['Details', live.details ?? '—'],
      ],
    });

  return (
    <Page>
      <Header title={live.id} />
      <Card style={{ gap: 6 }}>
        <Heading>{live.name}</Heading>
        <Wrap gap={6}>
          <Badge label={live.status} tone={woStatusTone(live.status)} />
        </Wrap>
        <Muted>
          {live.id} · {live.clientSite} · created {live.createdOn ?? '—'} by {live.createdBy ?? '—'}
        </Muted>
      </Card>
      <Card style={{ gap: 12 }}>
        {items.map(([label, value]) => (
          <Item key={label} label={label} value={value} />
        ))}
        <Item label="Attachments">
          {attachments.length ? <FileChips names={attachments} context={`Work order ${live.id}`} /> : <Muted>—</Muted>}
        </Item>
        <Item label="Notes" value={live.notes} />
      </Card>
      <Muted style={{ fontSize: 12 }}>
        Deployed:{' '}
        {assignments
          .filter((a) => a.workOrderId === live.id)
          .map((a) => dir.find((e) => e.id === a.employeeId)?.name ?? a.employeeId)
          .join(', ') || 'no employees'}{' '}
        · wage workers:{' '}
        {wageWorkers
          .filter((x) => x.workOrderId === live.id)
          .map((x) => x.name)
          .join(', ') || 'none'}
      </Muted>
      <Actions
        actions={[
          canExport && { title: 'Work order PDF', onPress: pdf },
          { title: 'Close', variant: 'primary', onPress: () => router.back() },
        ]}
      />
    </Page>
  );
}

export default function WorkOrderScreen() {
  const { id } = useLocalSearchParams();
  const page = useOrgPage('/org/attendance', 'attendance');
  const { canView } = useWorkOrderAccess();
  return (
    <Gate page={page} title="Work order" allow={canView}>
      <Detail id={String(id)} />
    </Gate>
  );
}
