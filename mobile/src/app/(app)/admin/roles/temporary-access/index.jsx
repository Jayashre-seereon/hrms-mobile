import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Heading, Wrap } from '@/features/ops/parts';
import { effectiveStatus } from '@/features/ops/temp-access';
import { Button, Card, Muted, Row } from '@/ui/components';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { can } from '@/web/features/auth/data/auth-session';
import { tempGrantStore } from '@/web/features/auth/data/rbac-store';

const tone = (status) => (status === 'Active' ? 'success' : 'muted');

/** Time-boxed permissions (web: Roles & Permissions → Temporary Access). */
function TemporaryAccess({ me }) {
  const router = useRouter();
  const grants = tempGrantStore.use();
  const canManage = can(me.role, 'role.manage');
  const [detail, setDetail] = useState(null);

  const revoke = (g) => {
    tempGrantStore.set((p) => p.map((x) => (x.id === g.id ? { ...x, status: 'Revoked' } : x)));
    Alert.alert('Temporary Access', 'Temporary access revoked');
  };

  return (
    <Page>
      <Header title="Temporary Access" />
      <Card style={{ gap: 10 }}>
        <View style={{ gap: 2 }}>
          <Heading>Temporary Access</Heading>
          <Muted style={{ fontSize: 12 }}>Time-boxed permissions that expire automatically</Muted>
        </View>
        <Button
          title="Grant Access"
          disabled={!canManage}
          onPress={() => router.push('/admin/roles/temporary-access/new')}
        />
      </Card>

      {grants.length === 0 ? <Muted>No temporary access granted.</Muted> : null}
      {grants.map((g) => {
        const status = effectiveStatus(g);
        return (
          <ItemCard
            key={g.id}
            title={g.user}
            badge={<Badge label={status} tone={tone(status)} />}
            lines={[g.id, g.reason, `${g.branch} · ${g.from} → ${g.to}`]}
            onPress={() => setDetail(g)}>
            <View style={{ gap: 6, marginTop: 4 }}>
              {g.screens.map((s) => (
                <Muted key={s.id} style={{ fontSize: 12 }}>
                  {s.label} ({s.perms.join(', ')})
                </Muted>
              ))}
              {status === 'Active' && canManage ? (
                <Button title="Revoke" variant="outline" onPress={() => revoke(g)} />
              ) : null}
            </View>
          </ItemCard>
        );
      })}

      <Sheet
        visible={detail !== null}
        title={detail ? `${detail.id} · ${detail.user}` : ''}
        hint={detail ? `${detail.branch} · ${detail.from} → ${detail.to}` : ''}
        onClose={() => setDetail(null)}>
        {detail ? (
          <>
            <Wrap>
              <Badge label={effectiveStatus(detail)} tone={tone(effectiveStatus(detail))} />
            </Wrap>
            <View>
              <Heading style={{ fontSize: 13 }}>Grant</Heading>
              <Row label="ID" value={detail.id} />
              <Row label="User" value={detail.user} />
              <Row label="Branch" value={detail.branch} />
              <Row label="Status" value={effectiveStatus(detail)} />
            </View>
            <View>
              <Heading style={{ fontSize: 13 }}>Window & reason</Heading>
              <Row label="From date" value={detail.from} />
              <Row label="To date" value={detail.to} />
              <Row label="Reason" value={detail.reason} />
            </View>
            <View style={{ gap: 6 }}>
              <Heading style={{ fontSize: 13 }}>Screens & permissions</Heading>
              {detail.screens.map((s) => (
                <ItemCard key={s.id} title={s.label} lines={[s.perms.join(', ')]} />
              ))}
            </View>
            {detail.userEmail ? (
              <View>
                <Heading style={{ fontSize: 13 }}>Other details</Heading>
                <Row label="User Email" value={detail.userEmail} />
              </View>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </Page>
  );
}

export default function TemporaryAccessScreen() {
  const page = useOrgPage('/org/roles');
  return (
    <Gate page={page} title="Temporary Access">
      <TemporaryAccess me={page.user} />
    </Gate>
  );
}
