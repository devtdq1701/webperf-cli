import { METRICS } from './metrics.js';

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function judgeMetric(metric, value, limits) {
  if (value === null || value === undefined) return 'not-measured';
  if (metric.informational) return 'info';
  if (value > limits.max) return 'fail';
  return value <= limits.good ? 'good' : 'pass';
}

export function overallStatus(pages) {
  const has = (status) => pages.some((page) => page.status === status);
  return has('error') ? 'error' : has('fail') ? 'fail' : 'pass';
}

export function judge(result, thresholds) {
  const pages = result.pages.map((page) => {
    if (page.error) return { ...page, status: 'error' };
    const metrics = {};
    for (const metric of METRICS) {
      const { value = null, samples = [] } = page.metrics[metric.key] ?? {};
      const limits = metric.informational ? {} : thresholds[metric.key];
      metrics[metric.key] = { value, samples, ...limits, status: judgeMetric(metric, value, limits) };
    }
    const failed = Object.values(metrics).some(({ status }) => status === 'fail');
    return { ...page, metrics, status: failed ? 'fail' : 'pass' };
  });
  return { ...result, pages, status: overallStatus(pages) };
}

export const exitCode = (result) => ({ pass: 0, fail: 1, error: 2 })[result.status];
