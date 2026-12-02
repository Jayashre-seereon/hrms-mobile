/**
 * Master data registry — one entry per master. The screens in app/(app)/admin/masters are generic:
 * they read this config for the endpoint, list text and form fields.
 *
 * Field names / payloads mirror the web adapters:
 * - organization/{Grade,Category,Section}.jsx (SimpleMasterPage: `{ [fieldKey]: value }`)
 * - api/departmentApi.js, features/recruitment/data/recruitmentMasterAdapters.js,
 *   api/{job_type,candidate_source,interview_type,onboarding_checklist}.js,
 *   features/exit/data/terminationTypeAdapter.js, features/assets/data/assetMasterAdapter.js
 */
import { DESIGNATION_TYPES, designationNameError, designationYearError } from '@/api/admin/master-imports';
import { EXTRA_MASTERS } from './extra-masters';
import { nameError } from './validation';
/** Web NAME_INVALID_CHARS: letters and common punctuation only, no digits. */
const cleanName = (x) => x.replace(/[^\p{L}\s.&'()/-]/gu, '');
/** Web previewDepartmentCode / previewDesignationCode: the server gives the real code when the record is saved. */
const previewCode = (name) =>
  String(name ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);
const STATUSES = ['Active', 'Inactive'];
const t = (v) => String(v ?? '').trim();
const toApiTime = (v) => (/^\d{2}:\d{2}$/.test(t(v)) ? `${t(v)}:00` : t(v));
const fromApiTime = (v) => (v ? String(v).slice(0, 5) : '');
const designationType = (r) =>
  DESIGNATION_TYPES.find((x) => x.value === String(r.designation_type ?? '').toLowerCase())?.label;
const createdAt = (r) => Date.parse(r?.created_at ?? '') || 0;
const minutes = (v) => {
  const [h, m] = String(v || '00:00')
    .split(':')
    .map(Number);
  return h * 60 + m;
};
const ALL_ROWS = { page: 1, page_size: 100 };
/** The company configuration pages (web Grade / Category / Section / Department / Designation). */
const page = (extra) => ({
  form: 'page',
  serial: true,
  group: 'Organisation',
  allPages: true,
  listParams: ALL_ROWS,
  canDelete: true,
  ...extra,
});
/** name / description / status masters (web recruitment CrudSection). */
const nameDescStatus = (extra) => ({
  group: 'Recruitment',
  module: 'recruitment',
  allPages: true,
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [r.code, r.description],
  statusOf: (r) => r.status,
  listParams: ALL_ROWS,
  fields: [
    { key: 'name', label: 'Name', required: true },
    { key: 'description', label: 'Description', type: 'textarea' },
    { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
  ],
  toPayload: (v) => ({ name: t(v.name), description: t(v.description), status: v.status || 'Active' }),
  canDelete: true,
  ...extra,
});
/** name / description masters without status (web MasterTable: termination, warning, complaint types). */
const nameDesc = (extra) => ({
  group: 'Exit & cases',
  module: 'exit',
  allPages: true,
  titleOf: (r) => r.name ?? '',
  subtitleOf: (r) => [r.code, r.description],
  listParams: ALL_ROWS,
  fields: [
    { key: 'name', label: 'Name', required: true, unique: true, placeholder: 'Enter name' },
    { key: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description' },
  ],
  toPayload: (v) => ({ name: t(v.name), description: t(v.description) }),
  // Web MasterTable: PATCH when one field changed, otherwise PUT.
  updateMethod: 'patch-single-else-put',
  canDelete: true,
  ...extra,
});
const BASE_MASTERS = [
  // ---------- Organisation ----------
  page({
    key: 'department-grades',
    screen: 'master-data.company-configuration.department-grade',
    gateView: true, // web: the row's View needs the screen's View
    title: 'Department Grade Management',
    desc: 'Create and manage grades (GRD01, GRD02, …) across your organization.',
    singular: 'Grade',
    plural: 'grades',
    endpoint: '/department-grades',
    module: 'organization',
    icon: 'layers-outline',
    titleOf: (r) => r.grade_code ?? r.name ?? '',
    viewOf: (r) => [['Grade Code', r.grade_code ?? r.name]],
    fields: [
      {
        key: 'grade_code',
        label: 'Grade Code',
        required: true,
        unique: true,
        uniqueError: () => 'This grade code already exists.',
        placeholder: 'e.g. GRD01',
        maxLength: 30,
        uppercase: true,
      },
    ],
  }),
  page({
    key: 'department-categories',
    screen: 'master-data.company-configuration.category',
    gateView: true, // web: the row's View needs the screen's View
    title: 'Category Management',
    desc: 'Create and manage category types (Managerial, Skilled, Semi-skilled, …).',
    singular: 'Category',
    plural: 'categories',
    endpoint: '/department-categories',
    module: 'organization',
    icon: 'pricetags-outline',
    titleOf: (r) => r.category_name ?? r.name ?? '',
    viewOf: (r) => [['Category Type', r.category_name ?? r.name]],
    fields: [
      {
        key: 'category_name',
        label: 'Category Type',
        required: true,
        unique: true,
        uniqueError: () => 'This category type already exists.',
        placeholder: 'e.g. Managerial',
        maxLength: 100,
      },
    ],
  }),
  page({
    key: 'department-sections',
    screen: 'master-data.company-configuration.department-section',
    title: 'Department Section Management',
    desc: 'Create and manage sections within your departments.',
    singular: 'Section',
    plural: 'sections',
    endpoint: '/department-sections',
    module: 'organization',
    titleOf: (r) => r.section_name ?? r.name ?? '',
    icon: 'git-network-outline',
    subtitleOf: (r) => [r.section_code],
    viewOf: (r) => [
      ['Section Name', r.section_name ?? r.name],
      ['Section Code', r.section_code],
    ],
    fields: [
      {
        key: 'section_name',
        label: 'Section Name',
        required: true,
        unique: true,
        uniqueError: () => 'This section name already exists.',
        placeholder: 'Enter section name',
        maxLength: 100,
        clean: cleanName,
        validate: (v) => nameError(v, 'Section name'),
      },
      {
        key: 'section_code',
        label: 'Section Code',
        required: true,
        unique: true,
        uniqueError: () => 'This section code already exists.',
        uppercase: true,
        placeholder: 'e.g. SEC01',
        maxLength: 30,
        clean: (x) => x.replace(/[^A-Z0-9_-]/g, ''),
        validate: (v) =>
          /^[A-Z0-9][A-Z0-9_-]*$/.test(t(v)) ? '' : 'Section code can only contain letters, digits, - and _.',
      },
    ],
  }),
  page({
    key: 'departments',
    screen: 'master-data.company-configuration.department',
    gateView: true, // web: the row's View needs the screen's View
    title: 'Department Management',
    desc: 'Create and manage departments across your organization.',
    singular: 'Department',
    plural: 'departments',
    endpoint: '/departments',
    // The API answers A→Z and has no sort option: newest first here, so a department just added is on top (web).
    sort: (a, b) => createdAt(b) - createdAt(a),
    canImport: true,
    module: 'organization',
    icon: 'business-outline',
    titleOf: (r) => r.department_name ?? r.name ?? '',
    subtitleOf: (r) => [
      r.department_code,
      [
        r.grade_name,
        r.category_name ?? r.category?.category_name,
        r.section_name ?? r.section?.section_name,
      ]
        .filter(Boolean)
        .join(' · '),
    ],
    viewOf: (r) => [
      ['Department Name', r.department_name ?? r.name],
      ['Department Code', r.department_code],
      ['Department Grade', r.grade_name],
      ['Category', r.category_name],
      ['Section Name', r.section_name],
      ['Section Code', r.section_code],
    ],
    // Only the name is required. The section is one record, picked by its name or by its code (web: two lists).
    fields: [
      {
        key: 'grade_id',
        label: 'Department Grade',
        type: 'select',
        emptyLabel: 'None',
        optionsFrom: { endpoint: '/department-grades', labelKey: 'grade_code', allPages: true },
      },
      {
        key: 'category_id',
        label: 'Category',
        type: 'select',
        emptyLabel: 'None',
        optionsFrom: { endpoint: '/department-categories', labelKey: 'category_name', allPages: true },
      },
      {
        key: 'section_id',
        label: 'Section Name',
        type: 'select',
        emptyLabel: 'None',
        optionsFrom: { endpoint: '/department-sections', labelKey: 'section_name', allPages: true },
      },
      {
        id: 'section_code',
        key: 'section_id',
        label: 'Section Code',
        type: 'select',
        emptyLabel: 'None',
        optionsFrom: { endpoint: '/department-sections', labelKey: 'section_code', allPages: true },
      },
      {
        key: 'department_name',
        label: 'Department Name',
        required: true,
        unique: true,
        maxLength: 100,
        placeholder: 'Enter department name',
        clean: cleanName,
        validate: (v) => nameError(v, 'Department name'),
      },
      {
        key: 'department_code',
        label: 'Department Code',
        disabled: true,
        placeholder: 'Auto-generated from department name',
        preview: (v) => previewCode(v.department_name),
        hint: 'Auto-filled from the name. The final code is given when you save.',
      },
    ],
    toForm: (r) => ({
      department_name: r.department_name ?? '',
      department_code: r.department_code ?? '',
      grade_id: String(r.grade_id ?? r.grade?.id ?? ''),
      category_id: String(r.category_id ?? r.category?.id ?? ''),
      section_id: String(r.section_name_id ?? r.section_code_id ?? r.section_id ?? r.section?.id ?? ''),
    }),
    // The server generates department_code and refuses a request that sends it. Empty choices are left out; the
    // section goes twice (section_code_id / section_name_id).
    toPayload: (v) => ({
      department_name: t(v.department_name),
      ...(v.grade_id ? { grade_id: v.grade_id } : {}),
      ...(v.category_id ? { category_id: v.category_id } : {}),
      ...(v.section_id ? { section_code_id: v.section_id, section_name_id: v.section_id } : {}),
    }),
  }),
  page({
    key: 'designations',
    screen: 'master-data.company-configuration.designation',
    gateView: true, // web: the row's View needs the screen's View
    title: 'Designation Management',
    desc: 'Create and manage designations within your departments.',
    singular: 'Designation',
    plural: 'designations',
    search: 'Search designation or department',
    endpoint: '/super-admin/designations',
    listParams: { page: 1, page_size: 200 },
    // The API always answers A→Z: newest first, so a designation just added is on top (web).
    sort: (a, b) => createdAt(b) - createdAt(a),
    canImport: true,
    module: 'employee', // backend: employee.edit
    icon: 'briefcase-outline',
    viewOf: (r) => [
      ['Department', r.department_name],
      ['Designation Name', r.designation_name ?? r.name],
      ['Designation Code', r.designation_code],
      ['Designation Year', r.designation_year],
      ['Designation type', designationType(r)],
    ],
    titleOf: (r) => r.designation_name ?? r.name ?? '',
    subtitleOf: (r) => [
      [r.designation_code, r.designation_year != null ? `Year ${r.designation_year}` : null].filter(Boolean).join(' · '),
      r.department_name,
    ],
    badgeOf: designationType,
    fields: [
      {
        key: 'department',
        label: 'Department',
        type: 'select',
        emptyLabel: 'Select department (Optional)',
        hintIfEmpty:
          'No departments available. You can still create a designation without selecting a department.',
        optionsFrom: {
          endpoint: '/departments',
          labelKey: 'department_name',
          valueKey: 'department_name',
          allPages: true,
        },
      },
      {
        key: 'designation_name',
        label: 'Designation Name',
        required: true,
        placeholder: 'e.g. Software Engineer',
        maxLength: 100,
        validate: designationNameError,
      },
      {
        key: 'designation_code',
        label: 'Designation Code',
        disabled: true,
        placeholder: 'Auto-generated from designation name',
        preview: (v) => previewCode(v.designation_name),
        hint: 'Auto-filled from the name. The final code is given when you save.',
      },
      {
        key: 'designation_year',
        label: 'Promotional Year',
        type: 'number',
        placeholder: 'e.g. 3',
        validate: designationYearError,
      },
      {
        key: 'designation_type',
        label: 'Designation type (Optional)',
        type: 'select',
        emptyLabel: 'None',
        options: DESIGNATION_TYPES,
        hint: 'People with an HR or Manager type are listed in the HR and Manager pickers.',
      },
    ],
    // The same name may exist once in each department (web).
    validate: (v, { others }) => {
      const same = (a, b) => t(a).toLowerCase() === t(b).toLowerCase();
      const clash = others.some(
        (r) => same(r.designation_name ?? r.name, v.designation_name) && same(r.department_name, v.department),
      );
      if (!clash) return {};
      return {
        designation_name: v.department
          ? 'This designation already exists in the selected department.'
          : 'This designation already exists without a department.',
      };
    },
    toForm: (r) => ({
      designation_name: r.designation_name ?? r.name ?? '',
      designation_code: r.designation_code ?? '',
      designation_year: r.designation_year == null ? '' : String(r.designation_year),
      department:
        r.department_name ??
        (typeof r.department === 'string' ? r.department : (r.department?.department_name ?? r.department?.name)) ??
        '',
      designation_type: String(r.designation_type ?? '').toLowerCase(),
      is_active: r.is_active ?? true,
    }),
    // designation_code is generated by the backend and never sent.
    toPayload: (v) => ({
      designation_name: t(v.designation_name),
      department: v.department || null,
      designation_type: v.designation_type || null,
      designation_year: t(v.designation_year) === '' ? null : Number(v.designation_year),
      is_active: v.is_active ?? true,
    }),
  }),
  // ---------- Attendance ----------
  {
    key: 'shifts',
    screen: 'master-data.attendance-time.shift-management',
    form: 'page',
    title: 'Shift management',
    singular: 'Shift',
    plural: 'shifts',
    group: 'Attendance',
    endpoint: '/attendance/shifts',
    listParams: ALL_ROWS,
    allPages: true,
    module: 'attendance',
    icon: 'time-outline',
    addTitle: 'Create Shift',
    editTitle: 'Edit Shift',
    formHint: (editing) =>
      editing ? 'Update the shift timings and break window.' : 'Define shift timings and an optional break window.',
    titleOf: (r) => r.shift_name ?? r.name ?? '',
    subtitleOf: (r) => [
      [r.code, r.office_name].filter(Boolean).join(' · '),
      `${fromApiTime(r.start_time)} — ${fromApiTime(r.end_time)}`,
      r.break_time_enabled
        ? `Break ${fromApiTime(r.break_start_time)} — ${fromApiTime(r.break_end_time)}`
        : 'No scheduled break',
    ],
    badgeOf: (r) => `${Number(r.assigned_employees_count ?? 0)} staff`,
    listNote: (rows) =>
      `${rows.length} shifts configured · ${rows.filter((r) => r.break_time_enabled).length} with scheduled breaks`,
    viewOf: (r) => [
      ['Shift Code / ID', r.code ?? r.id],
      ['Shift Name', r.shift_name],
      ['Office', r.office_name],
      ['Start Time', fromApiTime(r.start_time)],
      ['End Time', fromApiTime(r.end_time)],
      ['Break Enabled', Boolean(r.break_time_enabled)],
      ...(r.break_time_enabled
        ? [
            ['Break Start', fromApiTime(r.break_start_time)],
            ['Break End', fromApiTime(r.break_end_time)],
          ]
        : []),
      ['Assigned Employees', Number(r.assigned_employees_count ?? 0)],
    ],
    fields: [
      {
        key: 'shift_name',
        label: 'Shift name',
        required: true,
        unique: true,
        uniqueError: () => 'A shift with this name already exists.',
        placeholder: 'e.g. Evening Shift',
        maxLength: 100,
      },
      {
        key: 'office_name',
        label: 'Office (optional)',
        type: 'select',
        emptyLabel: 'No specific office',
        optionsFrom: { endpoint: '/attendance/shifts/offices/dropdown', names: true },
      },
      { key: 'start_time', label: 'Start time', type: 'time', required: true },
      { key: 'end_time', label: 'End time', type: 'time', required: true },
      { key: 'break_time_enabled', label: 'Break time', type: 'boolean', hint: 'Add a break window in between the shift' },
      { key: 'break_start_time', label: 'Break start', type: 'time', required: true, showIf: (v) => !!v.break_time_enabled },
      { key: 'break_end_time', label: 'Break end', type: 'time', required: true, showIf: (v) => !!v.break_time_enabled },
    ],
    validate: (v) => {
      if (!v.start_time || !v.end_time) return {};
      const after = (from, to) => (minutes(to) - minutes(from) + 1440) % 1440;
      const span = after(v.start_time, v.end_time); // an end before the start is the next day
      if (span === 0) return { end_time: 'Start and end time cannot be the same.' };
      const [from, to] = [v.break_start_time, v.break_end_time];
      if (!v.break_time_enabled || !from || !to) return {};
      const outside = [from, to].some((x) => after(v.start_time, x) > span);
      return outside || from === to || after(from, to) >= span
        ? { break_end_time: 'The break must fall inside the shift and end after it starts.' }
        : {};
    },
    newForm: () => ({
      shift_name: '',
      office_name: '',
      start_time: '09:30',
      end_time: '18:30',
      break_time_enabled: true,
      break_start_time: '13:00',
      break_end_time: '13:45',
    }),
    toForm: (r) => ({
      shift_name: r.shift_name ?? '',
      office_name: r.office_name ?? '',
      start_time: fromApiTime(r.start_time),
      end_time: fromApiTime(r.end_time),
      break_time_enabled: Boolean(r.break_time_enabled),
      break_start_time: fromApiTime(r.break_start_time) || '13:00',
      break_end_time: fromApiTime(r.break_end_time) || '13:45',
    }),
    toPayload: (v) => ({
      shift_name: t(v.shift_name),
      office_name: t(v.office_name),
      start_time: toApiTime(v.start_time),
      end_time: toApiTime(v.end_time),
      break_time_enabled: Boolean(v.break_time_enabled),
      ...(v.break_time_enabled
        ? { break_start_time: toApiTime(v.break_start_time), break_end_time: toApiTime(v.break_end_time) }
        : {}),
      is_active: true,
    }),
    canDelete: true,
  },
  // ---------- Recruitment ----------
  nameDescStatus({
    key: 'job-types',
    screen: 'master-data.recruitment.job-types',
    title: 'Job Type',
    desc: 'Employment types used across job postings.',
    singular: 'Job Type',
    plural: 'job types',
    codePrefix: 'JT',
    icon: 'briefcase-outline',
    endpoint: '/recruitment/job-types',
  }),
  nameDescStatus({
    key: 'candidate-sources',
    screen: 'master-data.recruitment.job-sources',
    title: 'Candidate Sources',
    desc: 'Where your applicants come from.',
    singular: 'Source',
    plural: 'candidate sources',
    codePrefix: 'CS',
    icon: 'people-outline',
    endpoint: '/recruitment/candidate-sources',
  }),
  nameDescStatus({
    key: 'interview-types',
    screen: 'master-data.recruitment.interview-types',
    title: 'Interview Types',
    desc: 'Modes in which interviews are conducted.',
    singular: 'Interview Type',
    plural: 'interview types',
    codePrefix: 'IT',
    icon: 'chatbubbles-outline',
    endpoint: '/recruitment/interview-types',
  }),
  nameDescStatus({
    key: 'interview-rounds',
    screen: 'master-data.recruitment.interview-rounds-stages',
    title: 'Interview Rounds',
    desc: 'Rounds mapped to a specific job opening.',
    singular: 'Round',
    plural: 'interview rounds',
    icon: 'list-outline',
    endpoint: '/recruitment/interview-rounds',
    subtitleOf: (r) => [r.code, r.job_name, r.description],
    fields: [
      { key: 'name', label: 'Name', required: true, maxLength: 150 },
      { key: 'job_name', label: 'Job', required: true, placeholder: 'Senior Frontend Engineer', maxLength: 200 },
      { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
    toPayload: (v) => ({
      name: t(v.name),
      job_name: t(v.job_name),
      status: v.status || 'Active',
      description: t(v.description),
    }),
  }),
  nameDescStatus({
    key: 'job-locations',
    screen: 'master-data.recruitment.job-locations',
    title: 'Job Locations',
    desc: 'Used when publishing job postings.',
    singular: 'Location',
    plural: 'job locations',
    icon: 'location-outline',
    endpoint: '/recruitment/job-locations',
    subtitleOf: (r) => [
      r.code,
      r.address,
      [r.city, r.state, r.country, r.postal_code].filter(Boolean).join(', '),
      r.remote_work ? `Remote work: ${r.remote_work}` : null,
    ],
    fields: [
      { key: 'name', label: 'Name', required: true, maxLength: 150 },
      { key: 'address', label: 'Address', maxLength: 500 },
      { key: 'city', label: 'City', required: true, maxLength: 100 },
      { key: 'state', label: 'State', maxLength: 100 },
      { key: 'country', label: 'Country', required: true, maxLength: 100 },
      { key: 'postal_code', label: 'Postal Code', maxLength: 30 },
      { key: 'remote_work', label: 'Remote Work', type: 'select', options: ['Yes', 'No'], required: true },
      { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
    ],
    toPayload: (v) => ({
      name: t(v.name),
      address: t(v.address),
      city: t(v.city),
      state: t(v.state),
      country: t(v.country),
      postal_code: t(v.postal_code),
      remote_work: v.remote_work || 'No',
      status: v.status || 'Active',
    }),
  }),
  nameDescStatus({
    key: 'onboarding-checklists',
    screen: 'master-data.recruitment.onboarding-checklists',
    title: 'Onboarding Checklists',
    desc: 'Tasks completed before a candidate becomes an employee.',
    singular: 'Checklist',
    plural: 'onboarding checklists',
    codePrefix: 'OC',
    icon: 'checkbox-outline',
    endpoint: '/recruitment/onboarding-checklists',
    titleOf: (r) => r.checklist_name ?? r.name ?? '',
    subtitleOf: (r) => [r.code, Array.isArray(r.items) ? r.items.join(', ') : r.items, r.description],
    fields: [
      { key: 'checklist_name', label: 'Checklist Name', required: true },
      {
        key: 'items',
        label: 'Items (comma separated)',
        type: 'textarea',
        required: true,
        placeholder: 'Offer signed, BGV, Asset allocation',
        validate: (v) => (/[^\s,]/.test(String(v ?? '')) ? '' : 'Items (comma separated) is required.'),
      },
      { key: 'status', label: 'Status', type: 'select', options: STATUSES, required: true, defaultValue: 'Active' },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
    toForm: (r) => ({
      checklist_name: r.checklist_name ?? r.name ?? '',
      items: Array.isArray(r.items) ? r.items.join(', ') : (r.items ?? ''),
      description: r.description ?? '',
      status: r.status ?? 'Active',
    }),
    toPayload: (v) => ({
      checklist_name: t(v.checklist_name),
      items: t(v.items)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      description: t(v.description),
      status: v.status || 'Active',
    }),
  }),
  // ---------- Exit & cases ----------
  nameDesc({
    key: 'termination-types',
    screen: 'master-data.exit-cases-grievance.termination-types',
    title: 'Termination Types',
    desc: 'Categories used in the employee termination form',
    singular: 'Termination Type',
    plural: 'termination types',
    icon: 'person-remove-outline',
    endpoint: '/termination-types',
  }),
  nameDesc({
    key: 'warning-types',
    screen: 'master-data.exit-cases-grievance.warning-types',
    title: 'Warning Types',
    desc: 'Categories used when issuing warnings',
    singular: 'Warning Type',
    plural: 'warning types',
    icon: 'warning-outline',
    endpoint: '/warning-types',
  }),
  nameDesc({
    key: 'complaint-types',
    title: 'Complaint Types',
    desc: 'Categories used when logging complaints',
    singular: 'Complaint Type',
    plural: 'complaint types',
    icon: 'chatbox-ellipses-outline',
    endpoint: '/complaint-types',
  }),
  // ---------- Assets ----------
  {
    key: 'asset-types',
    screen: 'master-data.assets.asset-master',
    title: 'Asset types',
    singular: 'Asset type',
    group: 'Assets',
    endpoint: '/assets/asset-types',
    module: 'assets',
    titleOf: (r) => r.type_name ?? r.name ?? '',
    subtitleOf: (r) => [r.code, r.category, r.custodian_department],
    statusOf: (r) => (r.is_active === false ? 'Inactive' : 'Active'),
    fields: [
      { key: 'code', label: 'Code', required: true, uppercase: true },
      { key: 'type_name', label: 'Type name', required: true },
      {
        key: 'category',
        label: 'Category',
        type: 'select',
        required: true,
        optionsFrom: { endpoint: '/assets/asset-types/categories', labelKey: 'name', valueKey: 'name' },
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'useful_life_years', label: 'Useful life (years)', type: 'number', defaultValue: '1' },
      { key: 'depreciation_percentage', label: 'Depreciation %', type: 'number', defaultValue: '0' },
      { key: 'custodian_department', label: 'Custodian department' },
      { key: 'default_return_period_days', label: 'Default return period (days)', type: 'number', defaultValue: '0' },
      { key: 'serial_number_required', label: 'Serial number required', type: 'boolean', defaultValue: false },
      { key: 'is_active', label: 'Active', type: 'boolean', defaultValue: true },
    ],
    toForm: (r) => ({
      code: r.code ?? '',
      type_name: r.type_name ?? '',
      category: r.category ?? '',
      description: r.description ?? '',
      useful_life_years: String(r.useful_life_years ?? 1),
      depreciation_percentage: String(r.depreciation_percentage ?? 0),
      custodian_department: r.custodian_department ?? '',
      default_return_period_days: String(r.default_return_period_days ?? 0),
      serial_number_required: Boolean(r.serial_number_required),
      is_active: r.is_active ?? true,
      // kept so an edit does not wipe them (not editable on mobile)
      condition_checklist: r.condition_checklist ?? [],
      default_accessories: r.default_accessories ?? [],
    }),
    toPayload: (v) => ({
      code: t(v.code).toUpperCase(),
      type_name: t(v.type_name),
      category: v.category,
      description: t(v.description),
      useful_life_years: Number(v.useful_life_years) || 0,
      depreciation_percentage: Number(v.depreciation_percentage) || 0,
      custodian_department: t(v.custodian_department),
      default_return_period_days: Number(v.default_return_period_days) || 0,
      serial_number_required: Boolean(v.serial_number_required),
      is_active: Boolean(v.is_active),
      condition_checklist: v.condition_checklist ?? [],
      default_accessories: v.default_accessories ?? [],
    }),
    canDelete: true,
  },
];
export const MASTERS = [...BASE_MASTERS, ...EXTRA_MASTERS];
export const MASTER_GROUPS = [
  'Organisation',
  'Leave & holidays',
  'Attendance',
  'Payroll',
  'Performance',
  'Recruitment',
  'Exit & cases',
  'Assets',
  'Documents',
  'Recognition',
];
/**
 * Backend module that guards each master's API (app/api/v1/router.py → require_module). A master whose module is
 * not enabled for the company answers 403 "Module not enabled", so the menu hides it (web: permitted_modules).
 * null = no module guard (always shown).
 */
const GROUP_MODULE = {
  Organisation: ['employee'],
  'Leave & holidays': ['leave'],
  Attendance: ['attendance'],
  Payroll: ['payroll'],
  Performance: ['performance'],
  Recruitment: ['recruitment'],
  Assets: ['assets'],
  Documents: ['documents'],
  Recognition: ['engagement'],
};
const KEY_MODULE = {
  branches: null,
  'holiday-calendars': ['attendance', 'leave'],
  'onboarding-checklists': ['employee'],
  'onboarding-documents': ['employee'],
  'termination-types': ['exit'],
  'warning-types': ['employee'],
  'complaint-types': ['helpdesk'],
};
export const masterModules = (m) => (m.key in KEY_MODULE ? KEY_MODULE[m.key] : (GROUP_MODULE[m.group] ?? null));

export const rowId = (m, row) => String(m.idOf ? m.idOf(row) : row?.id);
/** Lower-case plural of a master ("departments"), for totals, search and empty texts. */
export const pluralOf = (m) => m.plural ?? m.title.toLowerCase();
/** Rows as the web lists them: in its order, with its display-only codes (JT-01, AWD-01 …) where it makes them up. */
export function masterRows(m, rows) {
  const sorted = m.sort ? [...rows].sort(m.sort) : rows;
  if (!m.codePrefix) return sorted;
  return sorted.map((r, i) => ({ ...r, code: `${m.codePrefix}-${String(i + 1).padStart(2, '0')}` }));
}
/** The web's form titles and button: "Add / Update Grade" + "Create Grade", "Add / Edit Source" + "Save". */
export function formTexts(m, editing) {
  const isPage = m.form === 'page';
  if (editing) return { title: m.editTitle ?? `${isPage ? 'Update' : 'Edit'} ${m.singular}`, save: 'Save Changes' };
  return { title: m.addTitle ?? `Add ${m.singular}`, save: isPage ? `Create ${m.singular}` : 'Save' };
}
export const getMaster = (key) => MASTERS.find((m) => m.key === key);
/** Default form values for a master (new item, or from an existing row). */
export function formValues(m, row) {
  if (row && m.toForm) return m.toForm(row);
  if (!row && m.newForm) return m.newForm();
  return Object.fromEntries(
    m.fields.map((f) => {
      const v = row?.[f.key];
      if (f.type === 'boolean') return [f.key, row ? Boolean(v) : Boolean(f.defaultValue)];
      return [f.key, v != null ? String(v) : (f.defaultValue ?? '')];
    }),
  );
}
/** Request body for a master. */
export function payloadOf(m, values) {
  if (m.toPayload) return m.toPayload(values);
  return Object.fromEntries(
    m.fields
      .filter((f) => !f.showIf || f.showIf(values))
      .map((f) => {
        const v = values[f.key];
        if (f.type === 'boolean') return [f.key, Boolean(v)];
        if (f.type === 'number') return [f.key, Number(v) || 0];
        const s = t(v);
        return [f.key, f.uppercase ? s.toUpperCase() : s];
      }),
  );
}
