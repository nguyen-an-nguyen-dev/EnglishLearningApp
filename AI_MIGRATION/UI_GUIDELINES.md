# UI Guidelines (from actual web source only)

Paths are repo-relative from `C:\Users\Administrator\Desktop\DoAn\EnglishLearningApp`. Values below are copied from web source; do not invent extra tokens.

## 1. Fonts
- Body font: `--font-sans: "Be Vietnam Pro", system-ui, "Segoe UI", sans-serif` (`web/src/index.css:3-15`). Loaded weights 400/500/600/700/800 (`web/src/main.tsx:3-7`).
- Editorial accent: `"Fraunces Variable", Georgia, serif`, italic weight 500 (`web/src/landing.css:280,302`; `web/src/index.css:940-945`). Font package imported at `web/src/main.tsx:8-9`.
- Playful display font: `"Baloo 2", var(--font-sans)` in lesson/video modes (`web/src/lesson.css`, `web/src/learning-modes.css`); `"Baloo 2 Variable", var(--font-sans)` for buddy voice (`web/src/buddy.css:304`; package imported `web/src/components/ai/VoiceOrb.tsx:2`).

## 2. Global light theme tokens (`web/src/index.css:18-91`)
- Brand scale: `--brand-50 #F2FAFD`, `--brand-100 #E4F4F9`, `--brand-200 #C9E9F3`, `--brand-300 #A9D9E9`, `--brand-400 #4DD3FA`, `--brand-500 #00C7FF`, `--brand-600 #00ABDC`, `--brand-700 #007A9E`, `--brand-800 #00688A`, `--brand-900 #0E3542`, `--brand-950 #092833`.
- Wordmark: `--brand-wordmark-eng #009ECB`, `--brand-wordmark-o #5CAF6B`, `--brand-wordmark-race #D9820B` (`web/src/index.css:32-35`).
- Surfaces/ink: `--paper #FFFFFF`, `--paper-muted #F0FAFE`, `--ink #0E3542`, `--ink-soft #2F5C6B`, `--muted #4C7383`, `--line #C9E0EB`, `--line-strong #A3C9DA`, `--sticker-ink #14203A`.
- Semantic: `--ok-50 #E9F3E6`, `--ok-600 #2E6B3E`, `--warn-50 #FBECD3`, `--warn-600 #9A6410`, `--danger-50 #FBE9E5`, `--danger-600 #A63B2E`.
- Shadows: `--shadow-card: 0 1px 2px rgb(0 104 138 / 8%), 0 14px 32px -20px rgb(0 104 138 / 20%)`; `--shadow-float: 0 18px 44px -24px rgb(0 104 138 / 26%)` (`web/src/index.css:67-69`).
- Focus: `outline: 3px solid var(--brand-500); outline-offset: 3px` for buttons, links, inputs (`web/src/index.css:145-148`).
- Base: `html min-width: 320px`; `body min-height: 100dvh`, background `var(--brand-50)` (`web/src/index.css:139-141`).

## 3. Global dark theme tokens (`web/src/index.css:93-137`)
- Canvas/surfaces: `--brand-50 #0E1720`, `--brand-100 #152430`, `--brand-200 #1C3443`, `--brand-300 #2A4A5E`, `--brand-900 #1C3443`, `--brand-950 #0A131A`, `--paper #152430`, `--paper-muted #1C3443`.
- Text/lines: `--ink #F2FAFD`, `--ink-soft #D9F2FD`, `--muted #A9C7D4`, `--line #26414F`, `--line-strong #34586B`, `--sticker-ink #060B16`.
- Accent: `--brand-400 #4DD3FA`, `--brand-500 #00C7FF`, `--brand-600 #3DD6FF`, `--brand-700 #6FEAF6`, `--brand-800 #A8EFFF`, `--accent-600 #00C7FF`.
- Dark shadows: `--shadow-card: 0 1px 2px rgb(0 0 0 / 32%), 0 10px 28px -18px rgb(0 0 0 / 55%)`; `--shadow-float: 0 18px 44px -24px rgb(0 0 0 / 62%)`.
- Theme persistence: `localStorage engorace_theme`, OS fallback, root `data-theme` + `colorScheme` (`web/src/theme.ts:5-39`). Landing forces light only while mounted (`web/src/components/landing/LandingPage.tsx:47-65`).

## 4. Landing-specific tokens (`web/src/landing.css:20-59`)
- Font family repeats `"Be Vietnam Pro", system-ui, "Segoe UI", sans-serif`.
- Light-only canvas: `--brand-50 #EAF9FF`, `--brand-100 #D9F2FD`, `--brand-200 #C6E9F8`, `--brand-300 #A9DCF0`, `--brand-600 #006E8F`, `--brand-700 #00688A`, `--brand-800 #075A75`.
- Surfaces: `--paper #F1FBFF`, `--paper-muted #E6F5FD`, `--line #CDE8F4`, `--line-strong #ADD9EC`, `--lp-cta-bg #CFEDFB`.
- Landing shadows: `--shadow-card: 0 1px 2px rgb(12 78 105 / 5%), 0 14px 32px -20px rgb(12 78 105 / 18%)`; `--shadow-float: 0 18px 44px -24px rgb(12 78 110 / 22%)`.
- Band padding: hero 64px/72px, curriculum 72px/72px, modes 72px/80px, conclusion top 64px (`web/src/landing.css:78-81`).

## 5. Feature-specific token sets
- Gara/arena cartoon set (`web/src/gara.css:3-48`): light `--gc-ink #14203a`, `--gc-paper #ffffff`, `--gc-canvas #e9f6fb`, `--gc-cyan #19b6f0`, `--gc-yellow #ffd23f`, `--gc-green #38c98a`, `--gc-red #ff5a5f`, `--gc-orange #ff9f2e`, rarity cards common `#e4eaf2`, rare `#cfe8ff`, epic `#e3d7ff`, legendary `#ffe9a8`, item `#ffe6b0`; dark `--gc-paper #16253f`, `--gc-canvas #0e1830`, `--gc-ink #060b16`, `--gc-card-shadow #0a1220`.
- Gara primitives: pill `gap:8px`, `padding:4px 16px`, `border:3px solid var(--gc-ink)`, `border-radius:999px`, `box-shadow:0 3px 0 var(--gc-ink)` (`web/src/gara.css:52-65`).
- Rankings set (`web/src/rankings.css:3-28`): light `--rank-ink #14203a`, `--rank-muted #4a5b78`, `--rank-canvas #e9f6fb`, `--rank-paper #fff`, `--rank-highlight #fff3b8`, up `#d7f5e4` / `#0b7a4b`, down `#ffe1e1` / `#a5202c`; dark `--rank-ink #eaf2ff`, `--rank-canvas #0e1720`, `--rank-paper #16253f`, up `#143a2c` / `#62dfa6`, down `#40202c` / `#ff9ba0`.
- Translate set (`web/src/translate.css:2-16`): `--translate-edge var(--sticker-ink, #14203a)`, `--translate-depth 0 4px 0 var(--translate-edge)`, `--translate-accent #0878a4`, `--translate-rail-bg #d6f0fb`, `--translate-selected #d5f1fd`, `--translate-heading 'Baloo 2 Variable', var(--font-sans)`; dark accent `#61d6ff`, rail `#132738`, selected `#1c3d55`.
- Video/learning-modes set (`web/src/learning-modes.css:5-20`): light `--k #14203a`, `--pn #ffffff`, `--p2 #eef5fb`, `--tx #14203a`, `--mu #4a5b78`, `--sky #cdeeff`, `--sun #ffd23f`; dark `--k #060b16`, `--pn #16253f`, `--p2 #22324f`, `--tx #eaf2ff`, `--mu #9db2cf`, `--sky #1b2a52`, `--sun #ffd23f`.
- Buddy set (`web/src/buddy.css:3-7,304-324`): `--buddy-ease cubic-bezier(0.22, 1, 0.36, 1)`, `--buddy-soft cubic-bezier(0.4, 0, 0.2, 1)`, `--buddy-fast 180ms`, `--buddy-mid 280ms`; voice colors `--voice-blue #19b6f0`, `--voice-yellow #ffd23f`, `--voice-violet #a78bfa`, `--voice-green #38c98a`, `--voice-orange #ff8533`, `--voice-gray #c9d6ea`; dock width `min(316px, 100%)`, height `64px`, voice card width `min(410px, 100%)`.
- Admin console set (`web/src/admin-console.css:6-69`): `--a-ink #102A33`, `--a-ink-soft #35515B`, `--a-muted #667D86`, `--a-line #DDE6E9`, `--a-canvas #F3F6F7`, `--a-surface #FFFFFF`, `--a-primary #0A5C70`, `--a-primary-dark #084A5A`, `--a-success #2F7D4F`, `--a-warning #8A5A13`, `--a-danger #A83A3A`; radii `--admin-radius-lg 8px`, `--admin-radius-md 6px`, `--admin-radius-sm 5px`; shadows `--admin-shadow 0 18px 40px -24px rgb(16 42 51 / 35%)`, `--admin-shadow-sm 0 1px 2px rgb(16 42 51 / 8%)`; motion `--admin-ease cubic-bezier(0.2, 0.7, 0.3, 1)`, `--admin-fast 140ms`, `--admin-mid 220ms`.

## 6. Spacing, radii, component patterns
- App shell: `grid-template-columns: 296px minmax(0, 1fr)`; sidebar `padding:24px 16px 16px`; sidebar nav `gap:6px`, `margin-top:26px` (`web/src/index.css:150-212`).
- Learning page: `max-width:1400px`, `padding:34px var(--learning-inline-padding) 38px`; page heading h1 `clamp(26px, 2.6vw, 34px)` (`web/src/index.css:860-907`).
- Sticker/card radii: roadmap scroll `20px` (`web/src/index.css:957-964`), arena cards `22px`/`16px`/`14px` (`web/src/dashboard.css:427-468`), landing stage card `12px` (`web/src/landing.css:646-659`), admin `8/6/5px` (`web/src/admin-console.css:62-64`), pills `999px` (`web/src/index.css:1441-1455`; `web/src/gara.css:52-65`).
- Buttons: landing `min-height:40px`, `padding:0 16px`, `border-radius:999px`; large `min-height:50px`, `padding:0 22px`, `font-size:14.5px` (`web/src/landing.css:207-240`). Admin buttons `border-radius:6px`, `font-size:12.5px`, focus `outline:2px solid var(--a-primary-mid)` (`web/src/admin-console.css:721-739`).
- Native dialog pattern: `dialog.showModal()` with `role` labels; focus first non-radio input/textarea/select (`web/src/components/admin/AdminDialog.tsx:20-83`), auth dialog (`web/src/components/auth/AuthModal.tsx:85-185`), video import (`web/src/components/video/VideoLearningView.tsx:335,578`), translation clear (`web/src/components/translate/TranslateView.tsx:97,619`), profile logout (`web/src/components/profile/ProfileView.tsx:300-313`).
- Modal overlays use `role="dialog"` and `aria-modal="true"`: settings (`web/src/components/SettingsPanel.tsx:84`), review launcher/session (`web/src/components/review/ReviewLauncher.tsx:59,77,86`; `web/src/components/review/ReviewSession.tsx:188,222`), lesson player (`web/src/components/lesson/LessonPlayer.tsx:1106-1113`), voice card/panel (`web/src/components/ai/VoiceOrb.tsx:823,1005`).
- Status/async pattern: `AdminSkeleton` with `role="status"`, `AdminAsyncState` retry, `video-import-error` with `role="alert"`, `avatar-upload-message` with `role="status"` (`web/src/components/admin/AdminSkeleton.tsx`, `web/src/components/admin/AdminAsyncState.tsx`, `web/src/components/admin/AdminVideoPanel.tsx`, `web/src/components/profile/ProfileView.tsx`).
- Icons/assets: Phosphor React icons throughout (`@phosphor-icons/react`, e.g. `web/src/App.tsx`, `web/src/admin/AdminLayout.tsx`, `web/src/components/admin/AdminDialog.tsx`); logo `web/src/assets/logo.png`; cosmetic SVG art `web/src/components/cosmetics/garage/parts/carParts.tsx`, `frameParts.tsx`; mascot `web/src/components/cosmetics/TurboMascot.tsx`.

## 7. Responsive behavior
- Learner shell: sidebar hidden at `max-width:960px`, fixed 7-column mobile nav `min-height:64px` with safe-area padding; `max-width:720px` sets `--learning-inline-padding:14px`; `max-width:400px` wraps brand row (`web/src/index.css:1424-1507`).
- Landing: breakpoints `1080px`, `920px` (menu collapses, single-column hero), `760px`, `520px` (`web/src/landing.css:1607-1753`); reduced motion at `web/src/landing.css:876`.
- Lesson: `max-width:700px` override and reduced-motion fallback (`web/src/lesson.css:878,901`).
- Translate: `max-width:1080px` and `480px`; reduced-motion fallback (`web/src/translate.css:303,313,322`).
- Arena/dashboard: `1120px`, `960px`, `720px`; reduced motion (`web/src/dashboard.css:389,939-979`).
- Admin console: `1180px`, `1080px`, `900px` (sider becomes 4-column bottom nav), `720px`, `560px`, reduced motion (`web/src/admin-console.css:890-975`).
- Global reduced motion: transitions/animations reduced to `0.01ms` with exceptions for streak flame sprites (`web/src/index.css:1509-1519`).
