import { View } from 'react-native';
import { MastersGate } from '@/features/masters-web/access';
import { AddLeaveType, LeaveMasterList, useCanAddLeaveType } from '@/features/masters-web/LeaveMasterList';
import { LeavePolicyCard } from '@/features/masters-web/LeavePolicyCard';
import { Header, Page } from '@/ui/kit';

/** Master Data → Leave master & leave policy (web LeaveMasterTab, section "leave"). */
export default function LeavePolicyScreen() {
  const canAdd = useCanAddLeaveType();
  return (
    <MastersGate section="leavemaster" title="Leave master & leave policy">
      <View style={{ flex: 1 }}>
        <Page fab={canAdd}>
          <Header title="Leave master & leave policy" />
          <LeavePolicyCard />
          <LeaveMasterList />
        </Page>
        {canAdd ? <AddLeaveType /> : null}
      </View>
    </MastersGate>
  );
}
