import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { CASE_TYPE_KEYS, CASE_TYPES } from '@/api/admin/cases';
import { caseAccess } from '@/features/employees/screens';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Card, Muted } from '@/ui/components';
import { Header, MenuRow, Page } from '@/ui/kit';

/**
 * Employee lifecycle cases hub — one row per /cases/* register (backend app/api/v1/cases.py), each shown only with
 * View on its Employees screen (web EmployeesView tabs).
 */
export default function AdminCasesHub() {
  const router = useRouter();
  const { hasModule, canScreen } = useAccess();
  const enabled = hasModule('employee');
  const keys = CASE_TYPE_KEYS.filter((k) => caseAccess(canScreen, k).view);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Lifecycle cases" />
      <Page>
        <CompanyScopeNotice />
        {enabled && !keys.length ? <Muted>You do not have access to any lifecycle register.</Muted> : null}
        {enabled && keys.length ? (
          <Card style={{ paddingVertical: 0 }}>
            {keys.map((k) => (
              <MenuRow
                key={k}
                icon={CASE_TYPES[k].icon}
                label={CASE_TYPES[k].title}
                hint={CASE_TYPES[k].hint}
                onPress={() => router.push(`/admin/cases/${k}`)}
              />
            ))}
          </Card>
        ) : null}
        {!enabled ? <Muted>The Employee module is not enabled for your account.</Muted> : null}
      </Page>
    </View>
  );
}
