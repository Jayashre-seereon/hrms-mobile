import { Alert, View } from 'react-native';
import { Heading, ToggleRow, Wrap } from '@/features/ops/parts';
import { Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import {
  companiesOf,
  MASTER_TYPES,
  masterStorageLabel,
  setMasterShared,
} from '@/web/features/organization/data/tenancy';

/** Per master type: one copy for every company of the group, or one per company (web MasterSharingPanel). */
export function MasterSharing({ tenant }) {
  const companies = companiesOf(tenant);
  if (tenant.kind !== 'group')
    return (
      <Card>
        <Muted>
          {tenant.name} is a single company — its masters belong to that company. Sharing applies once it becomes a
          group.
        </Muted>
      </Card>
    );
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Heading>Same across all companies?</Heading>
        <Muted style={{ fontSize: 12 }}>
          On — one master maintained at group level and used by all {companies.length} companies. Off — each company
          keeps its own copy (it starts as a copy of the group&apos;s and is edited from that company&apos;s scope).
        </Muted>
      </View>
      {MASTER_TYPES.map((m) => {
        const shared = tenant.sharedMasters?.[m.key] !== false;
        return (
          <View key={m.key} style={{ gap: 4 }}>
            <ToggleRow
              label={m.name}
              hint={m.hint}
              value={shared}
              onValueChange={(v) => {
                setMasterShared(tenant.id, m.key, v);
                Alert.alert(
                  'Master data sharing',
                  v ? `${m.name}: one master for the whole group` : `${m.name}: each company keeps its own`,
                );
              }}
            />
            <Wrap>
              <Badge label={masterStorageLabel(tenant, m.key)} tone="muted" />
            </Wrap>
          </View>
        );
      })}
    </Card>
  );
}
