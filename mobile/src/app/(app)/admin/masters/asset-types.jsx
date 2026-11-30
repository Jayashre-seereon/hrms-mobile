import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { AssetTypeForm } from '@/features/masters-web/AssetTypeForm';
import {
  deleteAssetType,
  listAssetCategories,
  listAssetTypes,
  setAssetTypeActive,
} from '@/features/masters-web/asset-types';
import { Panel, RecordSheet, SwitchRow } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Button, Card, ErrorText, Loading, Muted } from '@/ui/components';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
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
  const { can } = useAccess();
  const canEdit = can('assets.edit');
  const canDelete = can('assets.delete');
  const assets = useAssets();
  const q = useQuery({ queryKey: KEY, queryFn: listAssetTypes });
  // Falls back to the built-in list.
  const categories = useQuery({ queryKey: [...KEY, 'categories'], queryFn: listAssetCategories });
  const kinds = categories.data?.length ? categories.data : ASSET_KINDS;
  const [edit, setEdit] = useState(null); // 'new' | row
  const [viewId, setViewId] = useState(null);
  const rows = q.data ?? [];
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
    <Page onRefresh={() => q.refetch()} refreshing={q.isRefetching}>
      <Header title="Asset Master" />
      <Panel
        title="Asset Master — categories, types & checklists"
        subtitle="Used by Asset Lifecycle: the register's type list, serial rule, useful life for book value, the checklist verified at issue and again at return, and default accessories.">
        {canEdit ? <Button title="Add asset type" onPress={() => setEdit('new')} /> : null}
        <Button title="PDF" variant="outline" disabled={!rows.length} onPress={() => exportPdf(rows)} />
      </Panel>
      {q.isLoading ? <Loading /> : null}
      {q.error ? <ErrorText>{errorMessage(q.error, 'Unable to load asset types.')}</ErrorText> : null}
      {q.isSuccess && !rows.length ? (
        <Card>
          <Muted>No asset types yet.</Muted>
        </Card>
      ) : null}
      {rows.map((r) => {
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
            {canEdit ? (
              <SwitchRow
                label="Active"
                value={r.active}
                disabled={toggle.isPending}
                onChange={(active) => toggle.mutate({ id: r.id, active })}
              />
            ) : (
              <Muted>{r.active ? 'Active' : 'Inactive'}</Muted>
            )}
            <View style={{ flexDirection: 'row', gap: 20, paddingTop: 6 }}>
              {canEdit ? (
                <Pressable onPress={() => setEdit(r)} hitSlop={8} accessibilityRole="button">
                  <Text style={{ color: c.primary, fontWeight: '700' }}>Edit</Text>
                </Pressable>
              ) : null}
              {canDelete ? (
                <Pressable
                  onPress={() => confirmDelete(r)}
                  disabled={inUse || remove.isPending}
                  hitSlop={8}
                  accessibilityRole="button">
                  <Text style={{ color: inUse ? c.muted : c.danger, fontWeight: '700' }}>Delete</Text>
                </Pressable>
              ) : null}
            </View>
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
  );
}

/** Master Data → Asset master (web AssetMasterTab); takes over from the generic master list for asset types. */
export default function AssetMasterScreen() {
  const { hasModule, isOrgMode } = useAccess();
  if (!isOrgMode && hasModule('assets')) return <AssetMaster />;
  return (
    <Page>
      <Header title="Asset Master" />
      <CompanyScopeNotice />
      {isOrgMode ? null : <Muted>The assets module is not enabled for this company.</Muted>}
    </Page>
  );
}
