import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import CasesTab from '@/features/employee-records/CasesTab';
import { EmploymentDetails, StatutoryDetails } from '@/features/employee-records/details';
import DocumentsTab from '@/features/employee-records/DocumentsTab';
import GroupTransfers from '@/features/employee-records/GroupTransfers';
import HierarchyTab from '@/features/employee-records/HierarchyTab';
import ManagerAssignment from '@/features/employee-records/ManagerAssignment';
import NoServerData from '@/features/employee-records/NoServerData';
import { RECORD_TABS, useEmployeeRecord } from '@/features/employee-records/record';
import TimelineTab from '@/features/employee-records/TimelineTab';
import WorkConfigCard from '@/features/employee-records/WorkConfigCard';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { ErrorText, Loading, Muted } from '@/ui/components';
import { ChipRow } from '@/ui/ChipRow';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

function TabBody({ tab, id, record }) {
  const { employee } = record;
  switch (tab) {
    case 'hierarchy':
      return (
        <>
          <Muted>Sample organisation chart. For the real manager use Reporting lines on the Profile tab.</Muted>
          <HierarchyTab employee={employee} />
        </>
      );
    case 'payroll':
      return <NoServerData what="salary breakdown or payslip history" />;
    case 'attendance':
      return <NoServerData what="attendance or leave summary" />;
    case 'performance':
      return <NoServerData what="performance records" />;
    case 'training':
      return <NoServerData what="training records" />;
    case 'documents':
      return <DocumentsTab id={id} record={record} />;
    case 'cases':
      return (
        <>
          <Muted>
            Cases kept on the server are under Employees → Transfers, Resignations, Terminations, Warnings, Insurance
            and Retirement.
          </Muted>
          <CasesTab empId={employee.id} />
        </>
      );
    case 'timeline':
      return <TimelineTab record={record} />;
    default:
      return (
        <>
          <EmploymentDetails record={record} />
          <ManagerAssignment employee={employee} />
          <Muted>Employment configuration below is saved on this phone only; it is not on the server.</Muted>
          <WorkConfigCard empId={employee.id} branch={employee.branch} />
          <StatutoryDetails record={record} />
        </>
      );
  }
}

function EmployeeRecords({ id, name, initialTab }) {
  const c = useColors();
  const router = useRouter();
  const [tab, setTab] = useState(
    RECORD_TABS.some((t) => t.value === initialTab && t.value !== 'profile') ? initialTab : 'job',
  );
  const { query, record } = useEmployeeRecord(id);
  const title = record?.fullName ?? name ?? 'Employee';

  // "Profile" is the record screen itself.
  const change = (value) => {
    if (value !== 'profile') setTab(value);
    else if (router.canGoBack()) router.back();
    else router.replace(`/admin/employees/${encodeURIComponent(id)}`);
  };

  return (
    <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <Header title={title} />
      {record ? (
        <View>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>{title}</Text>
          <Muted>
            {[record.merged.employee_code, record.role, record.dept].filter(Boolean).join(' · ')}
          </Muted>
        </View>
      ) : null}
      <ChipRow value={tab} options={RECORD_TABS} onChange={change} />
      {query.isLoading ? <Loading /> : null}
      {query.error ? <ErrorText>{errorMessage(query.error, 'Could not load the employee.')}</ErrorText> : null}
      {record ? <TabBody key={tab} tab={tab} id={id} record={record} /> : null}
    </Page>
  );
}

/**
 * The tabs of an employee record (web: EmployeeDetail.jsx): ?id=&name=&tab=. With ?view=group-transfers it is the
 * Employees → Transfers → "Transfer to Group Company" register instead.
 */
export default function EmployeeRecordsScreen() {
  const { id, name, tab, view } = useLocalSearchParams();
  const { isOrgUser } = useAccess();
  if (!isOrgUser)
    return (
      <Page>
        <Header title="Employee" />
        <Muted>Employee records are open to HR and administrators only.</Muted>
      </Page>
    );
  if (view === 'group-transfers') return <GroupTransfers />;
  if (!id)
    return (
      <Page>
        <Header title="Employee" />
        <Muted>Open a record from the Employees list.</Muted>
      </Page>
    );
  return (
    <EmployeeRecords key={String(id)} id={String(id)} name={name ? String(name) : undefined} initialTab={tab} />
  );
}
