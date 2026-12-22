import { judge } from '../src/judge.js';
import { mergeThresholds } from '../src/config.js';

const VALUES = { fcp: 1200, lcp: 4600, si: 2000, tti: 3000, ttfb: 180, cls: 0.05, inp: null, tbt: 90 };

export function measured(overrides = {}, pageOverrides = {}) {
  const metrics = Object.fromEntries(Object.entries({ ...VALUES, ...overrides })
    .map(([key, value]) => [key, { value, samples: value === null ? [] : [value] }]));
  return {
    schemaVersion: 1, toolVersion: '1.0.0', createdAt: '2026-01-02T03:04:05.000Z', device: 'desktop', runs: 1,
    pages: [{ url: 'https://example.com/?a=1&b=2', finalUrl: 'https://example.com/?a=1&b=2', performanceScore: 80, validRuns: 1, failedRuns: 0, metrics, ...pageOverrides }],
  };
}

export const judged = (...args) => judge(measured(...args), mergeThresholds());
