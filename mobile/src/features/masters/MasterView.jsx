import { useQuery } from '@tanstack/react-query';
import { getMasterItem } from '@/api/admin/masters';
import { RecordSheet } from '@/features/masters-web/parts';
import { errorMessage } from '@/lib/api';
import { ErrorText, Muted } from '@/ui/components';
import { Badge } from '@/ui/kit';
import { formValues, rowId } from './registry';

/** The text of a form value: a select shows its option's label. */
function textOf(f, value) {
  if (f.type === 'boolean') return Boolean(value);
  const option = (f.options ?? []).find((o) => typeof o === 'object' && o.value === value);
  return option?.label ?? value;
}

/** Every field of a record, for masters without their own `viewOf`. */
function itemsOf(m, r) {
  const v = formValues(m, r);
  const fields = m.fields.filter((f) => !f.showIf || f.showIf(v));
  const code = r.code && !fields.some((f) => f.key === 'code') ? [['Code', r.code]] : [];
  return [...code, ...fields.map((f) => [f.label, textOf(f, v[f.key])])];
}

/** "View" of a master record, as on the web: GET {endpoint}/{id}, with the row shown until the answer is there. */
export function MasterView({ m, row, serial, onClose, onEdit }) {
  const id = rowId(m, row);
  const q = useQuery({
    queryKey: ['admin', 'master-item', m.key, id],
    queryFn: () => getMasterItem(m.endpoint, id),
    refetchOnMount: 'always',
    retry: false,
  });
  const fresh = q.data && typeof q.data === 'object' ? { ...row, ...q.data } : row;
  const record = m.codePrefix ? { ...fresh, code: row.code } : fresh;
  const status = m.statusOf?.(record) ?? m.badgeOf?.(record);
  const items = m.viewOf ? m.viewOf(record) : itemsOf(m, record);
  return (
    <RecordSheet
      visible
      title={`${m.singular} Details`}
      subtitle={m.titleOf(record)}
      badges={status ? <Badge label={status} /> : undefined}
      sections={[{ items: serial ? [...items, ['SL No.', serial]] : items }]}
      onClose={onClose}
      action={onEdit ? 'Edit' : undefined}
      onAction={onEdit}>
      {q.isLoading ? <Muted>Loading the latest details…</Muted> : null}
      {/* 405: the master has no single-record address, the row holds everything. */}
      {q.error && q.error.response?.status !== 405 ? (
        <ErrorText>{errorMessage(q.error, 'Could not load the latest details.')}</ErrorText>
      ) : null}
    </RecordSheet>
  );
}
