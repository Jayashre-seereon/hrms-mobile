import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Switch, Text, View } from 'react-native';
import { CATALOG, getCatalogItem, listCatalog, saveCatalogItem } from '@/api/master-admin';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const EMPTY = { module_id: '', name: '', code: '', icon: '', path: '', description: '', display_order: 0, is_active: true };
const isImage = (icon) => /^(https?:|data:image\/)/.test(icon);
/** Create / edit a module or submodule: /master-admin/form?kind=modules|submodules[&id=…] */
export default function CatalogFormScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { kind: rawKind, id } = useLocalSearchParams();
  const kind = rawKind === 'submodules' ? 'submodules' : 'modules';
  const isSub = kind === 'submodules';
  const item = useQuery({
    queryKey: ['catalog', kind, id],
    queryFn: () => getCatalogItem(kind, String(id)),
    enabled: !!id,
  });
  const modules = useQuery({ queryKey: ['catalog', 'modules'], queryFn: () => listCatalog('modules'), enabled: isSub });
  const [edits, setEdits] = useState({});
  const [error, setError] = useState('');
  const saved = Object.fromEntries(Object.entries(item.data ?? {}).filter(([, x]) => x != null));
  const v = { ...EMPTY, ...saved, ...edits };
  const set = (k) => (x) => setEdits((e) => ({ ...e, [k]: x }));
  const save = useMutation({
    mutationFn: () => {
      const generated = v.name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      return saveCatalogItem(kind, id ? String(id) : null, {
        name: v.name.trim(),
        code: v.code.trim() || generated,
        icon: v.icon,
        path: v.path.trim(),
        description: v.description.trim(),
        display_order: Number(v.display_order) || 0,
        is_active: Boolean(v.is_active),
        ...(isSub ? { module_id: v.module_id } : {}),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['catalog'] });
      router.back();
    },
    onError: (err) => setError(errorMessage(err, 'Unable to save.')),
  });
  const submit = () => {
    if (isSub && !v.module_id) return setError('Module is required.');
    if (!v.name.trim() || !v.path.trim()) return setError('Name and path are required.');
    setError('');
    save.mutate();
  };
  const pickIcon = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.5 });
    const a = res.canceled ? null : res.assets?.[0];
    if (!a?.base64) return;
    if (a.base64.length > 400000) return setError('Choose a smaller icon (about 300 KB or less).');
    set('icon')(`data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`);
  };
  const title = `${id ? 'Edit' : 'New'} ${CATALOG[kind].singular.toLowerCase()}`;
  if (id && !item.data)
    return (
      <Page>
        <Header title={title} />
        {item.error ? <ErrorText>{errorMessage(item.error, 'Unable to load the details.')}</ErrorText> : <Loading />}
      </Page>
    );
  const uploaded = v.icon.startsWith('data:');
  return (
    <Page>
      <Header title={title} />
      <Card style={{ gap: 16 }}>
        {isSub && !id ? (
          <Select
            label="Module *"
            value={v.module_id}
            onChange={set('module_id')}
            options={(modules.data ?? []).map((m) => ({ label: m.name, value: String(m.id) }))}
          />
        ) : null}
        {isSub && id ? <Muted>A submodule cannot be moved to another module.</Muted> : null}
        <Field label="Name *" value={v.name} onChangeText={set('name')} />
        <Field label="Code" value={v.code} onChangeText={set('code')} placeholder="Generated from the name when empty" />
        <Field label="Path *" value={v.path} onChangeText={set('path')} autoCapitalize="none" placeholder="/path" />
        <Field label="Description" value={v.description} onChangeText={set('description')} multiline />
        <Field
          label="Display order"
          value={String(v.display_order)}
          onChangeText={set('display_order')}
          keyboardType="number-pad"
        />
        {uploaded ? null : (
          <Field label="Icon (name or URL)" value={v.icon} onChangeText={set('icon')} autoCapitalize="none" />
        )}
        {isImage(v.icon) ? (
          <Image source={{ uri: v.icon }} style={{ width: 48, height: 48 }} resizeMode="contain" />
        ) : null}
        <Button title="Upload icon" variant="outline" onPress={pickIcon} />
        {uploaded ? <Button title="Remove icon" variant="outline" onPress={() => set('icon')('')} /> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: c.text, fontWeight: '600' }}>Active</Text>
          <Switch value={Boolean(v.is_active)} onValueChange={set('is_active')} />
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title={id ? 'Save changes' : 'Create'} onPress={submit} loading={save.isPending} />
      </Card>
    </Page>
  );
}
