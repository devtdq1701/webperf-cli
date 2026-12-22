import { existsSync } from 'node:fs';
import path from 'node:path';
import { Launcher, launch } from 'chrome-launcher';
import { UsageError } from './config.js';

export function findBrowser(chromePath) {
  if (chromePath) {
    if (!existsSync(chromePath)) throw new UsageError(`Không thấy trình duyệt tại ${chromePath}`);
    return chromePath;
  }
  let found = [];
  try {
    found = Launcher.getInstallations();
  } catch {
    // chrome-launcher báo lỗi thay vì trả danh sách rỗng khi Linux không có Chrome.
  }
  const edge = [process.env['PROGRAMFILES(X86)'], process.env.PROGRAMFILES, process.env.LOCALAPPDATA]
    .filter(Boolean)
    .map((folder) => path.join(folder, 'Microsoft', 'Edge', 'Application', 'msedge.exe'))
    .filter(existsSync);
  const browser = found[0] ?? edge[0];
  if (!browser) throw new UsageError('Không tìm thấy Chrome hoặc Edge. Cài Chrome, hoặc chỉ đường dẫn bằng --chrome-path');
  return browser;
}

export async function withBrowser({ chromePath, chromeFlags = [] }, work) {
  const chrome = await launch({
    chromePath: findBrowser(chromePath),
    chromeFlags: ['--headless=new', ...chromeFlags],
    logLevel: 'silent',
  });
  try {
    return await work(chrome);
  } finally {
    try {
      chrome.kill();
    } catch {
      // Trên Windows, xoá profile tạm có thể lỗi EPERM khi Chrome chưa nhả file; kết quả đo không bị ảnh hưởng.
    }
  }
}
