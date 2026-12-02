import { Pressable } from 'react-native';
import { assetStatusTone, KV, toast } from '@/features/assets/asset-parts';
import { Actions, Chips, Small, Strong } from '@/features/travel/shared';
import { Card } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { acknowledgeIssuance } from '@/web/features/assets/data/asset-data';

/** One asset I hold, with acknowledge / return / report actions. */
export function MyAssetCard({ asset: a, issuance: i, issue, onOpen, onReturn, onReport, onOpenIssue }) {
  const c = useColors();
  return (
    <Card style={{ gap: 8 }}>
      <Pressable onPress={onOpen} style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.8 : 1 })}>
        <Strong style={{ fontSize: 15 }}>{a.name}</Strong>
        <Small>
          {a.tag}
          {a.model ? ` · ${a.model}` : ''}
        </Small>
        <Chips>
          <Badge label={a.status} tone={assetStatusTone(a.status)} />
        </Chips>
        <KV
          items={[
            ['Type', a.type],
            ['Condition at issue', i?.conditionOnIssue ?? a.condition],
            ['Issued on', i?.issuedOn ?? a.issuedOn ?? '—'],
            ['Return by', i?.expectedReturn ?? 'Until separation'],
            ['Serial / License', a.licenseKey ?? a.serial],
          ]}
        />
        {(i?.accessoriesIssued?.length ?? 0) > 0 ? <Small>With: {i.accessoriesIssued.join(', ')}</Small> : null}
        {a.renewalDate ? <Small>Renewal due {a.renewalDate}</Small> : null}
        <Strong style={{ color: c.primary }}>Asset details ›</Strong>
      </Pressable>
      {i?.returnStatus === 'Requested' ? (
        <Chips>
          <Badge label={`Return requested ${i.returnRequestedOn} — awaiting check`} tone="warning" />
        </Chips>
      ) : null}
      <Actions
        items={[
          i &&
            !i.employeeAck && {
              title: 'Acknowledge receipt',
              onPress: () => {
                acknowledgeIssuance(i.id);
                toast(`Receipt of ${a.tag} acknowledged`);
              },
            },
          i &&
            i.employeeAck &&
            i.returnStatus !== 'Requested' &&
            i.returnStatus !== 'Issue raised' &&
            a.status === 'Issued' && { title: 'Return asset', variant: 'outline', onPress: onReturn },
          issue
            ? { title: `Issue ${issue.id} · ${issue.status}`, variant: 'outline', onPress: () => onOpenIssue(issue.id) }
            : a.status !== 'Return Pending' && { title: 'Report an issue', variant: 'outline', onPress: onReport },
        ]}
      />
    </Card>
  );
}
