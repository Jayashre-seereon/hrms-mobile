import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Modal, Pressable, Text, View } from 'react-native';
import { deleteCompany, listCompanies, resetCompanyAdminPassword } from '@/api/admin/companies';
import { deleteBranch, listBranches, resetBranchAdminPassword } from '@/api/admin/masters-extra';
import { CompanyCard } from '@/features/companies/CompanyCard';
import { OrganisationCard } from '@/features/companies/OrganisationCard';
import { BranchAdminModal } from '@/features/masters/BranchAdminModal';
import { IssuedAdminModal } from '@/features/masters/IssuedAdminModal';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, ErrorText, Field, Muted } from '@/ui/components';
import { Header, QueryList } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const COMPANIES_KEY = ['admin', 'companies'];
const BRANCHES_KEY = ['admin', 'masters', 'branches'];

/** The new temporary password of a Company Admin, shown once (web: issued credentials dialog). */
function IssuedCredentials({ issued, onClose }) {
  const c = useColors();
  return (
    <Modal visible={!!issued} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 24 }} onPress={onClose}>
        <Pressable style={{ backgroundColor: c.card, borderRadius: 16, padding: 20, gap: 10 }} onPress={() => {}}>
          <Text style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>Company admin login</Text>
          <Muted>Name: {issued?.name || '—'}</Muted>
          <Muted>Email: {issued?.email || '—'}</Muted>
          {issued?.temporaryPassword ? (
            <View style={{ gap: 4 }}>
              <Muted>Temporary password (shown only once):</Muted>
              <Text selectable style={{ color: c.text, fontSize: 20, fontWeight: '700', letterSpacing: 1 }}>
                {issued.temporaryPassword}
              </Text>
            </View>
          ) : null}
          <Muted>
            {issued?.emailSent
              ? 'The login details were also emailed to the admin.'
              : 'The email could not be sent — share these details with the admin yourself.'}
          </Muted>
          <Muted>The admin must set a new password at next sign-in.</Muted>
          <Button title="Done" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Companies & Branches (web /org/groups, TenantStructure): the organisation, every company with its details,
 * modules and branches, and all their actions. Super Admin.
 */
export default function CompaniesScreen() {
  const qc = useQueryClient();
  const { isSuperAdmin } = useAccess();
  const [search, setSearch] = useState('');
  const [issued, setIssued] = useState(null);
  const [branchIssued, setBranchIssued] = useState(null);
  const [adminFor, setAdminFor] = useState(null);
  const q = useQuery({ queryKey: COMPANIES_KEY, queryFn: listCompanies, enabled: isSuperAdmin });
  // Without a picked company the server returns every company's branches.
  const branches = useQuery({ queryKey: BRANCHES_KEY, queryFn: () => listBranches(), enabled: isSuperAdmin });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: COMPANIES_KEY });
    qc.invalidateQueries({ queryKey: BRANCHES_KEY });
    qc.invalidateQueries({ queryKey: ['admin', 'org-dashboard'] });
  };
  const remove = useMutation({
    mutationFn: (co) => deleteCompany(co.id),
    onSuccess: (_d, co) => {
      refresh();
      Alert.alert('Company deleted', `Company "${co.name}" deleted successfully`);
    },
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Failed to delete company')),
  });
  const removeBranch = useMutation({
    mutationFn: (b) => deleteBranch(b.id),
    onSuccess: (_d, b) => {
      refresh();
      Alert.alert('Branch', `Branch "${b.name}" deleted successfully`);
    },
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Failed to delete branch')),
  });
  const reset = useMutation({
    mutationFn: (co) => resetCompanyAdminPassword(co.id),
    onSuccess: (data, co) => {
      const admin = data?.company_admin ?? {};
      setIssued({
        name: admin.full_name ?? co.name,
        email: admin.email ?? '',
        temporaryPassword: data?.temporary_password,
        emailSent: Boolean(data?.email_sent),
      });
    },
    onError: (err) => Alert.alert('Reset password', errorMessage(err, 'Could not reset the admin password')),
  });
  const resetBranch = useMutation({
    mutationFn: (b) => resetBranchAdminPassword(b.id, b.name),
    onSuccess: setBranchIssued,
    onError: (err) => Alert.alert('Reset password', errorMessage(err, 'Could not reset the admin password')),
  });

  if (!isSuperAdmin) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Header title="Companies" />
        <Muted>Only a Super Admin can manage companies.</Muted>
      </View>
    );
  }

  const confirm = (title, message, text, run, destructive) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text, style: destructive ? 'destructive' : 'default', onPress: run },
    ]);
  const askReset = (target, run) =>
    confirm('Reset admin password', `Issue a new temporary password for the ${target.name} admin?`, 'Reset', run);
  const actions = {
    deleteCompany: (co) =>
      confirm(
        'Delete company',
        `Delete "${co.name}"? This cannot be undone. A company with employees cannot be deleted.`,
        'Delete',
        () => remove.mutate(co),
        true,
      ),
    resetCompany: (co) => askReset(co, () => reset.mutate(co)),
    resetBranch: (b) => askReset(b, () => resetBranch.mutate(b)),
    branchAdmin: setAdminFor,
    deleteBranch: (b) =>
      confirm(
        'Delete branch',
        `Delete branch "${b.name}"? This cannot be undone.`,
        'Delete',
        () => removeBranch.mutate(b),
        true,
      ),
  };

  const all = q.data ?? [];
  const term = search.trim().toLowerCase();
  const rows = all.filter(
    (co) => !term || `${co.name ?? ''} ${co.code ?? ''} ${co.legal_name ?? ''}`.toLowerCase().includes(term),
  );
  const branchesOf = (co) => (branches.data ?? []).filter((b) => b.companyId === String(co.id));
  const totalBranches = branches.data
    ? all.reduce((n, co) => n + branchesOf(co).length, 0)
    : all.reduce((n, co) => n + Number(co.branch_count ?? co.branches_count ?? 0), 0);
  const totalEmployees = all.reduce((n, co) => n + Number(co.employee_count ?? co.employees_count ?? 0), 0);

  return (
    <View style={{ flex: 1 }}>
      <Header title="Companies" />
      <QueryList
        query={{
          ...q,
          data: rows,
          refetch: () => {
            q.refetch();
            branches.refetch();
          },
        }}
        keyOf={(co, i) => String(co.id ?? i)}
        empty="No companies yet. Tap Add Company to create one."
        header={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <Muted>Your organisation&apos;s companies, branches and their administrators.</Muted>
            <OrganisationCard companies={all.length} branches={totalBranches} employees={totalEmployees} />
            {branches.error ? (
              <ErrorText>{errorMessage(branches.error, 'Failed to load branches.')}</ErrorText>
            ) : null}
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Search companies" />
          </View>
        }
        renderItem={(co) => (
          <CompanyCard company={co} branches={branchesOf(co)} branchesLoading={branches.isLoading} actions={actions} />
        )}
      />
      <IssuedCredentials issued={issued} onClose={() => setIssued(null)} />
      <BranchAdminModal
        branch={adminFor}
        onClose={() => setAdminFor(null)}
        onDone={(res) => {
          setAdminFor(null);
          refresh();
          setBranchIssued(res);
        }}
      />
      <IssuedAdminModal issued={branchIssued} onClose={() => setBranchIssued(null)} />
    </View>
  );
}
