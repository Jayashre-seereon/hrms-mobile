import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  getPolicy,
  listPolicyCategories,
  POLICY_EXTENSIONS,
  POLICY_MAX_MB,
  savePolicy,
} from '@/api/admin/masters-more';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
const EMPTY = { name: '', category: '', effectiveDate: '', description: '', file: '' };
/** Upload / edit a policy or circular. */
export default function PolicyFormScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams();
  const item = useQuery({
    queryKey: ['admin', 'masters', 'policies', id],
    queryFn: () => getPolicy(String(id)),
    enabled: !!id,
  });
  const categories = useQuery({ queryKey: ['admin', 'policy-categories'], queryFn: listPolicyCategories });
  const [edits, setEdits] = useState({});
  const [asset, setAsset] = useState(null);
  const [error, setError] = useState('');
  const v = { ...EMPTY, ...(item.data ?? {}), ...edits };
  const set = (k) => (x) => setEdits((e) => ({ ...e, [k]: x }));
  const names = categories.data ?? [];
  const options = (v.category && !names.includes(v.category) ? [v.category, ...names] : names).map((n) => ({
    label: n,
    value: n,
  }));
  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    const a = res.canceled ? null : res.assets?.[0];
    if (!a) return;
    const ext = a.name.split('.').pop()?.toLowerCase();
    if (!POLICY_EXTENSIONS.includes(ext)) return setError(`Allowed files: ${POLICY_EXTENSIONS.join(', ')}.`);
    if (a.size > POLICY_MAX_MB * 1024 * 1024) return setError(`The file must be ${POLICY_MAX_MB} MB or smaller.`);
    setError('');
    setAsset(a);
  };
  const save = useMutation({
    mutationFn: () => savePolicy(id ? String(id) : null, { ...v, asset }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'masters', 'policies'] });
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Unable to save the document.')),
  });
  const submit = () => {
    if (!v.name.trim()) return setError('Document name is required.');
    if (!v.category) return setError('Category is required.');
    setError('');
    save.mutate();
  };
  const title = id ? 'Edit document' : 'Upload document';
  if (id && !item.data)
    return (
      <Page>
        <Header title={title} />
        {item.error ? (
          <ErrorText>{errorMessage(item.error, 'Could not load the document.')}</ErrorText>
        ) : (
          <Loading />
        )}
      </Page>
    );
  return (
    <Page>
      <Header title={title} />
      <Card style={{ gap: 16 }}>
        <Field label="Document name *" value={v.name} onChangeText={set('name')} maxLength={200} />
        <Select
          label="Category *"
          value={v.category}
          options={options}
          onChange={set('category')}
          error={categories.error ? errorMessage(categories.error, 'Could not load categories.') : undefined}
        />
        <DateField label="Effective date" value={v.effectiveDate} onChange={set('effectiveDate')} />
        <Field
          label="Description"
          value={v.description}
          onChangeText={set('description')}
          multiline
          maxLength={2000}
        />
        <View style={{ gap: 6 }}>
          <Button title={asset || v.file ? 'Replace file' : 'Choose file (optional)'} variant="outline" onPress={pick} />
          <Muted>{asset?.name || v.file || `${POLICY_EXTENSIONS.join(', ')} up to ${POLICY_MAX_MB} MB`}</Muted>
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title={id ? 'Save changes' : 'Upload'} onPress={submit} loading={save.isPending} />
      </Card>
    </Page>
  );
}
