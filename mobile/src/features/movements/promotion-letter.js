import { employeeName, money } from '@/api/movements';
import { escapeHtml as e } from '@/lib/export';

/** The printable promotion letter (web PromotionsTab.jsx printLetter). */
export function promotionLetterHtml(p, employee) {
  const name = employee ? employeeName(employee) : 'Employee';
  const company = employee?.company_name || 'WCS HRMS';
  const body =
    p.letter_body ||
    `Dear ${name},\n\nWe are pleased to inform you of your promotion to ${p.to_designation}${p.to_grade ? ` (${p.to_grade})` : ''}, effective ${p.effective_from}.\n\n${p.basis ?? ''}\n\nRegards,\nHuman Resources`;
  const details = [
    ['New designation', p.to_designation],
    ['Pay grade', p.to_grade || 'No change'],
    ['Revised annual CTC', money(p.to_ctc)],
    ['Effective from', p.effective_from],
  ]
    .map(([label, value]) => `<tr><th>${e(label)}</th><td>${e(value)}</td></tr>`)
    .join('');
  const issued = p.letter_issue_date || new Date().toISOString().slice(0, 10);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${e(p.id)} - Promotion Letter</title><style>
@page{size:A4;margin:18mm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:14px Arial,Helvetica,sans-serif;color:#1c2c27;margin:0;padding:32px;line-height:1.65}
.head{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #087353;padding-bottom:18px;margin-bottom:28px}
.company{font-weight:700;font-size:18px;color:#075b43}.small{font-size:11px;color:#64756f;text-transform:uppercase;letter-spacing:1px}
h1{font-size:26px;margin:0 0 6px}table{width:100%;border-collapse:collapse;margin:20px 0 24px}
th,td{border:1px solid #dce7e2;padding:10px 12px;text-align:left}th{font-size:10px;color:#64756f;text-transform:uppercase;width:40%}
.body{white-space:pre-wrap}.sign{margin-top:34px}.footer{border-top:1px solid #dce7e2;margin-top:42px;padding-top:12px;color:#708078;font-size:9px}
</style></head><body>
<div class="head"><div><div class="company">${e(company)}</div><div class="small">Human Resources</div></div><div class="small">Official employee letter</div></div>
<div class="small">Confidential employee communication</div><h1>Promotion Letter</h1>
<div class="small">Reference ${e(p.letter_ref || p.id)} · Issued ${e(issued)}</div>
<p><b>To</b><br>${e(name)}<br>Employee ID: ${e(employee?.employee_code || p.employee_id)}</p>
<p><b>Subject: Promotion to ${e(p.to_designation)}</b></p>
<table>${details}</table>
<div class="body">${e(body)}</div>
<div class="sign">For ${e(company)}<br><br><b>Human Resources</b></div>
<div class="footer">Confidential · Issued to the employee named above · ${e(p.id)}</div>
</body></html>`;
}
