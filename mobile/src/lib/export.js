import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { saveText } from './files';

/**
 * CSV and PDF exports (web: src/lib/export-utils.js). Everything is built on the device from rows already loaded.
 * PDF uses expo-print; app builds made before it was added show a message instead of crashing.
 */

/** Quotes a cell and neutralises spreadsheet formulas (=, +, @, tab/CR, or "-" not followed by a number). */
function cell(v) {
  let s = String(v ?? '');
  if (typeof v === 'string' && /^[=+@\t\r]|^-(?![\d.])/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export const toCsv = (columns, rows) => `﻿${[columns, ...rows].map((r) => r.map(cell).join(',')).join('\n')}`;

const safeName = (name) => String(name || 'export').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '') || 'export';

export const exportCsv = (name, columns, rows) =>
  saveText(toCsv(columns, rows), `${safeName(name)}.csv`, 'text/csv');

export const escapeHtml = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const REPORT_CSS = `
  *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  body{font:11px Arial,Helvetica,sans-serif;color:#12241d;margin:0;padding:24px}
  header{border-bottom:3px solid #0F6B50;padding-bottom:10px;margin-bottom:14px}
  .company{color:#0F6B50;font-weight:700;font-size:13px}
  h1{font-size:19px;margin:4px 0 2px}
  .sub{color:#54615B}
  .tiles{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
  .tile{border:1px solid #DFE7E2;border-radius:6px;padding:6px 12px}
  .tile span{display:block;color:#54615B;font-size:9px;text-transform:uppercase}
  .tile b{font-size:14px}
  table{width:100%;border-collapse:collapse}
  thead{display:table-header-group}
  th{background:#0F6B50;color:#fff;text-align:left;padding:6px;font-size:9px;text-transform:uppercase}
  td{padding:5px 6px;border-bottom:1px solid #E7EEEB;vertical-align:top;word-break:break-word}
  tr:nth-child(even) td{background:#F5F9F7}
  tr{page-break-inside:avoid}
  footer{margin-top:12px;color:#708078;font-size:9px}
`;

export function reportHtml({ title, subtitle, company, summary, columns, rows }) {
  const tiles = summary?.length
    ? `<div class="tiles">${summary
        .map((s) => `<div class="tile"><span>${escapeHtml(s.label)}</span><b>${escapeHtml(s.value)}</b></div>`)
        .join('')}</div>`
    : '';
  const head = columns.map((x) => `<th>${escapeHtml(x)}</th>`).join('');
  const body = rows.map((r) => `<tr>${r.map((x) => `<td>${escapeHtml(x)}</td>`).join('')}</tr>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>@page{size:A4 ${columns.length > 6 ? 'landscape' : 'portrait'};margin:12mm}${REPORT_CSS}</style></head><body>
<header>${company ? `<div class="company">${escapeHtml(company)}</div>` : ''}<h1>${escapeHtml(title)}</h1>
${subtitle ? `<div class="sub">${escapeHtml(subtitle)}</div>` : ''}</header>${tiles}
<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
<footer>${rows.length} record(s) · ${escapeHtml(new Date().toLocaleString())}</footer></body></html>`;
}

/** Turns an HTML page into a PDF: share sheet on a phone, the browser's print dialog on web. */
export async function printDocument(html, name, { landscape = false } = {}) {
  if (Platform.OS === 'web') {
    const win = window.open('', '_blank');
    if (!win) throw new Error('Allow pop-ups to generate the PDF.');
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
    return;
  }
  if (!requireOptionalNativeModule('ExpoPrint'))
    throw new Error('PDF export needs the newest app build. Update the app, then try again.');
  // Loaded only after the check above: importing expo-print throws on a build without the native module.
  const Print = require('expo-print');
  const size = landscape ? { width: 842, height: 595 } : { width: 595, height: 842 }; // A4 in points
  const { uri } = await Print.printToFileAsync({ html, ...size });
  const file = new File(Paths.cache, `${safeName(name)}.pdf`);
  if (file.exists) file.delete();
  const printed = new File(uri);
  await printed.move(file);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(printed.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: name });
}

export const exportPdf = (report) =>
  printDocument(reportHtml(report), report.name || report.title, { landscape: report.columns.length > 6 });
