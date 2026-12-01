import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  getCompanyModules,
  listCompanies,
  moduleLabel,
  optionalOf,
  updateCompanyModules,
} from '@/api/admin/companies';
import { ModuleChooser } from '@/features/companies/ModuleChooser';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { Header, ItemCard, Page, QueryList } from '@/ui/kit';
/** GET / PUT /companies/{id}/modules for one company. Saving replaces the optional set (web CompanyModules). */
function ModulesEditor({ id, name }) {
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'company-modules', id], queryFn: () => getCompanyModules(id) });
  const [value, setValue] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (q.data && value === null) setValue(q.data.optional);
  }, [q.data, value]);
  const save = useMutation({
    mutationFn: () => updateCompanyModules(id, value),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'companies'] });
      qc.invalidateQueries({ queryKey: ['admin', 'company-modules'] });
      Alert.alert('Modules', `Modules updated for ${name || 'the company'}`);
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Could not update the modules.')),
  });
  const title = name ? `Modules — ${name}` : 'Company modules';
  if (q.isLoading || (q.data && value === null)) {
    return (
      <Page>
        <Header title={title} />
        <Loading />
      </Page>
    );
  }
  if (q.error) {
    return (
      <Page>
        <Header title={title} />
        <ErrorText>{errorMessage(q.error, "Could not load this company's modules.")}</ErrorText>
      </Page>
    );
  }
  const submit = () => {
    const removed = q.data.optional.filter((k) => !value.includes(k));
    if (!removed.length) return save.mutate();
    Alert.alert(
      'Turn off modules',
      `Turn off ${removed.map(moduleLabel).join(', ')} for ${name || 'this company'}? Its users lose access immediately; the data is kept.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Turn off', style: 'destructive', onPress: () => save.mutate() },
      ],
    );
  };
  return (
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title={title} />
      <Card>
        <ModuleChooser core={q.data.core} optional={q.data.available} value={value} onChange={setValue} />
      </Card>
      <ErrorText>{error}</ErrorText>
      <Button title="Save modules" onPress={submit} loading={save.isPending} />
    </Page>
  );
}
/** Company list with their optional modules (web /org/company-modules). */
function CompanyModulesList() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['admin', 'companies'], queryFn: listCompanies });
  return (
    <View style={{ flex: 1 }}>
      <Header title="Company modules" />
      <QueryList
        query={q}
        empty="No companies yet. Create one under Companies."
        header={<Muted>Core modules are on for every company. Choose the optional ones each company can use.</Muted>}
        renderItem={(co) => {
          const optional = optionalOf(co.optional_modules ?? co.enabled_modules ?? co.modules);
          return (
            <ItemCard
              title={co.name || '—'}
              lines={[optional.length ? optional.map(moduleLabel).join(', ') : 'Core modules only', 'Tap to edit modules']}
              onPress={() =>
                router.push(
                  `/admin/companies/modules?id=${encodeURIComponent(co.id)}&name=${encodeURIComponent(co.name ?? '')}`,
                )
              }
            />
          );
        }}
      />
    </View>
  );
}
export default function CompanyModulesScreen() {
  const { id, name } = useLocalSearchParams();
  const { isSuperAdmin } = useAccess();
  if (!isSuperAdmin) {
    return (
      <View style={{ flex: 1, padding: 16 }}>
        <Header title="Company modules" />
        <Muted>Only a Super Admin can change company modules.</Muted>
      </View>
    );
  }
  return id ? <ModulesEditor id={String(id)} name={name ? String(name) : ''} /> : <CompanyModulesList />;
}
