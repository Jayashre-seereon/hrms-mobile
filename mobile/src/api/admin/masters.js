import { api } from '@/lib/api';
import { rowsOf, unwrap } from './common';
/**
 * Generic CRUD for master data. Every master in features/masters/registry.ts is a REST
 * collection: GET base, GET base/{id}, POST base, PUT base/{id}, DELETE base/{id}.
 * Company / branch scope comes from the token (same as web, where scope IDs are only query params).
 */
/** Total of a paged answer (web: total, total_count, count or pagination.total); NaN when the server sends none. */
function totalOf(data) {
  const pick = (d) => d?.total ?? d?.total_count ?? d?.count ?? d?.pagination?.total;
  return Number(pick(data) ?? pick(unwrap(data)));
}
/** A page's fingerprint, to notice a server that ignores `page` and answers the same rows again. */
const pageIdsOf = (rows) =>
  rows.map((r) => String(r?.id ?? r?.department_id ?? r?.designation_id ?? JSON.stringify(r))).join('|');

export async function listMaster(endpoint, listParams, listKeys = [], allPages = false) {
  const { data } = await api.get(endpoint, { params: listParams });
  const rows = [...rowsOf(data, ...listKeys)];
  if (!allPages) return rows;
  // Paged endpoint: keep reading until every record is loaded (the server stops at page_size per call). As on the
  // web, an unpaged answer or one without a total ends after the first page, and a repeated page ends the loop.
  let total = totalOf(data);
  let previous = pageIdsOf(rows);
  for (let page = 2; rows.length && Number.isFinite(total) && rows.length < total && page <= 200; page += 1) {
    const res = (await api.get(endpoint, { params: { ...listParams, page } })).data;
    const next = rowsOf(res, ...listKeys);
    const ids = pageIdsOf(next);
    if (!next.length || ids === previous) break;
    rows.push(...next);
    previous = ids;
    total = totalOf(res);
  }
  return rows;
}
export async function getMasterItem(endpoint, id) {
  const { data } = await api.get(`${endpoint}/${encodeURIComponent(id)}`);
  return unwrap(data);
}
export async function createMasterItem(endpoint, body) {
  return unwrap((await api.post(endpoint, body)).data);
}
export async function updateMasterItem(endpoint, id, body) {
  return unwrap((await api.put(`${endpoint}/${encodeURIComponent(id)}`, body)).data);
}
export async function patchMasterItem(endpoint, id, body) {
  return unwrap((await api.patch(`${endpoint}/${encodeURIComponent(id)}`, body)).data);
}
/** PATCH {endpoint}/{id}{suffix} — e.g. assessment parameter `/status` with { is_active }. */
export async function patchMasterSub(endpoint, id, suffix, body) {
  return unwrap((await api.patch(`${endpoint}/${encodeURIComponent(id)}${suffix}`, body)).data);
}
export async function deleteMasterItem(endpoint, id) {
  return (await api.delete(`${endpoint}/${encodeURIComponent(id)}`)).data;
}
/** Options for a select field: accepts strings or objects. */
export async function loadOptions(endpoint, labelKey, valueKey = 'id', params) {
  const { data } = await api.get(endpoint, { params });
  const d = unwrap(data);
  const rows = Array.isArray(d) ? d : (d?.items ?? d?.results ?? d?.data ?? d?.categories ?? []);
  return rows
    .map((o) =>
      typeof o === 'string'
        ? { label: o, value: o }
        : {
            label: String(o?.[labelKey] ?? o?.name ?? o?.label ?? o?.[valueKey] ?? ''),
            value: String(o?.[valueKey] ?? o?.value ?? o?.[labelKey] ?? ''),
          },
    )
    .filter((o) => o.label && o.value);
}
/** Dropdown of plain names (web leaveMasterAdapters.optionNames): strings or objects with name / label / value. */
export async function loadNameOptions(endpoint, params) {
  const { data } = await api.get(endpoint, { params });
  const d = unwrap(data);
  const rows = Array.isArray(d)
    ? d
    : (d?.items ?? d?.results ?? d?.data ?? d?.credits ?? d?.approval_chains ?? []);
  return rows
    .map((o) => (typeof o === 'string' ? o : (o?.name ?? o?.label ?? o?.value ?? o?.credit ?? o?.approval_chain ?? '')))
    .map((s) => String(s ?? '').trim())
    .filter(Boolean)
    .map((s) => ({ label: s, value: s }));
}
