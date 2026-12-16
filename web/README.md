# Web Engorace

Ứng dụng React 19, TypeScript, Vite và Tailwind 4 cho người học và quản trị viên.
[Xem hướng dẫn cài toàn dự án](../README.md#2-cài-đặt-môi-trường-local)

## Chạy local

Dùng Node.js 22.12 trở lên. Chạy [backend](../backend/README.md) ở cổng 3000,
sau đó mở terminal trong thư mục `web`.

```bash
npm ci
npm run dev
```

Mở [Web Engorace](http://localhost:5173). Vite chuyển tiếp `/api`,
`/media` và nâng cấp kết nối `/socket.io` tới `http://localhost:3000`.
[Kiểm tra kết nối qua proxy](http://localhost:5173/api/health)

## Màn hình và mã nguồn

| Đường dẫn | Chức năng |
| --- | --- |
| `/` | Trang giới thiệu và điểm vào đăng nhập, đăng ký |
| `/study` | Lộ trình, câu hỏi và tiến độ bài học |
| `/videolearning` | Thư viện video, luyện nghe và Sổ từ vựng |
| `/translate` | Dịch Anh–Việt và lịch sử bản dịch |
| `/arena`, `/rankings` | Đấu trường và bảng xếp hạng |
| `/gara`, `/profile` | Vật phẩm, trang bị, thống kê và ôn tập |
| `/admin` | Nội dung, video, vật phẩm, đấu trường, người dùng và thống kê |
| `/cosmetics-preview.html` | Trang xem xe và khung avatar |

`src/App.tsx` điều phối các màn hình. Bản đồ URL của người học ở
`src/utils/learnerRoutes.ts`, còn đường dẫn quản trị ở `src/admin/adminRoute.ts`.
Client dùng `src/services/apiClient.ts` để gắn JWT cho yêu cầu cần phiên và
xử lý phiên hết hạn.
[Bản đồ URL người học](src/utils/learnerRoutes.ts) · [Bản đồ URL quản trị](src/admin/adminRoute.ts)

API web dùng chung biến môi trường `VITE_API_URL`. Đặt giá trị thành
`https://english-learning-api-yms1.onrender.com/api` trong môi trường build của
Vercel để trình duyệt gọi trực tiếp backend Render. Khi không đặt biến này,
web dùng `/api` và Vite chuyển tiếp yêu cầu tới backend local; bản production
sẽ báo lỗi build nếu thiếu biến này..............
111111111

## Bác Turbo

Bác Turbo xuất hiện dưới dạng thanh điều khiển có mic và nút nhập chữ. Khi
mic khả dụng, phím Space bật hoặc dừng ghi âm khi focus ở ngoài ô nhập,
nút, liên kết và hộp thoại. Có thể kéo thanh điều khiển hoặc dùng phím mũi tên khi nút mic
đang được focus. Khi backend nhận dạng giọng nói chưa sẵn sàng, người học
có thể dùng nút nhập chữ.

Câu trả lời có thể xuất hiện dần. Với câu hỏi bằng giọng nói, Bác Turbo đọc
kết quả cuối nếu người học bật giọng đọc. Nút điều hướng và lời nhắc dùng
dữ liệu đã xác thực của phản hồi cuối.
[Luồng giọng nói](../README.md#10-giọng-nói-speech-nhận-dạng-và-đọc) ·
[Hợp đồng AI](../backend/src/modules/ai/README.md#answer-contract)

## Kiểm tra và triển khai

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Vite ghi bản build vào `dist/`, gồm `index.html` và `cosmetics-preview.html`.
`npm run preview` dùng để xem bản build trên máy phát triển.
Khi triển khai, phục vụ tệp tĩnh từ `dist/` và trả `index.html` cho
các URL màn hình khi người dùng mở trực tiếp hoặc tải lại. Đặt `VITE_API_URL`
trong Vercel trước khi build; nếu dùng URL tương đối `/api`, cần cấu hình chuyển
tiếp `/api`, `/media` và `/socket.io` tới backend.
Giữ chuyển tiếp WebSocket cho Socket.IO và hỗ trợ `PUT` để quản trị viên lưu
phân đoạn video.

[Tài nguyên Gara](src/components/cosmetics/garage/README.md) ·
[Quy tắc UI Engorace](../AGENTS.md)
