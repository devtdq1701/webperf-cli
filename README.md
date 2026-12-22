# webperf-cli

Đo hiệu năng trang web bằng Lighthouse ngay trên dòng lệnh, so với ngưỡng và xuất báo cáo. Dùng được cho cả người đọc, tool auto test và script tự viết.

```text
> webperf run https://example.com

https://example.com/
  Chỉ số   Kết quả   Ngưỡng      Mức tốt     Đánh giá
  FCP       1,20 s   ≤ 3,00 s    ≤ 1,80 s    TỐT
  LCP       4,60 s   ≤ 4,00 s    ≤ 2,50 s    KHÔNG ĐẠT
  ...
KẾT LUẬN: KHÔNG ĐẠT
```

(số minh họa)

## Cài đặt

Cần [Node.js](https://nodejs.org) 22.19 trở lên và Chrome hoặc Edge. Bộ cài Node trên Windows tự thêm PATH.

1. Tải file `webperf-cli-1.0.0.tgz` ở trang [Releases](https://github.com/devtdq1701/webperf-cli/releases).
2. Mở Command Prompt tại thư mục chứa file rồi chạy:

```text
npm install -g ./webperf-cli-1.0.0.tgz
webperf doctor https://example.com
```

> Không chạy `npm install -g webperf-cli`: gói trùng tên trên npm là của người khác.

PowerShell báo `running scripts is disabled`? Dùng Command Prompt, hoặc gõ `webperf.cmd` thay cho `webperf`.

## Sử dụng

| Lệnh | Việc làm |
|---|---|
| `webperf run [url...]` | Đo, chấm ngưỡng, xuất báo cáo |
| `webperf report <file.json>` | Xuất lại hoặc chấm lại ngưỡng, không đo lại |
| `webperf init` | Tạo `webperf.config.json` mẫu |
| `webperf doctor [url...]` | Kiểm tra máy đã sẵn sàng chưa |
| `webperf help [lệnh]` | Xem đầy đủ tham số và ví dụ |

```text
webperf run https://example.com -n 3 --device mobile
webperf run https://example.com --max lcp=2500 --max ttfb=500
webperf run https://example.com --format json > ketqua.json
webperf run https://example.com --format md,html,csv --out reports
webperf report ketqua.json --format md
```

Mặc định đo 5 lần ở chế độ desktop và lấy median từng chỉ số.

## Báo cáo

| `--format` | Dùng cho |
|---|---|
| `table` | Đọc trên terminal (mặc định) |
| `json` | Script; có `schemaVersion` |
| `md` | Dán vào Jira, chat |
| `html` | Gửi cho người khác; khi đo bằng `run` sẽ kèm report Lighthouse gốc |
| `csv` | Theo dõi xu hướng; ghi thêm dòng vào `webperf.csv` |
| `junit` | Jenkins và các tool auto test |

Chọn một định dạng và không có `--out` thì kết quả in ra terminal. Chọn nhiều định dạng hoặc có `--out` thì ghi ra file (mặc định vào `reports`).

## Ngưỡng

| Chỉ số | Không đạt khi vượt (`max`) | Mức tốt (`good`) |
|---|---|---|
| FCP | 3 s | 1,8 s |
| LCP | 4 s | 2,5 s |
| SI | 5,8 s | 3,4 s |
| TTI | 5,8 s | 3,4 s |
| TTFB | 600 ms | 200 ms |
| CLS | 0,15 | 0,10 |
| INP | 250 ms | 200 ms |

- Đổi ngưỡng bằng `--max`, `--good` hoặc mục `thresholds` trong config. Dòng lệnh được ưu tiên hơn config. Thời gian tính bằng mili giây.
- TBT chỉ để tham khảo, không ảnh hưởng kết luận.
- **INP chưa được đo ở bản này** vì cần thao tác thật trên trang. Báo cáo ghi "KHÔNG ĐO" và không tính là đạt.

## Tích hợp

- Exit code: `0` đạt, `1` vượt ngưỡng, `2` lỗi đo hoặc sai tham số.
- Stdout chỉ có dữ liệu báo cáo; tiến độ và lỗi nằm ở stderr.
- Gọi từ file `.bat` hoặc `.cmd` thì viết `call webperf run ...`, nếu không script cha sẽ dừng sau lệnh đó.
- Ví dụ gửi kết quả về Telegram: [examples/telegram.mjs](examples/telegram.mjs).

## Lưu ý khi đọc số

- So sánh các lần đo chỉ có nghĩa khi cùng máy, cùng mạng và cùng `--device`. Máy đang tải nặng làm số xấu đi.
- Đây là số đo trong điều kiện mô phỏng của Lighthouse, không phải số liệu người dùng thật.
- Trang cần đăng nhập chưa được hỗ trợ.

## Phát triển

```text
npm ci
npm test                                     toàn bộ, cần Chrome
npm run test:unit                            không cần Chrome
node --test --test-name-pattern="median" test/unit.test.js
npm pack                                     tạo file .tgz để phát hành
```
