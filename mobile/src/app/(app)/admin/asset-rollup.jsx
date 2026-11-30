import { useState } from 'react';
import { Box, Chips, Gate, RecordSheet, Small, Strong, TileGrid } from '@/features/travel/shared';
import { Button, Muted, Row } from '@/ui/components';
import { Badge, Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import { useAssets } from '@/web/features/assets/data/asset-data';
import { useCurrentUser } from '@/web/features/auth/data/auth-session';
import { useGroups, useOrgs } from '@/web/features/organization/data/group-data';
import { exportReportPdf } from '@/web/lib/export-utils';
import { inr } from '@/web/lib/store';

/** Same maths as `assetRollup` in asset-data, but over the reactive asset list. */
function rollupOf(assets, orgIds, now) {
  const list = assets.filter((a) => orgIds.includes(a.orgId));
  const licenses = list.filter((a) => a.kind === 'Software License');
  const renewals = licenses.filter(
    (a) => a.renewalDate && (new Date(a.renewalDate).getTime() - now) / 86400000 < 240,
  );
  return {
    total: list.length,
    issued: list.filter((a) => a.status === 'Issued').length,
    inStock: list.filter((a) => a.status === 'In Stock').length,
    spend: list.reduce((s, a) => s + a.cost, 0),
    licenses: licenses.length,
    renewalsDue: renewals.length,
    renewals,
  };
}

function AssetRollup() {
  const c = useColors();
  const me = useCurrentUser();
  const allOrgs = useOrgs();
  const groups = useGroups();
  const groupName = (id) => (id ? (groups.find((g) => g.id === id)?.name ?? id) : '—');
  // Tenant scope: only the entities of the signed-in user's own company group. A company Admin is locked to their own
  // company.
  const orgs = (() => {
    if (me.role === 'Admin') return allOrgs.filter((o) => o.id === me.orgId);
    const groupId = me.groupId ?? allOrgs.find((o) => o.id === me.orgId)?.groupId ?? null;
    return groupId ? allOrgs.filter((o) => o.groupId === groupId) : allOrgs.filter((o) => o.id === me.orgId);
  })();
  const enabled = orgs.filter((o) => o.modules.includes('assets'));
  const assets = useAssets();
  const [now] = useState(() => Date.now());
  const assetRollup = (ids) => rollupOf(assets, ids, now);
  const all = assetRollup(enabled.map((o) => o.id));
  const [detail, setDetail] = useState(null);
  const r = detail ? assetRollup([detail.id]) : null;

  return (
    <Page>
      <Header title="Asset Rollup" />
      <Muted>Aggregate asset position across every organisation with the Assets module enabled.</Muted>
      <Button
        title="Download"
        variant="outline"
        onPress={() =>
          exportReportPdf({
            title: 'Cross-Organisation Asset Rollup',
            columns: ['Organisation', 'Group', 'Assets module', 'Assets', 'Issued', 'Capital value'],
            rows: orgs.map((o) => {
              const roll = assetRollup([o.id]);
              return [
                o.name,
                groupName(o.groupId),
                o.modules.includes('assets') ? 'Enabled' : 'Disabled',
                roll.total,
                roll.issued,
                inr(roll.spend),
              ];
            }),
          })
        }
      />
      <TileGrid
        tiles={[
          { icon: 'business-outline', label: 'Orgs with Assets', value: String(enabled.length) },
          { icon: 'cube-outline', label: 'Total assets', value: String(all.total), tone: 'info' },
          { icon: 'wallet-outline', label: 'Capital value', value: inr(all.spend), tone: 'gold' },
          { icon: 'refresh-outline', label: 'Renewals due', value: String(all.renewalsDue), tone: 'warning' },
        ]}
      />
      {orgs.map((o) => {
        const roll = assetRollup([o.id]);
        const on = o.modules.includes('assets');
        return (
          <Box key={o.id} onPress={() => setDetail(o)} style={{ backgroundColor: c.panel }}>
            <Strong>{o.name}</Strong>
            <Small>{groupName(o.groupId)}</Small>
            <Chips>
              <Badge label={on ? 'Enabled' : 'Disabled'} tone={on ? 'success' : 'muted'} />
            </Chips>
            <Row label="Assets" value={roll.total} />
            <Row label="Issued" value={roll.issued} />
            <Row label="Licenses" value={roll.licenses} />
            <Row label="Capital value" value={inr(roll.spend)} />
          </Box>
        );
      })}
      {detail ? (
        <RecordSheet
          onClose={() => setDetail(null)}
          title={detail.name}
          subtitle={`${detail.code} · ${detail.legalName}`}
          badges={
            <Badge
              label={`Assets module ${detail.modules.includes('assets') ? 'enabled' : 'disabled'}`}
              tone={detail.modules.includes('assets') ? 'success' : 'muted'}
            />
          }
          record={{
            organisation: detail.name,
            code: detail.code,
            group: groupName(detail.groupId),
            country: detail.country,
            status: detail.status,
            employees: detail.employees,
            totalAssets: r.total,
            issued: r.issued,
            inStock: r.inStock,
            licenses: r.licenses,
            capitalValue: r.spend,
            renewalsDue: r.renewalsDue,
            renewals: r.renewals.map((a) => ({
              tag: a.tag,
              license: a.name,
              vendor: a.vendor,
              seats: a.seats,
              renewalDate: a.renewalDate,
              cost: a.cost,
            })),
          }}
          labels={{
            totalAssets: 'Total assets',
            inStock: 'In stock',
            capitalValue: 'Capital value',
            renewalsDue: 'Renewals due',
            renewals: 'Licenses nearing renewal',
          }}
          sections={[
            { title: 'Organisation', keys: ['organisation', 'code', 'group', 'country', 'status', 'employees'] },
            {
              title: 'Asset position',
              keys: ['totalAssets', 'issued', 'inStock', 'licenses', 'capitalValue', 'renewalsDue'],
            },
            { title: 'Licenses nearing renewal', keys: ['renewals'] },
          ]}
        />
      ) : null}
    </Page>
  );
}

/** Group Asset Rollup (web /org/asset-rollup). */
export default function AssetRollupScreen() {
  return (
    <Gate webPath="/org/asset-rollup" module="assets" title="Asset Rollup">
      <AssetRollup />
    </Gate>
  );
}
