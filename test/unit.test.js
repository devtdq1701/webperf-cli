import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeThresholds, parseLimits, resolveSettings, sampleConfig } from '../src/config.js';
import { exitCode, judge, median } from '../src/judge.js';
import { summarize } from '../src/measure.js';
import { formatValue } from '../src/metrics.js';
import { parseFormats } from '../src/output.js';
import { RENDERERS } from '../src/render/index.js';
import { judged, measured } from './fixture.js';

const cli = (values = {}) => ({ urls: [], ...values });
const statusOf = (result, key) => result.pages[0].metrics[key].status;

test('median của số lần đo lẻ và chẵn', () => {
  assert.equal(median([30, 10, 20]), 20);
  assert.equal(median([40, 10, 20, 30]), 25);
});

test('bằng đúng ngưỡng là đạt, vượt là không đạt', () => {
  assert.equal(statusOf(judged({ lcp: 4000 }), 'lcp'), 'pass');
  assert.equal(statusOf(judged({ lcp: 4000.1 }), 'lcp'), 'fail');
  assert.equal(statusOf(judged({ lcp: 2500 }), 'lcp'), 'good');
});

test('INP không đo không bị tính là đạt, TBT không làm trượt', () => {
  const result = judged({ lcp: 1000, tbt: 99999 });
  assert.equal(statusOf(result, 'inp'), 'not-measured');
  assert.equal(statusOf(result, 'tbt'), 'info');
  assert.equal(result.status, 'pass');
});

test('exit code phân biệt đạt, trượt và lỗi đo', () => {
  assert.equal(exitCode(judged({ lcp: 1000 })), 0);
  assert.equal(exitCode(judged()), 1);
  assert.equal(exitCode(judged({}, { error: 'DNS' })), 2);
});

test('dòng lệnh thắng config, config thắng mặc định', () => {
  const file = { urls: ['https://a.test'], thresholds: { lcp: { max: 3000 }, fcp: { max: 2000 } } };
  const { thresholds } = resolveSettings(file, cli({ max: parseLimits(['LCP=2000'], 'max') }));
  assert.deepEqual([thresholds.lcp.max, thresholds.lcp.good, thresholds.fcp.max, thresholds.si.max], [2000, 2500, 2000, 5800]);
});

test('từ chối cấu hình sai', () => {
  const urls = ['https://a.test'];
  assert.throws(() => resolveSettings({}, cli()), /Chưa có URL/);
  assert.throws(() => resolveSettings({}, cli({ urls: ['a.test'] })), /https:\/\//);
  assert.throws(() => resolveSettings({}, cli({ urls: ['file:///etc/hosts'] })), /http và https/);
  assert.throws(() => resolveSettings({ url: 'x' }, cli({ urls })), /không hỗ trợ: url/);
  assert.throws(() => resolveSettings({}, cli({ urls, runs: '1.5' })), /số nguyên/);
  assert.throws(() => mergeThresholds({ tbt: { max: 1 } }), /Không có ngưỡng/);
  assert.throws(() => mergeThresholds(parseLimits(['lcp=abc'], 'max')), /không hợp lệ/);
  assert.throws(() => parseLimits(['lcp'], 'max'), /cần dạng/);
});

test('config mẫu dùng được ngay', () => {
  assert.equal(resolveSettings(sampleConfig(), cli()).urls.length, 1);
});

test('gộp nhiều lần đo: median, và báo lỗi khi đa số lần đo hỏng', () => {
  const run = (lcp) => ({
    values: { ...Object.fromEntries(Object.keys(measured().pages[0].metrics).map((key) => [key, 1])), lcp, inp: null },
    report: `report-${lcp}`,
    lhr: { finalDisplayedUrl: 'u', lighthouseVersion: '1', environment: { hostUserAgent: 'x' }, categories: { performance: { score: 0.9 } } },
  });
  const { page, report } = summarize('u', [run(10), run(30), run(20)], ['lỗi']);
  assert.deepEqual([page.metrics.lcp.value, page.metrics.inp.value, page.failedRuns, report], [20, null, 1, 'report-20']);
  assert.equal(summarize('u', [run(10)], ['lỗi']).page.error, 'lỗi');
});

test('định dạng số', () => {
  assert.deepEqual([formatValue('lcp', 4600), formatValue('ttfb', 180.4), formatValue('cls', 0.05), formatValue('inp', null)],
    ['4,60 s', '180 ms', '0,050', '-']);
});

test('JSON chỉ có ASCII và đọc lại nguyên vẹn', () => {
  const result = judged({}, { error: 'Lỗi mạng' });
  const text = RENDERERS.json.render(result);
  assert.match(text, /^[\x00-\x7f]*$/);
  assert.deepEqual(JSON.parse(text), result);
});

test('JUnit đếm đúng và escape XML', () => {
  const xml = RENDERERS.junit.render(judged());
  assert.match(xml, /tests="7" failures="1" errors="0" skipped="1"/);
  assert.ok(!xml.includes('a=1&b'));
  assert.match(RENDERERS.junit.render(judged({}, { error: '<x>' })), /errors="1"/);
});

test('HTML và CSV escape dữ liệu lạ', () => {
  const result = judged({}, { url: 'https://x.test/<script>', error: 'a,"b"\nc' });
  assert.ok(!RENDERERS.html.render(result).includes('<script>'));
  assert.ok(RENDERERS.csv.render(result).includes('"a,""b""\nc"'));
});

test('mọi định dạng đều render được kết quả thường và kết quả lỗi', () => {
  for (const { render } of Object.values(RENDERERS)) {
    assert.ok(render(judged()).length > 50);
    assert.ok(render(judge(measured({}, { error: 'x', metrics: undefined }), mergeThresholds())).length > 50);
  }
});

test('nhận danh sách định dạng ngăn bằng dấu phẩy hoặc dấu cách', () => {
  assert.deepEqual(parseFormats('html, JSON'), ['html', 'json']);
  assert.deepEqual(parseFormats('html json'), ['html', 'json']);
  assert.throws(() => parseFormats(','), /không hỗ trợ/);
});
