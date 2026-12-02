import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text } from 'react-native';
import { personName } from '@/api/admin/common';
import { useFormXiiiDownload } from '@/features/employees/FormXiiiButton';
import { Badge, ItemCard } from '@/ui/kit';
import { RowActions } from '@/ui/RowActions';
import { useColors } from '@/ui/theme';
import { officeOf, statusOf } from './data';

const statusTone = (status) => {
  const s = String(status).toLowerCase();
  return s === 'active' ? 'success' : s === 'notice' ? 'danger' : 'warning';
};

export function CheckBox({ checked, label, onPress, accessibilityLabel }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 }}>
      <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={checked ? c.primary : c.muted} />
      <Text style={{ color: c.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

/**
 * One employee of the list. Edit and the Form XIII download are given only with Edit / Download on All Employees
 * (web EmployeesView row buttons); there is no Delete, as on the web.
 */
export function EmployeeRow({ employee: e, selected, onToggle, onPress, onEdit, canDownload }) {
  const status = statusOf(e);
  const name = personName(e) || 'employee';
  const formXiii = useFormXiiiDownload();
  return (
    <ItemCard
      title={personName(e) || 'Employee'}
      badge={<Badge label={status} tone={statusTone(status)} />}
      lines={[
        `Emp ID: ${e.employee_code || '—'}`,
        [e.work_email || e.email, e.phone].filter(Boolean).join(' · '),
        [e.department, e.designation, officeOf(e)].filter(Boolean).join(' · '),
      ]}
      onPress={onPress}>
      <RowActions
        name={name}
        left={
          <CheckBox checked={selected} label="Select" accessibilityLabel={`Select ${name}`} onPress={onToggle} />
        }
        onView={onPress}
        onEdit={onEdit}
        extra={
          canDownload
            ? [
                {
                  icon: 'download-outline',
                  label: `Download Form XIII for ${name}`,
                  busy: formXiii.busyId != null && formXiii.busyId === e.id,
                  onPress: () => formXiii.download(e),
                },
              ]
            : []
        }
      />
    </ItemCard>
  );
}
