import { useState } from 'react';
import { Alert } from 'react-native';
import { Heading } from '@/features/travel/shared';
import { Button, Card, Muted } from '@/ui/components';
import { Select } from '@/ui/kit';
import { visibleBranches } from '@/web/features/organization/data/group-data';
import { setActiveCompany, setActiveScopeBranch, useScope } from '@/web/features/organization/data/tenancy';

/** Web ScopeGate: in the Super Admin's collective (all companies) view, pick the company to work in. */
export function ScopeNotice() {
  const scope = useScope();
  const [orgId, setOrgId] = useState('');
  const [branchId, setBranchId] = useState('all');
  if (!scope.readOnly) return null;
  const company = scope.companies.find((o) => o.id === orgId);
  const branches = visibleBranches(company);
  return (
    <Card style={{ gap: 10 }}>
      <Heading>Collective view — combined data of {scope.companies.length} companies</Heading>
      <Muted>
        This screen is view-only here. To add or change a record, choose the company and branch it belongs to.
      </Muted>
      <Select
        label="Company"
        placeholder="Choose company"
        value={orgId}
        onChange={(v) => {
          setOrgId(v);
          setBranchId('all');
        }}
        options={scope.companies.map((o) => ({ value: o.id, label: o.name }))}
      />
      {branches.length > 0 ? (
        <Select
          label="Branch"
          value={branchId}
          onChange={setBranchId}
          options={[{ value: 'all', label: 'All branches' }, ...branches.map((b) => ({ value: b.id, label: b.name }))]}
        />
      ) : null}
      <Button
        title="Work here"
        disabled={!company}
        onPress={() => {
          setActiveCompany(company.id);
          if (branchId !== 'all') setActiveScopeBranch(branchId);
          Alert.alert(
            'Company scope',
            `Working in ${company.name}${branchId !== 'all' ? ` › ${branches.find((b) => b.id === branchId)?.name}` : ''}`,
          );
        }}
      />
    </Card>
  );
}
