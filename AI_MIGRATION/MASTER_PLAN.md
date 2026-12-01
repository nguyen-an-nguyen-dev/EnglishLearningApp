# MASTER PLAN — Web → Mobile replication

Mục tiêu: mobile tái tạo UI, luồng nghiệp vụ, dữ liệu và trải nghiệm của web. `web/` và `backend/` là read-only; chỉ sửa `mobile/` và tài liệu `AI_MIGRATION/`.

## Nguồn sự thật
- UI/UX/function: `web/src/**` (source gốc hơn `WEB_CONTEXT.xml`).
- API/contract: `backend/src/**` + `backend/README.md` (`BACKEND_CONTEXT.xml` chỉ là bản đồ).
- Hiện trạng mobile: `mobile/**` (`MOBILE_CONTEXT.xml` chỉ là bản đồ).

## Phases & task IDs
| ID | Scope | Status | Depends |
| --- | --- | --- | --- |
| T001 | Sửa lỗi web bundle do import native-only `react-native-webview` | VERIFIED | — |
| T002 | Discovery: bản đồ màn hình, feature matrix, mobile, kiến trúc, API và UI | COMPLETE | — |
| T003 | Task breakdown theo feature và phụ thuộc | COMPLETE | T002 |
| T004–T008 | Session, dịch thuật, OTP, hoàn thành video, lượt học/ôn tập | T004 VERIFIED; T005–T008 IMPLEMENTED | T003 |
| T009–T015 | Ví/Gara, điều hướng/hồ sơ, arena, speech, social, ranking, i18n, buddy và admin | PENDING | `TASKS/T003.md` |
| T016 | QA đa nền tảng, so sánh với web, cập nhật báo cáo tổng kết | PENDING | Các task triển khai |

## Quy trình cho mỗi task
1. Reference analysis: đọc đúng web screen + deps + API contract.
2. Difference analysis: liệt kê missing UI/interaction/validation/API/workflow.
3. Plan: nêu rõ file mobile sẽ sửa, component/service tái dùng, risk, acceptance criteria.
4. Implement: thay đổi nhỏ, tập trung trong `mobile/`.
5. Test: typecheck/test/build phù hợp + kiểm tra UI/API bằng công cụ có sẵn.
6. Bug fixing: sửa root cause trong mobile; nếu cần web/backend thì ghi BLOCKED, không sửa.
7. Documentation: cập nhật `PROGRESS.md`, `ISSUES.md`, `FEATURE_MATRIX.md`, `TASKS/T00x.md`.

## Completion rule
Chỉ đánh dấu VERIFIED sau khi có bằng chứng chạy/kiểm tra thực tế. Không tự động commit.
