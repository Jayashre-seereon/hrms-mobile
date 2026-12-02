import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import {
  createMasterItem,
  getMasterItem,
  listMaster,
  loadNameOptions,
  loadOptions,
  patchMasterItem,
  updateMasterItem,
} from '@/api/admin/masters';
import { Required } from '@/features/companies/form-parts';
import { formTexts, formValues, getMaster, payloadOf, pluralOf, rowId } from '@/features/masters/registry';
import { MasterScreenGate, useMasterActions } from '@/features/masters-web/access';
import { errorMessage } from '@/lib/api';
import { Button, Card, ErrorText, Field, Loading, Muted } from '@/ui/components';
import { DateField, Header, Page, Select } from '@/ui/kit';
import { useColors } from '@/ui/theme';
const staticOptions = (f) => (f.options ?? []).map((o) => (typeof o === 'string' ? { label: o, value: o } : o));
async function optionsOf(src) {
  if (src.names) return loadNameOptions(src.endpoint);
  if (!src.allPages) return loadOptions(src.endpoint, src.labelKey, src.valueKey);
  const rows = await listMaster(src.endpoint, { page: 1, page_size: 100 }, [], true);
  return rows
    .map((r) => ({ label: String(r[src.labelKey] ?? ''), value: String(r[src.valueKey ?? 'id'] ?? '') }))
    .filter((o) => o.label && o.value);
}
/** A field's helper line below it. */
function Hint({ children }) {
  return children ? <Muted style={{ fontSize: 12 }}>{children}</Muted> : null;
}
function SelectField({ f, value, onChange, error }) {
  const src = f.optionsFrom;
  const q = useQuery({
    queryKey: ['admin', 'master-options', src?.endpoint, src?.labelKey, src?.valueKey, src?.names],
    queryFn: () => optionsOf(src),
    enabled: !!src,
  });
  // A field's own list is used until (or unless) the server answers with one.
  const loaded = src && (q.data?.length || !f.options) ? (q.data ?? []) : staticOptions(f);
  const options = f.emptyLabel ? [{ label: f.emptyLabel, value: '' }, ...loaded] : loaded;
  // Keep a saved value visible even when it is not in the loaded list (web does the same).
  const withCurrent =
    value && !options.some((o) => o.value === value) ? [{ label: value, value }, ...options] : options;
  const failed = q.error && !f.options ? errorMessage(q.error, 'Could not load options.') : undefined;
  return (
    <View style={{ gap: 4 }}>
      <Select
        label={f.required ? <Required>{f.label}</Required> : f.label}
        value={value}
        options={withCurrent}
        onChange={onChange}
        placeholder={q.isLoading ? 'Loading…' : (f.placeholder ?? `Select ${f.label.toLowerCase()}`)}
        error={error ?? failed}
      />
      <Hint>{src && q.isSuccess && !loaded.length ? (f.hintIfEmpty ?? f.hint) : f.hint}</Hint>
    </View>
  );
}
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Changed body keys between the original and the edited payload. */
function changedKeys(m, before, after) {
  return Object.keys(after).filter((k) => !(m.patchSkip ?? []).includes(k) && !same(before[k], after[k]));
}
/** Create / edit form for any master in the registry: /admin/masters/form?key=…[&id=…] */
export default function MasterFormScreen() {
  const c = useColors();
  const router = useRouter();
  const qc = useQueryClient();
  const { key, id } = useLocalSearchParams();
  const m = getMaster(String(key));
  const editing = !!id;
  const actions = useMasterActions(m);
  const allowedToSave = editing ? actions.edit : actions.create;
  const item = useQuery({
    queryKey: ['admin', 'master-item', key, id],
    queryFn: () => getMasterItem(m.endpoint, String(id)),
    enabled: !!m && editing && allowedToSave,
    // Never from the copy of an earlier visit: saving it would undo the last change.
    refetchOnMount: 'always',
  });
  const [values, setValues] = useState(m && !editing ? formValues(m) : null);
  const original = useRef(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  useEffect(() => {
    if (m && editing && item.data && item.isFetchedAfterMount && !values) {
      const v = formValues(m, item.data);
      original.current = v;
      setValues(v);
    }
  }, [m, editing, item.data, item.isFetchedAfterMount, values]);
  const save = useMutation({
    mutationFn: async (vals) => {
      let body = payloadOf(m, vals);
      if (!editing) {
        if (m.beforeSave) body = await m.beforeSave(body);
        return createMasterItem(m.endpoint, body);
      }
      const method = m.updateMethod ?? 'put';
      if (method === 'put') {
        if (m.beforeSave) body = await m.beforeSave(body);
        return updateMasterItem(m.endpoint, String(id), body);
      }
      const before = original.current ? payloadOf(m, original.current) : {};
      const changed = changedKeys(m, before, body);
      if (method === 'patch-changed') {
        if (!changed.length) return null; // nothing changed: no request (web)
        const patch = Object.fromEntries(changed.map((k) => [k, body[k]]));
        // Leave types: leave_balance always follows annual_days.
        if ('annual_days' in patch && 'leave_balance' in body) patch.leave_balance = body.leave_balance;
        return patchMasterItem(m.endpoint, String(id), patch);
      }
      // patch-single-else-put
      if (changed.length === 1) return patchMasterItem(m.endpoint, String(id), { [changed[0]]: body[changed[0]] });
      if (m.beforeSave) body = await m.beforeSave(body);
      return updateMasterItem(m.endpoint, String(id), body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'master', key] });
      qc.invalidateQueries({ queryKey: ['admin', 'master-item', key] });
      router.back();
    },
    onError: (err) => setFormError(errorMessage(err, `Unable to save the ${m?.singular.toLowerCase() ?? 'item'}.`)),
  });
  if (!m) return <Muted>Unknown master.</Muted>;
  const set = (k, v) => setValues((prev) => ({ ...(prev ?? {}), [k]: v }));
  const submit = () => {
    if (!values) return;
    const errs = {};
    const loaded = qc.getQueryData(['admin', 'master', key]) ?? [];
    m.fields.forEach((f) => {
      if (f.showIf && !f.showIf(values)) return;
      const v = values[f.key];
      if (f.required && !String(v ?? '').trim()) {
        errs[f.key] = `${f.label} is required.`;
        return;
      }
      if (f.type === 'number' && String(v ?? '').trim() && !(Number(v) >= 0)) {
        errs[f.key] = `${f.label} must be a number, 0 or more.`;
        return;
      }
      const custom = f.validate?.(v, values);
      if (custom) {
        errs[f.key] = custom;
        return;
      }
      if (f.unique && String(v ?? '').trim()) {
        const wanted = String(v).trim().toLowerCase();
        const clash = loaded.some(
          (r) =>
            rowId(m, r) !== String(id ?? '') &&
            String(r?.[f.key] ?? '')
              .trim()
              .toLowerCase() === wanted,
        );
        const name = String(v).trim();
        if (clash) errs[f.key] = f.uniqueError?.(name) ?? `"${name}" already exists in ${pluralOf(m)}.`;
      }
    });
    const others = loaded.filter((r) => rowId(m, r) !== String(id ?? ''));
    Object.assign(errs, { ...m.validate?.(values, { others }), ...errs });
    setErrors(errs);
    setFormError('');
    if (Object.keys(errs).length) return;
    save.mutate(values);
  };
  const { title, save: saveLabel } = formTexts(m, editing);
  const hint = m.formHint?.(editing);
  // Web: the Add button needs Create and the Edit buttons need Edit on the master's screen.
  if (!allowedToSave) {
    return (
      <MasterScreenGate screen={m.screen} title={title}>
        <Page>
          <Header title={title} />
          <Card>
            <Muted>
              Your role does not have permission to {editing ? 'edit' : 'add'} {pluralOf(m)}.
            </Muted>
          </Card>
        </Page>
      </MasterScreenGate>
    );
  }
  if (editing && (item.isLoading || (!values && !item.error))) {
    return (
      <Page>
        <Header title={title} />
        <Loading />
      </Page>
    );
  }
  if (editing && item.error) {
    return (
      <Page>
        <Header title={title} />
        <ErrorText>{errorMessage(item.error, 'Could not load the item.')}</ErrorText>
      </Page>
    );
  }
  return (
    <Page>
      <Header title={title} />
      <Card style={{ gap: 16 }}>
        {hint ? <Muted>{hint}</Muted> : null}
        {m.fields
          .filter((f) => !f.showIf || f.showIf(values ?? {}))
          .map((f) => {
            const v = values?.[f.key];
            const label = f.required ? <Required>{f.label}</Required> : f.label;
            if (f.type === 'select')
              return (
                <SelectField
                  key={f.id ?? f.key}
                  f={f}
                  value={String(v ?? '')}
                  onChange={(x) => set(f.key, x)}
                  error={errors[f.key]}
                />
              );
            if (f.type === 'boolean')
              return (
                <View
                  key={f.key}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: c.text, fontWeight: '600', fontSize: 14 }}>{f.label}</Text>
                    <Hint>{f.hint}</Hint>
                  </View>
                  <Switch value={Boolean(v)} onValueChange={(x) => set(f.key, x)} accessibilityLabel={f.label} />
                </View>
              );
            if (f.type === 'date' || f.type === 'time')
              return (
                <DateField
                  key={f.key}
                  label={label}
                  mode={f.type}
                  value={v || ''}
                  onChange={(x) => set(f.key, x)}
                  error={errors[f.key]}
                />
              );
            // A code the server generates: while adding, it is previewed from the name (web).
            const value = f.preview && !editing ? f.preview(values ?? {}) : v;
            const edit = (x) => {
              const typed = f.uppercase ? x.toUpperCase() : x;
              set(f.key, f.clean ? f.clean(typed) : typed);
            };
            const field = (
              <Field
                key={f.key}
                label={label}
                accessibilityLabel={f.label}
                value={String(value ?? '')}
                onChangeText={edit}
                placeholder={f.placeholder}
                maxLength={f.maxLength}
                editable={!f.disabled}
                keyboardType={f.type === 'number' ? 'decimal-pad' : 'default'}
                multiline={f.type === 'textarea'}
                autoCapitalize={f.uppercase ? 'characters' : 'sentences'}
                error={errors[f.key]}
              />
            );
            if (!f.hint) return field;
            return (
              <View key={f.key} style={{ gap: 4 }}>
                {field}
                <Hint>{f.hint}</Hint>
              </View>
            );
          })}
        <ErrorText>{formError}</ErrorText>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
          <Button size="sm" title="Cancel" variant="outline" onPress={() => router.back()} disabled={save.isPending} />
          <Button
            size="sm"
            icon="checkmark"
            title={saveLabel}
            onPress={submit}
            loading={save.isPending}
          />
        </View>
      </Card>
    </Page>
  );
}
