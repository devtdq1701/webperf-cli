// Đơn vị: mili giây, riêng CLS không có đơn vị.
export const METRICS = [
  { key: 'fcp', label: 'FCP', name: 'First Contentful Paint', max: 3000, good: 1800 },
  { key: 'lcp', label: 'LCP', name: 'Largest Contentful Paint', max: 4000, good: 2500 },
  { key: 'si', label: 'SI', name: 'Speed Index', max: 5800, good: 3400 },
  { key: 'tti', label: 'TTI', name: 'Time to Interactive', max: 5800, good: 3400 },
  { key: 'ttfb', label: 'TTFB', name: 'Time to First Byte', max: 600, good: 200 },
  { key: 'cls', label: 'CLS', name: 'Cumulative Layout Shift', max: 0.15, good: 0.1 },
  { key: 'inp', label: 'INP', name: 'Interaction to Next Paint', max: 250, good: 200 },
  { key: 'tbt', label: 'TBT', name: 'Total Blocking Time', informational: true },
];

export const JUDGED = METRICS.filter((metric) => !metric.informational);

export const STATUS_LABELS = {
  good: 'TỐT',
  pass: 'ĐẠT',
  fail: 'KHÔNG ĐẠT',
  info: 'THAM KHẢO',
  'not-measured': 'KHÔNG ĐO',
  error: 'LỖI ĐO',
};

export function formatValue(key, value) {
  if (value === null || value === undefined) return '-';
  const number = (digits) => value.toFixed(digits).replace('.', ',');
  if (key === 'cls') return number(3);
  return value >= 1000 ? `${(value / 1000).toFixed(2).replace('.', ',')} s` : `${number(0)} ms`;
}
