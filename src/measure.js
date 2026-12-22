import { readFileSync } from 'node:fs';
import lighthouse, { desktopConfig } from 'lighthouse';
import { findBrowser, withBrowser } from './browser.js';
import { median } from './judge.js';
import { METRICS } from './metrics.js';

export const SCHEMA_VERSION = 1;
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export function extractMetrics(lhr) {
  const audit = (id) => lhr.audits[id]?.numericValue ?? null;
  return {
    fcp: audit('first-contentful-paint'),
    lcp: audit('largest-contentful-paint'),
    si: audit('speed-index'),
    tti: audit('interactive'),
    ttfb: lhr.audits.metrics?.details?.items?.[0]?.timeToFirstByte ?? null,
    cls: audit('cumulative-layout-shift'),
    inp: null,
    tbt: audit('total-blocking-time'),
  };
}

async function runOnce(url, settings) {
  return withBrowser(settings, async (chrome) => {
    const flags = { port: chrome.port, output: 'html', logLevel: 'silent', locale: 'vi', onlyCategories: ['performance'] };
    const { lhr, report } = await lighthouse(url, flags, settings.device === 'desktop' ? desktopConfig : undefined);
    if (lhr.runtimeError) throw new Error(`${lhr.runtimeError.code}: ${lhr.runtimeError.message}`);
    const values = extractMetrics(lhr);
    if (values.fcp === null || values.lcp === null) throw new Error('Lighthouse không trả về FCP hoặc LCP');
    return { lhr, report, values };
  });
}

export function summarize(url, runs, errors) {
  if (runs.length <= errors.length) {
    return { page: { url, error: errors.at(-1), validRuns: runs.length, failedRuns: errors.length } };
  }
  const metrics = {};
  for (const { key } of METRICS) {
    const samples = runs.map((run) => run.values[key]).filter((value) => value !== null);
    metrics[key] = { value: samples.length ? median(samples) : null, samples };
  }
  // Report gốc lấy từ lần chạy có LCP gần median nhất.
  const distance = (run) => Math.abs(run.values.lcp - metrics.lcp.value);
  const typical = runs.reduce((best, run) => (distance(run) < distance(best) ? run : best));
  return {
    page: {
      url,
      finalUrl: typical.lhr.finalDisplayedUrl,
      lighthouseVersion: typical.lhr.lighthouseVersion,
      browser: typical.lhr.environment.hostUserAgent,
      performanceScore: Math.round(median(runs.map((run) => run.lhr.categories.performance.score * 100))),
      validRuns: runs.length,
      failedRuns: errors.length,
      metrics,
    },
    report: typical.report,
  };
}

export async function measure(settings, log) {
  const createdAt = new Date().toISOString();
  const pages = [];
  const lighthouseReports = [];
  const chromePath = findBrowser(settings.chromePath);
  for (const url of settings.urls) {
    const runs = [];
    const errors = [];
    for (let index = 1; index <= settings.runs; index += 1) {
      log(`[${index}/${settings.runs}] Đang đo ${url}`);
      try {
        runs.push(await runOnce(url, { ...settings, chromePath }));
      } catch (error) {
        errors.push(error.message);
        log(`  Lần ${index} lỗi: ${error.message}`);
      }
    }
    const { page, report } = summarize(url, runs, errors);
    pages.push(page);
    lighthouseReports.push(report);
  }
  const result = { schemaVersion: SCHEMA_VERSION, toolVersion: version, createdAt, device: settings.device, runs: settings.runs, pages };
  return { result, lighthouseReports };
}
