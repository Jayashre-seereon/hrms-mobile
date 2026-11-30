import { useRouter } from 'expo-router';
import { useState } from 'react';
import { MyTourCard } from '@/features/travel/MyTourCard';
import { RequestTourSheet } from '@/features/travel/RequestTourSheet';
import { Gate, TileGrid } from '@/features/travel/shared';
import { Button, Card, Muted } from '@/ui/components';
import { SectionHeader } from '@/ui/dashboard';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { tourExpenseTotals, useMyTours } from '@/web/features/travel/data/tour-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

function MyTours() {
  const router = useRouter();
  const me = useCurrentUser();
  const tours = useMyTours(me.id);
  const [request, setRequest] = useState(false);
  const pendingBills = tours.reduce(
    (count, tour) => count + (tour.expenses ?? []).filter((e) => !e.approved && !e.rejected).length,
    0,
  );
  const reimbursementDue = tours.reduce((sum, tour) => sum + tourExpenseTotals(tour).encashable, 0);
  const settledTours = tours.filter((tour) => tour.settlement || tour.encashment).length;

  return (
    <Page>
      <Header title="My Tours" />
      <Muted>Business tour requests and their approval status.</Muted>
      <Button title="Request Tour" onPress={() => setRequest(true)} />
      <Button
        title="Download"
        variant="outline"
        onPress={() =>
          exportReportPdf({
            title: 'My Tours',
            subtitle: `${me.name} · ${me.designation}`,
            columns: ['Tour', 'Destination', 'Dates', 'Est. Cost', 'Status'],
            rows: tours.map((t) => [
              t.id,
              t.destination,
              `${t.startDate} to ${t.endDate}`,
              inr(t.estimatedCost),
              t.status,
            ]),
          })
        }
      />

      <SectionHeader title="Your travel and claims" />
      <TileGrid
        tiles={[
          { icon: 'airplane-outline', label: 'Assigned tours', value: tours.length },
          { icon: 'receipt-outline', label: 'Bills in review', value: pendingBills, tone: 'warning' },
          { icon: 'cash-outline', label: 'Reimbursement due', value: inr(reimbursementDue), tone: 'gold' },
          { icon: 'checkmark-circle-outline', label: 'Settled tours', value: settledTours, tone: 'info' },
        ]}
      />

      {tours.length === 0 ? (
        <Card>
          <Muted>No tour requests yet.</Muted>
        </Card>
      ) : null}
      {tours.map((t) => (
        <MyTourCard key={t.id} tour={t} me={me} onOpen={() => router.push(`/my-tours/${encodeURIComponent(t.id)}`)} />
      ))}
      <RequestTourSheet visible={request} onClose={() => setRequest(false)} />
    </Page>
  );
}

/** My Tours (web /emp/tours). */
export default function MyToursScreen() {
  return (
    <Gate webPath="/emp/tours" module="tours" title="My Tours">
      <MyTours />
    </Gate>
  );
}
