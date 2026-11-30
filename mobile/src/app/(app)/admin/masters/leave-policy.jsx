import { MastersGate } from '@/features/masters-web/access';
import { LeaveMasterList } from '@/features/masters-web/LeaveMasterList';
import { LeavePolicyCard } from '@/features/masters-web/LeavePolicyCard';
import { Header, Page } from '@/ui/kit';

/** Master Data → Leave master & leave policy (web LeaveMasterTab, section "leave"). */
export default function LeavePolicyScreen() {
  return (
    <MastersGate section="leavemaster" title="Leave master & leave policy">
      <Page>
        <Header title="Leave master & leave policy" />
        <LeavePolicyCard />
        <LeaveMasterList />
      </Page>
    </MastersGate>
  );
}
