import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { AssetTypeForm } from '@/features/masters-web/AssetTypeForm';
import {
  deleteAssetType,
  listAssetCategories,
  listAssetTypes,
  setAssetTypeActive,
} from '@/features/masters-web/asset-types';
import { MasterScreenGate, masterScreen, useScreenGate } from '@/features/masters-web/access';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { Badge, Fab, Header, ItemCard, Page } from '@/ui/kit';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
import { useColors } from '@/ui/theme';
import { ASSET_KINDS, useAssets } from '@/web/features/assets/data/asset-data';
import { exportReportPdf } from '@/web/lib/export-utils';

const KEY = ['admin', 'masters', 'asset-master'];

const exportPdf = (rows) =>
  exportReportPdf({
    title: 'Asset Master',
    subtitle: 'Asset types with lifecycle rules',
    columns: [
      'Code',
      'Type',
      'Category',
      'Serial',
      'Life (yrs)',
      'Dep. %',
      'Custodian',
      'Checklist items',
      'Accessories',
      'Active',
    ],
    rows: rows.map((r) => [
      r.code,
      r.name,
      r.kind,
      r.requiresSerial ? 'Required' : 'Optional',
      r.usefulLifeYears,
      r.depreciationPct,
      r.custodianDept,
      r.checklist.length,
      r.accessories.join(', ') || '—',
      r.active ? 'Yes' : 'No',
    ]),
  });

function AssetMaster() {
  const c = useColors();
  const qc = useQueryClient();
  // Web AssetMasterTab in Master Data: PDF = Print, Add = Create, Edit and the Active switch = Edit, Delete.
  const gate = useScreenGate(masterScreen('asset-master'));
  const canCreate = gate.can('Create');
  const canEdit = gate.can('Edit');
  const canDelete = gate.can('Delete');
  const assets = useAssets();
  const q = useQuery({ queryKey: KEY, queryFn: listAssetTypes });
  // Falls back to the built-in list.
  const categories = useQuery({ queryKey: [...KEY, 'categories'], queryFn: listAssetCategories });
  const kinds = categories.data?.length ? categories.data : ASSET_KINDS;
  const [edit, setEdit] = useState(null); // 'new' | row
  const [viewId, setViewId] = useState(null);
  const [search, setSearch] = useState('');
  const rows = q.data ?? [];
  const term = search.trim().toLowerCase();
  const shown = rows.filter((r) => `${r.name} ${r.code} ${r.kind} ${r.custodianDept}`.toLowerCase().includes(term));
  const view = rows.find((r) => r.id === viewId);
  // Server count first (in_register); falls back to the local register.
  const countOf = (r) => r.inRegister ?? assets.filter((a) => a.type === r.name).length;
  const refresh = () => {
    qc.invalidateQueries({ queryKey: KEY });
    qc.invalidateQueries({ queryKey: ['admin', 'master', 'asset-types'] });
  };
  const toggle = useMutation({
    mutationFn: ({ id, active }) => setAssetTypeActive(id, active),
    onSuccess: refresh,
    onError: (e) => Alert.alert('Asset Master', errorMessage(e, 'Unable to update the status.')),
  });
  const remove = useMutation({
    mutationFn: (id) => deleteAssetType(id),
    onSuccess: () => {
      refresh();
      Alert.alert('Asset Master', 'Asset type removed');
    },
    onError: (e) => Alert.alert('Asset Master', errorMessage(e, 'Unable to delete the asset type.')),
  });
  const confirmDelete = (r) =>
    Alert.alert('Delete asset type?', `Are you sure you want to delete "${r.name}"? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(r.id) },
    ]);

  return (
    <View style={{ flex: 1 }}>
      <Page fab={canCreate} onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
        <Header title="Asset Master" />
        <ListToolbar
          icon="cube-outline"
          label="Total asset types"
          note="Used by Asset Lifecycle: the register's type list, serial rule, useful life for book value, the checklist verified at issue and again at return, and default accessories."
          total={q.isSuccess ? rows.length : undefined}
          shown={shown.length}
          search={search}
          onSearch={setSearch}
          placeholder="Search asset types">
          {gate.canPrint() ? (
            <Button
              size="sm"
              icon="download-outline"
              title="Export PDF"
              variant="outline"
              disabled={!rows.length}
              onPress={() => exportPdf(rows)}
            />
          ) : null}
        </ListToolbar>
        {q.isLoading ? <Loading /> : null}
        {q.error ? <ErrorText>{errorMessage(q.error, 'Unable to load asset types.')}</ErrorText> : null}
        {q.isSuccess && !shown.length ? (
          <Card>
            <Muted>{term ? 'No matching asset types found.' : 'No asset types found.'}</Muted>
          </Card>
        ) : null}
        {shown.map((r) => {
          const inUse = countOf(r) > 0;
          return (
            <ItemCard
              key={r.id}
              title={r.name || '—'}
              badge={<Badge label={r.kind} tone="muted" />}
              lines={[
                r.code,
                r.description,
                `Serial: ${r.requiresSerial ? 'Required' : 'Optional'} · Life / Dep.: ${r.usefulLifeYears} yrs · ${r.depreciationPct}%`,
                `Custodian: ${r.custodianDept || '—'}`,
                `Checklist: ${r.checklist.length} items · Accessories: ${r.accessories.join(', ') || '—'}`,
                `In register: ${countOf(r)}`,
              ]}
              onPress={() => setViewId(r.id)}>
              <RowActions
                name={r.name}
                onView={() => setViewId(r.id)}
                onEdit={canEdit ? () => setEdit(r) : undefined}
                onDelete={canDelete ? () => confirmDelete(r) : undefined}
                deleting={remove.isPending && remove.variables === r.id}
                deleteDisabled={inUse}
                left={
                  // Web: the switch stays visible, disabled without Edit.
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Switch
                      value={r.active}
                      disabled={toggle.isPending || !canEdit}
                      onValueChange={(active) => toggle.mutate({ id: r.id, active })}
                      accessibilityLabel={`Active ${r.name}`}
                    />
                    <Muted>Active</Muted>
                  </View>
                }
              />
              {canDelete && inUse ? (
                <Muted style={{ fontSize: 12 }}>Assets exist under this type — deactivate instead</Muted>
              ) : null}
            </ItemCard>
          );
        })}
        {view ? (
          <RecordSheet
            visible
            title={`${view.name} · ${view.code}`}
            subtitle={view.description}
            onClose={() => setViewId(null)}
            action={canEdit ? 'Edit' : undefined}
            onAction={() => {
              setViewId(null);
              setEdit(view);
            }}
            sections={[
              {
                items: [
                  ['Category', view.kind],
                  ['Serial number', view.requiresSerial ? 'Required' : 'Optional'],
                  ['Useful life', `${view.usefulLifeYears} years`],
                  ['Depreciation', `${view.depreciationPct}% p.a.`],
                  ['Custodian department', view.custodianDept],
                  [
                    'Default return period',
                    view.defaultReturnDays ? `${view.defaultReturnDays} days` : 'Until separation',
                  ],
                  ['Active', view.active],
                  ['Assets in register', countOf(view)],
                ],
              },
            ]}>
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>CHECKLIST (VERIFIED AT ISSUE & RETURN)</Muted>
            {view.checklist.map((item, i) => (
              <Text key={`${item}-${i}`} style={{ color: c.text }}>
                {i + 1}. {item}
              </Text>
            ))}
            {view.checklist.length ? null : <Muted>None</Muted>}
            <Muted style={{ fontSize: 12, fontWeight: '700' }}>DEFAULT ACCESSORIES</Muted>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {view.accessories.map((a, i) => (
                <Badge key={`${a}-${i}`} label={a} tone="muted" />
              ))}
            </View>
            {view.accessories.length ? null : <Muted>None</Muted>}
          </RecordSheet>
        ) : null}
        {edit ? (
          <AssetTypeForm
            existing={edit === 'new' ? undefined : edit}
            all={rows}
            kinds={kinds}
            onClose={() => setEdit(null)}
            onSaved={() => {
              setEdit(null);
              refresh();
            }}
          />
        ) : null}
      </Page>
      {canCreate ? <Fab label="Add asset type" onPress={() => setEdit('new')} /> : null}
    </View>
  );
}

/** Master Data → Asset master (web AssetMasterTab); takes over from the generic master list for asset types. */
export default function AssetMasterScreen() {
  const { hasModule, isOrgMode } = useAccess();
  return (
    <MasterScreenGate screen={masterScreen('asset-master')} title="Asset Master">
      {!isOrgMode && hasModule('assets') ? (
        <AssetMaster />
      ) : (
        <Page>
          <Header title="Asset Master" />
          <CompanyScopeNotice />
          {isOrgMode ? null : <Muted>The assets module is not enabled for this company.</Muted>}
        </Page>
      )}
    </MasterScreenGate>
  );
}
