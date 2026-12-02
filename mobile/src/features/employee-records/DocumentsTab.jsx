import { useQuery } from '@tanstack/react-query';
import { getEmployeeDocuments } from '@/api/admin/employees';
import EmployeeDocuments from '@/features/employees/EmployeeDocuments';
import { ALL_EMPLOYEES } from '@/features/employees/screens';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { ErrorText } from '@/ui/components';
import NoServerData from './NoServerData';

/** Web "Documents & Assets" tab: the server's document register. */
export default function DocumentsTab({ id, record }) {
  const { merged } = record;
  const { canScreen } = useAccess();
  const canEdit = canScreen(ALL_EMPLOYEES, 'Edit');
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
