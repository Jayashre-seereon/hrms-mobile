import { useState } from 'react';
import { Pressable } from 'react-native';
import { Actions, Body, Chips, ReasonSheet, Small, Strong } from '@/features/travel/shared';
import { ChainBadges, OutcomeOfVisit, StatusBadge, toast } from '@/features/travel/tour-parts';
import { Card } from '@/ui/components';
import { useColors } from '@/ui/theme';
import {
  canDecideTour,
  closeTour,
  decideTour,
  dispatchTourToEmployee,
  tourExpenseTotals,
} from '@/web/features/travel/data/tour-data';
import { inr } from '@/web/lib/store';

const isReadyToClose = (tour) => {
  const totals = tourExpenseTotals(tour);
  const reviewsComplete = (tour.expenses ?? []).every((expense) => expense.approved || expense.rejected);
  return (
    reviewsComplete && (tour.settlement || tour.encashment || (totals.encashable === 0 && totals.refundable === 0))
  );
};

/** Expenses & bills are only kept on tours that have been approved. */
export const hasExpensePanel = (t) => !['Rejected', 'Pending Approval', 'Pending HR Dispatch'].includes(t.status);

/** One tour of the register: stage, approval trail and the actions this person may take. */
export function TourCard({ tour: t, access, onOpen }) {
  const c = useColors();
  const [rejecting, setRejecting] = useState(false);
  const { me, canApproveTour, canRejectTour, canDispatchTour, canCloseTour } = access;
  // Whose turn it is in the approval chain, then the role's own Approve / Reject grant (web TourWorkspace).
  const mayDecide = canDecideTour(t, me) && (canApproveTour || canRejectTour);
  const totals = tourExpenseTotals(t);
  return (
    <Card style={{ gap: 8 }}>
      <Chips style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <Strong style={{ fontSize: 15, flexShrink: 1 }}>{t.destination}</Strong>
        <StatusBadge status={t.status} />
      </Chips>
      <Small>
        {t.id} · {t.employeeName} · raised {t.raisedOn} · {t.startDate} → {t.endDate} · {inr(t.estimatedCost)} ·{' '}
        {t.costCentre}
      </Small>
      <Body>{t.purpose}</Body>
      {t.assignedBy || t.client || t.travellers?.length ? (
        <Small>
          {t.assignedBy ? `Created by ${t.assignedBy.name} on ${t.assignedBy.on}` : ''}
          {t.client ? ` · client ${t.client}` : ''}
          {t.project ? ` · ${t.project}` : ''}
          {t.travellers?.length ? ` · with ${t.travellers.map((x) => x.name).join(', ')}` : ''}
          {t.accommodation ? ` · ${t.accommodation}` : ''}
          {t.bookingRefs ? ` · ${t.bookingRefs}` : ''}
        </Small>
      ) : null}
      {t.dispatchedOn ? (
        <Small>
          Sent to employee by {t.dispatchedBy} on {t.dispatchedOn}
        </Small>
      ) : null}
      <Actions
        items={[
          t.status === 'Pending HR Dispatch' &&
            canDispatchTour && {
              title: 'Send to employee',
              onPress: () => toast(dispatchTourToEmployee(t.id, me).message),
            },
          mayDecide &&
            canApproveTour && { title: 'Approve', onPress: () => toast(decideTour(t.id, me.id, 'Approved').message) },
          mayDecide && canRejectTour && { title: 'Reject', variant: 'outline', onPress: () => setRejecting(true) },
          t.status === 'Completed' &&
            canCloseTour &&
            isReadyToClose(t) && {
              title: 'Close',
              variant: 'outline',
              onPress: () => {
                closeTour(t.id);
                toast('Tour closed');
              },
            },
        ]}
      />
      <ChainBadges chain={t.chain} />
      <OutcomeOfVisit tour={t} />
      {onOpen && hasExpensePanel(t) ? (
        <Pressable onPress={onOpen} hitSlop={6}>
          <Small>
            Expenses booked {inr(totals.all)} · approved {inr(totals.approved)} · {(t.bills ?? []).length} bill(s)
          </Small>
          <Strong style={{ color: c.primary }}>Outcomes, expenses & bills ›</Strong>
        </Pressable>
      ) : null}
      {rejecting ? (
        <ReasonSheet
          title="Reason for rejecting this tour request?"
          emptyMessage="A reason is required to reject a tour."
          onClose={() => setRejecting(false)}
          onSubmit={(reason) => toast(decideTour(t.id, me.id, 'Rejected', reason).message)}
        />
      ) : null}
    </Card>
  );
}
