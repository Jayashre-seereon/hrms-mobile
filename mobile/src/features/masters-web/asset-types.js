/**
 * Asset type API and field mapping — web features/assets/data/assetMasterAdapter.js.
 * (The company comes from the token / X-Company-Id, like every mobile master.)
 */
import { createMasterItem, deleteMasterItem, patchMasterItem, updateMasterItem } from '@/api/admin/masters';
import { api } from '@/lib/api';

const ENDPOINT = '/assets/asset-types';
const clean = (v) => String(v ?? '').trim();

const asList = (data) => (Array.isArray(data) ? data : (data?.items ?? data?.data ?? []));

/** API record → row. `id` keeps the real UUID. */
const fromApi = (r) => ({
  id: String(r.id),
  code: r.code ?? '',
  name: r.type_name ?? '',
  kind: r.category ?? '',
  description: r.description ?? '',
  requiresSerial: Boolean(r.serial_number_required),
  usefulLifeYears: Number(r.useful_life_years ?? 1),
  depreciationPct: Number(r.depreciation_percentage ?? 0),
  custodianDept: r.custodian_department ?? '',
  checklist: Array.isArray(r.condition_checklist) ? r.condition_checklist : [],
  accessories: Array.isArray(r.default_accessories) ? r.default_accessories : [],
  defaultReturnDays: Number(r.default_return_period_days ?? 0),
  active: r.is_active ?? true,
  inRegister: Number(r.in_register ?? 0),
});

/** Form → request body (POST / PUT). */
const toPayload = (f) => ({
  code: clean(f.code),
  type_name: clean(f.name),
  category: f.kind,
  description: clean(f.description),
  useful_life_years: Number(f.usefulLifeYears),
  depreciation_percentage: Number(f.depreciationPct),
  custodian_department: clean(f.custodianDept),
  default_return_period_days: Number(f.defaultReturnDays) || 0,
  serial_number_required: Boolean(f.requiresSerial),
  is_active: Boolean(f.active),
  condition_checklist: f.checklist ?? [],
  default_accessories: f.accessories ?? [],
});

export const listAssetTypes = async () =>
  asList((await api.get(ENDPOINT, { params: { page: 1, page_size: 100 } })).data).map(fromApi);

/** Category names for the dropdown; strings or objects. */
export const listAssetCategories = async () =>
  asList((await api.get(`${ENDPOINT}/categories`)).data)
    .map((c) => (typeof c === 'string' ? c : (c?.name ?? c?.label ?? c?.value ?? c?.category ?? '')))
    .filter(Boolean);

export const saveAssetType = (existing, form) =>
  existing ? updateMasterItem(ENDPOINT, existing.id, toPayload(form)) : createMasterItem(ENDPOINT, toPayload(form));
export const setAssetTypeActive = (id, isActive) => patchMasterItem(ENDPOINT, id, { is_active: isActive });
export const deleteAssetType = (id) => deleteMasterItem(ENDPOINT, id);
