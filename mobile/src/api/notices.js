import { api } from '@/lib/api';
import { saveBytes } from '@/lib/files';

const BASE = '/documents/policies-circulars';

/** GET /documents/policies-circulars — the company's published policies and circulars, newest first. */
export async function getPoliciesCirculars({ category } = {}) {
  const { data } = await api.get(BASE, {
    params: { page: 1, page_size: 200, sort_by: 'effective_date', sort_order: 'desc', ...(category ? { category } : {}) },
  });
  return data?.items ?? (Array.isArray(data) ? data : []);
}

/** GET /documents/policies-circulars/categories — the category names for the filter chips. */
export async function getPolicyCategories() {
  const { data } = await api.get(`${BASE}/categories`);
  return data?.items ?? [];
}

/** GET /documents/policies-circulars/{id}/download — saves the attached file (share sheet on a phone). */
export async function downloadPolicyCircular(doc) {
  const res = await api.get(`${BASE}/${encodeURIComponent(doc.id)}/download`, {
    responseType: 'arraybuffer',
    timeout: 120000,
  });
  const type = res.headers?.['content-type'] || doc.file_content_type || 'application/octet-stream';
  await saveBytes(res.data, doc.file_name || `${doc.code || 'document'}`, type);
}
