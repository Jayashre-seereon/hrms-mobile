import { useQuery } from '@tanstack/react-query';
import { getEmployeeDocuments } from '@/api/admin/employees';
import EmployeeDocuments from '@/features/employees/EmployeeDocuments';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { ErrorText } from '@/ui/components';
import NoServerData from './NoServerData';

/** Web "Documents & Assets" tab: the server's document register. */
export default function DocumentsTab({ id, record }) {
  const { merged } = record;
  const { role: access, isAdmin, can } = useAccess();
  const canEdit = access !== 'EMPLOYEE' && (isAdmin || can('employee.edit'));
  const docs = useQuery({
    queryKey: ['admin', 'employee', id, 'documents'],
    queryFn: () => getEmployeeDocuments(String(id)),
    enabled: !!id,
  });

  return (
    <>
      {docs.error ? <ErrorText>{errorMessage(docs.error, 'Could not load the documents.')}</ErrorText> : null}
      <EmployeeDocuments
        employeeId={String(id)}
        employee={merged}
        documents={docs.data ?? []}
        loading={docs.isLoading}
        canEdit={canEdit}
      />

      <NoServerData what="system letters or issued assets" />
    </>
  );
}
