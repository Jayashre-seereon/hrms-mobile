/**
 * Port of the web app's src/services/api/scope.js. Employees are scoped by the server from their token, so they never
 * send any company scope.
 */
const stripHost = (url) => String(url ?? '').replace(/^https?:\/\/[^/]+(?:\/api\/v\d+)?/, '');
/** Calls that belong to the organisation, not to a company — the scope rules leave them alone. */
const ORG_LEVEL_URL =
  /^\/?(?:super-admin\/companies|companies|org\/(?:dashboard|reports)|auth\/|modules\/catalog)(?:[/?]|$)/;
const isOrgLevelUrl = (url) => ORG_LEVEL_URL.test(stripHost(url ?? ''));
/**
 * Master-data endpoints (warning types, shifts, leave types …). Scope keys are stripped from their query and body;
 * employee / department / branch fields on other endpoints are real data and stay.
 */
const MASTER_DATA_URL =
  /^\/?(?:masters\/|departments(?:\/|$)|department-grades(?:\/|$)|department-categories(?:\/|$)|department-sections(?:\/|$)|designations(?:\/|$)|warning-types|complaint-types|leave-types|termination-types|performance-indicators|performance\/|attendance\/(?:shifts|patterns|holiday-calendars|workday-configurations)|attendance-and-time\/timesheet-formats|recruitment\/|assets\/asset-types|onboarding\/documents|documents\/policies-circulars)/;
const isMasterDataUrl = (url) => MASTER_DATA_URL.test(stripHost(url ?? ''));
const COMPANY_KEYS = ['company_id', 'companyId', 'organization_id', 'organizationId'];
const BRANCH_KEYS = ['branch_id', 'branchId'];
function without(obj, keys) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj instanceof FormData) return obj;
  const out = { ...obj };
  keys.forEach((k) => delete out[k]);
  return out;
}
/** Applies the scope rules to an axios request config (mutates and returns it). */
export function applyScopeRules(config) {
  const url = config.url ?? '';
  if (isOrgLevelUrl(url)) return config;
  const master = isMasterDataUrl(url);
  // Company / organisation scope never travels as a query parameter; branch filters are kept except on masters.
  config.params = without(config.params, master ? [...COMPANY_KEYS, ...BRANCH_KEYS] : COMPANY_KEYS);
  if (master && /^(post|put|patch)$/i.test(config.method ?? '')) {
    config.data = without(config.data, [...COMPANY_KEYS, ...BRANCH_KEYS]);
  }
  return config;
}
