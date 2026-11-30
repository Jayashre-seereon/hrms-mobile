import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { EntitlementTree } from '@/features/configuration/EntitlementTree';
import { MasterSharing } from '@/features/configuration/MasterSharing';
import { Gate } from '@/features/ops/Gate';
import { useOrgPage } from '@/features/ops/access';
import { Wrap } from '@/features/ops/parts';
import { Button, Card, Muted } from '@/ui/components';
import { Badge, Header, Page, Segments, Select } from '@/ui/kit';
import { useOrgs, visibleBranches } from '@/web/features/organization/data/group-data';
import { companiesOf, structureByKeyName, useCurrentTenant } from '@/web/features/organization/data/tenancy';
import { orgTypeByKey } from '@/web/features/platform/data/feature-catalog';

/** Super Admin → Configuration (web /org/configuration): everything the organisation switches on or off. */
function Configuration() {
  const router = useRouter();
  const tenant = useCurrentTenant();
  const orgs = useOrgs();
  const [scopeId, setScopeId] = useState('org');
  const [tab, setTab] = useState('modules');
  if (!tenant) return null;
  const companies = companiesOf(tenant, orgs);
  const isGroup = tenant.kind === 'group';

  const scopeLabel = (() => {
    for (const o of companies) {
      if (o.id === scopeId) return `${o.name} (company)`;
      const b = (o.branches ?? []).find((x) => x.id === scopeId);
      if (b) return `${o.name} › ${b.name} (branch)`;
    }
    return 'the whole organisation';
  })();
  const scopes = [
    { value: 'org', label: 'Entire organisation' },
    ...companies.flatMap((o) => [
      { value: o.id, label: `${o.name} — whole company` },
      ...visibleBranches(o).map((b) => ({ value: b.id, label: `${o.name} › ${b.name}` })),
    ]),
  ];
  const overridden = Object.entries(tenant.scopeConfig ?? {}).filter(([, v]) => v?.length);
  const nameOf = (id) => {
    const o = companies.find((x) => x.id === id);
    if (o) return o.name;
    for (const company of companies) {
      const b = (company.branches ?? []).find((x) => x.id === id);
      if (b) return `${company.name} › ${b.name}`;
    }
    return id;
  };

  return (
    <Page>
      <Header title="Configuration" />
      <Muted>
        {tenant.name} · {structureByKeyName(tenant.structure)} · {orgTypeByKey(tenant.orgType)?.name}. Switch screens,
        tabs and actions off — for everyone, or for one company or branch.
      </Muted>
      <Button title="Organisation Setup" variant="outline" onPress={() => router.push('/admin/organisation')} />
      {isGroup ? (
        <Segments
          value={tab}
          onChange={setTab}
          options={[
            { value: 'modules', label: 'Modules & features' },
            { value: 'masters', label: 'Master data sharing' },
          ]}
        />
      ) : null}

      {tab === 'masters' && isGroup ? (
        <MasterSharing tenant={tenant} />
      ) : (
        <View style={{ gap: 12 }}>
          <Card style={{ gap: 10 }}>
            <Select label="Applies to" value={scopeId} onChange={setScopeId} options={scopes} />
            <Wrap>
              <Badge label={`Editing: ${scopeLabel}`} tone="muted" />
            </Wrap>
          </Card>
          <EntitlementTree tenant={tenant} scopeId={scopeId === 'org' ? null : scopeId} />
          {overridden.length > 0 && scopeId === 'org' ? (
            <Card>
              <Muted style={{ fontSize: 12 }}>
                Company / branch overrides active:{' '}
                {overridden.map(([id, keys]) => `${nameOf(id)} (${keys.length} off)`).join(' · ')}
              </Muted>
            </Card>
          ) : null}
        </View>
      )}
    </Page>
  );
}

export default function ConfigurationScreen() {
  const page = useOrgPage('/org/configuration');
  return (
    <Gate page={page} title="Configuration" allow={page.user.role === 'SuperAdmin'}>
      <Configuration />
    </Gate>
  );
}
