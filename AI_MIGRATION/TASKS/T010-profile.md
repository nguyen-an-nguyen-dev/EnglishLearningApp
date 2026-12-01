# Hồ sơ — thay tab Cài đặt trên mobile

- Route `/settings` là tab **Hồ sơ**, dùng `ProfileView` và các thành phần tài khoản của web đã đóng gói trong `mobile/learning-web/profile-document.js`. Mobile dùng REST backend hiện có; không cần thư mục hoặc máy chủ web khi chạy.
- Tiến độ, ví RC, chuỗi ngày, huy hiệu, ảnh đại diện, đổi tên/mật khẩu, liên kết tài khoản và xác nhận đăng xuất dùng giao diện nguồn. Nút Gara, Ôn tập và Học tiếp nối với route mobile. Nút Cài đặt trong Hồ sơ đổi chủ đề sáng/tối của app.
- Expo web: hồ sơ, 36 bài, 5.000 RC, trạng thái Google/Facebook lấy thật; ba nút điều hướng và lưu chủ đề sáng/tối đã chạy. Fixture kiểm tra đổi tên, mật khẩu cũ sai không ngắt phiên, đổi mật khẩu và gửi avatar dạng multipart có tiến độ. Kiểm tra 320 px sáng và 1200 px tối không tràn ngang.
- Chưa thử camera/chọn ảnh trên điện thoại thật. Tạo liên kết Google/Facebook mới dùng trình duyệt; WebView native chỉ hiển thị trạng thái và cho gỡ liên kết qua backend. Chưa hoàn tất kiểm thử xác nhận OAuth thật.
