import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/ui/components';
import { Select } from '@/ui/kit';
import { useDirectory } from '@/web/features/employees/data/employee-directory';
import { useScopeMatch } from '@/web/features/organization/data/tenancy';
import { InfoGrid } from './parts';

/** Employees visible in the current company / branch scope (web CasePieces useScopedEmployees). */
export function useScopedEmployees() {
  const dir = useDirectory();
  const inScope = useScopeMatch();
  return dir.filter((e) => inScope(e.orgId, null, e.branch));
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
