import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { personName } from '@/api/admin/common';
import { getEmployeeDocuments } from '@/api/admin/employees';
import { EmploymentDetails, ProfileDetails, StatutoryDetails } from '@/features/employee-records/details';
import { RECORD_TABS, useEmployeeRecord } from '@/features/employee-records/record';
import RecordSummary from '@/features/employee-records/RecordSummary';
import CompanyAdminActions from '@/features/employees/CompanyAdminActions';
import EmployeeDocuments from '@/features/employees/EmployeeDocuments';
import FormXiiiButton from '@/features/employees/FormXiiiButton';
import { ALL_EMPLOYEES } from '@/features/employees/screens';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, ErrorText, Loading } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { initials } from '@/ui/format';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/**
 * Employee record (web: EmployeeDetail.jsx). This screen is the web's header, stat cards and "Profile" tab, with the
 * server-backed sections of "Job & Org" and the document register (upload / replace). Every web tab opens from the tab
 * row (/admin/employees/records). "Edit" opens the same edit form as the web (PATCH /employees/{id}/form).
 */
export default function EmployeeDetailScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { canScreen } = useAccess();
  // Button-wise permissions of All Employees (web EmployeesView): Edit, and Download for Form XIII.
  const canEdit = canScreen(ALL_EMPLOYEES, 'Edit');
  const canDownload = canScreen(ALL_EMPLOYEES, 'Download');

  const { query: q, record } = useEmployeeRecord(id);
  const docs = useQuery({
    queryKey: ['admin', 'employee', id, 'documents'],
    queryFn: () => getEmployeeDocuments(String(id)),
    enabled: !!id,
  });

  const e = q.data ?? {};
  const name = personName(e) || 'Employee';
  const openTab = (tab) => {
    if (tab !== 'profile') router.push({ pathname: '/admin/employees/records', params: { id: String(id), name, tab } });
  };

  return (
    <Page
      onRefresh={() => {
        q.refetch();
        docs.refetch();
      }}
      refreshing={q.isRefetching}>
      <Header
        title={q.data ? name : 'Employee'}
        right={
          canEdit && q.data
            ? () => (
                <Pressable onPress={() => router.push(`/admin/employees/edit?id=${encodeURIComponent(String(id))}`)} hitSlop={8}>
                  <Text style={{ color: c.primary, fontWeight: '600', fontSize: 16 }}>Edit</Text>
                </Pressable>
              )
            : undefined
        }
      />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorText>{errorMessage(q.error, 'Could not load the employee.')}</ErrorText>
      ) : record ? (
        <>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: c.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text style={{ color: '#fff', fontSize: 26, fontWeight: '700' }}>{initials(name)}</Text>
            </View>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>{name}</Text>
            {canDownload ? (
              <FormXiiiButton employee={{ ...e, id: e.id ?? String(id) }} label="Download Form XIII" />
            ) : null}
          </View>

          <RecordSummary record={record} />

          <ChipRow value="profile" options={RECORD_TABS} onChange={openTab} />

          <Button
            title="Reporting lines"
            variant="outline"
            onPress={() => router.push({ pathname: '/admin/employees/reporting', params: { id: String(id), name } })}
          />

          <CompanyAdminActions employee={{ ...e, id: e.id ?? String(id) }} />

          <ProfileDetails record={record} />
          <EmploymentDetails record={record} />
          <StatutoryDetails record={record} />

          <EmployeeDocuments
            employeeId={String(id)}
            employee={e}
            documents={docs.data ?? []}
            loading={docs.isLoading}
            canEdit={canEdit}
          />
        </>
      ) : null}
    </Page>
  );
}
