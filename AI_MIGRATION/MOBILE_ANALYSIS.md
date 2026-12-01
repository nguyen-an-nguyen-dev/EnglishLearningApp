# Mobile Analysis — Expo app

Scope: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\MOBILE_CONTEXT.xml` was used only as the initial map; every finding below was checked against original source under `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\`. Web/backend were read as reference only. No source/config/DB was changed.

## Counts and platform config

- **Routes/screens**: 15 route files = 10 user-facing screens + 3 layouts + `+html.tsx` + `+not-found.tsx`.
  - User-facing: `/login`, `/register`, `/(tabs)` (Lộ trình), `/(tabs)/ranking`, `/(tabs)/talk` (Học video), `/(tabs)/translate`, `/(tabs)/settings`, `/lesson/[id]`, `/battle`, `/review`.
- **API services**: 10 service-layer files under `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\services\` (8 endpoint/socket modules + 2 AI helpers).
- Runtime: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\package.json` — Expo `~58.0.19`, React `19.3.0`, RN `0.88.0`, `expo-router` `~58.0.26`, `react-native-webview` `14.0.1`, `socket.io-client` `^4.8.1`, `expo-secure-store`, `expo-speech`, `expo-audio`, `expo-video`, `expo-document-picker`, `expo-file-system`, `react-native-svg`. Scripts only: `start`, `android`, `ios`, `web`; no tests/typecheck/lint.
- Platform: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app.json` — scheme `mobile`, portrait, static web output with Metro, adaptive Android icon, splash plugin, `expo-router`/`expo-secure-store`/`expo-audio`/`expo-asset`/`expo-video` plugins, `typedRoutes` enabled.
- TS: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\tsconfig.json` — strict TS, `@/*` alias.
- `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\.env` is empty; no committed base URL or secret.

## Navigation and providers

| File | Behavior |
| --- | --- |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\_layout.tsx` | Provider order: `AppThemeProvider` → `AppDialogProvider` → `AuthProvider` → `RootLayoutNav`; `BuddyVideoProvider` is inside `ThemeProvider`. Auth guard redirects unauthenticated routes to `/login` and authenticated `/login`/`/register` to `/`. `unstable_settings.initialRouteName = '(auth)'`. Registers Stack screens `(auth)`, `(tabs)`, `lesson/[id]`, `battle`, `review`. Mounts `FloatingStudyBuddy` only when token exists and not in auth group. Splash hides immediately; it does not await assets. |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\(auth)\_layout.tsx` | Headerless fade Stack. |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\(auth)\login.tsx`, `...\register.tsx` | Thin wrappers over `AuthForm` with `mode`. |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\(tabs)\_layout.tsx` | Five tabs: Lộ trình, Ranking, Học video, Dịch, Cài đặt. Header hidden; custom height 68 tab bar; `expo-symbols` icons. Web has seven tabs (adds Gara/Profile). |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\(tabs)\index.tsx` | Map screen; also consumes AI buddy params `buddyLessonId` / `buddyRequest` for reveal-and-center. |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\(tabs)\talk.tsx` | Re-export of `VideoLearningScreen`; also consumes `buddyVideoId`, `buddyVideoView`, `buddyRequest`. |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\review.tsx`, `...\battle.tsx`, `...\lesson\[id].tsx` | Full-screen flows registered in root Stack, outside tabs. |
| `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\app\+html.tsx`, `...\+not-found.tsx` | Web static document shell and default Expo 404. |

Providers are thin compared with web: web `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\web\src\main.tsx` adds `LanguageProvider` and `WalletProvider`; mobile has only theme, dialog, auth and a video-page context.

## Auth, API client and base URL

- `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\contexts\auth-context.tsx`:
  - `AuthUser` = `{ id, name, email, xp, streak }` — no `coins`, `level`, `avatar_url`, `tier` or role.
  - Endpoints: `POST /auth/register/start|verify|resend` (T006), `POST /auth/login`, `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/password`, local logout.
  - Restores session with `readToken()` then `/auth/me`; failed restore removes token. Web registration uses `/auth/register/start|verify|resend` and also supports Google/Facebook/provider links/avatar upload.
- `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\services\api.ts`:
  - `getApiBaseUrl()` order: `EXPO_PUBLIC_API_URL` → `Constants.expoConfig.hostUri` host on port 3000 → `http://10.0.2.2:3000/api` on Android → `http://localhost:3000/api`.
  - `API_BASE_URL` is absolute; `getSocketBaseUrl()` strips trailing `/api` for Socket.IO.
  - Native token stored in `expo-secure-store` (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`); web token persists in localStorage (T004).
  - `request<T>()` attaches the Bearer header, unwraps the JSON envelope, reports API errors, and supports Expo fetch for streamed responses. Session rejection dispatches `englearn:session-expired` on web and notifies the provider (T004).
- Other providers: `theme-context.tsx` persists light/dark via `SecureStore` native and `localStorage` web; `app-dialog-context.tsx` renders a native `Modal`; `buddy-video-context.tsx` shares a small `{focus, detail}` page marker with `FloatingStudyBuddy`.

## Service inventory

All paths are under `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\services\`.

| File | Calls / role |
| --- | --- |
| `api.ts` | Base URL, token storage, typed `request<T>()`, error envelope. |
| `learning.ts` | `GET /progress`, `GET /lessons/:id`, `GET /lessons/:id/questions`, `POST /lessons/:id/questions/:questionId/check`, `POST /lessons/:id/complete`. |
| `review.ts` | `GET /review`, `POST /review/items/:id/answer`. No `/review/sync` or `/analytics`. |
| `ranking.ts` | `GET /ranking`, `GET /badges/me`. `RankingData` only declares `leaderboard` + `current_user_rank`; backend also returns `league`. |
| `video.ts` | `GET /videos`, `GET /videos/:id`, `POST /videos/import`, `DELETE /videos/:id`, `POST /videos/:id/progress`, `GET|POST /vocabulary`, `DELETE /vocabulary/:word`; 150s import timeout. No `/videos/:id/complete`, `/demo/video` or `/speech/practice`. |
| `translations.ts` | `POST /translate`, `POST /translate/file` as inline JSON text, 60s/150s timeouts, health probe errors, `GET/DELETE /translations` history (T005). No standalone single-word lookup. |
| `battle.ts` | Socket.IO client with `match:join|leave`, `game:answer`; listens `match:found`, `game:start`, `game:question`, `game:answerResult`, `game:roundEnd`, `game:finish`, `game:error`. `reconnection: false`. |
| `ai.ts` | `/ai/chats` CRUD, `/ai/chats/:id/messages` with NDJSON draft stream, `/ai/chats/:id/feedback`, `/ai/study-plan` stream. No `/buddy/*`. |
| `aiReplyStream.ts` | NDJSON parser for `draft`/`answer` and study-plan events. |
| `aiDestinations.ts` | Maps AI actions to Expo Router hrefs; validates lesson/video IDs; no shop/admin destination. |

## Screens, components, assets and state handling

- Major screen implementations live in components, not in route files:
  - `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\AuthForm.tsx` — login/register form, inline error and submitting state.
  - `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\map\CheckpointMarker.tsx`, `...\StageScenery.tsx`, `...\stageThemes.ts` — custom SVG road, stage scenery and checkpoint flags.
  - `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\VideoLearningScreen.tsx` — video library/detail, YouTube iframe player, file player, script token save, notebook and local review deck.
  - `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\FloatingStudyBuddy.tsx` — draggable buddy with chat/plan/history views, streaming drafts, feedback and navigation buttons.
  - `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\battle\FindOpponentScreen.tsx`, `...\WaitingScreen.tsx`, `...\WordBattleScreen.tsx`, `...\BattleResultScreen.tsx`, `types.ts` — socket-driven battle UI.
  - `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\Themed.tsx`, `useColorScheme.ts`, `useColorScheme.web.ts` — Expo template leftovers; most screens use `Colors.ts` + `useAppTheme()` directly.
- Assets: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\assets\images\` holds `logo.png`, `favicon.png`, `icon.png`, `splash-icon.png`, `route-car.png`, Android adaptive icon layers; `...\assets\sounds\` holds `correct-answer.wav`, `wrong-answer.wav`.
- Types are local to services/components; there is no shared `mobile/types/` directory. Manual validation only: required answers, password ≥6 + confirm match in settings, `.txt` extension and 20 KiB file size in translate, positive integer IDs in `aiDestinations`. Backend validation is authoritative.
- Loading/error patterns: `ActivityIndicator` plus inline Vietnamese error text and retry on map/video/review/buddy; `AppDialog` for lesson exit/check errors; `Alert.alert` for video delete; socket errors shown inline in battle. `RefreshControl` + `useFocusEffect` refresh map/ranking/video. Screen-reader labels and `accessibilityRole` are used on most interactive elements.

## Feature classification vs web/backend

Status legend: **Core parity** = usable equivalent; **Partial** = main flow exists but web features missing; **Missing** = no mobile surface; **Mobile-only** = fix that exists only here.

| Feature | Mobile status | Notes / web reference |
| --- | --- | --- |
| Email login/register, profile, password, theme | Partial | Core works; no OTP email verify, social login, provider links or avatar upload (`web\src\components\auth`, `web\src\services\endpoints.ts`). |
| Learning roadmap + lesson player | Partial | Covers progress, question types, check/complete, XP/badges result. Speaking is typed text with local `expo-speech`; no mic/AssemblyAI, hearts/requeue or `speakingMutedUntil` behavior from `web\src\components\lesson\useSpeakingMode.ts`. |
| Review/SRS | Partial | Due queue and grade answer work; no historical mistake sync, analytics, grade/next-due display or review launcher from profile. |
| Video learning | Partial | Library/import/progress/notebook/saved words work. No admin publish pipeline viewer, direct `/complete`, `/demo/video`, translation lookup on word tap, or `/speech/practice`. |
| YouTube WebView | Mobile-only | See "Known broken/fixed" below. |
| Translation | Partial | Text + `.txt` inline JSON. No history, clear history, copy action, drag/drop or single-word lookup (`web\src\components\translate\TranslateView.tsx`). |
| Battle | Partial | Matchmaking and 8-round play work. No hints stream, opponent typing/away, 10s reconnect/resume, reward summary or `/battle/summary`. |
| Ranking/badges | Partial | XP leaderboard + badges rendered. `league`, RP board, promotion/demotion rules and cosmetics are ignored. |
| Wallet/shop/Gara/cosmetics/rewards/quests/streak shields | Missing | No mobile routes/services; buddy tells learners "Gara có trên Engorace web." |
| Profile page / social accounts | Missing | Settings covers only name/email/password/theme/logout. |
| Bác Turbo voice + nudges/reminders | Partial | Text chat, plan, history and navigation work; no `/buddy/ask` voice commands, nudges, reminder CRUD, streaming audio, TTS playback or spotlight ring. |
| Speech endpoints | Missing | No `/speech/status|transcribe|practice|synthesize`; mobile uses local `expo-speech` for sample audio only. |
| Admin console | Missing | Web `/admin/*` has no mobile counterpart; backend remains the same source of truth. |
| i18n | Missing | Mobile UI is Vietnamese-only; web uses `LanguageProvider` + `i18n.tsx`. |

## Known bugs / incomplete workflows

1. **Web-target session loss** — FIXED/T004: `api.ts` now persists the web token in `localStorage['englearn_token']` with in-memory fallback; reload keeps the session. Native SecureStore unchanged.
2. **No global 401 handling** — FIXED/T004: `request()` clears the token and notifies `subscribeSessionExpired` / dispatches `englearn:session-expired` for private routes; public auth paths are excluded so wrong-password 401 does not log the user out.
3. **Battle reconnect and signals**: client sets `reconnection: false` and treats any non-client disconnect as cancellation; backend allows a 10s `game:resume` grace. Mobile also ignores `game:hint`, `game:opponentAttempt`, `game:opponentAway`, `game:resume`, `game:resumeFailed` and finish `rewards`.
4. **Speaking lesson gap**: `speaking` questions are answered by typing the sentence; web records audio and calls `/api/speech/practice`, with `/api/speech/synthesize` fallback playback.
5. **Ranking payload ignored**: backend `/api/ranking` returns `league`; mobile `RankingData` drops it, so league/RP and cosmetic identity are absent.
6. **AI destination dead ends**: `aiDestinations.ts` maps `profile` to settings and returns `null` for `shop`/`admin`; `FloatingStudyBuddy.tsx` renders the fallback "Gara có trên Engorace web." for shop actions. `buy_shop_item` can never complete on mobile.
7. **Translation validation mismatch**: the UI displays "10.000" characters but the `TextInput` has no `maxLength`; overlong text is rejected only by backend 413. The file helper suggests "30 giây đến 2 phút" for a 20 KiB maximum.
8. **Registration parity**: mobile uses legacy direct `/auth/register`; web uses OTP verification. Social login, provider links and avatar upload are unavailable.
9. **Device base URL**: `.env` is empty; without `EXPO_PUBLIC_API_URL`, a physical device falls back to emulator/host-derived URLs and cannot reach a localhost backend.
10. **DOM assumption on native**: `app\(tabs)\index.tsx` `touchIsInsideSheet()` walks `HTMLElement.parentElement`; this is web-oriented and should be rechecked on native map taps.
11. **Verified recent mobile-only fix — YouTube WebView**: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\YoutubeWebView.tsx` re-exports the native Android WebView; native iOS/Android implementations are `YoutubeWebView.android.tsx` / `YoutubeWebView.ios.tsx`. The new `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp\mobile\components\YoutubeWebView.web.tsx` fixes web bundling by rendering an iframe with `srcDoc`, injecting a `window.ReactNativeWebView.postMessage` bridge, forwarding `message` events into `onMessage`, and exposing `injectJavaScript`. This is a mobile-only fix; no web or backend file was changed. VERIFIED 2026-12-01: bundle `/talk` has bridge and no native import; browser login → video detail renders iframe srcdoc + YouTube embed; pressing "Bắt đầu nghe" moved progress 0% → 1% (0:00 → 0:01), no console errors. Re-verify after any WebView/package upgrade.
