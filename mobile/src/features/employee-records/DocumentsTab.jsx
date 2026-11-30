import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { getEmployeeDocuments } from '@/api/admin/employees';
import EmployeeDocuments from '@/features/employees/EmployeeDocuments';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, ErrorText, Muted } from '@/ui/components';
import { Badge, ItemCard } from '@/ui/kit';
import { exportLetterPdf } from '@/web/lib/export-utils';
import { Heading } from './parts';

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Web "Documents & Assets" tab: the document register, system documents and letters, issued assets. */
export default function DocumentsTab({ id, record }) {
  const { merged, employee, p, fullName, role, dept, branchName } = record;
  const { role: access, isAdmin, can } = useAccess();
  const canEdit = access !== 'EMPLOYEE' && (isAdmin || can('employee.edit'));
  const docs = useQuery({
    queryKey: ['admin', 'employee', id, 'documents'],
    queryFn: () => getEmployeeDocuments(String(id)),
    enabled: !!id,
  });

  const download = (d) =>
    exportLetterPdf({
      title: d.name,
      reference: `${d.type} · ${employee.id}`,
      recipient: { name: fullName, lines: [role, dept, branchName] },
      bodyHtml: `<p>This is a system-generated copy of the document <b>${d.name}</b> (${d.type}) held on file for ${esc(fullName)} (${esc(employee.id)}).</p><p>Uploaded on <b>${d.uploaded}</b> · Verification status <b>${d.status}</b>.</p><p>This copy is issued for record-keeping purposes and reflects the document register as on ${new Date().toLocaleDateString('en-IN')}.</p>`,
      signatory: { name: 'Human Resources', designation: 'HR Operations' },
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

      <Heading>System Documents & Letters</Heading>
      {p.documents.length === 0 ? <Muted>No system documents on record.</Muted> : null}
      {p.documents.map((d) => (
        <ItemCard
          key={d.name}
          title={d.name}
          badge={<Badge label={d.status} tone={d.status === 'Verified' ? 'primary' : 'warning'} />}
          lines={[`${d.type} · Uploaded ${d.uploaded}`]}>
          <View style={{ marginTop: 8 }}>
            <Button title="Download" variant="outline" onPress={() => download(d)} />
          </View>
        </ItemCard>
      ))}

      <Heading>Issued Assets</Heading>
      {p.assets.length === 0 ? <Muted>No assets issued.</Muted> : null}
      {p.assets.map((a) => (
        <ItemCard key={a.tag} title={a.item} lines={[a.tag, `Issued On ${a.issued} · Condition ${a.condition}`]} />
      ))}
    </>
  );
}
