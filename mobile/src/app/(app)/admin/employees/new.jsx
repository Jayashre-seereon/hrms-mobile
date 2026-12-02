import { View } from 'react-native';

import EmployeeForm from '@/features/employees/EmployeeForm';
import { ALL_EMPLOYEES } from '@/features/employees/screens';
import { useAccess } from '@/lib/access';
import { Muted } from '@/ui/components';
import { Header } from '@/ui/kit';

/**
 * Add New Employee — same onboarding form and API as the web (POST /employees/form).
 * Needs Create on All Employees, like the web's "Add Employee (Detailed Form)" button.
 */
export default function NewEmployeeScreen() {
  const { canScreen } = useAccess();
  const allowed = canScreen(ALL_EMPLOYEES, 'Create');

  if (!allowed) {
    return (
      <View style={{ padding: 16 }}>
        <Header title="Add Employee" />
        <Muted>You do not have permission to create employees.</Muted>
      </View>
    );
  }
  return (
    <>
      <Header title="Add Employee" />
      <EmployeeForm />
    </>
  );
}
