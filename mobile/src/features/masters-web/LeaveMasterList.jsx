/**
 * Web LeaveMasterTab (section "leave") → "Leave master": the server's leave types with the web's columns, View,
 * "Add default leaves" and deactivate-instead-of-delete. Create / edit and bulk upload open the existing screens.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { createMasterItem, deleteMasterItem, getMasterItem, listMaster, patchMasterItem } from '@/api/admin/masters';
import { getMaster } from '@/features/masters/registry';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { useSession } from '@/store/session';
import { Button, Muted } from '@/ui/components';
import { Badge, Fab, ItemCard } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
import { leaveMasterStore, saveLeaveMasterRow } from '@/web/features/organization/data/hr-masters';
import { masterScreen, useScreenGate } from './access';
import { RecordSheet } from './parts';

const KEY = ['admin', 'master', 'leave-types']; // shared with the leave types screens
/** Web LeaveMasterTab in Master Data: section "leave" follows the Leave Master & Leave Policy screen. */
export const LEAVE_SCREEN = masterScreen('leave-master-policy');

/** The 6 standard leave types every company starts with (web DEFAULT_LEAVES). */
const DEFAULT_LEAVES = [
  { name: 'Casual Leave', code: 'CL', annual_days: 12, credit: 'Quarterly pro-rata', max_consecutive: 3 },
  { name: 'Sick Leave', code: 'SL', annual_days: 12, credit: 'Quarterly pro-rata' },
  {
    name: 'Earned Leave',
    code: 'EL',
    annual_days: 15,
    credit: 'Monthly pro-rata',
    max_carry_forward: 30,
    encashable_at_year_end: true,
  },
  { name: 'Maternity Leave', code: 'ML', annual_days: 182, credit: 'On event', applicable_to: 'Female employees' },
  { name: 'Paternity Leave', code: 'PL', annual_days: 15, credit: 'On event', applicable_to: 'Male employees' },
  { name: 'Bereavement Leave', code: 'BL', annual_days: 5, credit: 'On event' },
];
const DEFAULT_BASE = {
  max_carry_forward: 0,
  encashable_at_year_end: false,
  encash_on: 'Gross',
  clubbable: true,
  max_consecutive: 0,
  attachment_after_days: 0,
  approval_chain: 'Manager → HR',
  validity_days: 0,
  paid_leave: true,
  active: true,
  applicable_to: 'All',
};

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const keyOf = (v) =>
  String(v ?? '')
    .trim()
    .toLowerCase();

/** API record → the shape of the web leave master (leaveMasterAdapters.fromApi). */
function fromApi(r) {
  const maxCarry = num(r.max_carry_forward);
  const attachmentAfterDays = num(r.attachment_after_days);
  return {
    id: String(r.id),
    name: r.name ?? '',
    code: r.code ?? '',
    annual: num(r.annual_days),
    leaveBalance: num(r.leave_balance),
    creditFrequency: r.credit ?? '',
    carryForward: maxCarry > 0,
    maxCarry,
    encashable: Boolean(r.encashable_at_year_end),
    encashOn: r.encash_on || 'Gross',
    clubbable: Boolean(r.clubbable),
    minDays: 0.5,
    maxConsecutive: num(r.max_consecutive),
    needsAttachment: attachmentAfterDays > 0,
    attachmentAfterDays,
    approvalChain: r.approval_chain ?? '',
    validityDays: num(r.validity_days),
    paid: r.paid_leave !== false,
    applicableTo: r.applicable_to || 'All',
    active: r.active !== false,
  };
}

function List() {
  const router = useRouter();
  const qc = useQueryClient();
  // Web: + Leave type and "Add default leaves" = Create, Bulk upload, Edit, Delete.
  const gate = useScreenGate(LEAVE_SCREEN);
  const canCreate = gate.can('Create');
  const canEdit = gate.can('Edit');
  const canDelete = gate.can('Delete');
  const canUpload = gate.can('Bulk Upload');
  const master = getMaster('leave-types');
  const q = useQuery({
    queryKey: KEY,
    queryFn: () => listMaster(master.endpoint, master.listParams, master.listKeys, master.allPages),
  });
  const rows = (q.data ?? []).filter((r) => r && typeof r === 'object').map(fromApi);
  // As on the web, loaded types also feed the local leave master that sample screens read.
  useEffect(() => {
    (q.data ?? []).filter((r) => r && typeof r === 'object').forEach((r) => saveLeaveMasterRow(fromApi(r)));
  }, [q.data]);
  const [viewId, setViewId] = useState(null);
  const row = rows.find((r) => r.id === viewId);
  // GET /{id}: the latest values; the list's own row is shown until (or unless) they arrive.
  const fresh = useQuery({
    queryKey: ['admin', 'master-item', 'leave-types', viewId],
    queryFn: () => getMasterItem(master.endpoint, viewId),
    enabled: !!viewId,
    refetchOnMount: 'always',
    retry: false,
  });
  const view = row ? (fresh.data?.id ? fromApi(fresh.data) : row) : null;
  const refresh = () => qc.invalidateQueries({ queryKey: KEY });
  const edit = (id) => router.push(`/admin/masters/form?key=leave-types&id=${encodeURIComponent(id)}`);

  // Leave codes are unique across all companies, so each default gets a short company suffix.
  const companyId = useSession((s) => s.me?.user?.company_id ?? s.me?.company_id);
  const suffix = String(companyId ?? '')
    .replace(/-/g, '')
    .slice(0, 6)
    .toUpperCase();
  const defaultCode = (d) => (suffix ? `${d.code}-${suffix}` : d.code);
  const missing = DEFAULT_LEAVES.filter(
    (d) => !rows.some((r) => keyOf(r.name) === keyOf(d.name) || keyOf(r.code) === keyOf(defaultCode(d))),
  );
  const addDefaults = useMutation({
    mutationFn: async () => {
      let added = 0;
      const errors = [];
      for (const d of missing) {
        try {
          await createMasterItem(master.endpoint, master.toPayload({ ...DEFAULT_BASE, ...d, code: defaultCode(d) }));
          added += 1;
        } catch (e) {
          errors.push(`${d.name}: ${errorMessage(e, `Unable to add ${d.name}.`)}`);
        }
      }
      return { added, errors };
    },
    onSuccess: ({ added, errors }) => {
      const done = added ? `${added} default leave type${added > 1 ? 's' : ''} added` : '';
      Alert.alert('Leave master', [done, ...errors].filter(Boolean).join('\n') || 'All default leave types already exist');
    },
    onSettled: refresh,
  });

  const deactivate = useMutation({
    mutationFn: (r) => patchMasterItem(master.endpoint, r.id, { active: false }),
    onSuccess: (_, r) => {
      refresh();
      Alert.alert('Leave master', `${r.name} deactivated. Employees can no longer see or apply for it.`);
    },
    onError: (e) => Alert.alert('Leave master', errorMessage(e, 'Unable to deactivate the leave type.')),
  });
  const remove = useMutation({
    mutationFn: (r) => deleteMasterItem(master.endpoint, r.id),
    onSuccess: (_, r) => {
      leaveMasterStore.set((list) => list.filter((x) => x.id !== r.id));
      refresh();
      Alert.alert('Leave master', `${r.name} deleted`);
    },
    onError: (e, r) => {
      const message = errorMessage(e, 'Unable to delete the leave type.');
      // The server refuses to delete a type employees already have balances / requests for.
      if (e?.response?.status && /deactivate/i.test(message))
        Alert.alert(
          "This leave type can't be deleted",
          `"${r.name}" already has employee leave records (balances or requests), so it can't be deleted. You can deactivate it instead: employees will no longer see it or be able to apply for it, and their existing records are kept.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Deactivate', onPress: () => deactivate.mutate(r) },
          ],
        );
      else Alert.alert('Leave master', message);
    },
  });
  const confirmDelete = (r) =>
    Alert.alert('Delete leave type?', `Are you sure you want to delete "${r.name}"? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(r) },
    ]);

  return (
    <>
      <ListToolbar
        icon="airplane-outline"
        label="Leave master — leave types"
        note={master.desc}
        total={q.isSuccess ? rows.length : undefined}>
        {canUpload || canCreate ? (
          <>
            {canUpload ? (
              <Button
                size="sm"
                icon="cloud-upload-outline"
                title="Bulk upload"
                variant="outline"
                onPress={() => router.push('/admin/masters/import?key=leave-types')}
              />
            ) : null}
            {canCreate && q.isSuccess && missing.length ? (
              <Button
                size="sm"
                icon="sparkles-outline"
                title={`Add default leaves (${missing.length})`}
                variant="outline"
                loading={addDefaults.isPending}
                onPress={() => addDefaults.mutate()}
              />
            ) : null}
            {canCreate && q.isSuccess && missing.length ? (
              <Muted style={{ fontSize: 12 }}>Adds: {missing.map((d) => d.name).join(', ')}</Muted>
            ) : null}
          </>
        ) : null}
      </ListToolbar>
      {rows.length ? null : (
        <Muted>
          {q.isLoading
            ? 'Loading leave types…'
            : q.isError
              ? errorMessage(q.error, 'Could not load leave types from the server. Please refresh.')
              : `No leave types yet.${canCreate ? ' Tap + to add one.' : ''}`}
        </Muted>
      )}
      {q.isError ? <Button title="Retry" variant="outline" onPress={() => q.refetch()} /> : null}
      {rows.map((r) => (
        <ItemCard
          key={r.id}
          title={`${r.name} ${r.code}`.trim()}
          badge={r.active ? null : <Badge label="Inactive" tone="muted" />}
          lines={[
            `Leave balance: ${r.annual} · Credit: ${r.creditFrequency}`,
            `Carry fwd: ${r.carryForward ? `≤ ${r.maxCarry}` : 'No'} · Encash: ${r.encashable ? `Year-end on ${r.encashOn}` : 'No'}`,
            `Clubbable: ${r.clubbable ? 'Yes' : 'No'} · Max consecutive: ${r.maxConsecutive || '—'}`,
            `Approval: ${r.approvalChain} · Validity: ${r.validityDays ? `${r.validityDays} days` : '—'}`,
            `Paid: ${r.paid ? 'Yes' : 'LOP'}`,
          ]}
          onPress={() => setViewId(r.id)}>
          <RowActions
            name={r.name}
            onView={() => setViewId(r.id)}
            onEdit={canEdit ? () => edit(r.id) : undefined}
            onDelete={canDelete ? () => confirmDelete(r) : undefined}
            deleting={remove.isPending && remove.variables === r}
          />
        </ItemCard>
      ))}
      {view ? (
        <RecordSheet
          visible
          title={view.name}
          subtitle="Leave type detail"
          onClose={() => setViewId(null)}
          action={canEdit ? 'Edit' : undefined}
          onAction={() => {
            setViewId(null);
            edit(view.id);
          }}
          sections={[
            {
              items: [
                ['Code', view.code],
                ['Leave balance', view.annual],
                ['Credit', view.creditFrequency],
                ['Carry forward', view.carryForward ? `≤ ${view.maxCarry}` : 'No'],
                ['Encashment', view.encashable ? `Year-end on ${view.encashOn}` : 'No'],
                ['Clubbable', view.clubbable],
                ['Max consecutive', view.maxConsecutive || '—'],
                ['Approval chain', view.approvalChain],
                ['Validity', view.validityDays ? `${view.validityDays} days` : '—'],
                ['Paid', view.paid ? 'Yes' : 'LOP'],
                ['Applicable to', view.applicableTo || 'All'],
                ['Status', view.active ? 'Active' : 'Inactive'],
              ],
            },
          ]}
        />
      ) : null}
    </>
  );
}

/** Shown only when the company's leave module is on (the API answers 403 otherwise). */
export function LeaveMasterList() {
  const { hasModule, isOrgMode } = useAccess();
  if (isOrgMode) return <CompanyScopeNotice />;
  if (!hasModule('leave')) return <Muted>The leave module is not enabled for this company.</Muted>;
  return <List />;
}

/** The round + of the screen: a new leave type. */
export function useCanAddLeaveType() {
  const { hasModule, isOrgMode } = useAccess();
  const gate = useScreenGate(LEAVE_SCREEN);
  return !isOrgMode && hasModule('leave') && gate.can('Create');
}
export function AddLeaveType() {
  const router = useRouter();
  return <Fab label="Add leave type" onPress={() => router.push('/admin/masters/form?key=leave-types')} />;
}
