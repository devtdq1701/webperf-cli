#!/usr/bin/env node
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 19)) {
  console.error(`webperf cần Node.js 22.19 trở lên, máy đang dùng ${process.version}. Tải bản mới tại https://nodejs.org`);
  process.exitCode = 2;
} else {
  const { main } = await import('../src/cli.js');
  process.exitCode = await main(process.argv.slice(2));
}
