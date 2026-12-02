import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Line, Wrap } from '@/features/finance/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useDeclarations } from '@/web/features/payroll/data/declaration-data';
import { usePayrollRuns } from '@/web/features/payroll/data/payroll-engine';
import { buildItStatement, money, REPORT_FYS } from '@/web/features/payroll/data/payroll-reports';
import { exportMatrixPdf } from '@/web/lib/export-utils';
import { FySelect } from './YtdReport';

function Section({ section: s, open, onToggle }) {
  const c = useColors();
  return (
    <Card style={{ gap: 8 }}>
      <Pressable
        onPress={onToggle}
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 6,
            backgroundColor: c.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={{ color: c.primary, fontWeight: '800', fontSize: 12 }}>{s.code}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontSize: 13, fontWeight: '500' }}>{s.label}</Text>
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }}>₹ {money(s.value)}</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.muted} />
      </Pressable>
      {open ? (
        s.children?.length ? (
          <View>
            {s.children.map((x) => (
              <Line key={x.label} k={x.label} v={`₹ ${money(x.value)}`} />
            ))}
          </View>
        ) : (
          <Muted>{s.computed ? 'Computed from the sections above.' : 'No components recorded for this section.'}</Muted>
        )
      ) : null}
    </Card>
  );
}

/** Sections A → O, accordion style (web ItReports.ItStatement). */
export function ItStatement({ emp }) {
  const [fy, setFy] = useState(REPORT_FYS[0]);
  const [open, setOpen] = useState({});
  // Recompute when payroll runs or the declaration change (TDS projection reads both).
  usePayrollRuns();
  useDeclarations();
  const sections = buildItStatement(emp.id, fy);

  const download = () =>
    exportMatrixPdf({
      title: 'Income Tax Statement',
      subtitle: `${fy} · ${emp.name} (${emp.id})`,
      details: [
        { label: 'Employee', value: `${emp.name} (${emp.id})` },
        { label: 'Designation', value: emp.role },
        { label: 'Department', value: emp.dept },
        { label: 'Financial Year', value: fy },
      ],
      columns: ['Amount (₹)'],
      groups: sections.map((s) => ({
        rows: [
          { label: `${s.code}. ${s.label}`, values: [money(s.value)], strong: true },
          ...(s.children ?? []).map((c) => ({ label: `    ${c.label}`, values: [money(c.value)] })),
        ],
      })),
    });

  return (
    <>
      <FySelect value={fy} onChange={setFy} />
      <Wrap>
        <Badge label={`${emp.name} · ${emp.id}`} tone="primary" />
      </Wrap>
      <Button title="Download statement" variant="outline" onPress={download} />
      {sections.map((s) => (
        <Section
          key={s.code}
          section={s}
          open={!!open[s.code]}
          onToggle={() => setOpen((o) => ({ ...o, [s.code]: !o[s.code] }))}
        />
      ))}
    </>
  );
}
