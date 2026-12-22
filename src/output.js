import { existsSync, mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { UsageError } from './config.js';
import { CSV_HEADER, RENDERERS, csvRows } from './render/index.js';

// PowerShell coi html,json là mảng và truyền xuống thành "html json".
export function parseFormats(text = 'table') {
  const formats = [...new Set(text.toLowerCase().split(/[\s,]+/).filter(Boolean))];
  const unknown = formats.filter((name) => !Object.hasOwn(RENDERERS, name));
  if (unknown.length || !formats.length) {
    throw new UsageError(`Định dạng không hỗ trợ: ${unknown.join(', ') || '(trống)'}. Dùng: ${Object.keys(RENDERERS).join(', ')}`);
  }
  return formats;
}

function timestamp(createdAt) {
  const date = new Date(createdAt);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

function writeFiles(result, formats, folder, lighthouseReports) {
  mkdirSync(folder, { recursive: true });
  const base = `webperf_${timestamp(result.createdAt)}`;
  const written = [];
  const write = (name, content) => {
    writeFileSync(path.join(folder, name), content);
    written.push(path.resolve(folder, name));
  };
  for (const format of formats) {
    const { extension, render } = RENDERERS[format];
    if (format === 'csv') {
      const file = path.join(folder, 'webperf.csv');
      // BOM để Excel nhận đúng UTF-8.
      appendFileSync(file, (existsSync(file) ? '' : `\uFEFF${CSV_HEADER}\n`) + csvRows(result));
      written.push(path.resolve(file));
    } else if (format === 'html') {
      const links = lighthouseReports.map((report, index) => {
        if (!report) return undefined;
        const name = `${base}_lighthouse-${index + 1}.html`;
        write(name, report);
        return name;
      });
      write(`${base}.html`, render(result, { links }));
    } else {
      write(`${base}.${extension}`, render(result));
    }
  }
  return written;
}

// Một định dạng và không có --out: in ra stdout. Còn lại: ghi file, stdout chỉ in bảng tóm tắt.
export function output(result, { formats, out, lighthouseReports = [], stdout, log }) {
  const color = Boolean(stdout.isTTY) && !process.env.NO_COLOR;
  if (!out && formats.length === 1) {
    stdout.write(RENDERERS[formats[0]].render(result, { color }));
    return;
  }
  const written = writeFiles(result, formats, out ?? 'reports', lighthouseReports);
  stdout.write(RENDERERS.table.render(result, { color }));
  for (const file of written) log(`Đã ghi ${file}`);
}
