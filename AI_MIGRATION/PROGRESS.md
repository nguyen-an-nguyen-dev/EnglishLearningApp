# Progress — Web → Mobile

## Checkpoint

- **Ưu tiên mới nhất:** tab Cài đặt đã chuyển thành [Hồ sơ](TASKS/T010-profile.md). Các bản sao đóng gói khác: [Gara](TASKS/T009.md), [Xếp hạng](TASKS/T013-ranking.md), [Dịch](TASKS/T005.md), [Thi đua](TASKS/T011.md) và [Học tập](TASKS/T017.md).
- **Discovery complete:** 77 web screens/sections and 70 tracked features; scope and dependencies in [`TASKS/T003.md`](TASKS/T003.md).
- **Verified:** T001 Expo web runtime/YouTube bridge; F04/T004 web session reload and invalid-token handling. Native parity remains open.
- **Implemented:** T005 translation history, T006 registration OTP, T007 video practice completion, T008 lesson hearts/requeue, missed-only replay and review cap. Browser fixture results are recorded individually.
- **Còn kiểm tra:** T017 trên thiết bị Android/iOS, đặc biệt quyền mic và ghi âm.

## Evidence

| Task | Evidence |
| --- | --- |
| T001 | Expo web `/talk` bundles without native WebView import. Real demo login → video detail → iframe playback; elapsed time advanced. |
| T004 | Real login survived reload. Rejected token returned to login and cleared storage. |
| T005 | Real empty history loaded; fixture verified pagination, reversing source/result, cancel and mocked clear. |
| T006 | Real demo login passed; fixture verified validation, invalid code and resend cooldown. |
| T007 | Fixture verified final dictation, retry after a failed submission, 100% completion, XP/RC and badge. |
| T008 | Fixture verified requeue after three, failure on third miss, missed-only replay without completion, and submission of five distinct answers plus practice duration on a successful main run. |

Latest QA server: `http://localhost:8082` (Expo web). See [`ISSUES.md`](ISSUES.md) for live verification gaps. Changes confined to `mobile/` and `AI_MIGRATION/`; existing context maps are unmodified.
