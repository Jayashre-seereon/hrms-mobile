import { api } from '@/lib/api';
import { rowsOf, unwrap } from './admin/common';
/** Platform module catalogue, Master Admin only — same endpoints as the web (src/api/MasterAdmin_modules.js). */
const enc = (v) => encodeURIComponent(String(v));
export const CATALOG = {
  modules: { singular: 'Module', base: '/modules' },
  submodules: { singular: 'Submodule', base: '/submodules' },
};
export const listCatalog = async (kind) => rowsOf((await api.get(CATALOG[kind].base)).data, 'data');
export const getCatalogItem = async (kind, id) => unwrap((await api.get(`${CATALOG[kind].base}/${enc(id)}`)).data);
export const saveCatalogItem = async (kind, id, payload) =>
  id
    ? (await api.put(`${CATALOG[kind].base}/${enc(id)}`, payload)).data
    : (await api.post(CATALOG[kind].base, payload)).data;
export const deleteCatalogItem = async (kind, id) => (await api.delete(`${CATALOG[kind].base}/${enc(id)}`)).data;
