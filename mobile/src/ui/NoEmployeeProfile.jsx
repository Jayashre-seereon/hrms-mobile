import { Text } from 'react-native';

import { errorDetail } from '@/lib/api';
import { Card, Muted } from './components';
import { useColors } from './theme';

/**
 * Backend answers 403 "No employee profile found for user ..." on employee self-service
 * endpoints (attendance, leave, payslips...) when the signed-in account is an admin
 * account with no linked employee record.
 */
export function isNoEmployeeProfile(error) {
  return /no employee profile/i.test(errorDetail(error));
}

/** Shown instead of self-service cards for accounts without an employee profile. */
export function NoEmployeeProfile() {
  const c = useColors();
  return (
    <Card>
      <Text style={{ fontSize: 16, fontWeight: '600', color: c.text }}>No employee profile</Text>
      <Muted>
        This account is not linked to an employee record, so attendance, leave and payslips are not available. Ask HR
        to link your employee profile.
      </Muted>
    </Card>
  );
}
