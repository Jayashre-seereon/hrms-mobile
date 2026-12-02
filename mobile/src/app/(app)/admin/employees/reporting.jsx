import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { getReportingLines, updateReportingLines } from '@/api/admin/roles';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Loading, Muted, Row } from '@/ui/components';
import { EmployeePicker } from '@/ui/EmployeePicker';
import { Header, Page } from '@/ui/kit';
import { can as webCan, useCurrentUser } from '@/web/features/auth/data/auth-session';
const EDITOR_ROLES = ['SuperAdmin', 'Admin', 'HR', 'CHRO', 'CEO'];
const personOf = (p, id) => (p ? { id: String(p.id), name: p.name } : id ? { id: String(id), name: 'Assigned' } : null);
/** Reporting lines of one employee (web ReportingHierarchyCard). */
export default function ReportingLinesScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { id, name } = useLocalSearchParams();
  const { isAdmin, can } = useAccess();
  const me = useCurrentUser();
  // Web ReportingHierarchyCard: "role.manage", or SuperAdmin / Admin / HR / CHRO / CEO.
  const canEdit = isAdmin || can('role.manage') || webCan(me.role, 'role.manage') || EDITOR_ROLES.includes(me.role);
  const q = useQuery({
    queryKey: ['admin', 'reporting-lines', id],
    queryFn: () => getReportingLines(String(id)),
    enabled: !!id,
  });
  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const d = q.data ?? {};
  const manager = 'manager' in edits ? edits.manager : personOf(d.direct_manager, d.direct_manager_id);
  const functional = 'functional' in edits ? edits.functional : personOf(d.functional_manager, d.functional_manager_id);
  const save = useMutation({
    mutationFn: () => updateReportingLines(String(id), { managerId: manager?.id, functionalId: functional?.id }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'reporting-lines', id] });
      qc.invalidateQueries({ queryKey: ['admin', 'employee', id] });
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Could not update the reporting lines.')),
  });
  return (
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title="Reporting lines" />
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Could not load the reporting lines.')}</ErrorText> : null}
      {q.data ? (
        <Card style={{ gap: 16 }}>
          <Row label="Employee" value={name ? String(name) : ''} />
          <Row label="Direct reports" value={String(d.direct_reports_count ?? 0)} />
          <EmployeePicker
            label="Direct reporting manager"
            value={manager}
            onChange={(v) => setEdits((e) => ({ ...e, manager: v }))}
            excludeId={String(id)}
            clearLabel="No direct manager"
            disabled={!canEdit}
          />
          <Muted>First approver for leave, attendance regularisation and appraisals.</Muted>
          <EmployeePicker
            label="Functional / secondary manager"
            value={functional}
            onChange={(v) => setEdits((e) => ({ ...e, functional: v }))}
            excludeId={String(id)}
            clearLabel="No functional manager"
            disabled={!canEdit}
          />
          <Muted>Secondary supervisor for matrix reporting and project feedback.</Muted>
          <ErrorText>{error}</ErrorText>
          {canEdit ? (
            <Button
              title="Save"
              loading={save.isPending}
              disabled={!Object.keys(edits).length}
              onPress={() => {
                setError('');
                save.mutate();
              }}
            />
          ) : null}
        </Card>
      ) : null}
    </Page>
  );
}
