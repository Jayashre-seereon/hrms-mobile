/** The remaining "My record" tabs of the web (not built on the server yet, so they show the web's empty state). */
import { useState } from 'react';
import { ChipRow } from '@/ui/ChipRow';
import { Card, Muted } from '@/ui/components';

const EMPTY_TABS = [
  'Payroll',
  'Attendance & Leave',
  'Performance',
  'Training',
  'Cases & Letters',
  'Timeline',
  'Assets',
].map((label) => ({ value: label, label }));

export function RecordExtras() {
  const [tab, setTab] = useState(EMPTY_TABS[0].value);
  return (
    <>
      <Muted style={{ fontSize: 12 }}>
        Need a correction? Raise a request from Support Tickets and HR will update your record.
      </Muted>
      <ChipRow value={tab} onChange={setTab} options={EMPTY_TABS} />
      <Card>
        <Muted>{tab} details will appear here once they are available.</Muted>
      </Card>
    </>
  );
}
