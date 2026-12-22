import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { CONFIG_FILE, UsageError, mergeThresholds, parseLimits, parseUrl, readJson, resolveSettings, sampleConfig } from './config.js';
import { HELP } from './help.js';
import { exitCode, judge, overallStatus } from './judge.js';
import { output, parseFormats } from './output.js';

const OPTIONS = {
  runs: { type: 'string', short: 'n' },
  device: { type: 'string', short: 'd' },
  format: { type: 'string', short: 'f' },
  out: { type: 'string', short: 'o' },
  config: { type: 'string', short: 'c' },
  max: { type: 'string', multiple: true },
  good: { type: 'string', multiple: true },
  'chrome-path': { type: 'string' },
  'chrome-flag': { type: 'string', multiple: true },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
};
const ALLOWED = {
  run: Object.keys(OPTIONS),
  report: ['format', 'out', 'config', 'max', 'good', 'help'],
  init: ['help'],
  doctor: ['config', 'chrome-path', 'chrome-flag', 'help'],
  help: ['help'],
};

function loadConfig(file) {
  if (file) return readJson(file);
  return existsSync(CONFIG_FILE) ? readJson(CONFIG_FILE) : {};
}

const cliSettings = (values, urls) => ({
  urls,
  device: values.device,
  runs: values.runs,
  chromePath: values['chrome-path'],
  chromeFlags: values['chrome-flag'],
  max: parseLimits(values.max, 'max'),
  good: parseLimits(values.good, 'good'),
});

async function run(values, urls, { stdout, log }) {
  const settings = resolveSettings(loadConfig(values.config), cliSettings(values, urls));
  const formats = parseFormats(values.format);
  const { measure } = await import('./measure.js');
  const { result, lighthouseReports } = await measure(settings, log);
  const judged = judge(result, settings.thresholds);
  output(judged, { formats, out: values.out, lighthouseReports, stdout, log });
  return exitCode(judged);
}

function report(values, files, { stdout, log }) {
  if (files.length !== 1) throw new UsageError('Cần đúng một file JSON: webperf report ketqua.json');
  const saved = readJson(files[0]);
  if (saved?.schemaVersion !== 1 || !Array.isArray(saved.pages)) {
    throw new UsageError(`${files[0]} không phải kết quả JSON của webperf (schemaVersion 1)`);
  }
  const formats = parseFormats(values.format);
  const config = values.config ? readJson(values.config) : {};
  const max = parseLimits(values.max, 'max');
  const good = parseLimits(values.good, 'good');
  const pages = saved.pages.map((page) => {
    const kept = {};
    for (const [key, metric] of Object.entries(page.metrics ?? {})) {
      if (metric.max !== undefined) kept[key] = { max: metric.max, good: metric.good };
    }
    return judge({ ...saved, pages: [page] }, mergeThresholds(kept, config.thresholds, max, good)).pages[0];
  });
  const judged = { ...saved, pages, status: overallStatus(pages) };
  output(judged, { formats, out: values.out, stdout, log });
  return exitCode(judged);
}

function init({ log }) {
  try {
    writeFileSync(CONFIG_FILE, `${JSON.stringify(sampleConfig(), null, 2)}\n`, { flag: 'wx' });
  } catch (error) {
    throw new UsageError(error.code === 'EEXIST' ? `${CONFIG_FILE} đã có, không ghi đè` : `Không ghi được ${CONFIG_FILE}: ${error.code}`);
  }
  log(`Đã tạo ${CONFIG_FILE}. Sửa mục "urls" rồi chạy: webperf run`);
  return 0;
}

export async function main(argv, { stdout = process.stdout, stderr = process.stderr } = {}) {
  const log = (text) => stderr.write(`${text}\n`);
  try {
    let parsed;
    try {
      parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true });
    } catch (error) {
      throw new UsageError(error.message);
    }
    const { values, positionals: [command, ...rest] } = parsed;
    if (values.version) {
      stdout.write(`${JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version}\n`);
      return 0;
    }
    if (!command || command === 'help' || values.help) {
      const topic = command === 'help' ? rest[0] : command;
      stdout.write(`${HELP[topic ?? ''] ?? HELP['']}\n`);
      return 0;
    }
    if (!Object.hasOwn(ALLOWED, command)) throw new UsageError(`Không có lệnh "${command}"`);
    const unsupported = Object.keys(values).filter((name) => !ALLOWED[command].includes(name));
    if (unsupported.length) throw new UsageError(`Lệnh ${command} không dùng --${unsupported.join(', --')}`);

    if (command === 'run') return await run(values, rest, { stdout, log });
    if (command === 'report') return report(values, rest, { stdout, log });
    if (command === 'init') return init({ log });
    const config = loadConfig(values.config);
    const { doctor } = await import('./doctor.js');
    return await doctor({
      urls: (rest.length ? rest : (config.urls ?? [])).map(parseUrl),
      chromePath: values['chrome-path'] ?? config.chromePath,
      chromeFlags: values['chrome-flag'] ?? config.chromeFlags,
    }, stdout);
  } catch (error) {
    log(`Lỗi: ${error.message}`);
    if (error instanceof UsageError) log('Xem hướng dẫn: webperf help');
    return 2;
  }
}
