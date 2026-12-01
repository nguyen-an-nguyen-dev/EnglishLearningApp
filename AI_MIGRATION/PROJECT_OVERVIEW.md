# PROJECT OVERVIEW

Workspace: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp` (git branch `main`).

| Project | Path | Stack | Vai trò |
| --- | --- | --- | --- |
| Web | `web/` | React 19 + Vite 8 + Tailwind 4 + phosphor-icons | Reference, READ ONLY |
| Mobile | `mobile/` | Expo 58 + React Native 0.88 + expo-router | Target, MODIFIABLE |
| Backend | `backend/` | Express 5 + TypeScript + mysql2 | API reference, READ ONLY |

## Context maps (untracked, user-owned)
- `AI_CONTEXT.xml`, `web/WEB_CONTEXT.xml`, `mobile/MOBILE_CONTEXT.xml`, `backend/BACKEND_CONTEXT.xml` (Repomix; có dấu `⋮----`, không phải source đầy đủ).

## Scripts
- Web: `npm run dev|build|lint|typecheck|test`.
- Mobile: `npm run start|android|ios|web` (không có script typecheck/test riêng; dùng `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`).
- Backend: `npm run dev|dev:tsx|build|start|typecheck|test|seed:demo|db:verify`.

## Runtime notes
- Node nằm ở `C:\Program Files\nodejs` (v26.14.0), npm 11.21.3; không có trong PATH của shell này.
- PowerShell chặn `npm.ps1`; dùng `npm.cmd` hoặc gọi `node.exe` trực tiếp.
- Backend health: `http://localhost:3000/api/health` → 200 tại thời điểm discovery.
- Expo web đang chạy/quay lại tại `http://localhost:8081` (lệnh nền timeout 1h để không tự tắt).
- Mobile API base mặc định: `http://localhost:3000/api` (`mobile/services/api.ts`; override bằng `EXPO_PUBLIC_API_URL`).

## Kiến trúc tóm tắt
`web` → HTTP `/api`, `/media`, Socket.IO `/socket.io` → `backend` → MySQL/MariaDB + dịch vụ ngoài (Token Harbor/DeepSeek, Gemini, AssemblyAI, Edge TTS, SMTP, Google/Facebook, YouTube/yt-dlp, Cloudinary, Supabase).
Mobile dùng chung backend, có thêm luồng native (speech, video file, secure store) cần ánh xạ tương đương với web.
