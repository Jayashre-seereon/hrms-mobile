import { useLocalSearchParams } from 'expo-router';
import { ScopeNotice } from '@/features/travel/ScopeNotice';
import { Gate } from '@/features/travel/shared';
import { useTourAccess } from '@/features/travel/tour-access';
import { hasExpensePanel, TourCard } from '@/features/travel/TourCard';
import { TourExpensePanel } from '@/features/travel/TourExpensePanel';
import { TourOutcomesCard } from '@/features/travel/TourOutcomesCard';
import { Muted } from '@/ui/components';
import { Header, Page } from '@/ui/kit';

function OrgTour() {
  const { id } = useLocalSearchParams();
  const access = useTourAccess();
  const tour = access.tours.find((t) => t.id === String(id));
  if (!tour)
    return (
      <Page>
        <Header title="Tour" />
        <Muted>Tour {String(id)} is not available in your scope.</Muted>
      </Page>
    );
  // Web TourWorkspace: outcomes / expenses follow Approve (never on one's own tour); settlement and advances Settle.
  const canApprove = access.canApproveTour && tour.employeeId !== access.me.id;
  const settles = access.canSettle;
  return (
    <Page>
      <Header title={tour.id} />
      <ScopeNotice />
      <TourCard tour={tour} access={access} />
      {['Approved', 'Completed', 'Closed'].includes(tour.status) ? (
        <TourOutcomesCard key={`outcomes-${tour.id}`} tour={tour} canEdit={false} />
      ) : null}
      {hasExpensePanel(tour) ? (
        <TourExpensePanel
          key={`expenses-${tour.id}`}
          tour={tour}
          canApprove={canApprove}
          canSettle={settles}
          canManageAdvance={settles}
        />
      ) : null}
    </Page>
  );
}

/** One tour of the organisation register (web /org/tours card). */
export default function OrgTourScreen() {
  return (
    <Gate webPath="/org/tours" module="tours" title="Tour">
      <OrgTour />
    </Gate>
  );
}
