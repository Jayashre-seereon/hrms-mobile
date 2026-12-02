import axios from 'axios';
import { API_TIMEOUT_MS, API_URL } from './config';
import { applyScopeRules } from './scope';
import { tokens } from './tokens';
/**
 * Mobile version of the web app's SuperAdmin_axios: same backend, same rules.
 * - Bearer token on every call except login / refresh
 * - 401 → one refresh attempt with the refresh token, then retry
 * - 401 "signed out" → session ended on another device → sign out
 * - 403 "password change required" → show the change-password screen
 * - Super Admin company scope: X-Company-Id header + scope keys stripped (lib/scope.ts)
 * - 400 "select a company" → open the company picker (Super Admin)
 */
export const api = axios.create({
  baseURL: API_URL,
  timeout: API_TIMEOUT_MS,
  headers: { Accept: 'application/json' },
});
let handlers = {
  onSignedOut: () => {},
  onPasswordChangeRequired: () => {},
  onNeedCompany: () => {},
  onAccessChanged: () => {},
};
export function setApiHandlers(h) {
  handlers = h;
}
const isAuthUrl = (url = '') => /\/auth\/(login|refresh|super-admins\/login)/.test(url);
api.interceptors.request.use((config) => {
  const token = tokens.getAccess();
  if (token && !isAuthUrl(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Company isolation: Super Admin sends X-Company-Id once a company is picked; everyone else sends no scope.
  return applyScopeRules(config);
});
/** Shared refresh so several 401s at once trigger only one refresh call. */
let refreshing = null;
async function refreshAccessToken() {
  const refreshToken = tokens.getRefresh();
  if (!refreshToken) throw new Error('No refresh token');
  const { data } = await axios.post(
    `${API_URL}/auth/refresh`,
    { refresh_token: refreshToken },
    { headers: { 'Content-Type': 'application/json' }, timeout: API_TIMEOUT_MS },
  );
  if (!data?.access_token) throw new Error('Refresh response has no access token');
  await tokens.set(data);
  // Like the web: roles may have changed since sign-in, so GET /me is read again.
  handlers.onAccessChanged?.();
  return data.access_token;
}
const bearer = (header) => String(header ?? '').replace(/^Bearer\s+/i, '');
export function errorDetail(error) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail))
    return detail
      .map((d) => d?.msg)
      .filter(Boolean)
      .join(', ');
  return detail ? JSON.stringify(detail) : '';
}
/** A message that can be shown to the user. */
export function errorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const e = error;
  if (!e) return fallback;
  // Network failure (request sent, no answer) vs. a plain JS error thrown by our own code.
  if (!e.response) {
    return e.isAxiosError || e.request
      ? 'Cannot reach the server. Check your connection and try again.'
      : e.message || fallback;
  }
  const userMessage = e.userMessage;
  return userMessage || errorDetail(error) || fallback;
}
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const status = error.response?.status;
    const detail = errorDetail(error);
    if (status === 401 && /signed out/i.test(detail)) {
      handlers.onSignedOut();
      return Promise.reject(error);
    }
    if (status === 403 && /password change required/i.test(detail)) {
      handlers.onPasswordChangeRequired();
      return Promise.reject(error);
    }
    if (status === 403 && /module not enabled/i.test(detail)) {
      error.userMessage = 'This module is not enabled for this company';
      return Promise.reject(error);
    }
    // Web: role changes reach the user through /me, so a refused call re-reads it (not for /me itself).
    if (status === 403 && /permission denied/i.test(detail)) {
      error.userMessage = 'You do not have access to this';
      if (!/\/me(?:\?|$)/.test(request?.url ?? '')) handlers.onAccessChanged?.();
      return Promise.reject(error);
    }
    // Super Admin acted on a company screen without a company: open the picker.
    if (status === 400 && /select a company/i.test(detail)) {
      error.userMessage = 'Select a company first';
      handlers.onNeedCompany?.();
      return Promise.reject(error);
    }
    if (status !== 401 || !request || request._retry || isAuthUrl(request.url) || !tokens.getRefresh()) {
      return Promise.reject(error);
    }
    request._retry = true;
    // Another call already refreshed while this one was out: retry with the new token (web refreshSession).
    const current = tokens.getAccess();
    if (current && bearer(request.headers?.Authorization) && bearer(request.headers.Authorization) !== current) {
      request.headers.Authorization = `Bearer ${current}`;
      return api(request);
    }
    try {
      refreshing ??= refreshAccessToken().finally(() => {
        refreshing = null;
      });
      const newToken = await refreshing;
      request.headers.Authorization = `Bearer ${newToken}`;
      return api(request);
    } catch (refreshError) {
      // No answer (offline, server down): keep the session, as the web does; the screen shows its error.
      // The server refusing the refresh token means the session has ended: sign in again.
      if (refreshError?.response) handlers.onSignedOut();
      return Promise.reject(refreshError?.response ? refreshError : error);
    }
  },
);
