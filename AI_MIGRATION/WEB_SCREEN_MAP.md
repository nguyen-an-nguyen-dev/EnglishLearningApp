# Web Screen Map

Repo root for all paths: `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp`. Paths below are repo-relative. This is a compact migration map, not source dump.

Global providers/imports: `web/src/main.tsx` (ErrorBoundary -> LanguageProvider -> AuthProvider -> LearningProvider -> WalletProvider; global CSS import order). Routing: `web/src/utils/browserNavigation.ts`, `web/src/utils/learnerRoutes.ts`, `web/src/admin/adminRoute.ts`. Global styles: `web/src/index.css`, `web/src/dashboard.css`, `web/src/motion.css`. Icons: `@phosphor-icons/react`. Shared assets: `web/src/assets/logo.png`, `web/src/components/cosmetics/garage/parts/*`.

| # | Screen / route / section | Source files | Parent/child + key deps | State, API, interactions |
|---:|---|---|---|---|
| 1 | Landing `/` | `web/src/components/landing/LandingPage.tsx`; `web/src/components/landing/LandingSections.tsx` | Public shell; `LandingHeader`, `HeroSection`, `CurriculumSection`, `LearningModesSection`, `DemoVideoPanel`, `AuthModal` | `authModalOpen`, `menuOpen`; hash scroll; `onEnterDashboard`; light-only theme forced in effect |
| 2 | Landing header/menu | `web/src/components/landing/LandingSections.tsx`; `web/src/landing.css` | Child of landing; logo asset, Phosphor icons | `menuOpen`; anchors `#curriculum`, `#modes`; login/register/continue buttons |
| 3 | Hero + lesson preview | `web/src/components/landing/LandingSections.tsx`; `web/src/components/landing/useHeroTilt.ts`; `web/src/landing.css` | `HeroSection` -> `LessonPreview`, tilt art | Local `choice`, `checked`; sample answer check/reset; CTA opens register |
| 4 | Public curriculum section | `web/src/components/landing/LandingSections.tsx` | `CurriculumSection` stage pathway cards | `stages`, `loading`, `error`, `reloadKey`; raw `GET /api/stages`; retry; stage selection |
| 5 | Learning modes section | `web/src/components/landing/LandingSections.tsx`; `web/src/components/landing/DemoVideoPanel.tsx` | Mode cards + demo video panel | `onStartDuel`, `onRequireAuth`; opens auth modal; demo video playback |
| 6 | Landing final CTA/footer | `web/src/components/landing/LandingPage.tsx`; `web/src/landing.css` | Final band under `#footer` | Register CTA; reveal-on-scroll via IntersectionObserver |
| 7 | Auth modal (dialog) | `web/src/components/auth/AuthModal.tsx`; `web/src/landing.css` | Native `<dialog>`; child `LoginForm`, `RegisterForm`, `SocialAccounts`, `AuthForm` | `mode`, provider config; `getProvidersApi`; close/switch mode/social success |
| 8 | Login form | `web/src/components/auth/LoginForm.tsx`; `web/src/services/authService.ts` | Child of AuthModal | Email/password; `loginApi` -> `/api/auth/login`; error/status |
| 9 | Register + OTP form | `web/src/components/auth/RegisterForm.tsx`; `web/src/services/authService.ts` | Child of AuthModal | `startRegistrationApi`, `verifyRegistrationApi`, `resendRegistrationOtpApi`; OTP step state |
| 10 | Social auth row | `web/src/components/auth/SocialAccounts.tsx`; `web/src/utils/socialSdk.ts` | Child of AuthModal | `loginWithGoogleApi`, `loginWithFacebookApi`; provider config from `/api/auth/providers` |
| 11 | Learner shell/app router | `web/src/App.tsx`; `web/src/utils/learnerRoutes.ts`; `web/src/index.css` | Top-level dashboard shell; `Sidebar`, mobile nav, lazy views, `VoiceOrb`, `SettingsPanel` | URL tab sync; `selectTab`, `navigate`, landing entry; 7 learner tabs |
| 12 | Learner sidebar | `web/src/App.tsx`; `web/src/index.css` | Child of shell; nav links, logo, streak, wallet pill | `useWallet`, `nameplateSurface`; links to all learner paths; logout |
| 13 | Learner mobile nav | `web/src/App.tsx`; `web/src/index.css` | Child of shell; 7-column fixed bottom nav | Same tab state; safe-area padding; active tab styling |
| 14 | Settings panel (overlay) | `web/src/components/SettingsPanel.tsx`; `web/src/components/SettingsControls.tsx` | Shell overlay with `role="dialog"` | Theme, language, voice/dock controls; `SettingsControls` toggles |
| 15 | Settings controls | `web/src/components/SettingsControls.tsx`; `web/src/theme.ts`; `web/src/context/LanguageContext.tsx` | Child of SettingsPanel | Theme set via `localStorage engorace_theme`; language via `engorace_lang`; buddy dock flags |
| 16 | Study `/study` | `web/src/App.tsx` `StudyView`; `web/src/index.css` | Learner tab; `RouteMapCard`, `RoadmapScenery`, `StreakSummary` | `useLearning`, `useWallet`; `GET /api/progress`; selected lesson state |
| 17 | Study intro/progress header | `web/src/App.tsx`; `web/src/index.css` | Section inside StudyView | Greeting, completed/total lessons, stage index; scroll-to-current lesson |
| 18 | Roadmap map | `web/src/roadmap.ts`; `web/src/components/roadmap/RouteMapCard.tsx`; `web/src/components/roadmap/RoadmapScenery.tsx` | Child of StudyView | `buildRoadmapGeometry`, `findCurrentLesson`; SVG markers, car movement, fog, focus/scroll |
| 19 | Lesson detail card | `web/src/components/roadmap/RouteMapCard.tsx`; `web/src/App.tsx` | Roadmap marker/selection card | `selectedId`; open lesson button; cosmetic car/nameplate preview |
| 20 | Lesson player (overlay) | `web/src/components/lesson/LessonPlayer.tsx`; `web/src/lesson.css`; `web/src/utils/lessonRun.ts` | Lazy shell overlay; `SpeakingPractice`, `AudioBars` | Questions, hearts=3, word bank, timers; `getLessonQuestionsApi`, `checkLessonAnswerApi`, `submitLessonCompletionApi` |
| 21 | Speaking practice | `web/src/components/lesson/SpeakingPractice.tsx`; `web/src/components/lesson/useSpeakingMode.ts`; `web/src/services/speechService.ts` | Child of LessonPlayer | `/api/speech/status`, `/transcribe`, `/practice`, `/synthesize`; record/stop; typing countdown |
| 22 | Review launcher | `web/src/components/review/ReviewLauncher.tsx`; `web/src/review.css` | Shell overlay from profile/buddy | `SESSION_LIMIT = 7`; `getReviewQueueApi`; error/empty dialog states; start session |
| 23 | Review session | `web/src/components/review/ReviewSession.tsx`; `web/src/components/review/copy.ts` | Child of ReviewLauncher; `role="dialog"` | Due item decision flow; `answerReviewItemApi`; feedback/next/close |
| 24 | Videos `/videolearning` | `web/src/components/video/VideoLearningView.tsx`; `web/src/learning-modes.css` | Learner tab; `VideoCarousel`, `PracticeView`, `VideoNotebookView` | `getVideosApi`; library state; owned/locked/progress display |
| 25 | Video carousel/list | `web/src/components/video/VideoCarousel.tsx`; `web/src/learning-modes.css` | Child of VideoLearningView | Video cards, thumbnails, progress, select/detail |
| 26 | Video detail/practice | `web/src/components/video/PracticeView.tsx`; `web/src/utils/videoPlayback.ts`; `web/src/utils/youtube.ts` | Child of VideoLearningView | YouTube iframe or file player; segment play/pause; `getVideoApi`, `completeVideoApi` |
| 27 | Video notebook | `web/src/components/video/VideoNotebookView.tsx`; `web/src/services/videoService.ts` | Child of VideoLearningView | `getSavedWordsApi`, `saveWordApi`, `deleteSavedWordApi`; word save/delete/search-like filtering |
| 28 | Video import dialog | `web/src/components/video/VideoLearningView.tsx`; `web/src/utils/videoImportErrors.ts` | Native `<dialog>` in video view | `importVideoApi`; URL/model state; long-running progress/error |
| 29 | Translate `/translate` | `web/src/components/translate/TranslateView.tsx`; `web/src/translate.css` | Learner tab; full-page workspace | Text/file/history tabs; `translateTextApi`, `translateFileApi`, history APIs |
| 30 | Translate text panel | `web/src/components/translate/TranslateView.tsx` | Child of TranslateView | Source/target language; input/output; word detail via `lookupWordApi` |
| 31 | Translate file panel | `web/src/components/translate/TranslateView.tsx`; `web/src/utils/file.ts` | Child of TranslateView | `.txt` picker, max 20 KB; `translateFileApi`; loading/error |
| 32 | Translation history | `web/src/components/translate/TranslateView.tsx`; `web/src/services/translationService.ts` | Child panel of TranslateView | `listTranslationHistoryApi`; history list rows; reopen result |
| 33 | Clear history dialog | `web/src/components/translate/TranslateView.tsx` | Native `<dialog>` | `clearTranslationHistoryApi`; confirm/cancel; success feedback |
| 34 | Arena `/arena` | `web/src/components/arena/ArenaView.tsx`; `web/src/dashboard.css`; `web/src/gara.css` | Learner tab; `DuelPanel`, `ArenaRecord`, duel screens | `getArenaSummaryApi`; socket lifecycle; lobby state |
| 35 | Arena record/summary | `web/src/components/arena/ArenaView.tsx` | Section of ArenaView | Summary stats; recent battles; refresh after match |
| 36 | Duel lobby/queue | `web/src/components/arena/ArenaView.tsx`; `web/src/utils/arenaGuard.ts` | DuelPanel screen `lobby`/`queue` | `match:join`, `match:leave`, `game:resume`; leave guard; session snapshot |
| 37 | Duel match | `web/src/components/arena/ArenaView.tsx`; `web/src/utils/battleSession.ts` | DuelPanel screen `match` | `game:start/question/answerResult/roundEnd`; 25s timer; `game:answer`, `game:attempt` |
| 38 | Duel result | `web/src/components/arena/ArenaView.tsx` | DuelPanel screen `result` | `game:finish`; outcome, scores, save word, rematch/lobby |
| 39 | Rankings `/rankings` | `web/src/components/rankings/RankingsView.tsx`; `web/src/rankings.css` | Learner tab; `RankingRow`, `LeagueZoneSection`, `LeagueLadder` | `getRankingApi`, `getLeagueApi`; board mode state; season clock |
| 40 | League board | `web/src/components/rankings/RankingsView.tsx` | Board mode `league` | RP scores, current-user row, promotion zone visual |
| 41 | Career board | `web/src/components/rankings/RankingsView.tsx` | Board mode `career` | XP scores, current-user row, mode toggle |
| 42 | League ladder/zone | `web/src/components/rankings/LeagueLadder.tsx`; `web/src/utils/league.ts` | Child of RankingsView | `LEAGUE_TIERS`, `promotionCount`, `demotionCount`, `leagueZone`; time-left label |
| 43 | Profile `/profile` | `web/src/components/profile/ProfileView.tsx`; `web/src/profile.css` | Learner tab; identity, path, badges, account sections | `useAuth`, `useWallet`, `getMyBadgesApi`; logout dialog |
| 44 | Profile identity/stats | `web/src/components/profile/ProfileView.tsx`; `web/src/components/cosmetics/AvatarFrame.tsx` | Section of ProfileView | XP/streak/coins; equipped frame/nameplate display |
| 45 | Avatar upload | `web/src/components/profile/ProfileView.tsx`; `web/src/services/authService.ts` | Control in profile hero | File input, preview/progress/messages; `uploadAvatarApi` |
| 46 | Profile path/stages | `web/src/components/profile/ProfileView.tsx`; `web/src/components/profile/StreakSummary.tsx` | Section of ProfileView | Stage progress; `onOpenLesson`; streak flame state |
| 47 | Profile badges | `web/src/components/profile/ProfileView.tsx`; `web/src/services/communityService.ts` | Section of ProfileView | `getMyBadgesApi`; badge list/empty state |
| 48 | Profile social accounts | `web/src/components/profile/SocialAccounts.tsx`; `web/src/services/authService.ts` | Section of ProfileView | `getLinkedProvidersApi`, `linkProviderApi`, `unlinkProviderApi` |
| 49 | Profile logout dialog | `web/src/components/profile/ProfileView.tsx` | Native `<dialog>` | Confirm logout; clears session and returns to landing |
| 50 | Booster/streak status | `web/src/components/profile/BoosterStatus.tsx`; `web/src/components/profile/StreakFlame.tsx` | Section of ProfileView | Boosters from wallet; flame states happy/ice/sad/grey |
| 51 | Shop `/gara` | `web/src/components/shop/GaraShop.tsx`; `web/src/gara.css`; `web/src/shop.css` | Learner tab; banner, tabs, sections, cards | `useWallet`; `getShopApi`, `getWalletApi`, `getLeagueApi` |
| 52 | Shop banner/stall | `web/src/components/shop/GaraShop.tsx`; `web/src/components/cosmetics/TurboMascot.tsx` | Section of GaraShop | Equipped car/frame/nameplate art; balance/level pills |
| 53 | Shop tabs/sections | `web/src/components/shop/GaraShop.tsx` | Tab strip: all/car/frame/nameplate/booster | `filter` state; sections filtered by slot; "Đang dùng" summary |
| 54 | Shop item card | `web/src/components/shop/GaraShop.tsx`; `web/src/components/shop/CosmeticPreview.tsx` | Child of shop section | `purchaseItemApi`, `equipItemApi`, `unequipSlotApi`; affordability/owned/locked states |
| 55 | Cosmetic preview component | `web/src/components/shop/CosmeticPreview.tsx`; `web/src/components/cosmetics/garage/catalog.ts` | Used in shop cards | Rarity styling; SVG car/frame/nameplate/booster art |
| 56 | VoiceOrb dock | `web/src/components/ai/VoiceOrb.tsx`; `web/src/buddy.css` | Global shell overlay; `VoiceIcon`, `AudioBars`, `TurboMascot` | Drag dock settings; mic/keyboard entry; voice-ready gating |
| 57 | Voice buddy card | `web/src/components/ai/VoiceOrb.tsx` | `role="dialog"` card state | `askBuddyApi`, streamed/typed/recorded reply; chat entries |
| 58 | Voice buddy panel | `web/src/components/ai/VoiceOrb.tsx`; `web/src/components/ai/voiceFlow.ts` | Expanded `role="dialog"` panel | `startBuddyVoiceSession`; recording/mic meter; clear chat |
| 59 | Buddy spotlight | `web/src/components/ai/BuddySpotlight.tsx`; `web/src/components/ai/useBuddySpotlight.ts` | Global overlay helper | `data-buddy-target` highlighting; navigation hints |
| 60 | Buddy reminders/notifications | `web/src/components/ai/VoiceOrb.tsx`; `web/src/utils/buddyNotifications.ts` | Reminder UI inside buddy | `getBuddyFeedApi`, `listRemindersApi`, `acceptReminderSuggestionApi`, `dismissReminderApi`; Notification API |
| 61 | Error boundary fallback | `web/src/components/ErrorBoundary.tsx`; `web/src/main.tsx` | Root-level fallback | Error UI; `window.location.reload()` |
| 62 | Cosmetics preview `/cosmetics-preview.html` | `web/src/preview/cosmeticsPreviewEntry.tsx`; `web/src/preview/cosmeticsPreview.tsx`; `web/src/preview/cosmeticsPreview.css` | Standalone dev/preview page | Query params `grid`, `anchors`, `ground`; hash scroll; art toggles |
| 63 | Admin login | `web/src/admin/AdminLogin.tsx`; `web/src/admin/AdminApp.tsx`; `web/src/admin-console.css` | Separate admin shell | `loginApi`; loading/auth state; role refresh after login |
| 64 | Admin no access | `web/src/admin/AdminLayout.tsx`; `web/src/admin/AdminApp.tsx` | `role="alert"` fallback for non-admin | Logout action; admin-only gate |
| 65 | Admin shell/nav | `web/src/admin/AdminLayout.tsx`; `web/src/admin/adminRoute.ts`; `web/src/admin-console.css` | Sider + topbar + mobile nav; 7 views | `navigate(adminPath(view))`; logout; no learner link |
| 66 | Admin overview | `web/src/admin/AdminOverview.tsx`; `web/src/admin/useAdminStats.ts`; `web/src/admin/Charts.tsx` | Admin view `overview` | Overview/trend/stage stats; charts; navigate stats/content |
| 67 | Admin content | `web/src/components/admin/AdminLessonsPanel.tsx`; `web/src/services/adminService.ts` | Admin view `content`; stage/lesson/question dialogs | Content CRUD + move APIs; expand/collapse, confirm delete |
| 68 | Admin videos | `web/src/components/admin/AdminVideoPanel.tsx`; `web/src/components/admin/AdminVideoReviewDialog.tsx`; `web/src/components/admin/AdminVideoVocabularyDialog.tsx` | Admin view `videos` | List/filter/import/edit/delete/move; review/publish; vocabulary CRUD |
| 69 | Admin video import/edit dialogs | `web/src/components/admin/AdminVideoPanel.tsx`; `web/src/components/admin/AdminDialog.tsx` | Native dialogs in videos panel | URL import; title/topic/description/CEFR/XP edit; validation |
| 70 | Admin video review dialog | `web/src/components/admin/AdminVideoReviewDialog.tsx` | Native dialog with segment rows | Play, add/remove/edit segments; save/publish/unpublish |
| 71 | Admin video vocabulary dialog | `web/src/components/admin/AdminVideoVocabularyDialog.tsx` | Native dialog in videos panel | Add/edit/delete word, IPA, meaning, detail; confirm delete |
| 72 | Admin confirm dialog | `web/src/components/admin/useAdminConfirm.tsx`; `web/src/components/admin/AdminDialog.tsx` | Shared confirm overlay | Promise-based confirm for destructive actions |
| 73 | Admin shop | `web/src/components/admin/AdminShopPanel.tsx`; `web/src/services/adminService.ts` | Admin view `shop` | Shop item CRUD; active state; slots/rarity/visual keys |
| 74 | Admin arena | `web/src/components/admin/AdminArenaPanel.tsx`; `web/src/services/adminService.ts` | Admin view `arena` | Battle word CRUD; CEFR/part of speech filters |
| 75 | Admin users + edit dialog | `web/src/components/admin/AdminUsersPanel.tsx`; `web/src/components/admin/AdminDialog.tsx` | Admin view `users` | Search, role filter, pagination, edit user/profile/progression |
| 76 | Admin inventory dialog | `web/src/components/admin/AdminUserInventoryDialog.tsx` | Native dialog from users panel | Grant/edit/remove inventory; booster quantity/charges |
| 77 | Admin stats | `web/src/admin/AdminStats.tsx`; `web/src/admin/useAdminStats.ts`; `web/src/admin/Charts.tsx` | Admin view `stats` | Trend/content/inactive-user stats; refresh; inactivity day control |
