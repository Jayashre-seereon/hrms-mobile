/**
 * Leave types, pay grades, awards, onboarding documents, performance and assessment / evaluation masters.
 * Payloads mirror the web adapters exactly:
 * - features/leave/data/leaveMasterAdapters.js + organization/components/ConfigHubTabs.jsx (leave types)
 * - organization/views/MastersView.jsx (pay grades, awards via MasterTable, onboarding documents)
 * - recruitment/data/onboarding_document_adapter.js
 * - performance/data/performanceIndicatorAdapter.js + performance/components/PerformanceMasters.jsx
 * - recruitment/data/recruitmentMasterAdapters.js (assessment + evaluation parameters)
 * Holiday calendars and branches have dedicated screens (href).
 */
import { findPerformanceCategoryId } from '@/api/admin/masters-extra';
import { nameError } from './validation';
const t = (v) => String(v ?? '').trim();
const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const STATUSES = ['Active', 'Inactive'];
/** The server refuses a fraction here. */
const wholeNumber = (v) => (Number.isInteger(n(v)) ? '' : 'Enter a whole number.');
// ---------- leave types ----------
const LEAVE_BOOLEANS = ['encashable_at_year_end', 'clubbable', 'paid_leave', 'active'];
const leaveTypes = {
  key: 'leave-types',
  screen: 'master-data.leave.leave-master-policy',
  canImport: true,
  title: 'Leave types',
  desc: 'Annual entitlement is credited pro-rata each quarter. Comp-off validity, clubbing and encashment rules live here.',
  singular: 'Leave type',
  plural: 'leave types',
  icon: 'airplane-outline',
  formHint: () => 'Changes apply from the next credit cycle.',
  viewOf: (r) => [
    ['Code', r.code],
    ['Leave balance', n(r.annual_days)],
    ['Credit', r.credit],
    ['Carry forward', n(r.max_carry_forward) > 0 ? `≤ ${n(r.max_carry_forward)}` : 'No'],
    ['Encashment', r.encashable_at_year_end ? `Year-end on ${r.encash_on || 'Gross'}` : 'No'],
    ['Clubbable', Boolean(r.clubbable)],
    ['Max consecutive', n(r.max_consecutive) || ''],
    ['Approval chain', r.approval_chain],
    ['Validity', n(r.validity_days) ? `${n(r.validity_days)} days` : ''],
    ['Paid', r.paid_leave === false ? 'LOP' : 'Yes'],
    ['Applicable to', r.applicable_to || 'All'],
    ['Status', r.active === false ? 'Inactive' : 'Active'],
  ],
  group: 'Leave & holidays',
  endpoint: '/leave-types',
  listParams: { page: 1, page_size: 100 },
  module: 'leave',
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [
    [r.code, `${n(r.annual_days)} days`, r.credit].filter(Boolean).join(' · '),
    [r.approval_chain && `Approval: ${r.approval_chain}`, r.applicable_to && `For: ${r.applicable_to}`]
      .filter(Boolean)
      .join(' · '),
    r.paid_leave === false ? 'Unpaid' : 'Paid',
  ],
  statusOf: (r) => (r.active === false ? 'Inactive' : 'Active'),
  fields: [
    { key: 'name', label: 'Name', required: true, maxLength: 100, validate: (v) => nameError(v, 'Leave name') },
    { key: 'code', label: 'Code', disabled: true, placeholder: 'Auto-generated on save' },
    { key: 'annual_days', label: 'Leave balance', type: 'number', required: true, placeholder: 'Enter days' },
    {
      key: 'credit',
      label: 'Credit',
      type: 'select',
      options: ['Quarterly pro-rata', 'Monthly pro-rata', 'Annual upfront', 'On event'], // until the server answers
      optionsFrom: { endpoint: '/leave-types/credits', names: true },
    },
    {
      key: 'approval_chain',
      label: 'Approval chain',
      type: 'select',
      options: ['Manager', 'Manager → HR', 'HOD', 'HOD → HR', 'Manager → HOD → HR'], // until the server answers
      optionsFrom: { endpoint: '/leave-types/approval-chains', names: true },
    },
    { key: 'max_consecutive', label: 'Max consecutive (0 = none)', type: 'number', validate: wholeNumber },
    { key: 'validity_days', label: 'Validity days (comp-off)', type: 'number', validate: wholeNumber },
    { key: 'max_carry_forward', label: 'Max carry-forward', type: 'number' },
    { key: 'encash_on', label: 'Encash on', type: 'select', options: ['Gross', 'Basic'] },
    { key: 'applicable_to', label: 'Applicable to' },
    { key: 'encashable_at_year_end', label: 'Encashable at year end', type: 'boolean' },
    { key: 'clubbable', label: 'Clubbable with holidays / other leave', type: 'boolean' },
    { key: 'paid_leave', label: 'Paid leave', type: 'boolean' },
    { key: 'active', label: 'Active', type: 'boolean' },
  ],
  // New leave type: same defaults as the web "+ Leave type" button.
  toForm: (r) =>
    r
      ? {
          name: r.name ?? '',
          code: r.code ?? '',
          annual_days: String(n(r.annual_days)),
          credit: r.credit ?? '',
          approval_chain: r.approval_chain ?? '',
          max_consecutive: String(n(r.max_consecutive)),
          validity_days: String(n(r.validity_days)),
          max_carry_forward: String(n(r.max_carry_forward)),
          attachment_after_days: n(r.attachment_after_days), // not on the form (web keeps it too)
          encash_on: r.encash_on || 'Gross',
          applicable_to: r.applicable_to || 'All',
          encashable_at_year_end: Boolean(r.encashable_at_year_end),
          clubbable: Boolean(r.clubbable),
          paid_leave: r.paid_leave !== false,
          active: r.active !== false,
        }
      : {
          name: '',
          code: '',
          annual_days: '',
          credit: 'Quarterly pro-rata',
          approval_chain: 'Manager',
          max_consecutive: '0',
          validity_days: '0',
          max_carry_forward: '0',
          attachment_after_days: 0,
          encash_on: 'Gross',
          applicable_to: 'All',
          encashable_at_year_end: false,
          clubbable: true,
          paid_leave: true,
          active: true,
        },
  // leaveMasterAdapters.toPayload: empty code is never sent (server generates LT-001); leave_balance = annual.
  toPayload: (v) => {
    const body = {
      name: t(v.name),
      ...(t(v.code) ? { code: t(v.code) } : {}),
      annual_days: n(v.annual_days),
      credit: t(v.credit),
      approval_chain: t(v.approval_chain),
      max_consecutive: n(v.max_consecutive),
      validity_days: n(v.validity_days),
      attachment_after_days: n(v.attachment_after_days),
      max_carry_forward: n(v.max_carry_forward),
      encash_on: t(v.encash_on) || 'Gross',
      applicable_to: t(v.applicable_to) || 'All',
    };
    LEAVE_BOOLEANS.forEach((k) => (body[k] = Boolean(v[k])));
    body.leave_balance = n(v.annual_days);
    return body;
  },
  // Web saves an edit as PATCH with only the changed fields; code is never edited; leave_balance follows annual_days.
  updateMethod: 'patch-changed',
  patchSkip: ['code'],
  canDelete: true,
  // The server refuses to delete a type employees already have balances / requests for → offer to deactivate.
  deleteFallback: {
    match: /deactivate/i,
    label: 'Deactivate',
    message: 'This leave type is in use. Deactivate it instead? Employees will no longer see or apply for it.',
    body: { active: false },
  },
};
// ---------- pay grades ----------
const PAY_BANDS = [
  'Entry Level',
  'Individual Contributor',
  'Senior IC',
  'People Manager',
  'Management',
  'Executive / Leadership',
];
const amount = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN'));
const payGrades = {
  key: 'pay-grades',
  screen: 'master-data.payroll-statutory.pay-grades-bands',
  title: 'Pay Grade Definitions',
  desc: 'Grades and CTC bands — each grade maps to a salary structure in Salary configuration',
  singular: 'Pay Grade',
  plural: 'pay grades',
  codePrefix: 'PYD',
  icon: 'layers-outline',
  group: 'Payroll',
  endpoint: '/pay-grades',
  listParams: { page: 1, page_size: 100 },
  allPages: true,
  module: 'payroll',
  titleOf: (r) => r.grade_code ?? '',
  subtitleOf: (r) => [
    [r.code, r.band].filter(Boolean).join(' · '),
    `${r.currency ?? 'INR'} ${amount(r.minimum_ctc)} – ${amount(r.maximum_ctc)}`,
    r.description,
  ],
  statusOf: (r) => r.status ?? 'Active',
  fields: [
    {
      key: 'grade_code',
      label: 'Grade code',
      required: true,
      placeholder: 'e.g. G4',
      unique: true,
      uniqueError: (v) => `Grade code "${v}" already exists.`,
    },
    { key: 'band', label: 'Band', type: 'select', options: PAY_BANDS, required: true },
    { key: 'minimum_ctc', label: 'Minimum CTC', type: 'number', required: true },
    { key: 'maximum_ctc', label: 'Maximum CTC', type: 'number', required: true },
    { key: 'currency', label: 'Currency', type: 'select', options: ['INR', 'USD', 'AED', 'GBP'], defaultValue: 'INR' },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, defaultValue: 'Active' },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],
  // The server refuses a maximum below the minimum.
  validate: (v) =>
    t(v.minimum_ctc) && t(v.maximum_ctc) && Number(v.maximum_ctc) < Number(v.minimum_ctc)
      ? { maximum_ctc: 'Maximum CTC cannot be less than Minimum CTC.' }
      : {},
  toForm: (r) => ({
    grade_code: r.grade_code ?? '',
    band: r.band ?? '',
    minimum_ctc: String(r.minimum_ctc ?? ''),
    maximum_ctc: String(r.maximum_ctc ?? ''),
    currency: r.currency ?? 'INR',
    status: r.status ?? 'Active',
    description: r.description ?? '',
  }),
  toPayload: (v) => ({
    grade_code: t(v.grade_code),
    band: v.band,
    minimum_ctc: Number(v.minimum_ctc),
    maximum_ctc: Number(v.maximum_ctc),
    currency: v.currency || 'INR',
    status: v.status || 'Active',
    description: v.description || '',
  }),
  updateMethod: 'patch-changed',
  canDelete: true,
};
// ---------- awards (MasterTable: name + description) ----------
const awards = {
  key: 'awards',
  screen: 'master-data.documents.award-master',
  title: 'Award Master',
  desc: 'Recognition programmes available to managers',
  singular: 'Award',
  plural: 'awards',
  codePrefix: 'AWD',
  icon: 'trophy-outline',
  listParams: { page: 1, page_size: 100 },
  allPages: true,
  group: 'Recognition',
  endpoint: '/awards',
  listKeys: ['awards', 'data'],
  module: 'organization',
  idOf: (r) => r.id ?? r.award_id,
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [r.code, r.description],
  fields: [
    { key: 'name', label: 'Name', required: true, unique: true, placeholder: 'Enter name' },
    { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description' },
  ],
  toPayload: (v) => ({ name: t(v.name), description: t(v.description) }),
  updateMethod: 'patch-single-else-put',
  canDelete: true,
};
// ---------- onboarding documents (MasterTable withRequired; API is_mandatory, server code DOC-001) ----------
const onboardingDocuments = {
  key: 'onboarding-documents',
  screen: 'master-data.documents.onboarding-document-master',
  title: 'Onboarding Document Master',
  desc: 'Documents collected from candidates and new hires',
  singular: 'Document',
  plural: 'onboarding documents',
  icon: 'document-text-outline',
  allPages: true,
  viewOf: (r) => [
    ['Code', r.code],
    ['Name', r.name],
    ['Description', r.description],
    ['Required', (r.is_mandatory ?? r.required) ? 'Mandatory' : 'Optional'],
  ],
  group: 'Recruitment',
  endpoint: '/onboarding/documents',
  listParams: { page: 1, page_size: 100 },
  listKeys: ['documents', 'data'],
  module: 'recruitment',
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [r.code, r.description],
  badgeOf: (r) => ((r.is_mandatory ?? r.required) ? 'Mandatory' : 'Optional'),
  fields: [
    { key: 'name', label: 'Name', required: true, unique: true, placeholder: 'Enter name' },
    { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description' },
    {
      key: 'required',
      label: 'Mandatory document',
      type: 'boolean',
      hint: 'Employees must upload this during onboarding',
    },
  ],
  toForm: (r) => ({
    name: r.name ?? '',
    description: r.description ?? '',
    required: Boolean(r.is_mandatory ?? r.required),
  }),
  toPayload: (v) => ({ name: t(v.name), description: t(v.description), is_mandatory: Boolean(v.required) }),
  updateMethod: 'patch-single-else-put',
  canDelete: true,
};
// ---------- performance (PerformanceMasters.jsx) ----------
const INDICATOR_CATEGORIES = ['Productivity', 'Quality', 'Collaboration', 'Leadership', 'Customer'];
// Only the values the server accepts (it refuses Hours, Currency and Monthly).
const MEASUREMENT_UNITS = ['Number', 'Percentage', 'Score (1-5)'];
const FREQUENCIES = ['Quarterly', 'Half-Yearly', 'Annual'];
const nameStatusDesc = (extra) => ({
  group: 'Performance',
  module: 'performance',
  listParams: { skip: 0, limit: 100 }, // these three APIs page with skip / limit (10 without it)
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [r.code, r.description],
  statusOf: (r) => r.status,
  fields: [
    { key: 'name', label: 'Name', required: true },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],
  toPayload: (v) => ({ name: t(v.name), status: t(v.status), description: t(v.description) }),
  canDelete: true,
  ...extra,
});
const performanceIndicators = {
  key: 'performance-indicators',
  title: 'Performance Indicators',
  desc: 'Measurable indicators used across review cycles',
  singular: 'Indicator',
  plural: 'performance indicators',
  icon: 'stats-chart-outline',
  allPages: true,
  group: 'Performance',
  endpoint: '/performance-indicators',
  listParams: { page: 1, page_size: 100 },
  module: 'performance',
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [
    [r.code, r.category_name ?? r.category].filter(Boolean).join(' · '),
    `Target ${r.target_value ?? '—'} ${r.measurement_unit ?? ''}`.trim(),
    r.description,
  ],
  statusOf: (r) => r.status,
  fields: [
    { key: 'name', label: 'Name', required: true, placeholder: 'e.g. Sprint Velocity' },
    { key: 'category', label: 'Category', type: 'select', options: INDICATOR_CATEGORIES, required: true },
    { key: 'measurement_unit', label: 'Measurement Unit', type: 'select', options: MEASUREMENT_UNITS, required: true },
    {
      key: 'target_value',
      label: 'Target Value',
      required: true,
      placeholder: 'e.g. 38',
      validate: (v) => (t(v) === '' || !Number.isFinite(Number(t(v))) ? 'Target Value must be a number, e.g. 38.' : ''),
    },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
    { key: 'description', label: 'Description', type: 'textarea' },
  ],
  toForm: (r) => ({
    name: r.name ?? '',
    category: r.category_name ?? r.category ?? '',
    measurement_unit: r.measurement_unit ?? '',
    target_value: r.target_value == null ? '' : String(r.target_value),
    status: r.status ?? '',
    description: r.description ?? '',
  }),
  toPayload: (v) => ({
    name: t(v.name),
    category: t(v.category),
    measurement_unit: t(v.measurement_unit),
    target_value: Number(t(v.target_value)),
    status: t(v.status),
    description: t(v.description),
  }),
  // category_id looked up from /performance-indicators/categories; sent without it when the lookup fails.
  beforeSave: async (p) => {
    const id = await findPerformanceCategoryId(p.category);
    return id ? { ...p, category_id: id } : p;
  },
  canDelete: true,
};
// ---------- assessment parameters (recruitment scorecard) ----------
const ALL_ROLES = 'All roles';
const ASSESSMENT_GROUPS = [
  'Technical',
  'Behavioural',
  'Aptitude',
  'Attitude',
  'Communication',
  'Leadership',
  'Domain',
  'Culture fit',
];
const parseScale = (s) => {
  const v = Number(
    String(s ?? '')
      .split(/[-–]/)
      .pop(),
  );
  return Number.isFinite(v) && v > 0 ? v : 10;
};
const assessmentParameters = {
  key: 'assessment-parameters',
  screen: 'master-data.recruitment.assessment-evaluation-parameters',
  title: 'Candidate assessment parameters',
  singular: 'Parameter',
  plural: 'assessment parameters',
  addTitle: 'Assessment parameter',
  editTitle: 'Assessment parameter',
  formHint: () => 'Weight is relative to other active parameters.',
  icon: 'clipboard-outline',
  viewOf: (r) => [
    ['Parameter', r.name],
    ['Description', r.description],
    ['Group', r.group],
    ['Weight', `${Number(r.weight ?? 0)} %`],
    ['Scale', `1–${parseScale(r.scale)}`],
    ['Applies to', (Array.isArray(r.applies_to) ? r.applies_to : []).join(', ') || ALL_ROLES],
    ['Mandatory', Boolean(r.mandatory)],
    ['Active', r.is_active ?? true],
  ],
  group: 'Recruitment',
  endpoint: '/recruitment/assessment-parameters',
  listParams: { page: 1, page_size: 200 },
  module: 'recruitment',
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [
    [r.code, r.group, `${Number(r.weight ?? 0)} %`, `1–${parseScale(r.scale)}`].filter(Boolean).join(' · '),
    (Array.isArray(r.applies_to) ? r.applies_to : []).join(', ') || null,
    r.mandatory ? 'Mandatory' : null,
  ],
  statusOf: (r) => ((r.is_active ?? true) ? 'Active' : 'Inactive'),
  listNote: (rows) =>
    `Used in the recruitment scorecard; weights must total 100 % (currently ${rows
      .filter((r) => r.is_active ?? true)
      .reduce((s, r) => s + Number(r.weight ?? 0), 0)} %).`,
  fields: [
    { key: 'name', label: 'Name', required: true },
    { key: 'group', label: 'Group', type: 'select', options: ASSESSMENT_GROUPS },
    {
      key: 'weight',
      label: 'Weight %',
      type: 'number',
      validate: (v) => (Number(v) > 0 && Number(v) <= 100 ? '' : 'Weight must be between 1 and 100'),
    },
    {
      key: 'scale',
      label: 'Scale',
      type: 'select',
      options: [
        { label: '1–5', value: '5' },
        { label: '1–10', value: '10' },
      ],
    },
    { key: 'applies_to', label: 'Applies to (comma-separated job families)' },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'mandatory', label: 'Mandatory in every scorecard', type: 'boolean' },
  ],
  toForm: (r) =>
    r
      ? {
          name: r.name ?? '',
          group: r.group ?? '',
          weight: String(Number(r.weight ?? 0)),
          scale: String(parseScale(r.scale)),
          applies_to: (Array.isArray(r.applies_to) ? r.applies_to : []).filter((x) => x !== ALL_ROLES).join(', '),
          description: r.description ?? '',
          mandatory: Boolean(r.mandatory),
          active: r.is_active ?? true,
        }
      : {
          name: '',
          group: 'Technical',
          weight: '10',
          scale: '10',
          applies_to: '',
          description: '',
          mandatory: false,
          active: true,
        },
  toPayload: (v) => {
    const appliesTo = t(v.applies_to)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      name: t(v.name),
      group: v.group,
      weight: Number(v.weight),
      scale: `1-${Number(v.scale)}`,
      applies_to: appliesTo.length ? appliesTo : [ALL_ROLES],
      description: t(v.description),
      mandatory: Boolean(v.mandatory),
      is_active: Boolean(v.active),
    };
  },
  statusToggle: { suffix: '/status', field: 'is_active', isActive: (r) => r.is_active ?? true },
  canDelete: true,
};
// ---------- evaluation parameters (no DELETE endpoint) ----------
const evaluationParameters = {
  key: 'evaluation-parameters',
  screen: 'master-data.recruitment.assessment-evaluation-parameters',
  title: 'Employee evaluation parameters',
  desc: 'Rated by the employee (self) and the manager on every quarterly review and the annual appraisal.',
  singular: 'Parameter',
  plural: 'evaluation parameters',
  addTitle: 'Evaluation parameter',
  editTitle: 'Evaluation parameter',
  formHint: () => 'Shown on self-appraisal, manager review and goals.',
  icon: 'ribbon-outline',
  allPages: true,
  group: 'Performance',
  endpoint: '/performance/evaluation-parameters',
  listParams: { page: 1, page_size: 100 },
  module: 'performance',
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [
    [r.description, Array.isArray(r.for_roles) ? r.for_roles.join(', ') : r.for_roles].filter(Boolean).join(' · '),
    `${Number(r.weight ?? 0)} %`,
  ],
  statusOf: (r) => ((r.is_active ?? true) ? 'Active' : 'Inactive'),
  fields: [
    { key: 'name', label: 'Name', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    {
      key: 'weight',
      label: 'Weight %',
      type: 'number',
      validate: (v) => (Number(v) > 0 && Number(v) <= 100 ? '' : 'Weight must be more than 0 and at most 100'),
    },
    { key: 'for_roles', label: 'For roles' },
    { key: 'active', label: 'Active', type: 'boolean' },
  ],
  toForm: (r) =>
    r
      ? {
          name: r.name ?? '',
          description: r.description ?? '',
          weight: String(Number(r.weight ?? 0)),
          for_roles: Array.isArray(r.for_roles) ? r.for_roles.join(', ') : String(r.for_roles ?? 'All'),
          active: r.is_active ?? true,
        }
      : { name: '', description: '', weight: '10', for_roles: 'All', active: true },
  toPayload: (v) => {
    const roles = t(v.for_roles)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      name: t(v.name),
      description: t(v.description),
      weight: Number(v.weight),
      for_roles: roles.length ? roles : ['All'],
      is_active: Boolean(v.active),
    };
  },
  statusToggle: { suffix: '/status', field: 'is_active', isActive: (r) => r.is_active ?? true },
  canDelete: false,
};
// New items use the same toForm with no row (defaults like the web "+ Add" buttons).
leaveTypes.newForm = () => leaveTypes.toForm(null);
assessmentParameters.newForm = () => assessmentParameters.toForm(null);
evaluationParameters.newForm = () => evaluationParameters.toForm(null);
// ---------- dedicated screens ----------
const holidayCalendars = {
  key: 'holiday-calendars',
  screen: 'master-data.attendance-time.holiday-calendars',
  title: 'Holiday calendars',
  singular: 'Holiday calendar',
  group: 'Leave & holidays',
  endpoint: '/attendance/holiday-calendars',
  module: 'attendance',
  href: '/admin/masters/holiday-calendars',
  titleOf: (r) => r.holiday_title ?? '',
  fields: [],
};
const branches = {
  key: 'branches',
  title: 'Branches',
  singular: 'Branch',
  group: 'Organisation',
  endpoint: '/super-admin/branches',
  module: 'organization',
  href: '/admin/masters/branches',
  titleOf: (r) => r.name ?? '',
  fields: [],
};
const workday = {
  key: 'workday-configuration',
  screen: 'master-data.attendance-time.workday-configuration',
  title: 'Workday configuration',
  singular: 'Workday configuration',
  group: 'Attendance',
  module: 'attendance',
  href: '/admin/masters/workday',
  titleOf: () => '',
  fields: [],
};
const policies = {
  key: 'policies-circulars',
  screen: 'master-data.documents.policies-circulars',
  title: 'Policies & circulars',
  singular: 'Document',
  group: 'Documents',
  module: 'documents',
  href: '/admin/masters/policies',
  titleOf: () => '',
  fields: [],
};
const aboutCompany = {
  key: 'about-company',
  title: 'About company',
  singular: 'About company',
  group: 'Recruitment',
  module: 'recruitment',
  href: '/admin/masters/about-company',
  titleOf: () => '',
  fields: [],
};
export const EXTRA_MASTERS = [
  workday,
  policies,
  aboutCompany,
  branches,
  leaveTypes,
  holidayCalendars,
  payGrades,
  performanceIndicators,
  nameStatusDesc({
    key: 'indicator-categories',
    title: 'Indicator Categories',
    desc: 'Group indicators for reporting and weighting',
    singular: 'Category',
    plural: 'indicator categories',
    icon: 'layers-outline',
    endpoint: '/performance/indicator-categories',
  }),
  nameStatusDesc({
    key: 'goal-types',
    title: 'Goal Types',
    desc: 'Kinds of goals employees and managers can create',
    singular: 'Goal Type',
    plural: 'goal types',
    icon: 'flag-outline',
    endpoint: '/performance/goal-types',
    updateMethod: 'patch-changed',
  }),
  nameStatusDesc({
    key: 'review-cycles',
    title: 'Review Cycles',
    desc: 'Quarterly goal reviews and the annual appraisal window',
    singular: 'Cycle',
    plural: 'review cycles',
    icon: 'refresh-outline',
    endpoint: '/performance/review-cycles',
    subtitleOf: (r) => [r.code, r.frequency, r.description],
    fields: [
      { key: 'name', label: 'Name', required: true },
      { key: 'frequency', label: 'Frequency', type: 'select', options: FREQUENCIES, required: true },
      { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
    toPayload: (v) => ({
      name: t(v.name),
      frequency: t(v.frequency),
      status: t(v.status),
      description: t(v.description),
    }),
    updateMethod: 'patch-changed',
  }),
  evaluationParameters,
  assessmentParameters,
  onboardingDocuments,
  awards,
];
