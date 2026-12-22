// Đo thật bằng Chrome trên một trang phục vụ tại máy.
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { main } from '../src/cli.js';

let server;
let origin;
const folder = mkdtempSync(path.join(tmpdir(), 'zz_webperf-'));
before(async () => {
  server = createServer((request, response) => {
    response.writeHead(request.url === '/loi' ? 500 : 200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><html lang="vi"><title>Thử</title><h1>Xin chào</h1><p>Trang thử nghiệm</p></html>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  server.close();
  rmSync(folder, { recursive: true, force: true });
});

async function webperf(...args) {
  const sink = () => ({ text: '', write(chunk) { this.text += chunk; } });
  const stdout = sink();
  const stderr = sink();
  const code = await main(args, { stdout, stderr });
  return { code, stdout: stdout.text, stderr: stderr.text };
}

test('đo đủ chỉ số trên trang thật', async () => {
  const { code, stdout, stderr } = await webperf('run', `${origin}/`, '-n', '1', '--format', 'json');
  assert.equal(code, 0, stderr);
  const { metrics } = JSON.parse(stdout).pages[0];
  for (const key of ['fcp', 'lcp', 'si', 'tti', 'ttfb', 'cls', 'tbt']) assert.equal(typeof metrics[key].value, 'number', key);
  assert.equal(metrics.inp.status, 'not-measured');
});

test('vượt ngưỡng trả 1, HTML kèm report Lighthouse gốc', async () => {
  const { code } = await webperf('run', `${origin}/`, '-n', '1', '--max', 'fcp=1', '--format', 'html', '--out', folder);
  assert.equal(code, 1);
  assert.equal(readdirSync(folder).filter((name) => name.includes('_lighthouse-1.html')).length, 1);
});

test('trang trả HTTP 500 là lỗi đo, không phải trượt ngưỡng', async () => {
  assert.equal((await webperf('run', `${origin}/loi`, '-n', '1')).code, 2);
});

test('doctor mở được trình duyệt', async () => {
  const { code, stdout } = await webperf('doctor', `${origin}/`);
  assert.equal(code, 0, stdout);
});
