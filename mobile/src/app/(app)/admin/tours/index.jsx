import { ScopeNotice } from '@/features/travel/ScopeNotice';
import { Gate } from '@/features/travel/shared';
import { useTourAccess } from '@/features/travel/tour-access';
import { TourRoiReport } from '@/features/travel/TourRoiReport';
import { TourWorkspace } from '@/features/travel/TourWorkspace';
import { Muted } from '@/ui/components';
import { SectionHeader } from '@/ui/dashboard';
import { Header, Page } from '@/ui/kit';

const PAGE_COPY = {
  admin: [
    'Travel administration',
    'Create company-paid or advance assignments. Finance approves first, then HR sends the assignment to the employee. Employee requests follow HR review, then Finance approval.',
  ],
  hr: [
    'HR travel desk',
    'Review employee requests and receipts, then send eligible requests to Finance. Finance-approved assignments return here for dispatch to the employee.',
  ],
  finance: [
    'Finance & settlement',
    'Approve requests forwarded by HR, adjust advances, record bank or payroll payments, and notify HR when settlement is complete.',
  ],
};

function OrgTours() {
  const access = useTourAccess();
  const [title, subtitle] = PAGE_COPY[access.audience];
  return (
    <Page>
      <Header title={title} />
      <Muted>{subtitle}</Muted>
      <ScopeNotice />
      <TourWorkspace access={access} />
      <SectionHeader title="Tour outcomes & ROI" />
      <TourRoiReport />
    </Page>
  );
}

/** Tours & Travel (web /org/tours). */
export default function OrgToursScreen() {
  return (
    <Gate webPath="/org/tours" module="tours" title="Tours & Travel">
      <OrgTours />
    </Gate>
  );
}
