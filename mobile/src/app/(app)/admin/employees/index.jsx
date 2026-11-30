import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { personName } from '@/api/admin/common';
import { getEmployees } from '@/api/admin/employees';
import { errorMessage } from '@/lib/api';
import { ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, Segments } from '@/ui/kit';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { canBulkImportEmployees } from '@/api/admin/employees-import';
import { useAccess } from '@/lib/access';
import { Pressable, Text } from 'react-native';
import { useColors } from '@/ui/theme';
import { ExportBar } from '@/ui/ExportBar';
import { SectionLinks } from '@/ui/SectionLinks';
import FormXiiiButton from '@/features/employees/FormXiiiButton';

/** Header button that opens Bulk upload (same visibility rule as the web "Bulk Upload" button). Add is the + button. */
function ImportButton() {
  const router = useRouter();
  const c = useColors();
  const { role, can } = useAccess();
  // Same rule as the web "Hire employee" and "Bulk Upload" buttons (canManagePeople).
  if (!canBulkImportEmployees(role, can)) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 16, paddingRight: 4 }}>
      <Pressable onPress={() => router.push('/admin/employees/import')} hitSlop={10}>
        <Text style={{ color: c.primary, fontWeight: '600', fontSize: 15 }}>Bulk upload</Text>
      </Pressable>
    </View>
  );
}
const PAGE_SIZE = 20;
/** Every employee matching the search and status filter, as the web "Export" columns. */
async function employeeExport(search, status) {
  const all = [];
  for (let page = 1; page <= 500; page += 1) {
    const res = await getEmployees({ page, limit: 100, search, status: status === 'all' ? '' : status });
    all.push(...res.items);
    if (res.items.length < 100 || (res.total != null && all.length >= res.total)) break;
  }
  return {
    name: 'employees',
    title: 'Employees',
    columns: ['Emp ID', 'Name', 'Email', 'Phone', 'Department', 'Designation', 'Office', 'Status'],
    rows: all.map((e) => [
      e.employee_code ?? e.id,
      personName(e),
      e.work_email ?? e.email ?? '',
      e.phone ?? '',
      e.department ?? '',
      e.designation ?? '',
      e.branch_name ?? e.branch ?? '',
      e.status ?? (e.is_active === false ? 'Inactive' : 'Active'),
    ]),
  };
}
export default function EmployeesScreen() {
  const router = useRouter();
  const { role, can } = useAccess();
  // Same rule as the web "Hire employee" button (canManagePeople).
  const canAdd = canBulkImportEmployees(role, can);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  // Debounce the search box like the web list.
  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);
  const q = useInfiniteQuery({
    queryKey: ['admin', 'employees', search, status],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getEmployees({ page: pageParam, limit: PAGE_SIZE, search, status: status === 'all' ? '' : status }),
    getNextPageParam: (last, all) => {
      const loaded = all.reduce((n, p) => n + p.items.length, 0);
      if (last.items.length < PAGE_SIZE) return undefined;
      if (last.total != null && loaded >= last.total) return undefined;
      return last.page + 1;
    },
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  const total = q.data?.pages[0]?.total;
  return (
    <View style={{ flex: 1 }}>
      <Header title="Employees" right={() => <ImportButton />} />
      <FlatList
        data={rows}
        keyExtractor={(e, i) => String(e.id ?? i)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={q.isRefetching && !q.isFetchingNextPage}
            onRefresh={() => {
              q.refetch();
            }}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            <SectionLinks
              links={[
                { icon: 'trending-up-outline', label: 'Promotions', href: '/movements/manage' },
                {
                  icon: 'briefcase-outline',
                  label: 'Transfers, resignations, warnings & more',
                  href: '/admin/cases',
                },
                { icon: 'person-add-outline', label: 'Referrals', href: '/admin/referrals', module: 'recruitment' },
                { icon: 'chatbubbles-outline', label: 'Complaints', href: '/admin/grievances', module: 'helpdesk' },
              ]}
            />
            <Field
              label="Search"
              value={text}
              onChangeText={setText}
              placeholder="Name, email or employee ID"
              autoCapitalize="none"
            />
            <Segments
              value={status}
              onChange={setStatus}
              options={[
                { label: 'All', value: 'all' },
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
              ]}
            />
            <ExportBar formats={['csv']} disabled={!rows.length} getData={() => employeeExport(search, status)} />
            {total != null ? (
              <Muted>
                {total} employee{total === 1 ? '' : 's'}
              </Muted>
            ) : null}
          </View>
        }
        renderItem={({ item: e }) => (
          <ItemCard
            title={personName(e) || 'Employee'}
            badge={<Badge label={e.status ?? (e.is_active === false ? 'Inactive' : null)} />}
            lines={[
              [e.employee_code, e.designation].filter(Boolean).join(' · '),
              [e.department, e.branch_name ?? e.branch].filter(Boolean).join(' · '),
              e.work_email,
            ]}
            onPress={() => router.push(`/admin/employees/${encodeURIComponent(String(e.id))}`)}>
            <FormXiiiButton employee={e} />
          </ItemCard>
        )}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorText>{errorMessage(q.error, 'Could not load employees.')}</ErrorText>
          ) : (
            <Muted>No employees found.</Muted>
          )
        }
        ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={{ marginTop: 8 }} /> : undefined}
      />
      {canAdd ? <Fab onPress={() => router.push('/admin/employees/new')} /> : null}
    </View>
  );
}
