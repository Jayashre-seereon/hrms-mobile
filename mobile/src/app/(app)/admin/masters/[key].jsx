import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import { deleteMasterItem, listMaster, patchMasterItem, patchMasterSub } from '@/api/admin/masters';
import { masterExport } from '@/features/masters/exports';
import { MasterView } from '@/features/masters/MasterView';
import { getMaster, masterModules, masterRows, pluralOf, rowId } from '@/features/masters/registry';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Muted } from '@/ui/components';
import { ExportBar } from '@/ui/ExportBar';
import { Badge, Fab, Header, ItemCard, QueryList } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
/** Generic master list (web master pages): totals, search, import / export, and View / Edit / Delete on each row. */
export default function MasterListScreen() {
  const router = useRouter();
  const qc = useQueryClient();
  const { key } = useLocalSearchParams();
  const m = getMaster(String(key));
  const { can, hasModule } = useAccess();
  const [search, setSearch] = useState('');
  const [viewed, setViewed] = useState(null);
  // Listed in the menu like the web even when its module is off; the backend would answer "Module not enabled".
  const mods = m ? masterModules(m) : null;
  const moduleOff = !!mods && !hasModule(...mods);
  const q = useQuery({
    queryKey: ['admin', 'master', key],
    queryFn: () => listMaster(m.endpoint, m.listParams, m.listKeys, m.allPages),
    enabled: !!m && !m.href && !moduleOff,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin', 'master', key] });
  const deactivate = useMutation({
    mutationFn: (id) => patchMasterItem(m.endpoint, id, m.deleteFallback.body),
    onSuccess: refresh,
    onError: (err) => Alert.alert(m?.deleteFallback?.label ?? 'Update', errorMessage(err, 'Could not update.')),
  });
  const remove = useMutation({
    mutationFn: (row) => deleteMasterItem(m.endpoint, rowId(m, row)),
    onSuccess: (_d, row) => {
      qc.removeQueries({ queryKey: ['admin', 'master-item', key, rowId(m, row)] });
      refresh();
    },
    onError: (err, row) => {
      const message = errorMessage(err, 'Could not delete.');
      const fb = m?.deleteFallback;
      if (fb && fb.match.test(message)) {
        Alert.alert(fb.label, fb.message, [
          { text: 'Cancel', style: 'cancel' },
          { text: fb.label, onPress: () => deactivate.mutate(rowId(m, row)) },
        ]);
      } else {
        Alert.alert('Delete', message);
      }
    },
  });
  const toggle = useMutation({
    mutationFn: ({ row, active }) =>
      patchMasterSub(m.endpoint, rowId(m, row), m.statusToggle.suffix, { [m.statusToggle.field]: active }),
    onSuccess: refresh,
    onError: (err) => Alert.alert('Status', errorMessage(err, 'Unable to update the status.')),
  });
  if (m?.href) return <Redirect href={m.href} />;
  if (!m) {
    return (
      <View style={{ padding: 16 }}>
        <Header title="Masters" />
        <Muted>Unknown master.</Muted>
      </View>
    );
  }
  if (moduleOff) {
    const name = mods.map((k) => k.charAt(0).toUpperCase() + k.slice(1)).join(' or ');
    return (
      <View style={{ padding: 16, gap: 12 }}>
        <Header title={m.title} />
        <CompanyScopeNotice />
        <Muted>
          The {name} module is not enabled for this company. A Super Admin can turn it on in Company Modules.
        </Muted>
      </View>
    );
  }
  const canEdit = !m.readOnly && can(`${m.module}.edit`);
  const canDelete = !m.readOnly && m.canDelete && can(`${m.module}.delete`);
  const term = search.trim().toLowerCase();
  const rows = masterRows(m, q.data ?? []);
  const plural = pluralOf(m);
  const filtered = {
    ...q,
    data: rows.filter(
      (r) =>
        !term ||
        JSON.stringify([m.titleOf(r), ...(m.subtitleOf?.(r) ?? [])])
          .toLowerCase()
          .includes(term),
    ),
  };
  const exporter = masterExport(m);
  const confirmDelete = (row) =>
    Alert.alert(
      `Delete ${m.singular.toLowerCase()}?`,
      `Are you sure you want to delete "${m.titleOf(row)}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(row) },
      ],
    );
  const openForm = (row) =>
    router.push(
      row
        ? `/admin/masters/form?key=${m.key}&id=${encodeURIComponent(rowId(m, row))}`
        : `/admin/masters/form?key=${m.key}`,
    );
  const importable = m.canImport && canEdit;
  return (
    <View style={{ flex: 1 }}>
      <Header title={m.title} />
      <QueryList
        fab={canEdit}
        query={filtered}
        keyOf={(row, i) => rowId(m, row) || String(i)}
        empty={
          term
            ? `No matching ${plural} found.`
            : `No ${plural} found.${canEdit ? ' Tap + to create one.' : ''}`
        }
        header={
          <View style={{ marginBottom: 4, gap: 10 }}>
            <CompanyScopeNotice />
            <ListToolbar
              icon={m.icon}
              label={`Total ${plural}`}
              note={m.desc}
              total={q.isSuccess ? rows.length : undefined}
              shown={filtered.data.length}
              search={search}
              onSearch={setSearch}
              placeholder={m.search ?? `Search ${plural}`}>
              {importable || exporter ? (
                <>
                  {importable ? (
                    <Button
                      size="sm"
                      icon="cloud-upload-outline"
                      title="Import Excel"
                      variant="outline"
                      onPress={() => router.push(`/admin/masters/import?key=${m.key}`)}
                    />
                  ) : null}
                  {exporter ? (
                    <ExportBar
                      compact
                      formats={exporter.formats}
                      disabled={!filtered.data.length}
                      getData={() => exporter.build(filtered.data)}
                    />
                  ) : null}
                </>
              ) : null}
            </ListToolbar>
            {m.listNote && rows.length ? <Muted>{m.listNote(rows)}</Muted> : null}
          </View>
        }
        renderItem={(row) => (
          <ItemCard
            title={m.titleOf(row) || '—'}
            badge={<Badge label={m.statusOf?.(row) ?? m.badgeOf?.(row)} />}
            lines={m.subtitleOf?.(row) ?? []}
            onPress={() => setViewed(row)}>
            <RowActions
              name={m.titleOf(row)}
              onView={() => setViewed(row)}
              onEdit={canEdit ? () => openForm(row) : undefined}
              onDelete={canDelete ? () => confirmDelete(row) : undefined}
              deleting={remove.isPending && remove.variables === row}
              left={
                m.statusToggle && canEdit ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Switch
                      value={m.statusToggle.isActive(row)}
                      onValueChange={(active) => toggle.mutate({ row, active })}
                      disabled={toggle.isPending}
                    />
                    <Muted>Active</Muted>
                  </View>
                ) : null
              }
            />
          </ItemCard>
        )}
      />
      {canEdit ? <Fab label={`Add ${m.singular}`} onPress={() => openForm()} /> : null}
      {viewed ? (
        <MasterView
          m={m}
          row={viewed}
          serial={m.serial ? filtered.data.findIndex((r) => rowId(m, r) === rowId(m, viewed)) + 1 : 0}
          onClose={() => setViewed(null)}
          onEdit={
            canEdit
              ? () => {
                  setViewed(null);
                  openForm(viewed);
                }
              : undefined
          }
        />
      ) : null}
    </View>
  );
}
