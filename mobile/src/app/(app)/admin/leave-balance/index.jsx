import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { BALANCE_TYPES, LEAVE_BALANCE_SCREEN, remainingOf, useBalanceRows } from '@/features/ops/leave';
import { useScreenAccess } from '@/lib/access';
import { Button, Field, Muted } from '@/ui/components';
import { Progress } from '@/ui/dashboard';
import { Header, ItemCard } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { exportReportPdf } from '@/web/lib/export-utils';

/** Leave balances of the team (web: Leave Management → Balance Leave). */
function Balances() {
  const router = useRouter();
  const c = useColors();
  const [query, setQuery] = useState('');
  const rows = useBalanceRows(query);
  const canExport = useScreenAccess(LEAVE_BALANCE_SCREEN).can('Export');

  const report = () =>
    exportReportPdf({
      title: 'Leave balance report',
      subtitle: `${rows.length} employees · leave year credited to date`,
      columns: [
        'Employee',
        'Emp ID',
        'Office',
        ...BALANCE_TYPES.flatMap((t) => [`${t} used`, `${t} left`]),
        'Total remaining',
      ],
      rows: rows.map((b) => [
        b.employee,
        b.empId,
        b.office,
        ...BALANCE_TYPES.flatMap((t) => [b.balances[t].used, b.balances[t].total - b.balances[t].used]),
        remainingOf(b),
      ]),
    });

  return (
    <>
      <Header title="Balance Leave" />
      <FlatList
        data={rows}
        keyExtractor={(b) => b.empId}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <Field label="Search" value={query} onChangeText={setQuery} placeholder="Search employee…" />
            <Muted style={{ fontSize: 12 }}>
              Balances credited to date for the leave year · tap an employee for the leave record
            </Muted>
            {canExport ? <Button title="Balance report" variant="outline" onPress={report} /> : null}
          </View>
        }
        ListEmptyComponent={<Muted>No employees found.</Muted>}
        renderItem={({ item: b }) => (
          <ItemCard
            title={b.employee}
            lines={[`${b.empId} · ${b.designation}`, b.office]}
            onPress={() => router.push({ pathname: '/admin/leave-balance/[id]', params: { id: b.empId } })}>
            <View style={{ gap: 8, marginTop: 6 }}>
              {BALANCE_TYPES.map((t) => {
                const { used, total } = b.balances[t];
                return (
                  <View key={t} style={{ gap: 3 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <Text style={{ color: c.text, fontSize: 12.5, fontWeight: '600' }}>{t}</Text>
                      <Muted style={{ fontSize: 12 }}>
                        {total - used} left / {total} · {used} used
                      </Muted>
                    </View>
                    <Progress value={total > 0 ? Math.min(1, used / total) : 0} />
                  </View>
                );
              })}
              <Text style={{ color: c.primary, fontWeight: '700' }}>Total Remaining: {remainingOf(b)} days</Text>
            </View>
          </ItemCard>
        )}
      />
    </>
  );
}

export default function LeaveBalanceScreen() {
  const page = useOrgPage('/org/leave', 'leave');
  const canView = useScreenAccess(LEAVE_BALANCE_SCREEN).can('View');
  return (
    <Gate page={page} title="Balance Leave" allow={canView}>
      <Balances />
    </Gate>
  );
}
