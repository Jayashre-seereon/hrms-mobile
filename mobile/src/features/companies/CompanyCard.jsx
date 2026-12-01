import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { moduleLabel, optionalOf } from '@/api/admin/companies';
import { resolveApiUrl } from '@/api/documents';
import { Card, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export const companyStatus = (co) =>
  co.is_active === false || String(co.status ?? 'ACTIVE').toUpperCase() !== 'ACTIVE' ? 'Inactive' : 'Active';

const STATUTORY = [
  ['GST', 'gst_no'],
  ['PAN', 'pan_no'],
  ['CIN', 'cin_no'],
  ['PF', 'pf_code'],
  ['LIN', 'lin_no'],
];

/** The modules a company has switched on (the web shows `enabled_modules`). */
function modulesOf(co) {
  const list = co.enabled_modules ?? co.modules;
  if (Array.isArray(list)) return list.map((m) => (typeof m === 'string' ? m : (m?.key ?? m?.module_key)));
  if (typeof list === 'string') return list.split(',').map((m) => m.trim()).filter(Boolean);
  return optionalOf(co.optional_modules);
}

function Link({ icon, label, onPress, color }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
      accessibilityRole="button">
      <Ionicons name={icon} size={15} color={color ?? c.primary} />
      <Text style={{ color: color ?? c.primary, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

function Logo({ url }) {
  const c = useColors();
  const [failed, setFailed] = useState(false);
  const uri = resolveApiUrl(url);
  return (
    <View
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.mutedBg,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
      {uri && !failed ? (
        <Image source={{ uri }} onError={() => setFailed(true)} resizeMode="contain" style={{ width: 40, height: 40 }} />
      ) : (
        <Ionicons name="business-outline" size={20} color={c.muted} />
      )}
    </View>
  );
}

function BranchRow({ branch, onAdmin, onReset, onEdit, onDelete }) {
  const c = useColors();
  return (
    <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 10, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <Text style={{ color: c.text, fontWeight: '700', flexShrink: 1 }}>{branch.name}</Text>
        {branch.code ? <Muted style={{ fontSize: 11 }}>({branch.code})</Muted> : null}
        {branch.isHq ? <Badge label="HQ" tone="primary" /> : null}
        <Badge label={branch.status} />
      </View>
      <Muted style={{ fontSize: 12 }}>
        {[[branch.city, branch.state].filter(Boolean).join(', '), branch.head ? `Head: ${branch.head}` : null]
          .filter(Boolean)
          .join(' · ') || '—'}
      </Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        <Link icon="shield-checkmark-outline" label="Branch admin" onPress={() => onAdmin(branch)} />
        <Link icon="key-outline" label="Reset password" onPress={() => onReset(branch)} />
        <Link icon="create-outline" label="Edit" onPress={() => onEdit(branch)} />
        <Link icon="trash-outline" label="Delete" color={c.danger} onPress={() => onDelete(branch)} />
      </View>
    </View>
  );
}

/** One company with its details, modules and operating branches (web TenantStructure company card). */
export function CompanyCard({ company: co, branches, branchesLoading, actions }) {
  const c = useColors();
  const router = useRouter();
  const modules = modulesOf(co);
  const enc = encodeURIComponent(String(co.id));
  const editCompany = () => router.push(`/admin/companies/form?id=${enc}`);
  // Web: "Configure" opens the company dialog on its Modules tab.
  const configure = () => router.push(`/admin/companies/form?id=${enc}&tab=modules`);
  const numbers = STATUTORY.filter(([, key]) => co[key]);
  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Logo url={co.logo_url} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: c.text, fontWeight: '800', fontSize: 16 }}>{co.name || '—'}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {co.code ? <Badge label={co.code} tone="muted" /> : null}
            <Badge label={companyStatus(co)} />
          </View>
          <Muted style={{ fontSize: 12 }}>
            {[co.legal_name && co.legal_name !== co.name ? co.legal_name : null, co.industry || 'General Industry', co.city]
              .filter(Boolean)
              .join(' · ')}
          </Muted>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 18 }}>
        <Link icon="create-outline" label="Edit" onPress={editCompany} />
        <Link icon="trash-outline" label="Delete" color={c.danger} onPress={() => actions.deleteCompany(co)} />
      </View>
      {numbers.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {numbers.map(([label, key]) => (
            <View key={key} style={{ backgroundColor: c.mutedBg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: c.muted, fontSize: 11 }}>
                {label}: <Text style={{ color: c.text, fontWeight: '700' }}>{co[key]}</Text>
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ backgroundColor: c.mutedBg, borderRadius: 10, padding: 10, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Muted style={{ fontSize: 12, fontWeight: '600' }}>Activated Modules ({modules.length})</Muted>
          <Pressable onPress={configure} hitSlop={8}>
            <Text style={{ color: c.primary, fontWeight: '700', fontSize: 12.5 }}>Configure</Text>
          </Pressable>
        </View>
        {modules.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {modules.map((m) => (
              <Badge key={m} label={moduleLabel(m).split(' ')[0]} tone="primary" />
            ))}
          </View>
        ) : (
          <Muted style={{ fontSize: 12 }}>No modules activated. Tap Configure to enable HRMS modules.</Muted>
        )}
      </View>
      <Link icon="key-outline" label="Reset company admin password" onPress={() => actions.resetCompany(co)} />
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: c.text, fontWeight: '700', fontSize: 13 }}>
            Operating Branches ({branches.length})
          </Text>
          <Link
            icon="add"
            label="Add Branch"
            onPress={() => router.push(`/admin/masters/branches/form?companyId=${enc}`)}
          />
        </View>
        {branchesLoading ? <Muted style={{ fontSize: 12 }}>Loading branches…</Muted> : null}
        {!branchesLoading && !branches.length ? <Muted style={{ fontSize: 12 }}>No branches yet.</Muted> : null}
        {branches.map((b) => (
          <BranchRow
            key={b.id}
            branch={b}
            onAdmin={actions.branchAdmin}
            onReset={actions.resetBranch}
            onEdit={(x) => router.push(`/admin/masters/branches/form?id=${encodeURIComponent(x.id)}`)}
            onDelete={actions.deleteBranch}
          />
        ))}
      </View>
    </Card>
  );
}
