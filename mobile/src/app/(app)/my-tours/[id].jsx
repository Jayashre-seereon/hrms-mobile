import { useLocalSearchParams } from 'expo-router';
import { canWorkOnTour, MyTourCard } from '@/features/travel/MyTourCard';
import { Gate } from '@/features/travel/shared';
import { TourExpensePanel } from '@/features/travel/TourExpensePanel';
import { TourOutcomesCard } from '@/features/travel/TourOutcomesCard';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useMyTours } from '@/web/features/travel/data/tour-data';

function MyTour() {
  const { id } = useLocalSearchParams();
  const me = useCurrentUser();
  const tour = useMyTours(me.id).find((t) => t.id === String(id));
  if (!tour)
    return (
      <Page>
        <Header title="Tour" />
        <Muted>Tour {String(id)} is not one of your tours.</Muted>
      </Page>
    );
  return (
    <Page>
      <Header title={tour.id} />
      <MyTourCard tour={tour} me={me} />
      {canWorkOnTour(tour, me) ? (
        <>
          <TourOutcomesCard key={`outcomes-${tour.id}`} tour={tour} canEdit={tour.status !== 'Closed'} />
          <TourExpensePanel key={`expenses-${tour.id}`} tour={tour} canApprove={false} />
        </>
      ) : null}
    </Page>
  );
}

/** One of my tours with its outcomes, expenses and bills (web /emp/tours card). */
export default function MyTourScreen() {
  return (
    <Gate webPath="/emp/tours" module="tours" title="Tour">
      <MyTour />
    </Gate>
  );
}
