import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Heading, Wrap } from '@/features/ops/parts';
import { ROLE_ARCHIVE_MODULE, restoreArchivedRole } from '@/features/roles/archive';
import { grantedActions, screenInfo } from '@/features/roles/rbac-modules';
import { errorMessage } from '@/lib/api';
import { useAccess } from '@/lib/access';
import { CompanyScopeNotice } from '@/lib/CompanyScopeNotice';
import { Muted, Row } from '@/ui/components';
import { fmtDate, fmtTime } from '@/ui/format';
import { ListToolbar } from '@/ui/ListToolbar';
import { RowActions } from '@/ui/RowActions';
import { Sheet } from '@/ui/Sheet';
import { Badge, Header, ItemCard, Page } from '@/ui/kit';
import { useColors } from '@/ui/theme';
import {
  archiveFor,
  daysArchived,
  daysUntilPurge,
  purgeExpired,
  purgeRecord,
  restoreRecord,
  useArchive,
  useArchiveConfig,
} from '@/web/features/administration/data/archive-data';
import { useActiveOrgId } from '@/web/features/organization/data/group-data';

const when = (iso) => [fmtDate(iso), fmtTime(iso)].filter(Boolean).join(' ');

/** Deleted roles (web System Archive, Roles & Permissions rows): restore re-creates the role, Delete purges it. */
function RoleArchive() {
  const c = useColors();
  const qc = useQueryClient();
  const orgId = useActiveOrgId();
  const all = useArchive();
  const cfg = useArchiveConfig();
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);
  const [restoring, setRestoring] = useState(null);

  // Retention runs whenever the archive opens (web ArchiveView).
  useEffect(() => {
    const removed = purgeExpired();
    if (removed > 0)
      Alert.alert('Archive', `${removed} archived record(s) auto-deleted past the retention window`);
  }, []);

  const rows = useMemo(
    () => archiveFor(all, [orgId]).filter((r) => r.module === ROLE_ARCHIVE_MODULE),
    [all, orgId],
  );
  const term = search.trim().toLowerCase();
  const shown = rows.filter(
    (r) => !term || `${r.title} ${r.summary} ${r.recordId} ${r.archivedBy}`.toLowerCase().includes(term),
  );

  const restore = async (r) => {
    setRestoring(r.id);
    try {
      await restoreArchivedRole(r);
      const rec = restoreRecord(r.id);
      qc.invalidateQueries({ queryKey: ['admin', 'roles'] });
      qc.invalidateQueries({ queryKey: ['admin', 'role-matrix'] });
      setDetail(null);
      Alert.alert('Archive', rec ? `${rec.title} restored to ${rec.module}` : 'Record no longer in the archive');
    } catch (err) {
      Alert.alert('Archive', errorMessage(err, 'Could not restore the role.'));
    } finally {
      setRestoring(null);
    }
  };
  const purge = (r) =>
    Alert.alert('Delete permanently', `Permanently delete ${r.title}? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          purgeRecord(r.id);
          setDetail(null);
          Alert.alert('Archive', `${r.title} permanently deleted`);
        },
      },
    ]);

  const purgeBadge = (r) => {
    const left = daysUntilPurge(r, cfg);
    if (left === Infinity) return <Badge label="Kept indefinitely" tone="muted" />;
    return <Badge label={`Purges in ${Math.max(0, left)} d`} tone={left <= cfg.notifyBeforeDays ? 'danger' : 'primary'} />;
  };
  const perms = detail?.payload?.permissions ?? {};

  return (
    <>
      <ListToolbar
        icon="archive-outline"
        label="Archived roles"
        note={
          cfg.autoDeleteEnabled
            ? `Deleted roles are kept on this device for ${cfg.autoDeleteDays} days, then removed.`
            : 'Deleted roles are kept on this device until removed.'
        }
        total={rows.length}
        shown={shown.length}
        search={search}
        onSearch={setSearch}
        placeholder="Search archived roles"
      />
      {shown.length === 0 ? (
        <Muted>{rows.length ? 'No archived role matches the search.' : 'Nothing archived yet. Deleted roles appear here.'}</Muted>
      ) : null}
      {shown.map((r) => (
        <ItemCard
          key={r.id}
          title={r.title}
          badge={purgeBadge(r)}
          lines={[r.summary, r.reason, `Archived ${when(r.archivedOn)} by ${r.archivedBy} · ${daysArchived(r)} day(s) ago`]}
          onPress={() => setDetail(r)}>
          <RowActions
            name={r.title}
            onView={() => setDetail(r)}
            extra={[
              {
                icon: 'arrow-undo-outline',
                label: `Restore ${r.title}`,
                busy: restoring === r.id,
                disabled: restoring !== null,
                onPress: () => restore(r),
              },
            ]}
            onDelete={() => purge(r)}
            deleteDisabled={restoring !== null}
          />
        </ItemCard>
      ))}

      <Sheet
        visible={detail !== null}
        title={detail?.title ?? ''}
        hint={detail ? `${ROLE_ARCHIVE_MODULE} · ${detail.recordId}` : ''}
        action="Restore"
        disabled={restoring !== null}
        onAction={() => detail && restore(detail)}
        onClose={() => setDetail(null)}
        closeLabel="Close">
        {detail ? (
          <>
            <View>
              <Row label="Code" value={detail.payload?.code} />
              <Row label="Status" value={detail.payload?.status} />
              <Row label="Description" value={detail.payload?.description} />
              <Row label="Archived" value={when(detail.archivedOn)} />
              <Row label="Archived by" value={detail.archivedBy} />
              <Row label="Reason" value={detail.reason} />
            </View>
            <View style={{ gap: 8 }}>
              <Heading style={{ fontSize: 13 }}>Screen permissions</Heading>
              {Object.keys(perms).length === 0 ? <Muted>No permissions mapped</Muted> : null}
              {Object.entries(perms).map(([id, p]) => (
                <View key={id} style={{ gap: 4, paddingTop: 6, borderTopWidth: 0.5, borderTopColor: c.border }}>
                  <Text style={{ color: c.text }}>{screenInfo(id)?.name ?? id}</Text>
                  <Wrap gap={4}>
                    {grantedActions(p).length ? (
                      grantedActions(p).map((a) => <Badge key={a} label={a} tone="primary" />)
                    ) : (
                      <Muted>No access</Muted>
                    )}
                  </Wrap>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </Sheet>
    </>
  );
}

export default function RoleArchiveScreen() {
  const { isAdmin, isOrgMode } = useAccess();
  return (
    <Page>
      <Header title="Archived roles" />
      <CompanyScopeNotice />
      {!isAdmin ? <Muted>Only a Super Admin or Company Admin can restore roles.</Muted> : null}
      {isAdmin && !isOrgMode ? <RoleArchive /> : null}
    </Page>
  );
}
