#!/usr/bin/env node
/**
 * Copies the web app's sample-data logic into src/web, so the screens that have no server in the web behave the same
 * in mobile. Run `npm run sync:web` after the web changes. The web project is only read.
 *
 * Add a data module to ENTRIES when a new screen needs it; everything it imports comes along.
 */
const fs = require('fs');
const path = require('path');

const WEB = path.resolve(__dirname, '../../../hrms-frontenddev/src');
const OUT = path.resolve(__dirname, '../src/web');

const ENTRIES = Object.entries({
  administration: 'appearance approval-chain approval-data archive-data brand-config',
  assets: 'asset-data',
  attendance: 'attendance-data attendance-live attendance-pattern attendance-self shift-timing',
  auth: 'auth-session emp-session module-access rbac-store rbac user-store',
  communications: 'announcement-data employee-alerts notifications-data ack-data',
  employees: 'employee-directory hr-data people-cases probation-data wage-workers work-order-data',
  exit: 'exit-data hr-policy separation-data',
  finance: 'claims-data finance-data',
  helpdesk: 'helpdesk-data',
  leave: 'leave-engine',
  organization:
    'branch-session dept-data doc-master group-data handbook-data hr-masters hr-partner manager-data org-hierarchy tenancy',
  payroll:
    'contributions-data declaration-data form12b loans-data payroll-engine payroll-reports salary-engine statutory-data statutory-filings tax-data',
  performance:
    'appraisal-data appraisal-workflow-data goals-data hr-review-data performance-config performance-data pip-data self-appraisal training-assign',
  platform: 'feature-catalog group-transfer-data integrations-config-data',
  projects: 'project-data task-data',
  recruitment: 'recruitment-data recruitment-store',
  reports: 'reporting',
  travel: 'compoff-data tour-data',
})
  .flatMap(([area, names]) => names.split(' ').map((n) => `features/${area}/data/${n}.js`))
  .concat('lib/attachments.js', 'lib/export-utils.js');

/** Written by hand in src/web: they depend on the browser or on the web's own server client. */
const OWN = new Set([
  'features/auth/data/session-store.js',
  'features/auth/hooks/usePermission.jsx',
  'api/SuperAdmin_axios.js',
  'api/meApi.js',
]);

/** Browser-only pieces of a copied file → the phone's version (src/web/lib/export-platform.js). */
const PATCHES = {
  'lib/export-utils.js': [
    [/function download\(blob, filename\) \{[\s\S]*?\n\}\n/, ''],
    [
      /download\(new Blob\(\[(\w+)\], \{ type: "([^";]+)[^"]*" \}\), (`[^`]+`)\);/g,
      'saveFile($1, $3, "$2");',
    ],
    [
      /function printDocument\(html, brand, title, landscape = false\) \{[\s\S]*?\n\}\n/,
      `function printDocument(html, brand, title, landscape = false) {
  return showDocument(
    \`<!doctype html><html><head><meta charset="utf-8" /><title>\${esc(title)}</title><style>\${pageStyles(brand, landscape)} html, body { background: #ffffff; }</style></head><body><div class="page">\${html}</div></body></html>\`,
    title,
    landscape,
  );
}
`,
    ],
    [/^(import )/m, 'import { saveFile, showDocument } from "@/web/lib/export-platform";\n$1'],
  ],
};

/** Definitions of helpers a web file uses but no longer defines (taken from the web commit that last had them). */
const SHIMS = {
  'features/auth/data/module-access.js': {
    // web commit 8018049
    moduleGrantedByRole: `const moduleGrantedByRole = (moduleKey, modules, permissions) =>
  (Array.isArray(modules) ? modules : []).some((module) => module.key === moduleKey &&
    (module.submodules ?? []).some((submodule) => (submodule.screens ?? []).some((screen) => screen.view))) ||
  (Array.isArray(permissions) && permissions.some((permission) => String(permission).startsWith(\`\${moduleKey}.\`)));`,
  },
};

const EXTENSIONS = ['', '.js', '.jsx', '/index.js', '/index.jsx'];
function locate(from, spec) {
  const base = spec.startsWith('@/')
    ? spec.slice(2)
    : spec.startsWith('.')
      ? path.posix.join(path.posix.dirname(from), spec)
      : null;
  if (base === null) return null; // a package
  const found = EXTENSIONS.map((e) => base + e).find((p) => {
    const full = path.join(WEB, p);
    return fs.existsSync(full) && fs.statSync(full).isFile();
  });
  if (!found) throw new Error(`${from}: cannot find "${spec}"`);
  return found;
}

const SPEC = /(\bfrom\s+|\bimport\s*\(\s*|^\s*import\s+)(["'])((?:@\/|\.)[^"']*)\2/gm;
const done = new Set();
const queue = [...ENTRIES];
if (!fs.existsSync(WEB)) throw new Error(`The web project is not at ${WEB}`);

while (queue.length) {
  const rel = queue.pop();
  if (done.has(rel) || OWN.has(rel)) continue;
  done.add(rel);
  const source = fs.readFileSync(path.join(WEB, rel), 'utf8').replace(/\r\n/g, '\n');
  if (rel.endsWith('.json')) {
    fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true });
    fs.writeFileSync(path.join(OUT, rel), source);
    continue;
  }
  let code = source
    .replace(SPEC, (all, lead, quote, spec) => {
      const target = locate(rel, spec);
      queue.push(target);
      return `${lead}${quote}@/web/${target.replace(/(\/index)?\.jsx?$/, '')}${quote}`;
    })
    // web font files: phones use their own fonts
    .replace(/import\(\s*(["'])@fontsource[^"']*\1\s*\)/g, 'Promise.resolve()')
    .replace(/import\.meta\.env\??\.DEV/g, '__DEV__')
    .replace(/import\.meta\.env\??\.\w+/g, 'undefined');
  if (/import\.meta/.test(code)) throw new Error(`${rel}: unhandled import.meta (update this script)`);
  // Helpers the web file calls without defining them (a web bug): add the web's last definition.
  for (const [name, definition] of Object.entries(SHIMS[rel] ?? {})) {
    if (code.includes(`${name}(`) && !new RegExp(`(const|function|let)\\s+${name}\\b`).test(code))
      code = code.replace(/((?:^import [^\n]*\n)+)/m, `$1\n// Added by scripts/sync-web-logic.js: the web calls it without defining it.\n${definition}\n`);
  }
  for (const [from, to] of PATCHES[rel] ?? []) {
    if (!new RegExp(from.source, from.flags).test(code))
      throw new Error(`${rel} changed in the web: update PATCHES in this script (${from.source.slice(0, 40)}…)`);
    code = code.replace(from, to);
  }
  const header = [
    '/* eslint-disable */',
    `// Copied from hrms-frontenddev/src/${rel} by scripts/sync-web-logic.js. Do not edit here.`,
    "import '@/web/setup';",
    '',
  ].join('\n');
  const out = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, header + code);
}

console.log(`Copied ${done.size} web files into src/web:`);
for (const rel of [...done].sort()) console.log(`  ${rel}`);
