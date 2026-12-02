import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { priorityBadge } from '@/features/helpdesk/parts';
import { Heading } from '@/features/ops/parts';
import { Card, Muted } from '@/ui/components';
import { Badge, Header, MenuRow, Page } from '@/ui/kit';
import { personById, slaFor, useHelpdeskConfig } from '@/web/features/helpdesk/data/helpdesk-data';

/** Service catalogue (web /helpdesk/catalog): what each department handles, who owns it and the SLA. */
export default function CatalogScreen() {
  const router = useRouter();
  const cfg = useHelpdeskConfig();
  return (
    <Page>
      <Header title="Service Catalogue" />
      <Muted>Who handles what, and how fast. Tap a category to raise a ticket pre-routed to that desk.</Muted>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {cfg.sla.map((s) => (
          <Card key={s.priority} style={{ flexBasis: '47%', flexGrow: 1, gap: 6, padding: 12 }}>
            <View style={{ flexDirection: 'row' }}>
              <Badge label={s.priority} tone={priorityBadge(s.priority)} />
            </View>
            <Muted style={{ fontSize: 12.5 }}>
              Respond ≤ {s.firstResponseHours} h · Resolve ≤ {s.resolveHours} h
            </Muted>
          </Card>
        ))}
      </View>

      {cfg.departments.map((d) => (
        <Card key={d.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Badge label={d.id} tone="primary" />
            <Heading style={{ flex: 1 }}>{d.name}</Heading>
          </View>
          <Muted style={{ fontSize: 12.5 }}>{d.description}</Muted>
          <Muted style={{ fontSize: 12.5 }}>
            Head: {personById(d.headId)?.name} · Agents:{' '}
            {d.agentIds
              .map((a) => personById(a)?.name)
              .filter(Boolean)
              .join(', ')}{' '}
            · {d.mailbox} · {d.businessHours}
          </Muted>
          <View>
            {d.categories.map((c) => (
              <MenuRow
                key={c.id}
                icon="arrow-forward-circle-outline"
                label={c.name}
                hint={`${c.description ? `${c.description}\n` : ''}Owner ${personById(c.defaultAgentId ?? d.headId)?.name} · ${c.defaultPriority} · resolve ≤ ${slaFor(c.defaultPriority, cfg).resolveHours} h`}
                onPress={() => router.push({ pathname: '/helpdesk/new', params: { dept: d.id, cat: c.id } })}
              />
            ))}
          </View>
        </Card>
      ))}
    </Page>
  );
}
