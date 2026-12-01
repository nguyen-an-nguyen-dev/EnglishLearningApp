# Xếp hạng — giao diện và chức năng web trên mobile

- Tab `/ranking` sử dụng bản đóng gói `mobile/learning-web/ranking-document.js` gồm giao diện web và sáu huy hiệu. Lấy bảng `/api/ranking` (League tuần/RP, Sự nghiệp/XP) và ngày kết thúc mùa `/api/league` trực tiếp từ backend. Nút **Học để vào bảng** mở tab Học tập.
- Mobile chạy độc lập với thư mục và máy chủ web. Chỉ dùng `node mobile/learning-web/build.cjs` khi cần đồng bộ lại bản sao từ nguồn web.
- Expo web đã thử với backend thật: sáu huy hiệu tải, đồng hồ mùa hiển thị, bảng Sự nghiệp có 100 học viên, nút Học tập điều hướng đúng. Không tràn ngang ở 320 px sáng và 1200 px tối. Chưa chạy trên điện thoại thật.
