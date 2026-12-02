import { Alert, View } from 'react-native';
import { Card, Muted } from '@/ui/components';
import { Badge, Select } from '@/ui/kit';
import { updateEmployeeRecord, useDirectory } from '@/web/features/employees/data/employee-directory';
import {
  directReports,
  managerName,
  managerStore,
  setManager,
  useManagerMap,
} from '@/web/features/organization/data/manager-data';
import { Heading } from './parts';

/** Web EmployeeDetail → "Manager Assignment" on the Job & Org tab. */
export default function ManagerAssignment({ employee }) {
  const map = useManagerMap();
  // Candidates: people of the same entity, including new hires.
  const people = useDirectory().filter((e) => e.orgId === employee.orgId && e.id !== employee.id);
  const reports = directReports(map, employee.id);
  const current = map[employee.id] ?? '';

  const change = (v) => {
    const id = v === '__none' ? '' : v;
    setManager(employee.id, id);
    if (id && managerStore.get()[employee.id] !== id) {
      Alert.alert(
        'Manager Assignment',
        'That would create a reporting loop — the chosen person reports (directly or indirectly) to this employee.',
      );
      return;
    }
    const name = people.find((e) => e.id === id)?.name ?? '';
    // Keep the profile's "Reporting Manager" in step with the hierarchy map.
    updateEmployeeRecord(employee.id, { reportingManager: name || '—' });
    Alert.alert('Manager Assignment', id ? `Manager set to ${name}` : 'Manager cleared');
  };

  return (
    <>
      <Heading>Manager Assignment</Heading>
      <Card>
        <Muted style={{ fontSize: 12 }}>
          Assigning a manager lets that person run review cycles and approvals for this employee in the employee portal.
        </Muted>
        <Select
          label="Reports to"
          value={current}
          placeholder="No manager assigned"
          onChange={change}
          options={[
            { value: '__none', label: 'No manager' },
            ...people.map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` })),
          ]}
        />
        <Muted style={{ fontSize: 12 }}>Current: {managerName(map, employee.id) || '—'}</Muted>
        <Muted style={{ fontSize: 12 }}>Direct reports ({reports.length})</Muted>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {reports.length === 0 ? <Muted style={{ fontSize: 12 }}>Not a manager yet</Muted> : null}
          {reports.map((r) => (
            <Badge key={r.id} label={r.name} />
          ))}
        </View>
      </Card>
    </>
  );
}
