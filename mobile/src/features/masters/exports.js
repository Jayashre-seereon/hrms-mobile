import { formValues } from './registry';

/**
 * Which masters can be exported, in which formats and with which columns — the same set as the web export buttons
 * (Department / Designation / Section / SimpleMasterPage CSV, AssetMasterTab PDF, MasterTable + CrudSection CSV & PDF).
 */
const dash = (v) => (v === '' || v == null ? '—' : v);

/** "SL No." tables: columns after the serial number, each with how to read it from a row. */
const numbered = (name, title, cols) => ({
  formats: ['csv'],
  build: (rows) => ({
    name,
    title,
    columns: ['SL No.', ...cols.map(([label]) => label)],
    rows: rows.map((r, i) => [i + 1, ...cols.map(([, read]) => read(r) ?? '')]),
  }),
});

const table = (m, columns, rowOf) => ({
  formats: ['csv', 'pdf'],
  build: (rows) => ({
    name: m.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
    title: m.title,
    subtitle: m.desc,
    summary: [{ label: 'Records', value: String(rows.length) }],
    columns,
    rows: rows.map(rowOf),
  }),
});

const nameOf = (r) => r.name ?? r.grade_code ?? r.type_name ?? '';

/** MasterTable on the web: Code, Name, Description (+ Required for onboarding documents). */
const TABLE_MASTERS = ['awards', 'termination-types', 'warning-types', 'complaint-types'];

/** CrudSection on the web: Code, then every form field. */
const CRUD_MASTERS = [
  'pay-grades',
  'job-locations',
  'job-types',
  'candidate-sources',
  'interview-types',
  'interview-rounds',
  'onboarding-checklists',
  'performance-indicators',
  'indicator-categories',
  'goal-types',
  'review-cycles',
];

const SPECIAL = {
  departments: () =>
    numbered('departments', 'Departments', [['Department Name', (r) => r.department_name ?? r.name]]),
  designations: () =>
    numbered('designations', 'Designations', [
      ['Designation Name', (r) => r.designation_name ?? r.name],
      ['Designation Code', (r) => r.designation_code],
      ['Designation Year', (r) => r.designation_year],
      ['Department', (r) => dash(r.department_name)],
      ['Type', (r) => dash({ hr: 'HR', manager: 'Manager', ceo: 'CEO' }[String(r.designation_type).toLowerCase()])],
    ]),
  'department-grades': () => numbered('grades', 'Grades', [['Grade Code', (r) => r.grade_code ?? r.name]]),
  'department-categories': () =>
    numbered('categories', 'Categories', [['Category Type', (r) => r.category_name ?? r.name]]),
  'department-sections': () =>
    numbered('sections', 'Sections', [
      ['Section Name', (r) => r.section_name ?? r.name],
      ['Section Code', (r) => r.section_code],
    ]),
  'asset-types': () => ({
    formats: ['pdf'],
    build: (rows) => ({
      name: 'asset-master',
      title: 'Asset Master',
      subtitle: 'Asset types with lifecycle rules',
      columns: ['Code', 'Type', 'Category', 'Serial', 'Life (yrs)', 'Dep. %', 'Custodian', 'Checklist items', 'Accessories', 'Active'],
      rows: rows.map((r) => [
        r.code,
        r.type_name,
        r.category,
        r.serial_number_required ? 'Required' : 'Optional',
        r.useful_life_years,
        r.depreciation_percentage,
        dash(r.custodian_department),
        r.condition_checklist?.length ?? 0,
        dash((r.default_accessories ?? []).map((a) => (typeof a === 'string' ? a : a?.name)).join(', ')),
        r.is_active === false ? 'No' : 'Yes',
      ]),
    }),
  }),
};

export function masterExport(m) {
  if (SPECIAL[m.key]) return SPECIAL[m.key]();
  if (TABLE_MASTERS.includes(m.key))
    return table(m, ['Code', 'Name', 'Description'], (r) => [r.code ?? r.id, nameOf(r), dash(r.description)]);
  if (m.key === 'onboarding-documents')
    return table(m, ['Code', 'Name', 'Description', 'Required'], (r) => [
      r.code ?? r.id,
      nameOf(r),
      dash(r.description),
      (r.is_mandatory ?? r.required) ? 'Mandatory' : 'Optional',
    ]);
  if (CRUD_MASTERS.includes(m.key)) {
    const fields = m.fields.filter((f) => !f.disabled);
    return table(m, ['Code', ...fields.map((f) => f.label)], (r) => {
      const v = formValues(m, r);
      return [r.code ?? r.id, ...fields.map((f) => (f.type === 'boolean' ? (v[f.key] ? 'Yes' : 'No') : dash(v[f.key])))];
    });
  }
  return null;
}
