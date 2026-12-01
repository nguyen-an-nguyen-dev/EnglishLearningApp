# DECISIONS

- T005–T008: kiểm thử thao tác ghi bằng phản hồi giả lập trên Expo web. Chỉ gắn `VERIFIED` trong feature matrix khi luồng tương ứng đã chạy với dịch vụ thật.

| ID | Quyết định | Lý do |
| --- | --- | --- |
| D001 | Sửa lỗi web bundle bằng file nền tảng `mobile/components/YoutubeWebView.web.tsx`, không sửa `YoutubeWebView.tsx/.android.tsx/.ios.tsx`. | Metro ưu tiên file `.web` trên web; native giữ nguyên. Tối thiểu rủi ro, đúng protected rules. |
| D002 | Dùng `<iframe srcDoc>` và shim `window.ReactNativeWebView.postMessage` → `parent.postMessage` trên web. | `react-native-webview@14` không có bản `WebView.web.js`; player HTML gốc đã gọi bridge này. |
| D003 | Giữ message listener lọc theo `event.source === iframe.contentWindow` và chỉ nhận `string`. | Tránh nhận message từ YouTube iframe lồng nhau hoặc nguồn khác. |
| D004 | Dùng full path `C:\Program Files\nodejs\...` và `npm.cmd` thay vì `npm.ps1`. | Node không có trong PATH; execution policy chặn script PowerShell. |
| D005 | Discovery tách 3 luồng subagent, mỗi luồng ghi riêng một nhóm tài liệu. | Giảm context, tránh ghi đè, tăng tốc độ lập inventory. |
| D006 | Không tạo/sửa dữ liệu DB để thử đăng nhập trong QA. | Backend/DB read-only; ưu tiên verify bundle/UI không cần ghi dữ liệu. |
| D007 | Expo web chạy nền với timeout dài (1h) thay vì timeout ngắn. | Lần trước lệnh nền bị SIGTERM làm tắt server giữa QA. |
