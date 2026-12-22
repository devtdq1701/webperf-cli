import { accessSync, constants } from 'node:fs';
import { findBrowser, withBrowser } from './browser.js';

export async function doctor({ urls, chromePath, chromeFlags }, stdout) {
  let healthy = true;
  const report = (ok, text) => stdout.write(`${ok ? '[OK]  ' : '[LỖI] '}${text}\n`);
  const check = async (label, work) => {
    try {
      report(true, `${label}: ${await work()}`);
    } catch (error) {
      healthy = false;
      report(false, `${label}: ${error.cause?.code ?? error.message}`);
    }
  };
  await check('Node.js', () => process.version);
  await check('Trình duyệt', () => findBrowser(chromePath));
  await check('Mở trình duyệt ngầm', () => withBrowser({ chromePath, chromeFlags }, async (chrome) => {
    const response = await fetch(`http://127.0.0.1:${chrome.port}/json/version`);
    return (await response.json()).Browser;
  }));
  await check('Quyền ghi thư mục hiện tại', () => {
    accessSync(process.cwd(), constants.W_OK);
    return process.cwd();
  });
  for (const url of urls) {
    // Node không dùng kho chứng chỉ của Windows nên lỗi ở đây chưa chắc Chrome cũng lỗi.
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      await response.body?.cancel();
      stdout.write(`${response.ok ? '[OK]  ' : '[CHÚ Ý] '}Truy cập ${url}: HTTP ${response.status}\n`);
    } catch (error) {
      stdout.write(`[CHÚ Ý] Truy cập ${url}: ${error.cause?.code ?? error.message}. Hãy thử mở bằng Chrome\n`);
    }
  }
  return healthy ? 0 : 2;
}
