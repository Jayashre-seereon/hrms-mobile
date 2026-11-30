import { useLocalSearchParams } from 'expo-router';
import { assetStatusTone, ChecklistView, KV } from '@/features/assets/asset-parts';
import { FileBadges } from '@/features/travel/attachments';
import { Chips, Gate, Heading, Small } from '@/features/travel/shared';
import { Card, Muted } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { useIssuances, useMyAssets } from '@/web/features/assets/data/asset-data';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';

function MyAsset() {
  const { id } = useLocalSearchParams();
  const me = useCurrentUser();
  const asset = useMyAssets(me.id).find((a) => a.id === String(id));
  const issuance = useIssuances().find((i) => i.assetId === asset?.id && i.status === 'Active');
  if (!asset)
    return (
      <Page>
        <Header title="Asset" />
        <Muted>Asset {String(id)} is not issued to you.</Muted>
      </Page>
    );
  return (
    <Page>
      <Header title={asset.tag} />
      <Card style={{ gap: 8 }}>
        <Heading>
          {asset.tag} · {asset.name}
        </Heading>
        <Small>
          {asset.type} · {asset.kind}
          {asset.model ? ` · ${asset.model}` : ''}
        </Small>
        <Chips>
          <Badge label={asset.status} tone={assetStatusTone(asset.status)} />
          <Badge label={asset.condition} tone="muted" />
          {asset.warrantyTill ? <Badge label={`Warranty till ${asset.warrantyTill}`} tone="muted" /> : null}
        </Chips>
      </Card>
      <Card>
        <KV
          items={[
            ['Serial / key', asset.licenseKey ?? asset.serial],
            ['Specifications', asset.specifications ?? '—'],
            ['Issued on', issuance?.issuedOn ?? asset.issuedOn ?? '—'],
            ['Issued by', issuance?.issuedBy ?? '—'],
            ['Purpose', issuance?.purpose ?? '—'],
            ['Expected return', issuance?.expectedReturn ?? 'Until separation'],
            ['Location of use', issuance?.location ?? asset.location ?? '—'],
            ['Accessories with you', (issuance?.accessoriesIssued ?? []).join(', ') || '—'],
            ['Acknowledged', issuance?.employeeAck ? `Yes · ${issuance.ackOn}` : 'Not yet'],
            ['Remarks at issue', issuance?.notes ?? '—'],
          ]}
        />
      </Card>
      {(issuance?.checklistOnIssue?.length ?? 0) > 0 ? (
        <Card>
          <ChecklistView
            value={issuance.checklistOnIssue}
            title="Condition recorded at issue (the same items are checked when you return it)"
          />
        </Card>
      ) : null}
      <FileBadges names={asset.attachments ?? []} />
    </Page>
  );
}

/** One of my assets (web /emp/assets detail dialog). */
export default function MyAssetScreen() {
  return (
    <Gate webPath="/emp/assets" module="assets" title="Asset">
      <MyAsset />
    </Gate>
  );
}
