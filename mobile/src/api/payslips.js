import { api } from '@/lib/api';
import { downloadPdf } from '@/lib/files';
export async function getMyPayslipMonths(employeeId) {
  try {
    const { data } = await api.get('/me/payslips/months', { params: employeeId ? { employee_id: employeeId } : {} });
    return data?.items ?? data?.months ?? data?.data?.items ?? (Array.isArray(data) ? data : []);
  } catch (e) {
    // Some backend versions answer 404 until HR publishes the first payslip.
    if (e?.response?.status === 404) return [];
    throw e;
  }
}
/** GET /me/payslips?month=YYYY-MM — one published payslip: earnings, deductions, gross and net. */
export async function getMyPayslip(month, employeeId) {
  const { data } = await api.get('/me/payslips', { params: { month, ...(employeeId ? { employee_id: employeeId } : {}) } });
  return data;
}
/**
 * GET /me/payslips/download?month=YYYY-MM: the PDF as a browser download on web, the share sheet on a phone
 * (saveBytes). The expo-file-system download it replaced does not work on web ("this.validatePath is not a function").
 */
export const downloadAndShareMyPayslip = (month, employeeId) =>
  downloadPdf('/me/payslips/download', {
    params: { month, ...(employeeId ? { employee_id: employeeId } : {}) },
    fallbackName: `payslip-${month}.pdf`,
  });
export const money = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';
};
export function employeeIdOf(me) {
  return me?.employee_id ?? me?.user?.employee_id ?? me?.employee?.id ?? null;
}
