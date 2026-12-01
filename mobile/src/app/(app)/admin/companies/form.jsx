import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import {
  CORE_MODULES,
  OPTIONAL_MODULES,
  createCompany,
  getCompany,
  getCompanyModules,
  moduleLabel,
  optionalOf,
  updateCompany,
  updateCompanyModules,
} from '@/api/admin/companies';
import { FormTabs } from '@/features/companies/form-parts';
import { AddressTab, BasicInfoTab, DocumentsTab, ModulesTab, StatutoryTab } from '@/features/companies/form-tabs';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Loading, Muted, Row } from '@/ui/components';
import { Header, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';

// Same tabs / rules / request bodies as the web CompanyDialog (TenantStructure.jsx).
const TABS = [
  { id: 'basic', label: 'Basic Info', icon: 'business-outline' },
  { id: 'statutory', label: 'Statutory & Tax', icon: 'library-outline' },
  { id: 'docs', label: 'Documents', icon: 'cloud-upload-outline' },
  { id: 'address', label: 'Address & Contact', icon: 'location-outline' },
  { id: 'modules', label: 'Modules', icon: 'receipt-outline' },
];
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;
const isValidHex = (v) => /^#([0-9a-f]{6})$/i.test(String(v ?? '').trim());
const isValidWorkEmailPrefix = (v) =>
  /^@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(v);
const t = (v) => String(v ?? '').trim();

function initialValues(e) {
  const saved = String(e?.work_email_prefix || '').replace(/^@/, '');
  return {
    name: e?.name || '',
    code: e?.code || '',
    legalName: e?.legal_name || e?.legalName || '',
    industry: e?.industry || 'Information Technology',
    website: e?.website || '',
    currency: e?.currency || 'INR',
    // Not on the web form either: kept as saved (new companies get India's).
    timezone: e?.timezone || 'Asia/Kolkata',
    fiscalYearStart: e?.fiscal_year_start || 'April',
    gstNo: e?.gst_no || e?.gstin || '',
    panNo: e?.pan_no || e?.pan || '',
    cinNo: e?.cin_no || e?.cin || '',
    tanNo: e?.tan_no || '',
    pfCode: e?.pf_code || '',
    esiCode: e?.esi_code || '',
    linNo: e?.lin_no || '',
    logoUrl: e?.logo_url || '',
    colorCode: e?.color_code || '',
    gstDocUrl: e?.gst_doc_url || '',
    panDocUrl: e?.pan_doc_url || '',
    cinDocUrl: e?.cin_doc_url || '',
    contactEmail: e?.contact_email || e?.email || '',
    contactPhone: e?.contact_phone || e?.phone || '',
    address: e?.address || '',
    city: e?.city || '',
    state: e?.state || '',
    pincode: e?.pincode || '',
    country: e?.country || 'India',
    adminName: '',
    adminEmail: '',
    workDomain: saved.split('.')[0] || '',
    workDomainTouched: Boolean(saved),
    workExt: saved.split('.').slice(1).join('.') || 'com',
    modules: optionalOf(e?.optional_modules ?? e?.enabled_modules ?? e?.modules),
  };
}

/** The new Company Admin's sign-in, shown once (web IssuedDialog). */
function Issued({ issued, onDone }) {
  const c = useColors();
  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ color: c.success, fontSize: 17, fontWeight: '800' }}>
        Company Admin credentials — {issued.name || '—'}
      </Text>
      <Muted>
        Shown only now — this password cannot be retrieved later. The user must change it on first sign-in.
        {issued.emailSent
          ? ' The credentials were also emailed to them.'
          : ' The email could not be sent — share these details with the admin yourself.'}
      </Muted>
      <View>
        <Row label="Username / Email" value={<Text selectable>{issued.email || '—'}</Text>} />
        <Row
          label="Temporary Password"
          value={
            <Text selectable style={{ fontWeight: '700', fontSize: 16, letterSpacing: 1 }}>
              {issued.temporaryPassword || '—'}
            </Text>
          }
        />
      </View>
      <Button title="Done" onPress={onDone} />
    </Card>
  );
}

/** Create (POST /super-admin/companies) / edit (PUT /super-admin/companies/{id} + PUT modules). */
export default function CompanyFormScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { isSuperAdmin } = useAccess();
  const { id, tab: openOn } = useLocalSearchParams();
  const editing = !!id;
  const item = useQuery({
    queryKey: ['admin', 'company', id],
    // Web edits the row from the company list; use it when the single-company GET is not available.
    queryFn: async () => {
      try {
        return await getCompany(String(id));
      } catch (err) {
        const row = (qc.getQueryData(['admin', 'companies']) ?? []).find((co) => String(co.id) === String(id));
        if (row) return row;
        throw err;
      }
    },
    enabled: editing && isSuperAdmin,
    refetchOnMount: 'always',
  });
  const mods = useQuery({
    queryKey: ['admin', 'company-modules', id],
    queryFn: () => getCompanyModules(String(id)),
    enabled: editing && isSuperAdmin,
    refetchOnMount: 'always',
  });
  const [tab, setTab] = useState(() => (TABS.some((x) => x.id === openOn) ? openOn : 'basic'));
  const [v, setV] = useState(editing ? null : initialValues(null));
  const [savedModules, setSavedModules] = useState(null);
  const [error, setError] = useState('');
  const [linError, setLinError] = useState('');
  const [issued, setIssued] = useState(null);
  // The form is filled from a fresh answer, not from what an earlier visit left in the cache.
  useEffect(() => {
    if (editing && item.data && item.isFetchedAfterMount && !v) setV(initialValues(item.data));
  }, [editing, item.data, item.isFetchedAfterMount, v]);
  // The company's real optional set comes from GET /companies/{id}/modules (web does the same on open).
  useEffect(() => {
    if (editing && v && mods.data && mods.isFetchedAfterMount && savedModules === null) {
      setSavedModules(mods.data.optional);
      setV((p) => ({ ...p, modules: mods.data.optional }));
    }
  }, [editing, v, mods.data, mods.isFetchedAfterMount, savedModules]);
  const done = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'companies'] });
    qc.invalidateQueries({ queryKey: ['admin', 'company'] });
    qc.invalidateQueries({ queryKey: ['admin', 'company-modules'] });
    qc.invalidateQueries({ queryKey: ['admin', 'org-dashboard'] });
    qc.invalidateQueries({ queryKey: ['companies'] });
  };
  /** Shows an error and opens the tab of the field it is about. */
  const fail = (message, on) => {
    if (on) setTab(on);
    setError(message);
  };
  const save = useMutation({
    mutationFn: async ({ payload, modulesChanged, modules }) => {
      if (editing) {
        await updateCompany(String(id), payload);
        if (modulesChanged) await updateCompanyModules(String(id), modules);
        return null;
      }
      return createCompany(payload);
    },
    onSuccess: (data) => {
      done();
      if (!editing) {
        setIssued({
          message: data?.message || `Company "${t(v.name)}" created successfully`,
          name: data?.company_admin?.full_name ?? t(v.adminName),
          email: data?.company_admin?.email ?? t(v.adminEmail),
          temporaryPassword: data?.temporary_password,
          emailSent: Boolean(data?.email_sent),
        });
        return;
      }
      Alert.alert('Company', `Company "${t(v.name)}" updated successfully`);
      router.back();
    },
    onError: (err) => {
      // 422 on `lin_no`: shown under the field (detail[].loc = ["body", "lin_no"]).
      const detail = err?.response?.data?.detail;
      const lin = Array.isArray(detail) ? detail.find((d) => Array.isArray(d?.loc) && d.loc.includes('lin_no')) : null;
      if (lin) setLinError(lin.msg || 'LIN Number is not valid');
      fail(errorMessage(err, `Failed to ${editing ? 'update' : 'create'} company`), lin ? 'statutory' : null);
    },
  });
  const title = editing ? `Edit Company${item.data?.name ? ` — ${item.data.name}` : ''}` : 'Add New Company';
  if (!isSuperAdmin) {
    return (
      <Page>
        <Header title={title} />
        <Muted>Only a Super Admin can manage companies.</Muted>
      </Page>
    );
  }
  if (issued) {
    return (
      <Page>
        <Header title="Company created" />
        <Muted>{issued.message}</Muted>
        <Issued issued={issued} onDone={() => router.back()} />
      </Page>
    );
  }
  if (editing && !v) {
    return (
      <Page>
        <Header title={title} />
        {item.error ? <ErrorText>{errorMessage(item.error, 'Could not load the company.')}</ErrorText> : <Loading />}
      </Page>
    );
  }
  const set = (k, x) => {
    if (k === 'linNo') setLinError('');
    setV((p) => ({ ...p, [k]: x }));
  };
  const slug = v.name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const workDomain = v.workDomainTouched ? v.workDomain : slug;
  const workEmailPrefix = `@${workDomain}.${v.workExt}`;
  const submit = () => {
    if (!t(v.name)) return fail('Company name is required', 'basic');
    if (!t(v.code)) return fail('Company code is required', 'basic');
    if (!editing) {
      if (!t(v.adminName)) return fail('Company Admin name is required', 'basic');
      if (!EMAIL_REGEX.test(t(v.adminEmail))) return fail('Enter a valid Company Admin email', 'basic');
    }
    if (!isValidWorkEmailPrefix(workEmailPrefix))
      return fail('Work email prefix is required, e.g. @company.com', 'basic');
    if (t(v.linNo).length > 50) {
      setLinError('LIN Number can be at most 50 characters');
      return fail('LIN Number can be at most 50 characters', 'statutory');
    }
    setLinError('');
    if (v.colorCode && !isValidHex(v.colorCode))
      return fail('Colour code must be a 6-digit hex like #0F6B50', 'basic');
    setError('');
    const payload = {
      name: t(v.name),
      code: t(v.code).toUpperCase(),
      legal_name: t(v.legalName) || t(v.name),
      industry: t(v.industry),
      website: t(v.website),
      contact_email: t(v.contactEmail),
      contact_phone: t(v.contactPhone),
      address: t(v.address),
      city: t(v.city),
      state: t(v.state),
      pincode: t(v.pincode),
      country: t(v.country),
      currency: v.currency,
      timezone: v.timezone,
      fiscal_year_start: v.fiscalYearStart,
      is_active: editing ? (item.data?.is_active ?? true) : true,
      gst_no: t(v.gstNo),
      pan_no: t(v.panNo),
      cin_no: t(v.cinNo),
      tan_no: t(v.tanNo),
      pf_code: t(v.pfCode),
      esi_code: t(v.esiCode),
      // Edit: always send so an emptied box clears the LIN. Create: leave it out when empty.
      ...(editing || t(v.linNo) ? { lin_no: t(v.linNo) } : {}),
      work_email_prefix: workEmailPrefix,
      logo_url: v.logoUrl,
      color_code: v.colorCode ? v.colorCode.toUpperCase() : null,
      gst_doc_url: v.gstDocUrl,
      pan_doc_url: v.panDocUrl,
      cin_doc_url: v.cinDocUrl,
      ...(editing
        ? {}
        : {
            modules: v.modules,
            admin_email: t(v.adminEmail).toLowerCase(),
            admin_name: t(v.adminName),
            admin_phone: t(v.contactPhone),
          }),
    };
    const before = savedModules ?? (editing ? initialValues(item.data).modules : []);
    const removed = before.filter((k) => !v.modules.includes(k));
    const modulesChanged = editing && (removed.length > 0 || v.modules.some((k) => !before.includes(k)));
    const run = () => save.mutate({ payload, modulesChanged, modules: v.modules });
    if (editing && removed.length) {
      Alert.alert(
        'Turn off modules',
        `Turn off ${removed.map(moduleLabel).join(', ')} for ${t(v.name)}? Its users lose access immediately; the data is kept.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save', style: 'destructive', onPress: run },
        ],
      );
      return;
    }
    run();
  };
  return (
    <View style={{ flex: 1 }}>
      <Header title={title} />
      <View style={{ backgroundColor: c.card, paddingHorizontal: 8, paddingTop: 8, gap: 4 }}>
        <Muted style={{ fontSize: 12.5, paddingHorizontal: 8 }}>
          {editing
            ? 'Update company profile, statutory tax identifiers, documents, and active modules.'
            : 'Register a legal entity with independent payroll, statutory compliance, and module licenses.'}
        </Muted>
        <FormTabs tabs={TABS} value={tab} onChange={setTab} />
      </View>
      {/* Keyed by tab: every tab starts at its top. */}
      <Page key={tab}>
        {tab === 'basic' ? (
          <BasicInfoTab
            v={v}
            set={set}
            editing={editing}
            workDomain={workDomain}
            workSuggestion={slug}
            workEmailPrefix={workEmailPrefix}
          />
        ) : null}
        {tab === 'statutory' ? <StatutoryTab v={v} set={set} linError={linError} /> : null}
        {tab === 'docs' ? <DocumentsTab v={v} set={set} /> : null}
        {tab === 'address' ? <AddressTab v={v} set={set} /> : null}
        {tab === 'modules' ? (
          <ModulesTab
            v={v}
            set={set}
            core={mods.data?.core ?? CORE_MODULES}
            optional={mods.data?.available ?? OPTIONAL_MODULES}
            loading={editing && mods.isLoading}
          />
        ) : null}
        <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: c.border, paddingTop: 14 }}>
          <ErrorText>{error}</ErrorText>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
            <Button size="sm" title="Cancel" variant="outline" onPress={() => router.back()} disabled={save.isPending} />
            <Button
              size="sm"
              icon="checkmark"
              title={editing ? 'Save Company Changes' : 'Create Company & Modules'}
              onPress={submit}
              loading={save.isPending}
              disabled={!t(v.name) || !t(v.code)}
            />
          </View>
        </View>
      </Page>
    </View>
  );
}
