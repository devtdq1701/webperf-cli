import { STATUS_LABELS } from '../metrics.js';
import { describeRun, escapeXml as esc, pageNotes, rows } from './index.js';

const STYLE = `
:root{color-scheme:light dark;--bg:#fff;--text:#1c2430;--muted:#5c6675;--line:#dde2e9;--ok:#13713b;--bad:#b3261e;--warn:#8a5a00}
@media(prefers-color-scheme:dark){:root{--bg:#14181e;--text:#e6eaf0;--muted:#9aa5b4;--line:#2d3540;--ok:#5fd08d;--bad:#ff8f86;--warn:#e8b45a}}
body{margin:0 auto;max-width:860px;padding:32px 16px;background:var(--bg);color:var(--text);font:16px/1.5 system-ui,"Segoe UI",sans-serif}
h1{font-size:24px;margin:0}h2{font-size:18px;margin:32px 0 8px;overflow-wrap:anywhere}p{margin:6px 0}
.muted{color:var(--muted)}.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse}
th,td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
th{color:var(--muted);font-weight:600}.num{text-align:right;font-variant-numeric:tabular-nums}
.status{font-weight:600}.good,.pass{color:var(--ok)}.fail,.error{color:var(--bad)}.not-measured{color:var(--warn)}.info{color:var(--muted)}`;

const status = (value) => `<span class="status ${value}">${STATUS_LABELS[value]}</span>`;

function renderPage(page, link) {
  const title = `<h2>${esc(page.url)}</h2>`;
  if (page.error) return `${title}<p>${status('error')}: ${esc(page.error)}</p>`;
  const body = rows(page).map((row) => `<tr><td><strong>${row.label}</strong> <span class="muted">${row.name}</span></td>`
    + `<td class="num">${row.value}</td><td class="num">${row.max}</td><td class="num">${row.good}</td><td>${status(row.status)}</td></tr>`).join('\n');
  return `${title}
<p>Điểm Performance: <strong>${page.performanceScore}/100</strong>${link ? ` · <a href="${esc(encodeURI(link))}">Report Lighthouse gốc</a>` : ''}</p>
<div class="scroll"><table><thead><tr><th>Chỉ số</th><th class="num">Kết quả</th><th class="num">Ngưỡng</th><th class="num">Mức tốt</th><th>Đánh giá</th></tr></thead>
<tbody>${body}</tbody></table></div>
${pageNotes(page).map((note) => `<p class="muted">Lưu ý: ${esc(note)}</p>`).join('\n')}`;
}

export function renderHtml(result, { links = [] } = {}) {
  return `<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kết quả đo hiệu năng web</title><style>${STYLE}</style></head><body>
<h1>Kết quả đo hiệu năng web</h1>
<p class="muted">${esc(describeRun(result))}</p>
<p>Kết luận: ${status(result.status)}</p>
${result.pages.map((page, index) => renderPage(page, links[index])).join('\n')}
</body></html>
`;
}
