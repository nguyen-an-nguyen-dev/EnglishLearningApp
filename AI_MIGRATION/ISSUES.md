# ISSUES

| ID | Issue | Impact | Status | Resolution / Next |
| --- | --- | --- | --- | --- |
| I001 | Web bundle lỗi `Importing native-only module "react-native/Libraries/Utilities/codegenNativeComponent"` từ `YoutubeWebView.tsx → YoutubeWebView.android.tsx`. | Không chạy được mobile app trên web. | VERIFIED / CLOSED | `mobile/components/YoutubeWebView.web.tsx` (iframe + bridge) đã verify: bundle sạch, browser không console error. |
| I002 | Lệnh nền Expo bị timeout 30s/600s làm server tắt. | Mất server giữa QA. | FIXED | Khởi động lại với timeout 3600000 ms; PID cũ 2496 đã dừng, server mới PID 8788. |
| I003 | `git`, `node`, `npm` không có trong PATH shell. | Lệnh thường báo "not recognized". | WORKAROUND | Dùng full path: `C:\Program Files\Git\cmd\git.exe`, `C:\Program Files\nodejs\node.exe`, `npm.cmd`. |
| I004 | Không biết mật khẩu demo của `admin@engorace.demo`; thử `123456` → 401. | Chưa vào được màn hình video sau login để QA trực tiếp. | RESOLVED | `backend/scripts/seed-demo.mjs` dùng `Engorace@2026`; bcrypt-compare với hash seed → true. Đã đăng nhập và QA video thành công. |
| I005 | Cảnh báo Expo/reanimated: reduced motion, `useNativeDriver` unsupported, `unstable_settings.initialRouteName` deprecated. | Noise trong log; không chặn chạy. | PRE_EXISTING | Ghi nhận; chỉ xử lý nếu task UI/animation liên quan. |
| I006 | 4 file `*_CONTEXT.xml` và `AI_CONTEXT.xml` là untracked user files. | Dễ bị ghi đè nhầm. | PROTECTED | Không chỉnh sửa/xóa; chỉ đọc. |
| I007 | Chưa có mobile typecheck/test script trong `package.json`. | QA phải gọi tsc thủ công. | WORKAROUND | Ghi lệnh vào `PROJECT_OVERVIEW.md` và dùng trong từng task. |
| I008 | Metro CI mode cache transform của file đã sửa; reload browser không lấy code mới. | Tưởng T004 không có hiệu lực dù typecheck pass. | RESOLVED | Restart Expo server sau mỗi batch sửa source; đã verify bundle chunks chứa code mới. |
| I009 | Chưa chạy QA ghi dữ liệu thật trong batch T005–T008. | Chưa xác nhận email OTP, xóa lịch sử thật, tính thưởng hoặc lưu kết quả bài học trên backend. | QA PENDING | Đã kiểm tra với phản hồi giả lập trên Expo web; dùng tài khoản/hộp thư kiểm thử riêng khi chạy live QA. |
