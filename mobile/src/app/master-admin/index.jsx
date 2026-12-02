import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { CATALOG, deleteCatalogItem, listCatalog } from '@/api/master-admin';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/store/session';
import { Field, Muted } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, QueryList, Segments } from '@/ui/kit';
import { useColors } from '@/ui/theme';
/** Modules and submodules (web MasterAdminDashboard). */
export default function MasterAdminScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const signOut = useSession((s) => s.signOut);
  const [kind, setKind] = useState('modules');
  const [search, setSearch] = useState('');
  const modules = useQuery({ queryKey: ['catalog', 'modules'], queryFn: () => listCatalog('modules') });
  const subs = useQuery({ queryKey: ['catalog', 'submodules'], queryFn: () => listCatalog('submodules') });
  const remove = useMutation({
    mutationFn: ({ type, id }) => deleteCatalogItem(type, id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['catalog'] }),
    onError: (err) => Alert.alert('Delete', errorMessage(err, 'Unable to delete.')),
  });
  const q = kind === 'modules' ? modules : subs;
  const moduleName = (id) => (modules.data ?? []).find((m) => String(m.id) === String(id))?.name;
  const term = search.trim().toLowerCase();
  const matches = (x) => `${x.name} ${x.code ?? ''} ${x.path ?? ''}`.toLowerCase().includes(term);
  const list = { ...q, data: (q.data ?? []).filter((x) => !term || matches(x)) };
  const confirmDelete = (x) => {
    const children = (subs.data ?? []).filter((s) => String(s.module_id) === String(x.id)).length;
    const what = kind === 'modules' && children ? `"${x.name}" and its ${children} submodule(s)` : `"${x.name}"`;
    Alert.alert(`Delete ${CATALOG[kind].singular.toLowerCase()}`, `Delete ${what}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate({ type: kind, id: x.id }) },
    ]);
  };
  return (
    <View style={{ flex: 1 }}>
      <Header
        title="Master Admin"
        right={() => (
          <Pressable onPress={signOut} hitSlop={8}>
            <Text style={{ color: c.danger, fontWeight: '600' }}>Sign out</Text>
          </Pressable>
        )}
      />
      <QueryList
        query={list}
        empty={`No ${kind} yet.`}
        header={
          <View style={{ gap: 12 }}>
            <Muted>
              {modules.data?.length ?? 0} modules · {subs.data?.length ?? 0} submodules
            </Muted>
            <Segments
              value={kind}
              onChange={setKind}
              options={[
                { value: 'modules', label: 'Modules' },
                { value: 'submodules', label: 'Submodules' },
              ]}
            />
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Name, code or path" />
          </View>
        }
        renderItem={(x) => (
          <ItemCard
            title={x.name}
            badge={<Badge label={x.is_active === false ? 'Inactive' : 'Active'} />}
            lines={[
              kind === 'submodules' ? moduleName(x.module_id) : null,
              [x.code, x.path].filter(Boolean).join(' · '),
              x.description,
            ]}
            onPress={() => router.push(`/master-admin/form?kind=${kind}&id=${encodeURIComponent(x.id)}`)}>
            <Pressable hitSlop={8} style={{ alignSelf: 'flex-end' }} onPress={() => confirmDelete(x)}>
              <Text style={{ color: c.danger, fontWeight: '600' }}>Delete</Text>
            </Pressable>
          </ItemCard>
        )}
      />
      <Fab onPress={() => router.push(`/master-admin/form?kind=${kind}`)} />
    </View>
  );
}
