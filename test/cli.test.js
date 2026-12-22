import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { judged } from './fixture.js';

const BIN = fileURLToPath(new URL('../bin/webperf.js', import.meta.url));
const folders = [];
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function workspace() {
  const folder = mkdtempSync(path.join(tmpdir(), 'zz_webperf cli-'));
  folders.push(folder);
  return folder;
}
const webperf = (cwd, ...args) => new Promise((resolve) => {
  execFile(process.execPath, [BIN, ...args], { cwd }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr }));
});

test('report chấm lại ngưỡng, giữ ngưỡng đã lưu, stdout chỉ có dữ liệu', async () => {
  const cwd = workspace();
  writeFileSync(path.join(cwd, 'a.json'), JSON.stringify(judged()));
  assert.equal((await webperf(cwd, 'report', 'a.json')).code, 1);
  const relaxed = await webperf(cwd, 'report', 'a.json', '--max', 'lcp=5000', '--format', 'json');
  assert.equal(relaxed.code, 0);
  assert.equal(relaxed.stderr, '');
  assert.equal(JSON.parse(relaxed.stdout).pages[0].metrics.lcp.max, 5000);
  writeFileSync(path.join(cwd, 'b.json'), relaxed.stdout);
  assert.equal((await webperf(cwd, 'report', 'b.json')).code, 0);
});

test('đọc được JSON UTF-16 do PowerShell 5.1 ghi', async () => {
  const cwd = workspace();
  writeFileSync(path.join(cwd, 'a.json'), Buffer.from(`\uFEFF${JSON.stringify(judged({ lcp: 1000 }))}`, 'utf16le'));
  assert.equal((await webperf(cwd, 'report', 'a.json')).code, 0);
});

test('ghi nhiều định dạng ra file, CSV nối thêm dòng', async () => {
  const cwd = workspace();
  writeFileSync(path.join(cwd, 'a.json'), JSON.stringify(judged()));
  const args = ['report', 'a.json', '--format', 'md,html,json,csv,junit', '--out', 'ra'];
  await webperf(cwd, ...args);
  const { stdout } = await webperf(cwd, ...args);
  assert.match(stdout, /KẾT LUẬN: KHÔNG ĐẠT/);
  assert.deepEqual(readdirSync(path.join(cwd, 'ra')).map((name) => path.extname(name)).sort(), ['.csv', '.html', '.json', '.md', '.xml']);
  assert.equal(readFileSync(path.join(cwd, 'ra', 'webperf.csv'), 'utf8').trim().split('\n').length, 3);
});

test('init không ghi đè config đã có', async () => {
  const cwd = workspace();
  assert.equal((await webperf(cwd, 'init')).code, 0);
  assert.equal((await webperf(cwd, 'init')).code, 2);
});

test('sai cách dùng trả exit code 2 và không ghi stdout', async () => {
  const cwd = workspace();
  for (const args of [['run'], ['xyz'], ['run', '--la'], ['report', 'x.json'], ['init', '--runs', '2'], ['run', 'https://a.test', '-f', 'pdf']]) {
    const { code, stdout, stderr } = await webperf(cwd, ...args);
    assert.deepEqual([code, stdout], [2, ''], args.join(' '));
    assert.match(stderr, /^Lỗi: /);
  }
});

test('help và version', async () => {
  const cwd = workspace();
  assert.match((await webperf(cwd, 'help', 'run')).stdout, /--max/);
  assert.match((await webperf(cwd)).stdout, /webperf report/);
  assert.equal((await webperf(cwd, '--version')).stdout.trim(), '1.0.0');
});
