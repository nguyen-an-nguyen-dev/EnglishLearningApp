# PROJECT RULES

## Bảo vệ dự án
- `web/` : READ ONLY. Không sửa source, style, asset, config.
- `backend/` : READ ONLY. Không sửa source, schema DB, endpoint, request/response, business logic, auth contract.
- `mobile/` : được sửa. Ưu tiên giữ kiến trúc, naming và convention hiện có.
- `AI_MIGRATION/` : được cập nhật để lưu checkpoint.
- Không commit/push khi chưa được yêu cầu. Không discard user changes.

## Git & an toàn thay đổi
- Trước khi sửa: `git status --short`, `git branch --show-current`, `git diff --stat`.
- Sau mỗi batch: kiểm tra lại diff, xác nhận chỉ `mobile/` và `AI_MIGRATION/` thay đổi.
- Git không có trong PATH; dùng `C:\Program Files\Git\cmd\git.exe`.

## Token efficiency
- Dùng context XML làm bản đồ ban đầu; đọc source gốc chỉ khi cần thiết.
- Không đọc lại toàn dự án cho mỗi task.
- Tài liệu ngắn gọn: đường dẫn, quan hệ, rule, kết quả test; không copy nguyên source.

## UI rules (từ AGENTS.md)
- Tối giản, dễ đọc, nhất quán Engorace; tránh "AI slop": nhãn lặp, thẻ chia đều vô nghĩa, hiệu ứng làm lu mờ tác vụ.
- Bắt đầu từ việc người học cần làm; hiển thị trạng thái tại nơi thao tác; bỏ nhãn "Sẵn sàng".
- Dùng token màu/font/icon/component có sẵn; kiểm tra sáng/tối, desktop/mobile, nội dung dài, loading, focus, độ tương phản.
- Động từ cụ thể cho nút ("Gửi", "Ôn từ vựng"); kiểm tra cả tiếng Việt và tiếng Anh.

## Verification
- Mỗi task có file `AI_MIGRATION/TASKS/T00x.md` với files changed, tests, results, next action.
- Status chỉ lên VERIFIED khi có evidence (typecheck/test/build/browser/emulator).
- Lỗi web/backend là BLOCKED nếu không sửa được trong mobile; ghi rõ vào `ISSUES.md`.
