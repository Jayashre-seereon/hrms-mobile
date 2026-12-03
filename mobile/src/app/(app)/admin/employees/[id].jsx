import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, Text } from 'react-native';

import { personName } from '@/api/admin/common';
import { getEmployeeDocuments } from '@/api/admin/employees';
import { EmploymentDetails, ProfileDetails, StatutoryDetails } from '@/features/employee-records/details';
import { RECORD_TABS, useEmployeeRecord } from '@/features/employee-records/record';
import RecordSummary from '@/features/employee-records/RecordSummary';
// HIDDEN on request (2026-12-03): the "Company Admin access" card is not shown on the employee record.
// import CompanyAdminActions from '@/features/employees/CompanyAdminActions';
import EmployeeDocuments from '@/features/employees/EmployeeDocuments';
import { useFormXiiiDownload } from '@/features/employees/FormXiiiButton';
import { ALL_EMPLOYEES } from '@/features/employees/screens';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { ErrorText, Loading } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/**
 * Employee record (web: EmployeeDetail.jsx). This screen is the web's header, stat cards and "Profile" tab, with the
 * server-backed sections of "Job & Org" and the document register (upload / replace). Every web tab opens from the tab
 * row (/admin/employees/records). "Edit" opens the same edit form as the web (PATCH /employees/{id}/form). Call,
 * Email, Form XIII and Reporting lines are quick actions under the header.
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
  const employee = { ...e, id: e.id ?? String(id) };
  const openTab = (tab) => {
    if (tab !== 'profile') router.push({ pathname: '/admin/employees/records', params: { id: String(id), name, tab } });
  };
  const { busyId, download } = useFormXiiiDownload();
  const phone = String(record?.phone ?? '').replace(/[^\d+]/g, '');
  const email = record?.workEmail || e.personal_email || '';
  const actions = [
    { icon: 'call-outline', label: 'Call', tone: 'primary', disabled: !phone, onPress: () => Linking.openURL(`tel:${phone}`) },
    { icon: 'mail-outline', label: 'Email', tone: 'info', disabled: !email, onPress: () => Linking.openURL(`mailto:${email}`) },
    canDownload
      ? { icon: 'document-text-outline', label: 'Form XIII', tone: 'violet', busy: busyId === employee.id, onPress: () => download(employee) }
      : null,
    {
      icon: 'git-network-outline',
      label: 'Reporting lines',
      tone: 'orange',
      onPress: () => router.push({ pathname: '/admin/employees/reporting', params: { id: String(id), name } }),
    },
  ].filter(Boolean);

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
          <RecordSummary record={record} name={name} photoUrl={e.profile_photo_url} actions={actions} />

          <ChipRow value="profile" options={RECORD_TABS} onChange={openTab} />

          {/* HIDDEN on request (2026-12-03): Make / Remove Company Admin.
          <CompanyAdminActions employee={employee} />
          */}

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
