import { Alert, View } from 'react-native';
import { AttachmentChips, FileBadges } from '@/features/travel/attachments';
import { Box, Chips, Small, Strong, Body } from '@/features/travel/shared';
import { Badge } from '@/ui/kit';
import { inr } from '@/web/lib/store';

export const HEADS = ['Travel', 'Lodging', 'Food', 'Local conveyance', 'Client entertainment', 'Other'];
export const options = (list) => list.map((x) => ({ value: x, label: x }));

/** The web toast. */
export const toast = (message) => Alert.alert('Tours & Travel', message);

export const statusTone = (s) =>
  ({
    'Pending Approval': 'warning',
    'Pending HR Dispatch': 'primary',
    Approved: 'success',
    Completed: 'success',
    Closed: 'muted',
    Rejected: 'danger',
    Pending: 'warning',
  })[s] ?? 'muted';

export const StatusBadge = ({ status }) => <Badge label={status} tone={statusTone(status)} />;

export function ChainBadges({ chain }) {
  return (
    <Chips>
      {chain.map((s, i) => (
        <Badge key={i} label={`${s.label} · ${s.status}`} tone={statusTone(s.status)} />
      ))}
    </Chips>
  );
}

/** "Attached bills (n)" with each bill's receipt. */
export function AttachedBills({ tour }) {
  const expenses = tour.expenses ?? [];
  if (!expenses.length) return null;
  return (
    <Box>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Strong style={{ fontSize: 12 }}>Attached bills ({expenses.length})</Strong>
        <Small>Total {inr(expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0))}</Small>
      </View>
      {expenses.map((e) => (
        <View key={e.id} style={{ gap: 4 }}>
          <Small>
            {e.head} · {e.vendor} · {e.date} · {inr(e.amount)}
          </Small>
          {e.receipt ? <AttachmentChips names={[e.receipt]} context={`Tour ${tour.id} receipt`} /> : null}
        </View>
      ))}
    </Box>
  );
}

export function OutcomeOfVisit({ tour }) {
  if (!tour.outcome) return null;
  return (
    <Box>
      <Small style={{ fontWeight: '700' }}>Outcome of visit — submitted {tour.outcomeSubmittedOn}</Small>
      <Body>{tour.outcome}</Body>
      <FileBadges names={(tour.proofDocuments ?? []).map((d) => d.name)} />
    </Box>
  );
}
