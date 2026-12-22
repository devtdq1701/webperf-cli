// Đo rồi gửi bảng kết quả về Telegram.
// Cần biến môi trường TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID.
// Chạy: node telegram.mjs https://example.com
import { spawnSync } from 'node:child_process';

const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = process.env;
const url = process.argv[2];
if (!token || !chatId || !url) {
  console.error('Cần TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID và một URL');
  process.exit(2);
}
// shell: true để Windows tìm được webperf.cmd; URL truyền qua dấu nháy kép.
const { status, stdout, stderr } = spawnSync(`webperf run "${new URL(url).href}"`, { shell: true, encoding: 'utf8' });
const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ chat_id: chatId, text: (stdout || stderr).slice(0, 4000) }),
});
if (!response.ok) console.error(`Telegram trả HTTP ${response.status}`);
process.exitCode = response.ok ? status : 2;
