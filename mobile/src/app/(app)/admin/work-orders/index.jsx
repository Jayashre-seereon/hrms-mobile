import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Actions, Heading, RemovableChip, Wrap } from '@/features/ops/parts';
import { fmtMoney, useWorkOrderAccess, woPriorityTone, woStatusTone } from '@/features/ops/work-orders';
import { Card, Muted } from '@/ui/components';
import { Badge, Header, Page, Select, toISODate } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { useShifts } from '@/web/features/attendance/data/attendance-data';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useWageWorkers } from '@/web/features/employees/data/wage-workers';
import {
  assignWorkOrder,
  unassignWorkOrder,
  updateWorkOrder,
  useWorkOrderAssignments,
  useWorkOrders,
} from '@/web/features/employees/data/work-order-data';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { exportReportPdf } from '@/web/lib/export-utils';

const done = (message) => Alert.alert('Work orders', message);

/** Client sites and engagements (web: Attendance → Work Orders). */
function WorkOrders() {
  const router = useRouter();
  const { canCreate, canEdit, canExport } = useWorkOrderAccess();
  const activeOrgId = useActiveOrgId();
  const allWorkOrders = useWorkOrders();
  const inScope = useScopeMatch();
  const workOrders = allWorkOrders.filter((w) => inScope(w.orgId));
  const assignments = useWorkOrderAssignments().filter((a) => workOrders.some((w) => w.id === a.workOrderId));
  const wageWorkers = useWageWorkers();
  const dir = useDirectory();
  const SHIFTS = useShifts();
  // Directory employees of the entity (new hires included), not only the seeded login roster.
  const orgEmployees = dir.filter((e) => e.orgId === activeOrgId && inScope(e.orgId, null, e.branch));
  const [assigning, setAssigning] = useState(null);
  const [employeeId, setEmployeeId] = useState('');

  const report = () =>
    exportReportPdf({
      title: 'Work orders register',
      subtitle: `${workOrders.length} work orders · ${new Date().toLocaleDateString('en-IN')}`,
      summary: [
        { label: 'Active', value: String(workOrders.filter((w) => w.status === 'Active').length) },
        { label: 'On hold', value: String(workOrders.filter((w) => w.status === 'On Hold').length) },
        { label: 'Employees deployed', value: String(assignments.length) },
        {
          label: 'Wage workers',
          value: String(wageWorkers.filter((x) => workOrders.some((w) => w.id === x.workOrderId)).length),
        },
      ],
      columns: [
        'ID',
        'Work order',
        'Purpose',
        'Client site',
        'Locations',
        'Demanded by',
        'Approved by',
        'Start',
        'End',
        'Billing',
        'PO',
        'Budget',
        'Shifts',
        'Employees',
        'Workers',
        'Status',
      ],
      rows: workOrders.map((w) => [
        w.id,
        w.name,
        w.purpose ?? '—',
        w.clientSite,
        (w.locations ?? [w.clientSite]).join('; '),
        w.demandedBy ? `${w.demandedBy.name} (${w.demandedBy.role})` : '—',
        w.approvedBy ? `${w.approvedBy.name} · ${w.approvedBy.on}` : '—',
        w.startDate,
        w.endDate ?? 'Open',
        w.payment?.billingType ?? '—',
        w.payment?.poNumber ?? '—',
        w.payment ? fmtMoney(w.payment.budget, w.payment.currency) : '—',
        (w.shifts ?? [{ shiftId: w.shiftId, headcount: 0, days: '' }])
          .map(
            (s) =>
              `${SHIFTS.find((x) => x.id === s.shiftId)?.name ?? s.shiftId}${s.headcount ? ` ×${s.headcount}` : ''}`,
          )
          .join(', '),
        assignments.filter((a) => a.workOrderId === w.id).length,
        wageWorkers.filter((x) => x.workOrderId === w.id).length,
        w.status,
      ]),
    });

  return (
    <Page>
      <Header title="Work Orders" />
      <Card style={{ gap: 10 }}>
        <Heading>Work orders</Heading>
        <Muted style={{ fontSize: 12 }}>
          Client sites and engagements with their purpose, approvals, locations, payment terms and shift plan. Assigned
          employees and wage workers follow the work order&apos;s shift.
        </Muted>
        <Actions
          actions={[
            canExport && { title: 'Work orders report', disabled: !workOrders.length, onPress: report },
            canCreate && {
              title: 'New work order',
              variant: 'primary',
              onPress: () => router.push('/admin/work-orders/new'),
            },
          ]}
        />
      </Card>

      {workOrders.length === 0 ? <Muted>No work orders for this entity yet.</Muted> : null}
      {workOrders.map((wo) => {
        const shifts = wo.shifts?.length
          ? wo.shifts
          : [{ shiftId: wo.shiftId, headcount: wo.headcount ?? 0, days: '' }];
        const assigned = assignments.filter((a) => a.workOrderId === wo.id);
        const workers = wageWorkers.filter((x) => x.workOrderId === wo.id);
        return (
          <Card key={wo.id} style={{ gap: 8 }}>
            <View style={{ gap: 4 }}>
              <Heading>{wo.name}</Heading>
              <Muted style={{ fontSize: 12 }}>
                {wo.id} · {wo.office}
                {wo.purpose ? ` · ${wo.purpose}` : ''}
              </Muted>
              <Wrap gap={6}>
                <Badge label={wo.status} tone={woStatusTone(wo.status)} />
                {wo.priority ? <Badge label={wo.priority} tone={woPriorityTone(wo.priority)} /> : null}
              </Wrap>
            </View>
            <Muted>Client site: {wo.clientSite}</Muted>
            {wo.locations && wo.locations.length > 1 ? (
              <Muted style={{ fontSize: 12 }}>Locations: {wo.locations.join(' · ')}</Muted>
            ) : null}
            <View>
              {shifts.map((s, si) => {
                const sh = SHIFTS.find((x) => x.id === s.shiftId);
                return (
                  <Muted key={`${s.shiftId}-${si}`} style={{ fontSize: 12 }}>
                    {sh ? `${sh.name} · ${sh.start}–${sh.end}` : s.shiftId}
                    {s.headcount ? ` · ${s.headcount} heads` : ''}
                    {s.days ? ` · ${s.days}` : ''}
                  </Muted>
                );
              })}
            </View>
            {wo.demandedBy ? (
              <Muted style={{ fontSize: 12 }}>
                Demanded by {wo.demandedBy.name} ({wo.demandedBy.role})
                {wo.approvedBy ? ` · approved by ${wo.approvedBy.name} on ${wo.approvedBy.on}` : ' · approval pending'}
              </Muted>
            ) : null}
            {wo.payment ? (
              <Muted style={{ fontSize: 12 }}>
                {wo.payment.billingType} · PO {wo.payment.poNumber || '—'} · budget{' '}
                {fmtMoney(wo.payment.budget, wo.payment.currency)} · {wo.payment.invoicingCycle}
              </Muted>
            ) : null}
            <Muted>
              {assigned.length} employee{assigned.length === 1 ? '' : 's'} · {workers.length} wage worker
              {workers.length === 1 ? '' : 's'} · {wo.startDate} → {wo.endDate ?? 'open'}
            </Muted>
            <Actions
              actions={[
                canEdit &&
                  wo.status !== 'Completed' && {
                    title: 'Assign employee',
                    onPress: () => {
                      setEmployeeId('');
                      setAssigning(wo.id);
                    },
                  },
                {
                  title: 'Details',
                  onPress: () => router.push({ pathname: '/admin/work-orders/[id]', params: { id: wo.id } }),
                },
                canEdit &&
                  wo.status === 'Active' && {
                    title: 'Put on hold',
                    onPress: () => {
                      updateWorkOrder(wo.id, { status: 'On Hold' });
                      done('Work order put on hold');
                    },
                  },
                canEdit &&
                  wo.status === 'On Hold' && {
                    title: 'Reactivate',
                    onPress: () => {
                      updateWorkOrder(wo.id, { status: 'Active' });
                      done('Work order reactivated');
                    },
                  },
                canEdit &&
                  wo.status !== 'Completed' && {
                    title: 'Complete',
                    onPress: () => {
                      updateWorkOrder(wo.id, { status: 'Completed', endDate: wo.endDate ?? toISODate(new Date()) });
                      done('Work order completed');
                    },
                  },
              ]}
            />
            {assigned.length ? (
              <Wrap gap={6}>
                {assigned.map((a) => (
                  <RemovableChip
                    key={a.employeeId}
                    label={dir.find((e) => e.id === a.employeeId)?.name ?? a.employeeId}
                    onRemove={
                      canEdit
                        ? () => {
                            unassignWorkOrder(a.employeeId);
                            done('Unassigned');
                          }
                        : undefined
                    }
                  />
                ))}
              </Wrap>
            ) : null}
          </Card>
        );
      })}

      <Sheet
        visible={canEdit && assigning !== null}
        title="Assign employee to work order"
        hint="Their attendance timing will follow this work order's shift."
        action="Assign"
        disabled={!employeeId}
        onClose={() => setAssigning(null)}
        onAction={() => {
          assignWorkOrder(employeeId, assigning);
          setAssigning(null);
          setEmployeeId('');
          done('Employee assigned');
        }}>
        <Select
          label="Employee"
          placeholder="Select employee"
          value={employeeId}
          onChange={setEmployeeId}
          options={orgEmployees.map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` }))}
        />
      </Sheet>
    </Page>
  );
}

export default function WorkOrdersScreen() {
  const page = useOrgPage('/org/attendance', 'attendance');
  // Web AttendanceView: the Work Orders tab needs View on its screen (was a role list).
  const { canView } = useWorkOrderAccess();
  return (
    <Gate page={page} title="Work Orders" allow={canView}>
      <WorkOrders />
    </Gate>
  );
}
