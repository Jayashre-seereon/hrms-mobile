import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { personName } from '@/api/admin/common';
import FormXiiiButton from '@/features/employees/FormXiiiButton';
import { Badge, ItemCard } from '@/ui/kit';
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

export function EmployeeRow({ employee: e, selected, onToggle, onPress }) {
  const status = statusOf(e);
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
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <CheckBox
          checked={selected}
          label="Select"
          accessibilityLabel={`Select ${personName(e) || 'employee'}`}
          onPress={onToggle}
        />
        <FormXiiiButton employee={e} />
      </View>
    </ItemCard>
  );
}
