import { useState } from 'react';
import { Button, Card, Muted } from '@/ui/components';
import { ItemCard } from '@/ui/kit';
import LeaveRecordSheet from './LeaveRecordSheet';
import { Heading, Meter, StatGrid } from './parts';

/** Web "Attendance & Leave" tab. */
export default function AttendanceTab({ record }) {
  const { employee, p } = record;
  const a = p.attendance;
  const [leaveOpen, setLeaveOpen] = useState(false);
  return (
    <>
      <StatGrid
        items={[
          {
            icon: 'time-outline',
            label: 'Avg Hours / Day',
            value: `${a.avgHours.toFixed(2)} h`,
            hint: 'Against 8.00 h contracted',
          },
          {
            icon: 'trending-up-outline',
            label: 'Overtime (Month)',
            value: `${a.overtimeHours} h`,
            hint: 'Approved & payable',
          },
          {
            icon: 'hourglass-outline',
            label: 'Short Hours',
            value: `${a.shortHours} h`,
            hint: 'Below contracted hours',
          },
          {
            icon: 'calendar-outline',
            label: 'Late Marks',
            value: String(a.lateMarks),
            hint: `${a.halfDays} half-days`,
          },
        ]}
      />

      <Heading>Monthly Attendance Summary</Heading>
      {a.monthly.length === 0 ? <Muted>No monthly attendance on record.</Muted> : null}
      {a.monthly.map((m) => (
        <ItemCard
          key={m.month}
          title={m.month}
          lines={[`Present ${m.present} · Absent ${m.absent} · Leave ${m.leave}`, `Overtime (h) ${m.overtime}`]}
        />
      ))}

      <Button
        title="Open leave record (ledger, approvals, documents)"
        variant="outline"
        onPress={() => setLeaveOpen(true)}
      />
      <LeaveRecordSheet empId={employee.id} visible={leaveOpen} onClose={() => setLeaveOpen(false)} />

      <Heading>Leave Balance</Heading>
      {p.leave.map((l) => {
        const pct = Math.round((l.used / l.total) * 100);
        return (
          <Card key={l.type}>
            <Meter
              label={l.type}
              right={`${l.total - l.used} of ${l.total} left`}
              percent={pct}
              note={`${l.used} used · ${pct}% consumed`}
            />
          </Card>
        );
      })}
    </>
  );
}
