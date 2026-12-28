#!/usr/bin/env node
/**
 * Copies the web app's shared logic into src/web: the session and access rules, the profile form fields and input
 * rules, record history and the company theme. No sample records: every screen reads its data from the server.
 * Run `npm run sync:web` after the web changes. The web project is only read.
 *
 * ENTRIES are the web modules the employee screens import; everything they import comes along. Add a module when a
 * new screen needs it.
 */
const fs = require('fs');
const path = require('path');

const WEB = path.resolve(__dirname, '../../../hrms-frontenddev/src');
const OUT = path.resolve(__dirname, '../src/web');

const ENTRIES = Object.entries({
  administration: 'appearance',
  attendance: 'geofence regularisation',
  auth: 'auth-session module-access rbac',
  employees: 'onboardingInputRules profile-fields record-history',
  organization: 'group-data',
  payroll: 'my-payslip',
})
  .flatMap(([area, names]) => names.split(' ').map((n) => `features/${area}/data/${n}.js`))
  .concat('lib/store.js');

/** Written by hand in src/web: they depend on the browser or on the web's own server client. */
const OWN = new Set(['features/auth/data/session-store.js', 'api/meApi.js']);

/** Browser-only pieces of a copied file → the phone's version. None of the copied files needs one now. */
const PATCHES = {};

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
