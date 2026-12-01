import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { createBranch, getBranch, updateBranch } from '@/api/admin/masters-extra';
import { Required } from '@/features/companies/form-parts';
import { IssuedAdminModal } from '@/features/masters/IssuedAdminModal';
import { useBranchCompanies } from '@/features/masters/useBranchCompanies';
import { EMAIL_REGEX } from '@/features/masters/validation';
import { errorMessage } from '@/lib/api';
import { useScope } from '@/lib/access';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** Create / edit a branch (web BranchDialog): /admin/masters/branches/form[?id=…] */
export default function BranchForm() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { id, companyId: forCompany } = useLocalSearchParams();
  const editing = !!id;
  const { companyId: scopeCompanyId } = useScope();
  const companies = useBranchCompanies();
  const item = useQuery({
    queryKey: ['admin', 'masters', 'branch', id],
    queryFn: () => getBranch(String(id)),
    enabled: editing,
    refetchOnMount: 'always', // never from the copy of an earlier visit
  });
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState(null);
  // The branch belongs to the company it is added from. Only someone with no company chosen is asked for one.
  const preset =
    String(forCompany ?? '') || scopeCompanyId || (companies.data?.length === 1 ? companies.data[0].id : '');
  // New branch: company from where it is added, code like the web default BR-XXXX-1234.
  useEffect(() => {
    if (form) return;
    if (editing) {
      const b = item.data;
      if (!b || !item.isFetchedAfterMount) return;
      setForm({
        companyId: b.companyId,
        name: b.name,
        code: b.code,
        isHq: b.isHq,
        head: b.head,
        address: b.address,
        city: b.city,
        state: b.state,
        pincode: b.pincode,
        // Not on the web form either: kept as saved (new branches start active).
        status: b.status === 'Active' ? 'active' : 'inactive',
        adminName: '',
        adminEmail: '',
        adminPhone: '',
      });
      return;
    }
    if (!companies.data) return;
    const org = companies.data.find((co) => co.id === preset);
    setForm({
      companyId: preset,
      name: '',
      code: `BR-${(org?.code || 'HQ').slice(0, 4)}-${Date.now().toString().slice(-4)}`,
      isHq: false,
      head: '',
      address: '',
      city: org?.city || '',
      state: org?.state || 'Odisha',
      pincode: '',
      status: 'active',
      adminName: '',
      adminEmail: '',
      adminPhone: '',
    });
  }, [form, editing, item.data, item.isFetchedAfterMount, companies.data, preset]);
  const save = useMutation({
    mutationFn: async (f) => {
      const wantsAdmin = !editing && !!(f.adminName.trim() || f.adminEmail.trim());
      const payload = {
        company_id: f.companyId,
        name: f.name.trim(),
        code: f.code.trim().toUpperCase(),
        is_headquarters: f.isHq,
        is_head_office: f.isHq,
        branch_head: f.head.trim(),
        address: f.address.trim(),
        city: f.city.trim(),
        state: f.state.trim(),
        pincode: f.pincode.trim(),
        status: f.status.toLowerCase(),
        ...(wantsAdmin
          ? {
              admin_name: f.adminName.trim(),
              admin_email: f.adminEmail.trim().toLowerCase(),
              admin_phone: f.adminPhone.trim(),
            }
          : {}),
      };
      if (editing) {
        await updateBranch(String(id), payload);
        return null;
      }
      return createBranch(payload);
    },
    onSuccess: (res, f) => {
      qc.invalidateQueries({ queryKey: ['admin', 'companies'] });
      qc.invalidateQueries({ queryKey: ['admin', 'org-dashboard'] });
      qc.invalidateQueries({ queryKey: ['admin', 'masters', 'branches'] });
      qc.invalidateQueries({ queryKey: ['admin', 'masters', 'branch', id] });
      if (res?.temporaryPassword) return setIssued(res);
      Alert.alert('Branch', `Branch "${f.name.trim()}" ${editing ? 'updated' : 'created'} successfully`);
      router.back();
    },
    onError: (err) => setError(errorMessage(err, `Failed to ${editing ? 'update' : 'create'} branch`)),
  });
  const name = editing ? item.data?.name : (companies.data ?? []).find((co) => co.id === preset)?.name;
  const title = `${editing ? 'Edit' : 'Add'} Branch${name ? ` — ${name}` : ''}`;
  if ((editing && (item.isLoading || (!form && !item.error))) || (!editing && !form)) {
    return (
      <Page>
        <Header title={title} />
        {companies.error ? <ErrorText>{errorMessage(companies.error)}</ErrorText> : <Loading />}
      </Page>
    );
  }
  if (editing && item.error) {
    return (
      <Page>
        <Header title={title} />
        <ErrorText>{errorMessage(item.error, 'Could not load the branch.')}</ErrorText>
      </Page>
    );
  }
  if (!form) return null;
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));
  const submit = () => {
    if (!form.companyId) return setError('Select a company');
    if (!form.name.trim()) return setError('Branch name is required');
    if (!form.code.trim()) return setError('Branch code is required');
    const wantsAdmin = !editing && (form.adminName.trim() || form.adminEmail.trim());
    if (wantsAdmin && (!form.adminName.trim() || !form.adminEmail.trim()))
      return setError('Branch admin needs both a name and an email — or leave both empty');
    if (wantsAdmin && !EMAIL_REGEX.test(form.adminEmail.trim())) return setError('Enter a valid branch admin email');
    setError('');
    save.mutate(form);
  };
  return (
    <Page>
      <Header title={title} />
      <Muted>
        {editing
          ? 'Modify branch location and manager details.'
          : 'Register an operating branch or regional office under this company.'}
      </Muted>
      {!editing && !preset ? (
        <Select
          label="Company *"
          value={form.companyId}
          options={(companies.data ?? []).map((co) => ({ label: co.name, value: co.id }))}
          onChange={(v) => set({ companyId: v })}
        />
      ) : null}
      <Field
        label={<Required>Branch Name</Required>}
        value={form.name}
        onChangeText={(v) => set({ name: v })}
        placeholder="e.g. Bangalore Tech Hub, Bhubaneswar HQ"
      />
      <Field
        label={<Required>Branch Code</Required>}
        value={form.code}
        onChangeText={(v) => set({ code: v.toUpperCase() })}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="BLR-01"
      />
      <Field
        label="Branch Head / Lead"
        value={form.head}
        onChangeText={(v) => set({ head: v })}
        placeholder="Manager Name"
      />
      <Field
        label="Street Address"
        value={form.address}
        onChangeText={(v) => set({ address: v })}
        placeholder="Electronic City Phase 1"
      />
      <Field label="City" value={form.city} onChangeText={(v) => set({ city: v })} placeholder="Bengaluru" />
      <Field label="State" value={form.state} onChangeText={(v) => set({ state: v })} placeholder="Karnataka" />
      <Field
        label="PIN Code"
        value={form.pincode}
        onChangeText={(v) => set({ pincode: v })}
        keyboardType="number-pad"
        placeholder="560100"
      />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>Headquarters Location</Text>
          <Muted style={{ fontSize: 12 }}>Set this branch as the primary registered office.</Muted>
        </View>
        <Switch value={form.isHq} onValueChange={(v) => set({ isHq: v })} accessibilityLabel="Headquarters Location" />
      </Card>

      {!editing ? (
        <Card style={{ gap: 12, borderColor: c.primary, backgroundColor: c.primarySoft }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="shield-checkmark-outline" size={18} color={c.primary} />
            <Text style={{ color: c.primary, fontWeight: '700', flex: 1 }}>Branch Admin login (optional)</Text>
          </View>
          <Muted style={{ fontSize: 12 }}>
            Fill name and email to create a login for this branch. The password is generated by the server and shown
            once.
          </Muted>
          <Field
            accessibilityLabel="Admin full name"
            placeholder="Admin full name"
            value={form.adminName}
            onChangeText={(v) => set({ adminName: v })}
          />
          <Field
            accessibilityLabel="Admin email"
            placeholder="Admin email"
            value={form.adminEmail}
            onChangeText={(v) => set({ adminEmail: v })}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
          />
          <Field
            accessibilityLabel="Admin phone (optional)"
            placeholder="Admin phone (optional)"
            value={form.adminPhone}
            onChangeText={(v) => set({ adminPhone: v })}
            keyboardType="phone-pad"
          />
        </Card>
      ) : null}

      <ErrorText>{error}</ErrorText>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <Button size="sm" title="Cancel" variant="outline" onPress={() => router.back()} disabled={save.isPending} />
        <Button
          size="sm"
          icon="checkmark"
          title={editing ? 'Save Branch' : 'Add Branch'}
          onPress={submit}
          loading={save.isPending}
          disabled={!form.name.trim()}
        />
      </View>
      <IssuedAdminModal
        issued={issued}
        onClose={() => {
          setIssued(null);
          router.back();
        }}
      />
    </Page>
  );
}
