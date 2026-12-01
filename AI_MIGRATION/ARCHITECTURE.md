# Architecture — Web → Mobile

## Source of truth and client boundaries

| Layer | Web reference | Mobile implementation |
| --- | --- | --- |
| Entry and routing | `web/src/main.tsx`, `web/src/App.tsx`, `web/src/utils/learnerRoutes.ts` | Expo Router in `mobile/app/`: auth group, learner tabs, and full-screen lesson, review and arena routes. |
| Session and preferences | `web/src/context/AuthContext.tsx`, `web/src/services/authStorage.ts`, `web/src/context/LanguageContext.tsx`, `web/src/theme.ts` | `mobile/contexts/auth-context.tsx` manages account and session; `theme-context.tsx` manages preferences. Tokens use SecureStore on native and localStorage on Expo web. |
| Feature UI | `web/src/components/`, referenced per feature in `WEB_SCREEN_MAP.md` | Route files and reusable UI in `mobile/components/`. Use native controls, theme tokens from `mobile/constants/Colors.ts`, and the shared dialog in `mobile/contexts/app-dialog-context.tsx`. |
| Transport | `web/src/services/` | REST services in `mobile/services/` using `api.ts` for Bearer auth and JSON envelopes. Keep raw media, timeouts and NDJSON streaming where the endpoint needs them. `battle.ts` owns Socket.IO transport. |
| Video playback | `web/src/components/video/PracticeView.tsx` | `VideoLearningScreen.tsx` uses `expo-video` for files and the platform `YoutubeWebView` component for YouTube. The Expo web variant uses an iframe; native variants use their platform WebView. |

## Migration dependencies

- Học tập (T017) uses an isolated, generated copy of the web roadmap, lesson and review UI. `mobile/learning-web/build.cjs` synchronizes it from the read-only web source; `LearningWebScreen` provides mobile auth/theme/navigation, with platform-specific WebView/iframe hosts and existing React Native fallbacks.

- `app/_layout.tsx` owns the route guard and mounted providers. Add shared wallet state here before wiring Gara, profile or reward-driven refresh.
- Keep episode progress and final completion server-authoritative. Store UI-only lesson, video and translation state at the feature level; keep per-user persistence isolated.
- Arena resume belongs to the battle transport and screen lifecycle. The backend owns match deadlines and outcomes.
- Voice capture and notification delivery require platform adapters; reuse existing backend REST/socket contracts. See `API_CONTRACT.md` for limits, payloads and service configuration.
- Bác Turbo uses `services/aiDestinations.ts` for route resolution; add destinations alongside the corresponding screens.
- Separate admin route access from learner navigation. Backend authorization remains authoritative; mobile UI gating is supplemental.

See `TASKS/T003.md` for the work order and `PROGRESS.md` for currently tested behavior.
