import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { getEmployees } from '@/api/admin/employees';
import { canBulkImportEmployees } from '@/api/admin/employees-import';
import {
  distinct,
  EXPORT_COLUMNS,
  exportRow,
  fetchAllEmployees,
  matchesPlacement,
  officeOf,
  STATUSES,
  useAllEmployees,
  useCompanyName,
} from '@/features/employees-list/data';
import { HireEmployeeDialog } from '@/features/employees-list/HireEmployeeDialog';
import { CheckBox, EmployeeRow } from '@/features/employees-list/parts';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Fab, Header, MenuRow, Select } from '@/ui/kit';
import { SectionLinks } from '@/ui/SectionLinks';
import { useColors } from '@/ui/theme';
import { canOpen, useCurrentUser } from '@/web/features/auth/data/auth-session';
import { exportCsv } from '@/web/lib/export-utils';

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

export default function EmployeesScreen() {
  const router = useRouter();
  const { role, can, isOrgUser } = useAccess();
  const me = useCurrentUser();
  // Same rule as the web "Hire employee" button (canManagePeople).
  const canAdd = canBulkImportEmployees(role, can);
  // The web shows Transfers → "Transfer to Group Company" to everyone who can open Employees.
  const seesGroupTransfers = isOrgUser && canOpen(me.role, '/org/employees');
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [designation, setDesignation] = useState('all');
  const [office, setOffice] = useState('all');
  const [status, setStatus] = useState('all');
  const [checked, setChecked] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);
  // Debounce the search box like the web list.
  useEffect(() => {
    const t = setTimeout(() => setSearch(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);

  // The unfiltered roster feeds the header counts and the Designation / Office choices.
  const roster = useAllEmployees();
  const companyName = useCompanyName();
  const everyone = roster.data?.items ?? [];
  const branchCount = distinct(everyone, officeOf).length;
  const departmentCount = distinct(everyone, (e) => e.department).length;

  // Search and status page through the server; Designation / Office need the whole result to filter it here.
  const placed = designation !== 'all' || office !== 'all';
  const paged = useInfiniteQuery({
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
    enabled: !placed,
  });
  const matching = useAllEmployees({ search, status, enabled: placed });
  const q = placed ? matching : paged;
  const rows = placed
    ? (matching.data?.items ?? []).filter((e) => matchesPlacement(e, { designation, office }))
    : (paged.data?.pages.flatMap((p) => p.items) ?? []);
  const total = placed ? (matching.data ? rows.length : null) : paged.data?.pages[0]?.total;

  const chosen = rows.filter((e) => checked.has(e.id));
  const allChecked = rows.length > 0 && chosen.length === rows.length;
  const toggleAll = () => setChecked(allChecked ? new Set() : new Set(rows.map((e) => e.id)));
  const toggleOne = (id) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** The selection when there is one, otherwise every employee matching the filters. */
  const exportList = async () => {
    setExporting(true);
    try {
      const list = chosen.length
        ? chosen
        : (await fetchAllEmployees({ search, status })).items.filter((e) =>
            matchesPlacement(e, { designation, office }),
          );
      if (!list.length) Alert.alert('Export', 'There is nothing to export.');
      else exportCsv('employees', EXPORT_COLUMNS, list.map(exportRow));
    } catch (e) {
      Alert.alert('Export', errorMessage(e, 'Could not export.'));
    } finally {
      setExporting(false);
    }
  };

  const filtered = !!text || status !== 'all' || office !== 'all' || designation !== 'all';
  const clearFilters = () => {
    setText('');
    setSearch('');
    setStatus('all');
    setOffice('all');
    setDesignation('all');
  };
  const choices = (allLabel, values) => [
    { label: allLabel, value: 'all' },
    ...values.map((v) => ({ label: v, value: v })),
  ];

  return (
    <View style={{ flex: 1 }}>
      <Header title="Employees" right={() => <ImportButton />} />
      <FlatList
        data={rows}
        extraData={checked}
        keyExtractor={(e, i) => String(e.id ?? i)}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={(q.isRefetching && !paged.isFetchingNextPage) || roster.isRefetching}
            onRefresh={() => {
              q.refetch();
              roster.refetch();
            }}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (!placed && paged.hasNextPage && !paged.isFetchingNextPage) paged.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <CompanyScopeNotice />
            {roster.data ? (
              <Muted>
                {roster.data.total} employees · {branchCount} branch{branchCount === 1 ? '' : 'es'} · {departmentCount}{' '}
                departments · {companyName}
              </Muted>
            ) : roster.error ? (
              <ErrorText>
                {errorMessage(roster.error, 'Could not load the employee counts and filter choices.')}
              </ErrorText>
            ) : null}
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
            {seesGroupTransfers ? (
              <Card style={{ paddingVertical: 0, gap: 0 }}>
                <MenuRow
                  icon="swap-horizontal-outline"
                  label="Transfer to Group Company"
                  onPress={() => router.push('/admin/employees/records?view=group-transfers')}
                />
              </Card>
            ) : null}
            <Button
              title={`Export${chosen.length ? ` (${chosen.length} selected)` : ''}`}
              variant="outline"
              onPress={exportList}
              loading={exporting}
              disabled={!rows.length}
            />
            {canAdd ? <HireEmployeeDialog /> : null}
            <Field
              label="Search"
              value={text}
              onChangeText={setText}
              placeholder="Search by name, ID, email, department…"
              autoCapitalize="none"
              clearButtonMode="while-editing"
            />
            <Select
              label="Designation"
              value={designation}
              options={choices('All designations', distinct(everyone, (e) => e.designation))}
              onChange={setDesignation}
            />
            <Select
              label="Office"
              value={office}
              options={choices('All offices', distinct(everyone, officeOf))}
              onChange={setOffice}
            />
            <Select label="Status" value={status} options={choices('All statuses', STATUSES)} onChange={setStatus} />
            {filtered ? <Button title="Clear Filters" variant="outline" onPress={clearFilters} /> : null}
            {total != null ? (
              <Muted>
                Showing {rows.length} of {total} employee{total === 1 ? '' : 's'}
              </Muted>
            ) : null}
            {rows.length ? (
              <CheckBox
                checked={allChecked}
                label="Select all"
                accessibilityLabel="Select all employees in view"
                onPress={toggleAll}
              />
            ) : null}
          </View>
        }
        renderItem={({ item: e }) => (
          <EmployeeRow
            employee={e}
            selected={checked.has(e.id)}
            onToggle={() => toggleOne(e.id)}
            onPress={() => router.push(`/admin/employees/${encodeURIComponent(String(e.id))}`)}
          />
        )}
        ListEmptyComponent={
          q.isLoading ? (
            <Loading />
          ) : q.error ? (
            <ErrorText>{errorMessage(q.error, 'Could not load employees.')}</ErrorText>
          ) : (
            <View style={{ gap: 4 }}>
              <Muted>No employees match the current filters.</Muted>
              <Muted>Try adjusting search keywords or clearing status/office filters.</Muted>
            </View>
          )
        }
        ListFooterComponent={
          paged.isFetchingNextPage ? <ActivityIndicator style={{ marginTop: 8 }} /> : undefined
        }
      />
      {canAdd ? <Fab onPress={() => router.push('/admin/employees/new')} /> : null}
    </View>
  );
}
