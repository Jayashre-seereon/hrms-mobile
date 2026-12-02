import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { CASE_TYPE_KEYS, CASE_TYPES } from '@/api/admin/cases';
import { getEmployees } from '@/api/admin/employees';
import { ALL_EMPLOYEES, caseAccess, COMPLAINTS, PROMOTIONS, REFERRALS, TRANSFERS } from '@/features/employees/screens';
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

/** Header button that opens Bulk upload (web "Bulk Upload": Bulk Upload on All Employees). Add is the + button. */
function ImportButton() {
  const router = useRouter();
  const c = useColors();
  const { canScreen } = useAccess();
  if (!canScreen(ALL_EMPLOYEES, 'View') || !canScreen(ALL_EMPLOYEES, 'Bulk Upload')) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 16, paddingRight: 4 }}>
      <Pressable onPress={() => router.push('/admin/employees/import')} hitSlop={10}>
        <Text style={{ color: c.primary, fontWeight: '600', fontSize: 15 }}>Bulk upload</Text>
      </Pressable>
    </View>
  );
}
const PAGE_SIZE = 20;

/** "Transfers, resignations & warnings" — the lifecycle registers the user may open. */
function casesLabel(keys) {
  const t = keys.map((k, i) => (i ? CASE_TYPES[k].title.toLowerCase() : CASE_TYPES[k].title));
  if (t.length <= 1) return t[0];
  if (t.length === 2) return `${t[0]} & ${t[1]}`;
  if (t.length === 3) return `${t[0]}, ${t[1]} & ${t[2]}`;
  return `${t[0]}, ${t[1]}, ${t[2]} & more`;
}

export default function EmployeesScreen() {
  const router = useRouter();
  const { canScreen, isOrgUser } = useAccess();
  const me = useCurrentUser();
  // Web EmployeesView: each tab needs View on its screen; the All tab's buttons are separate grants of All Employees.
  const canViewAll = canScreen(ALL_EMPLOYEES, 'View');
  const canAdd = canViewAll && canScreen(ALL_EMPLOYEES, 'Create');
  const canExport = canScreen(ALL_EMPLOYEES, 'Export');
  const canEditRow = canScreen(ALL_EMPLOYEES, 'Edit');
  const canDownload = canScreen(ALL_EMPLOYEES, 'Download');
  // Transfers → "Transfer to Group Company", for everyone who can open Employees and its Transfers tab.
  const seesGroupTransfers = isOrgUser && canOpen(me.role, '/org/employees') && canScreen(TRANSFERS, 'View');
  const caseKeys = CASE_TYPE_KEYS.filter((k) => caseAccess(canScreen, k).view);
  const sectionLinks = [
    { icon: 'trending-up-outline', label: 'Promotions', href: '/movements/manage', screen: PROMOTIONS },
    caseKeys.length
      ? {
          icon: caseKeys.length === 1 ? CASE_TYPES[caseKeys[0]].icon : 'briefcase-outline',
          label: casesLabel(caseKeys),
          href: caseKeys.length === 1 ? `/admin/cases/${caseKeys[0]}` : '/admin/cases',
        }
      : null,
    { icon: 'person-add-outline', label: 'Referrals', href: '/admin/referrals', module: 'recruitment', screen: REFERRALS },
    { icon: 'chatbubbles-outline', label: 'Complaints', href: '/admin/grievances', module: 'helpdesk', screen: COMPLAINTS },
  ].filter((l) => l && (!l.screen || canScreen(l.screen, 'View')));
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
  const roster = useAllEmployees({ enabled: canViewAll });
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
    enabled: !placed && canViewAll,
  });
  const matching = useAllEmployees({ search, status, enabled: placed && canViewAll });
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
            <SectionLinks links={sectionLinks} />
            {seesGroupTransfers ? (
              <Card style={{ paddingVertical: 0, gap: 0 }}>
                <MenuRow
                  icon="swap-horizontal-outline"
                  label="Transfer to Group Company"
                  onPress={() => router.push('/admin/employees/records?view=group-transfers')}
                />
              </Card>
            ) : null}
            {!canViewAll ? (
              <Muted>
                {sectionLinks.length || seesGroupTransfers
                  ? 'You do not have access to the employee list.'
                  : 'You do not have access to any employee section.'}
              </Muted>
            ) : null}
            {canViewAll ? (
              <>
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
                {canExport ? (
                  <Button
                    title={`Export${chosen.length ? ` (${chosen.length} selected)` : ''}`}
                    variant="outline"
                    onPress={exportList}
                    loading={exporting}
                    disabled={!rows.length}
                  />
                ) : null}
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
              </>
            ) : null}
          </View>
        }
        renderItem={({ item: e }) => (
          <EmployeeRow
            employee={e}
            selected={checked.has(e.id)}
            onToggle={() => toggleOne(e.id)}
            onPress={() => router.push(`/admin/employees/${encodeURIComponent(String(e.id))}`)}
            onEdit={
              canEditRow
                ? () => router.push(`/admin/employees/edit?id=${encodeURIComponent(String(e.id))}`)
                : undefined
            }
            canDownload={canDownload}
          />
        )}
        ListEmptyComponent={
          !canViewAll ? null : q.isLoading ? (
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
