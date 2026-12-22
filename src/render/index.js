import { METRICS, STATUS_LABELS, formatValue } from '../metrics.js';
import { renderHtml } from './html.js';

export function rows(page) {
  return METRICS.map(({ key, label, name }) => {
    const metric = page.metrics[key];
    return {
      key, label, name,
      status: metric.status,
      statusLabel: STATUS_LABELS[metric.status],
      value: formatValue(key, metric.value),
      max: metric.max === undefined ? '-' : `≤ ${formatValue(key, metric.max)}`,
      good: metric.good === undefined ? '-' : `≤ ${formatValue(key, metric.good)}`,
    };
  });
}

export function pageNotes(page) {
  const notes = [];
  if (page.finalUrl && page.finalUrl !== page.url) notes.push(`Trang chuyển hướng tới ${page.finalUrl}`);
  if (page.failedRuns) notes.push(`${page.failedRuns} lần đo lỗi, đã loại khỏi kết quả`);
  return notes;
}

export const describeRun = (result) =>
  `${new Date(result.createdAt).toLocaleString('vi-VN')} | ${result.device} | median ${result.runs} lần đo`;

const COLORS = { good: 32, pass: 32, fail: 31, error: 31, 'not-measured': 33, info: 90 };

function renderTable(result, { color = false } = {}) {
  const paint = (status, text) => (color ? `\x1b[${COLORS[status]}m${text}\x1b[0m` : text);
  const line = (cells) => `  ${cells[0].padEnd(6)}${cells[1].padStart(10)}   ${cells[2].padEnd(12)}${cells[3].padEnd(12)}`;
  const out = [describeRun(result)];
  for (const page of result.pages) {
    out.push('', page.url);
    if (page.error) {
      out.push(`  ${paint('error', STATUS_LABELS.error)}: ${page.error}`);
      continue;
    }
    out.push(line(['Chỉ số', 'Kết quả', 'Ngưỡng', 'Mức tốt']) + 'Đánh giá');
    for (const row of rows(page)) {
      out.push(line([row.label, row.value, row.max, row.good]) + paint(row.status, row.statusLabel));
    }
    out.push(`  Điểm Performance: ${page.performanceScore}/100`);
    for (const note of pageNotes(page)) out.push(`  Lưu ý: ${note}`);
  }
  out.push('', `KẾT LUẬN: ${paint(result.status, STATUS_LABELS[result.status])}`);
  return `${out.join('\n')}\n`;
}

// Chỉ dùng ASCII để PowerShell 5.1 không làm hỏng tiếng Việt khi pipe.
const renderJson = (result) =>
  `${JSON.stringify(result, null, 2).replace(/[\u0080-\uffff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;

function renderMarkdown(result) {
  const cell = (text) => String(text).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
  const out = ['# Kết quả đo hiệu năng web', '', describeRun(result).replace(/ \| /g, ', '), '', `**Kết luận: ${STATUS_LABELS[result.status]}**`];
  for (const page of result.pages) {
    out.push('', `## ${page.url}`, '');
    if (page.error) {
      out.push(`**${STATUS_LABELS.error}:** ${cell(page.error)}`);
      continue;
    }
    out.push('| Chỉ số | Kết quả | Ngưỡng | Mức tốt | Đánh giá |', '|---|---:|---|---|---|');
    for (const row of rows(page)) {
      out.push(`| ${[`${row.label} (${row.name})`, row.value, row.max, row.good, row.statusLabel].map(cell).join(' | ')} |`);
    }
    out.push('', `Điểm Performance: ${page.performanceScore}/100`);
    for (const note of pageNotes(page)) out.push('', `Lưu ý: ${note}`);
  }
  return `${out.join('\n')}\n`;
}

export const CSV_HEADER = ['created_at', 'url', 'device', 'runs', 'status', 'performance_score',
  ...METRICS.map(({ key }) => (key === 'cls' ? key : `${key}_ms`)), 'error'].join(',');

export function csvRows(result) {
  const cell = (value) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const number = (key, value) => (value === null || value === undefined ? '' : Number(value.toFixed(key === 'cls' ? 4 : 0)));
  return result.pages.map((page) => [
    result.createdAt, page.url, result.device, result.runs, page.status, page.performanceScore,
    ...METRICS.map(({ key }) => number(key, page.metrics?.[key]?.value)), page.error,
  ].map(cell).join(',')).join('\n') + '\n';
}

export const escapeXml = (text) => String(text)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function renderJunit(result) {
  const out = ['<?xml version="1.0" encoding="UTF-8"?>', '<testsuites name="webperf">'];
  for (const page of result.pages) {
    const url = escapeXml(page.url);
    if (page.error) {
      out.push(`  <testsuite name="${url}" tests="1" failures="0" errors="1" skipped="0">`,
        `    <testcase classname="${url}" name="measure"><error message="${escapeXml(page.error)}"/></testcase>`, '  </testsuite>');
      continue;
    }
    const judged = rows(page).filter((row) => row.status !== 'info');
    const count = (status) => judged.filter((row) => row.status === status).length;
    out.push(`  <testsuite name="${url}" tests="${judged.length}" failures="${count('fail')}" errors="0" skipped="${count('not-measured')}">`);
    for (const row of judged) {
      const body = { fail: `<failure message="${escapeXml(`${row.label} ${row.value}, ngưỡng ${row.max}`)}"/>`, 'not-measured': '<skipped/>' }[row.status] ?? '';
      out.push(`    <testcase classname="${url}" name="${row.label}">${body}</testcase>`);
    }
    out.push('  </testsuite>');
  }
  return `${out.join('\n')}\n</testsuites>\n`;
}

export const RENDERERS = {
  table: { extension: 'txt', render: renderTable },
  json: { extension: 'json', render: renderJson },
  md: { extension: 'md', render: renderMarkdown },
  html: { extension: 'html', render: renderHtml },
  csv: { extension: 'csv', render: (result) => `${CSV_HEADER}\n${csvRows(result)}` },
  junit: { extension: 'xml', render: renderJunit },
};
