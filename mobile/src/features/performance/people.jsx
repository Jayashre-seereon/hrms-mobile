import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/ui/components';
import { Select } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useActiveOrgId, useOrgs, useViewScope } from '@/web/features/organization/data/group-data';
import { activeBranchStore, companiesOf, tenantOfOrg, useTenants } from '@/web/features/organization/data/tenancy';
import { InfoGrid } from './parts';

const useActiveBranch = () => activeBranchStore.use();

/**
 * Employees visible in the current company / branch scope (web CasePieces useScopedEmployees). Same rules as the web's
 * useScope + useScopeMatch, spelled out here because the compiled copy of useScope calls activeBranchStore.use()
 * conditionally (see stores.js) and fails on re-render. Use useScopeMatch again once src/web is excluded.
 */
export function useScopedEmployees() {
  const dir = useDirectory();
  const me = useCurrentUser();
  const orgs = useOrgs();
  const orgId = useActiveOrgId();
  const view = useViewScope();
  const branchId = useActiveBranch();
  const tenants = useTenants();
  const isSuper = me.role === 'SuperAdmin';
  const tenant = tenantOfOrg(me.orgId, tenants, orgs) ?? null;
  const all = tenant ? companiesOf(tenant, orgs) : orgs;
  const companies = isSuper ? all : all.filter((o) => o.id === me.orgId);
  const collective = isSuper && view === 'group' && companies.length > 1;
  const company = collective ? null : (companies.find((o) => o.id === orgId) ?? companies[0] ?? null);
  const lockedBranch = me.role === 'BranchAdmin' ? me.branchId : null;
  const wanted = lockedBranch ?? branchId;
  let branch = !collective && company ? ((company.branches ?? []).find((b) => b.id === wanted) ?? null) : null;
  // A Branch Admin whose branch can no longer be resolved stays locked to their own branch name.
  if (lockedBranch && !branch) branch = { id: lockedBranch, name: me.branch ?? '—' };
  const branchName = branch && !branch.hidden ? branch.name : null;
  const ids = new Set((collective ? companies : company ? [company] : []).map((o) => o.id));
  return dir.filter(
    (e) => !(e.orgId && !ids.has(e.orgId)) && (!branchName || e.branch == null || e.branch === branchName),
  );
}

export function useScopedIds() {
  const list = useScopedEmployees();
  return new Set(list.map((e) => e.id));
}

/** Searchable employee select over the sample directory (web CasePieces EmployeePicker). */
export function EmployeeSearch({ label, value, onChange, exclude }) {
  const list = useScopedEmployees();
  const [q, setQ] = useState('');
  const rows = list
    .filter(
      (e) =>
        !exclude?.includes(e.id) &&
        (!q || [e.name, e.id, e.dept, e.role, e.branch].join(' ').toLowerCase().includes(q.toLowerCase())),
    )
    .slice(0, 40);
  const chosen = list.find((e) => e.id === value);
  const options = chosen && !rows.some((e) => e.id === chosen.id) ? [chosen, ...rows] : rows;
  return (
    <View style={{ gap: 8 }}>
      <Field
        label={`${label} — search`}
        value={q}
        onChangeText={setQ}
        placeholder="Search employee by name / ID / department…"
      />
      <Select
        label={label}
        placeholder="Select employee"
        value={value}
        onChange={onChange}
        options={options.map((e) => ({ value: e.id, label: `${e.name} · ${e.id} · ${e.dept} · ${e.role}` }))}
      />
      {chosen ? (
        <InfoGrid
          items={[
            ['ID', chosen.id],
            ['Dept', chosen.dept],
            ['Designation', chosen.role],
            ['Branch', chosen.branch],
          ]}
        />
      ) : null}
    </View>
  );
}
