const RUN_OPTIONS = `Tham số:
  -n, --runs <số>         Số lần đo mỗi trang, lấy median (mặc định 5)
  -d, --device <loại>     desktop (mặc định) hoặc mobile
  -f, --format <loại>     table, json, md, html, csv, junit; nhiều loại cách nhau dấu phẩy
  -o, --out <thư mục>     Ghi file vào thư mục thay vì in ra terminal
  -c, --config <file>     File config (mặc định webperf.config.json nếu có)
      --max <cs>=<số>     Ngưỡng không đạt, dùng nhiều lần được, ví dụ --max lcp=4000
      --good <cs>=<số>    Mức tốt, chỉ để xếp loại
      --chrome-path <file>  Đường dẫn Chrome hoặc Edge
      --chrome-flag=<cờ>  Cờ thêm cho Chrome, ví dụ --chrome-flag=--ignore-certificate-errors`;

export const HELP = {
  '': `webperf - đo hiệu năng trang web bằng Lighthouse, so ngưỡng và xuất báo cáo

Lệnh:
  webperf run [url...]        Đo, chấm ngưỡng, xuất báo cáo
  webperf report <file.json>  Xuất lại hoặc chấm lại ngưỡng, không đo lại
  webperf init                Tạo file config mẫu
  webperf doctor [url...]     Kiểm tra máy đã sẵn sàng chưa
  webperf help [lệnh]         Hướng dẫn chi tiết từng lệnh
  webperf --version           Xem phiên bản

Ví dụ:
  webperf run https://example.com
  webperf run https://example.com --format html,json --out reports

Exit code: 0 đạt, 1 vượt ngưỡng, 2 lỗi đo hoặc sai tham số`,
  run: `webperf run [url...] - đo, chấm ngưỡng, xuất báo cáo

${RUN_OPTIONS}

Thời gian tính bằng mili giây, CLS không có đơn vị.
Chỉ số có ngưỡng: fcp, lcp, si, tti, ttfb, cls, inp. TBT chỉ tham khảo. INP chưa đo ở bản này.

Ví dụ:
  webperf run https://example.com
  webperf run https://example.com -n 3 --device mobile
  webperf run https://example.com --max lcp=2500 --max ttfb=500
  webperf run https://example.com --format json > ketqua.json
  webperf run https://example.com --format md,html,csv --out reports`,
  report: `webperf report <file.json> - xuất lại hoặc chấm lại ngưỡng từ kết quả JSON đã lưu, không đo lại

Tham số: --format, --out, --config, --max, --good (giống webperf run).
Không chỉ định ngưỡng thì giữ ngưỡng đã lưu trong file.

Ví dụ:
  webperf report ketqua.json --format md
  webperf report ketqua.json --max lcp=2500`,
  init: `webperf init - tạo webperf.config.json trong thư mục hiện tại, không ghi đè file đã có

Ví dụ:
  webperf init
  webperf run`,
  doctor: `webperf doctor [url...] - kiểm tra Node.js, trình duyệt, quyền ghi và đường truyền tới trang

Ví dụ:
  webperf doctor https://example.com`,
};
