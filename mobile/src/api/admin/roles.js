import { api } from '@/lib/api';
import { clean, rowsOf } from './common';
/** Roles & permissions — same endpoints as the web rbacApi (src/api/rbacApi.js). */
const body = (res) => res.data?.data ?? res.data;
const enc = (v) => encodeURIComponent(String(v));
export const listRoles = async () => rowsOf(body(await api.get('/roles')), 'roles');
export const getRole = async (id) => body(await api.get(`/roles/${enc(id)}`));
export const createRole = async (payload) => body(await api.post('/roles', payload));
export const updateRole = async (id, payload) => body(await api.put(`/roles/${enc(id)}`, payload));
export const deleteRole = async (id) => body(await api.delete(`/roles/${enc(id)}`));
/** status: "Active" | "Draft" */
export const setRoleStatus = async (id, status) => body(await api.post(`/roles/${enc(id)}/status`, { status }));
/** { roles: [{id,name}], matrix: [{screen_code, module_name, screen_name, permissions: {roleId: {View,Edit,Delete}}}] } */
export const getPermissionMatrix = async () => body(await api.get('/roles/matrix'));
export const listRoleAssignments = async (params = {}) =>
  rowsOf(body(await api.get('/roles/assignments', { params: clean(params) })), 'assignments');
/** { employee_id, role_id, branch_ids, company_id? } — empty branch_ids = every branch of the company. */
export const assignRole = async (payload) => body(await api.post('/roles/assignments', payload));
export const revokeAssignment = async (id) => body(await api.delete(`/roles/assignments/${enc(id)}`));
/* ---------- reporting lines ---------- */
export const getReportingLines = async (employeeId) => body(await api.get(`/reporting-lines/${enc(employeeId)}`));
export const updateReportingLines = async (employeeId, { managerId, functionalId }) =>
  body(
    await api.put(`/reporting-lines/${enc(employeeId)}`, {
      direct_manager_id: managerId || null,
      reporting_manager_id: managerId || null,
      functional_manager_id: functionalId || null,
    }),
  );
