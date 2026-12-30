/**
 * Shared pieces of the My Assets and Reimbursements screens, on top of the exit / leave kits: the timeline of a
 * request, attaching proof files, files opened through the API, and the approvals list of a person whose role does a
 * step of the company's flow.
 */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Notice, dayText, rolesText, useDebounced } from '@/features/exit/exitKit';
import { DashPanel } from '@/features/self/DashboardSections';
import { EmptyNote, FilterChips } from '@/features/self/leaveKit';
import { errorMessage } from '@/lib/api';
import { Button, ErrorText, Field, Loading } from '@/ui/components';
import { useColors } from '@/ui/theme';

/** Statuses of a claim or an asset request, as the API reports them. */
export const REQUEST_TONE = { Pending: 'gold', Approved: 'blue', Paid: 'green', Rejected: 'red', Cancelled: 'slate' };
/** The server calls a request its own employee took back "Cancelled" and marks it `withdrawn`. */
export const statusLabel = (row) => (row.withdrawn ? 'Withdrawn' : row.status);

/** First → last approval as timeline nodes: who decided each step, when and their remark, or whose turn it is. */
export function stepNodes(row) {
  return (row.steps ?? []).map((st) => {
    const base = { key: st.key, title: st.label };
    if (st.state === 'approved' || st.state === 'rejected') {
      const verb = st.state === 'approved' ? 'Approved' : 'Rejected';
      const by = st.by ? `${verb} by ${st.by}${st.role ? ` (${st.role})` : ''}` : verb;
      return {
        ...base,
        state: st.state === 'approved' ? 'done' : 'failed',
        note: [by, dayText(st.at)].filter(Boolean).join(' · '),
        remark: st.remarks,
      };
    }
    if (st.state === 'current')
      return {
        ...base,
        state: 'current',
        tag: 'In review',
        note: st.role ? `Waiting for ${st.role}` : 'Waiting for a role to be given this step',
      };
    if (st.state === 'waiting') return { ...base, state: 'waiting', note: st.role ? `Then ${st.role}` : 'Not reached yet' };
    return { ...base, state: 'skipped', note: 'Not reached' };
  });
}

/** The node that closes a cancelled request, or null. */
export function cancelledNode(row) {
  const event = [...(row.history ?? [])].reverse().find((h) => h.action === 'cancelled');
  if (row.status !== 'Cancelled') return null;
  return {
    key: 'cancelled',
    title: statusLabel(row),
    state: 'withdrawn',
    note: [event?.by_name ? `By ${event.by_name}` : '', dayText(event?.at)].filter(Boolean).join(' · '),
    remark: event?.remarks,
  };
}

/* ------------------------------------------------------------------ files */

const MAX_FILES = 10;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = /\.(pdf|jpe?g|png|webp|heic|docx?|xlsx?|csv|txt)$/i;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
export const sizeText = (bytes) =>
  !bytes ? '' : bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** `list` plus the picked files the server will take, and one line on what was left out. */
function addFiles(list, picked) {
  const next = [...list];
  let problem = '';
  for (const f of picked) {
    if (next.some((x) => x.name === f.name && x.size === f.size)) continue;
    if (!ALLOWED.test(f.name)) problem = `${f.name}: this file type is not allowed.`;
    else if (f.size > MAX_BYTES) problem = `${f.name} is larger than 10 MB.`;
    else if (next.length >= MAX_FILES) problem = `Attach at most ${MAX_FILES} files.`;
    else next.push(f);
  }
  return { next, problem };
}

// The server puts the name in a download header, which only takes plain characters.
const plainName = (name) => name.replace(/[^\x20-\x7E]+/g, '_').replace(/["\\/]/g, '_');

async function pickPhotos() {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 0.8 });
  if (res.canceled) return [];
  return (res.assets ?? []).map((a, i) => {
    const mimeType = a.mimeType ?? 'image/jpeg';
    const name = a.fileName || `receipt-${Date.now()}-${i + 1}.${EXT[mimeType] ?? 'jpg'}`;
    return { uri: a.uri, name: plainName(name), mimeType, size: a.fileSize ?? a.file?.size ?? 0, file: a.file };
  });
}

async function pickDocuments() {
  const res = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true });
  if (res.canceled) return [];
  return (res.assets ?? []).map((a) => ({
    uri: a.uri,
    name: plainName(a.name),
    mimeType: a.mimeType,
    size: a.size ?? a.file?.size ?? 0,
    file: a.file,
  }));
}

/** Photos and documents to send with a request: up to 10, 10 MB each. */
export function ProofFiles({ files, onChange, hint }) {
  const c = useColors();
  const [problem, setProblem] = useState('');
  const add = (pick) => async () => {
    try {
      const { next, problem: left } = addFiles(files, await pick());
      setProblem(left);
      onChange(next);
    } catch (e) {
      setProblem(errorMessage(e, 'Could not open the file.'));
    }
  };
  return (
    <View style={{ gap: 10 }}>
      {files.map((f) => (
        <View key={`${f.name}-${f.size}`} style={[styles.file, { backgroundColor: c.mutedBg }]}>
          <Ionicons name={fileIcon(f)} size={18} color={c.primary} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text numberOfLines={1} style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>
              {f.name}
            </Text>
            {f.size ? <Text style={{ color: c.muted, fontSize: 11.5 }}>{sizeText(f.size)}</Text> : null}
          </View>
          <Pressable
            hitSlop={10}
            onPress={() => onChange(files.filter((x) => x !== f))}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${f.name}`}>
            <Ionicons name="close-circle" size={20} color={c.muted} />
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button title="Photos" variant="outline" size="sm" icon="image-outline" onPress={add(pickPhotos)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button title="Files" variant="outline" size="sm" icon="attach-outline" onPress={add(pickDocuments)} />
        </View>
      </View>
      {problem ? <ErrorText>{problem}</ErrorText> : null}
      <Text style={{ color: c.muted, fontSize: 12 }}>{hint}</Text>
    </View>
  );
}

const fileIcon = (f) =>
  /\.(jpe?g|png|webp|heic)$/i.test(f.name ?? '') ? 'image-outline' : 'document-text-outline';

/** Runs `action` once at a time and shows why it failed. Returns [busy, run]. */
export function useFileAction(title, action) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      Alert.alert(title, errorMessage(e, 'Could not open the file.'));
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
}

/** A stored file as a row: read through the API when tapped (share sheet on a phone, download in the browser). */
export function StoredFile({ file, onOpen }) {
  const c = useColors();
  const [busy, open] = useFileAction(file.name || 'File', onOpen);
  return (
    <Pressable
      onPress={open}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={`Open ${file.name}`}
      style={({ pressed }) => [styles.file, { backgroundColor: c.mutedBg, opacity: pressed ? 0.8 : 1 }]}>
      <Ionicons name={fileIcon(file)} size={18} color={c.primary} />
      <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 13, fontWeight: '600' }}>
        {file.name || 'File'}
      </Text>
      {busy ? (
        <ActivityIndicator size="small" color={c.primary} />
      ) : (
        <Ionicons name="download-outline" size={17} color={c.muted} />
      )}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ route */

/** Who approves, in order: "You submit → First approval · HOD → …", from the company's saved flow. */
export function RoutePanel({ flow, last }) {
  const c = useColors();
  if (!flow?.steps?.length) return null;
  const items = [
    ...flow.steps.map((s) => ({ key: s.key, title: s.label, note: rolesText(s.roles) || 'No role given this step yet' })),
    { key: 'last', ...last },
  ];
  return (
    <DashPanel title="What happens next">
      <View style={{ gap: 12 }}>
        {items.map((it, i) => (
          <View key={it.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.no, { backgroundColor: c.primarySoft }]}>
              <Text style={{ color: c.primary, fontSize: 12.5, fontWeight: '800' }}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: c.text, fontSize: 13.5, fontWeight: '700' }}>{it.title}</Text>
              <Text style={{ color: c.muted, fontSize: 12 }}>{it.note}</Text>
            </View>
          </View>
        ))}
      </View>
    </DashPanel>
  );
}

/* ------------------------------------------------------------------ approvals */

const PAGE_SIZE = 20;

/**
 * Every request the person's role may see, 20 at a time, with search and filters (web AssetAssignmentRequests /
 * ReimbursementRequests). `scope`: the query key; `filters`: [{ key, label, params, count(data) }];
 * `render(row)`: its card. `action(data)`: what goes above the list, from the first page of the answer.
 */
export function ApprovalDesk({ scope, title, subtitle, list, filters, flow, placeholder, render, action }) {
  const c = useColors();
  const [filter, setFilter] = useState(filters[0].key);
  const [search, setSearch] = useState('');
  const term = useDebounced(search.trim());
  const active = filters.find((f) => f.key === filter) ?? filters[0];
  const q = useInfiniteQuery({
    queryKey: [scope, 'desk', filter, term],
    queryFn: ({ pageParam }) => list({ ...active.params, search: term || undefined, page: pageParam, page_size: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.page_size < last.total ? last.page + 1 : undefined),
  });
  const first = q.data?.pages[0];
  const rows = q.data?.pages.flatMap((p) => p.items ?? []) ?? [];
  return (
    <DashPanel title={title} subtitle={subtitle}>
      {flow && !flow.configured ? (
        <Notice toneName="gold" icon="warning-outline">
          No approval flow is saved yet, so nobody can approve. Ask your administrator to set it in Master Data.
        </Notice>
      ) : null}
      {first && action ? action(first) : null}
      <FilterChips
        value={filter}
        onChange={setFilter}
        options={filters.map((f) => ({ key: f.key, label: f.label, count: first ? f.count(first) : null }))}
      />
      <Field value={search} onChangeText={setSearch} maxLength={100} placeholder={placeholder} autoCapitalize="none" />
      {q.isLoading ? (
        <Loading />
      ) : q.error ? (
        <ErrorText>{errorMessage(q.error, 'Could not load the requests.')}</ErrorText>
      ) : !rows.length ? (
        <EmptyNote
          icon={term ? 'search-outline' : 'checkmark-done-outline'}
          title={term ? 'No requests match' : 'Nothing here'}
          text={term ? 'Try another search or filter.' : 'There are no requests in this list.'}
        />
      ) : (
        <View style={{ gap: 10 }}>
          {rows.map(render)}
          <Text style={{ color: c.muted, fontSize: 12, textAlign: 'center' }}>
            Showing {rows.length} of {first.total}
          </Text>
          {q.hasNextPage ? (
            <Button title="Load more" variant="outline" size="sm" loading={q.isFetchingNextPage} onPress={() => q.fetchNextPage()} />
          ) : null}
        </View>
      )}
    </DashPanel>
  );
}

/**
 * Reads `scope` again each time its screen comes to the front: the buttons and the approver's steps come from the
 * server, and someone else may have acted, or the approval flow may have changed, since the last look.
 */
export function useFreshOnFocus(scope) {
  const qc = useQueryClient();
  useFocusEffect(
    useCallback(() => {
      // a first load that is still running is not started twice
      qc.invalidateQueries({ queryKey: [scope] }, { cancelRefetch: false });
    }, [qc, scope]),
  );
}

/**
 * One request of a detail screen. The API has no call for a single one, so it is taken from the employee's own list,
 * else from the approvals list it was opened from. With `list` (the approvals call) someone else's request is also
 * read again from the server, so its buttons are the current ones. `saved(row)` shows what an action returned at once; without a row
 * (someone else acted first) the lists are read again, and a request that left them can no longer be acted on.
 */
export function useRequestRow(scope, id, getMine, list) {
  const qc = useQueryClient();
  const mine = useQuery({ queryKey: [scope, 'mine'], queryFn: getMine });
  const inDesk = () =>
    qc
      .getQueriesData({ queryKey: [scope, 'desk'] })
      .flatMap(([, d]) => d?.pages ?? [])
      .flatMap((p) => p.items ?? [])
      .find((r) => r.id === id);
  const [desk, setDesk] = useState(inDesk);
  const own = mine.data?.find((r) => r.id === id);
  const live = useQuery({
    queryKey: [scope, 'row', id],
    queryFn: async () => {
      const found = await list({ search: desk?.employee?.code || undefined, page: 1, page_size: 100 });
      return { row: found.items.find((r) => r.id === id) ?? null, complete: found.total <= found.items.length };
    },
    enabled: Boolean(list) && mine.isFetched && !own,
  });
  // Not in the whole answer any more: the person may no longer see it, so it has no buttons.
  const gone = live.data && !live.data.row && live.data.complete;
  const other = live.data?.row ?? (gone && desk ? { ...desk, actions: {} } : desk);
  return {
    row: own ?? other,
    isMine: Boolean(own),
    query: mine,
    loading: mine.isLoading || live.isLoading,
    error: live.error ?? mine.error,
    saved: async (row) => {
      if (row) {
        setDesk(row);
        if (list) qc.setQueryData([scope, 'row', id], { row, complete: true });
      }
      await qc.invalidateQueries({ queryKey: [scope] });
      if (!row) setDesk((old) => inDesk() ?? (old && { ...old, actions: {} }));
    },
  };
}

const styles = StyleSheet.create({
  file: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10 },
  no: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
});
