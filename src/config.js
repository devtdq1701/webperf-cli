import { readFileSync } from 'node:fs';
import { JUDGED } from './metrics.js';

export const CONFIG_FILE = 'webperf.config.json';
export const DEFAULTS = { urls: [], device: 'desktop', runs: 5 };

export class UsageError extends Error {}

// Notepad ghi BOM UTF-8; Windows PowerShell 5.1 ghi UTF-16 khi dùng dấu ">".
export function readJson(file) {
  let bytes;
  try {
    bytes = readFileSync(file);
  } catch (error) {
    throw new UsageError(`Không đọc được file ${file}: ${error.code}`);
  }
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe;
  const text = bytes.toString(utf16 ? 'utf16le' : 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new UsageError(`File ${file} không phải JSON hợp lệ: ${error.message}`);
  }
}

export function parseLimits(entries = [], option) {
  const limits = {};
  for (const entry of entries) {
    const [key, raw] = entry.toLowerCase().split('=');
    if (!raw) throw new UsageError(`--${option} cần dạng chỉ_số=giá_trị, ví dụ --${option} lcp=4000`);
    limits[key] = { [option]: Number(raw) };
  }
  return limits;
}

export function mergeThresholds(...layers) {
  const thresholds = Object.fromEntries(JUDGED.map(({ key, max, good }) => [key, { max, good }]));
  for (const layer of layers) {
    for (const [key, limits] of Object.entries(layer ?? {})) {
      if (key === '//') continue;
      if (!thresholds[key]) {
        throw new UsageError(`Không có ngưỡng cho "${key}". Dùng: ${Object.keys(thresholds).join(', ')}`);
      }
      for (const [name, value] of Object.entries(limits ?? {})) {
        if (!['max', 'good'].includes(name) || !Number.isFinite(value) || value < 0) {
          throw new UsageError(`Ngưỡng ${key}.${name} không hợp lệ: cần "max" hoặc "good" là số không âm`);
        }
        thresholds[key][name] = value;
      }
    }
  }
  return thresholds;
}

export function parseUrl(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new UsageError(`URL không hợp lệ: ${text} (cần có https:// hoặc http://)`);
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new UsageError(`Chỉ hỗ trợ http và https: ${text}`);
  return url.href;
}

export function resolveSettings(file, cli) {
  const known = ['//', 'urls', 'device', 'runs', 'thresholds', 'chromePath', 'chromeFlags'];
  const unknown = Object.keys(file).filter((key) => !known.includes(key));
  if (unknown.length) throw new UsageError(`Config có mục không hỗ trợ: ${unknown.join(', ')}`);

  const urls = cli.urls.length ? cli.urls : (file.urls ?? DEFAULTS.urls);
  if (!Array.isArray(urls) || !urls.length) {
    throw new UsageError(`Chưa có URL. Dùng: webperf run https://..., hoặc điền "urls" trong ${CONFIG_FILE}`);
  }
  const device = cli.device ?? file.device ?? DEFAULTS.device;
  if (!['desktop', 'mobile'].includes(device)) throw new UsageError(`Device phải là desktop hoặc mobile: ${device}`);
  const runs = Number(cli.runs ?? file.runs ?? DEFAULTS.runs);
  if (!Number.isInteger(runs) || runs < 1 || runs > 20) throw new UsageError('Số lần đo phải là số nguyên từ 1 đến 20');

  return {
    urls: urls.map(parseUrl),
    device,
    runs,
    chromePath: cli.chromePath ?? file.chromePath,
    chromeFlags: cli.chromeFlags ?? file.chromeFlags ?? [],
    thresholds: mergeThresholds(file.thresholds, cli.max, cli.good),
  };
}

export function sampleConfig() {
  return {
    '//': 'Thời gian tính bằng mili giây, CLS không có đơn vị. max: vượt là KHÔNG ĐẠT. good: mức tốt, chỉ để xếp loại.',
    urls: ['https://example.com/'],
    device: DEFAULTS.device,
    runs: DEFAULTS.runs,
    thresholds: mergeThresholds(),
  };
}
