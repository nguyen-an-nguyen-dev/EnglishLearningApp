# API Contract — Engorace (web → mobile migration)

Scope: **the backend is read-only for this migration**. Every gap listed at the end must be solved in `mobile/` or written into `AI_MIGRATION/ISSUES.md` as a blocker; do not patch `backend/`, `database/`, `web/`, config or seed data. Sources are the original files under `backend/src/`; `backend/BACKEND_CONTEXT.xml` and `backend/README.md` were used as the initial map.

## 1. Conventions

| Item | Contract | Source |
| --- | --- | --- |
| Base URL | `http(s)://<host>:<PORT>`; `PORT` defaults to `3000`. API prefix `/api`. Web proxy must forward `/api`, `/media`, `/socket.io`. | `backend/README.md`, `backend/src/config/env.ts`, `backend/src/app.ts` |
| Success envelope | HTTP 200/201 + `{ "success": true, "data": ... }`. `data` is usually a named object (`{ user }`, `{ stages }`, `{ videos }`) — see per-group notes. | `backend/src/modules/*/*.controller.ts`, `backend/src/middleware/error-handler.ts` |
| Error envelope | `{ "success": false, "message": string, "errors": string[], "requestId": string }`. `requestId` is echoed from `X-Request-ID` or generated; the same value is returned as response header `X-Request-ID`. | `backend/src/middleware/error-handler.ts`, `backend/src/middleware/request-id.ts` |
| Auth | Private routes require `Authorization: Bearer <JWT>`. JWT payload subject (`sub`) is the numeric user id; default expiry `JWT_EXPIRES_IN=1d`, `JWT_SECRET` >= 32 chars. Missing/invalid token → 401. No refresh endpoint exists; re-login to renew. | `backend/src/middleware/authenticate.ts`, `backend/src/modules/auth/auth.service.ts`, `backend/src/config/env.ts` |
| Admin | All `/api/admin/*` routes run `authenticate` + `requireAdmin`; role is re-read from DB on every call (immediate revocation). Non-admin → 403 `ADMIN_REQUIRED`; deleted user → 401. | `backend/src/middleware/authorize.ts`, `backend/src/modules/admin/admin.routes.ts` |
| Rate limits | In-memory sliding windows; disabled when `NODE_ENV=test` or `AUTH_RATE_LIMIT=off`. Login 40/15 min per IP and 10/15 min per IP+email; register 15/h per IP; verify OTP 30/15 min per IP+email; resend OTP 10/h per IP; social login 30/15 min per IP; buddy voice session 20/min per user; speech transcribe/practice 20/min per user; TTS 60/min per user. Limit hit → 429 (body uses standard error envelope for rateLimit, but buddy voice has no custom message). | `backend/src/middleware/rate-limit.ts`, `backend/src/modules/auth/auth.routes.ts`, `backend/src/modules/buddy/buddy.routes.ts`, `backend/src/modules/speech/speech.routes.ts` |
| Transport | CORS allows headers `Content-Type, Authorization` and methods `GET, POST, PATCH, DELETE, OPTIONS`; non-production reflects any origin, production only `CORS_ORIGINS`. JSON body limit 1 MB. Unknown `/api/*` → 404 `Route not found`. | `backend/src/app.ts`, `backend/src/middleware/error-handler.ts` |
| Exceptions to envelope | `{type:'error'}` NDJSON line (streaming), raw MP3 bytes (`/api/speech/synthesize`), `{success:false,error,code:'NO_SPEECH'}` for empty transcript, static files under `/media`, health body uses the normal envelope. | `backend/src/modules/ai/ai.reply-transport.ts`, `backend/src/modules/speech/speech.controller.ts`, `backend/src/routes/health.ts` |
| Health | `GET /api/health` (public) → `{success:true,data:{status:'ok'}}`; 503 `Database unavailable` when SQL fails. | `backend/src/routes/health.ts` |

Authentication is per-route (not router-wide) for many routers; a missing private route falls through to 404 rather than 401. Path parameters must be positive integers unless stated otherwise (bad id → 400; bad body → 422 with human-readable strings in `errors`).

## 2. Endpoint groups

Legend: **A** = Bearer JWT required, **P** = public, **ADM** = admin JWT. Paths are relative to base URL. Sources: the `*.routes.ts` file named at the end of each group.

### 2.1 Auth / profile — `backend/src/modules/auth/auth.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | P | Direct registration (legacy/mobile). Body `{name,email,password}` → 201 `{user}`. |
| POST | `/api/auth/register/start` | P | Web OTP flow. Body `{name,email,password}` → `{email,expires_in_seconds,resend_after_seconds,dev_code?}`. |
| POST | `/api/auth/register/verify` | P | Body `{email,code}` (6 digits, spaces ignored) → 201 `{token,user}`. |
| POST | `/api/auth/register/resend` | P | Body `{email}` → resend payload above. |
| POST | `/api/auth/login` | P | Body `{email,password}` → `{token,user}`. |
| POST | `/api/auth/google` | P | Body `{credential}` (Google ID token) → `{token,user}`. |
| POST | `/api/auth/facebook` | P | Body `{accessToken}` → `{token,user}`. |
| GET | `/api/auth/providers` | P | Configured social providers. |
| GET | `/api/auth/providers/links` | A | → `{providers:[{provider,email,display_name,avatar_url,linked_at,last_login_at}]}`. |
| POST | `/api/auth/providers/:provider/link` | A | `provider` = `google|facebook`; body `{credential}` or `{accessToken}` → `{providers,...}`. |
| DELETE | `/api/auth/providers/:provider` | A | Unlink provider → `{providers}`. |
| GET | `/api/auth/me` | A | → `{user}`. |
| PATCH | `/api/auth/profile` | A | Body `{name,email}` (both required) → `{user}`. |
| POST | `/api/auth/avatar` | A | Multipart field `avatar`; JPEG/PNG/WebP, max 5 MB → `{user}` with `avatar_url`. |
| PATCH | `/api/auth/password` | A | Body `{currentPassword?,newPassword}`; `currentPassword` optional only if account has no password → `{message}`. |

`AuthUser` = `{id,name,email,avatar_url,xp,coins,level,streak,role:'learner'|'admin',has_password}`. Validation: name 1–100 chars, email <=254 and valid, password 6–72 UTF-8 bytes. OTP: 6 digits, 10 min expiry, 60 s resend cooldown, max 6 wrong attempts. Errors: 401 `OTP_INVALID`, 400 `OTP_MISSING`/`OTP_EXPIRED`, 429 `OTP_TOO_MANY_ATTEMPTS`/`OTP_RESEND_COOLDOWN`, 503 `OTP_MAIL_NOT_CONFIGURED`, 502 `OTP_MAIL_FAILED`, 409 duplicate email, 413/422 `AVATAR_TOO_LARGE`/`AVATAR_INVALID_TYPE`/`AVATAR_REQUIRED`. Sources: `auth.validation.ts`, `auth.service.ts`, `auth.types.ts`, `auth.routes.ts`.

### 2.2 Stages / lessons / questions / progress — `backend/src/modules/learning/learning.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/stages` | P | → `{stages:[{id,code,title,description,theme_key,accent_color,sort_order,lesson_count,question_count}]}`. |
| GET | `/api/stages/:stageId` | P | → `{stage}`. |
| GET | `/api/stages/:stageId/lessons` | A | → `{lessons}`; each lesson has `state:{status:'locked'|'unlocked'|'available'|'completed',score}`, `total_questions`. |
| GET | `/api/lessons/:lessonId` | A | → `{lesson}`. |
| GET | `/api/lessons/:lessonId/questions` | A | → `{questions}`; `question_type` ∈ multiple_choice, fill_choice, listen_choice, word_order, listening, fill_blank, translate, speaking; fields `explanation,audio_url,word_bank[],difficulty,sort_order,answers[{id,answer_text,sort_order}]`. `answers` is intentionally `[]` for `listening`/`speaking`. Locked lesson → 403. |
| POST | `/api/lessons/:lessonId/questions/:questionId/check` | A | Body `{answer,responseMs?}` → `{is_correct,correct_answer,meaning_vi}`; `responseMs` clamped 0..600000. |
| POST | `/api/lessons/:lessonId/complete` | A | Body `{answers:[{questionId,answer}],practiceSeconds?}` (non-empty; `practiceSeconds` clamped 0..86400) → `{score,correct_answers,total_questions,xp_earned,rc_earned,is_first_completion,lesson_status,stage_completed,stage_reward,level_before,level_after,badges_awarded,practice_seconds?}`. |
| GET | `/api/progress` | A | → `{completed_lesson_ids,total_xp,coins,level,streak,stages:[StageWithLessons]}`. |

Sources: `learning.controller.ts`, `learning.service.ts`, `learning.types.ts`, `learning.validation.ts`.

### 2.3 Review / analytics — `backend/src/modules/analytics/analytics.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/analytics` | A | → `{behavior,totals,vocabulary,questions,exercises,lessons,competition,insights,content_flags,generated_at}`; insight codes include `weak_topic`, `weak_vocabulary`, `forgotten_vocabulary`, `hard_question`, `slow_question`, `abandoned_lesson`, `retry_lesson`, `repeated_mistake`, `duel_accuracy`, `inactive`. Read-only. |
| GET | `/api/review` | A | → `{due,upcoming,counts}` (SM-2 style queue). |
| POST | `/api/review/sync` | A | → `{added,counts}` (backfills historical mistakes). |
| POST | `/api/review/items` | A | Body `{kind:'word'|'question',ref_id:number}` → 201 full queue. |
| POST | `/api/review/items/:itemId/answer` | A | Body `{answer,response_ms?}` (snake_case!) → `{is_correct,correct_answer,explanation,grade,next_due_at,interval_days,repetitions,ease}`; grade ∈ again/hard/good/easy. |

Sources: `analytics.controller.ts`, `analytics.service.ts`, `analytics.types.ts`, `review.service.ts`.

### 2.4 Video / vocabulary — `backend/src/modules/video/video.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/demo/video` | P | Landing preview → `{video}` (may be `null`). |
| GET | `/api/videos` | A | → `{videos:VideoLessonSummary[]}`; `is_owned`, `progress`. |
| POST | `/api/videos/import` | A | Body `{url}` (also `youtubeUrl`/`youtube_url`, <=500 chars) → 201 `{video}` with subtitle + segments. Imports are private to owner. |
| GET | `/api/videos/:videoId` | A | → `{video:VideoLessonDetail}` adds `subtitle_en`, `subtitle_vi`, `vocabulary[]`, `segments[{id,start_ms,end_ms,text_en,text_vi}]`. |
| DELETE | `/api/videos/:videoId` | A | → `{deleted:true}`. |
| POST | `/api/videos/:videoId/progress` | A | Body `{watchedSeconds}` (integer 0..86400; `watched_seconds` accepted) → progress. |
| POST | `/api/videos/:videoId/complete` | A | Same body → `{progress,completed,already_completed,xp_earned,rc_earned,...}`. |
| GET | `/api/vocabulary` | A | → `{words:[{id,video_id,word,ipa,meaning_vi,detail_vi,created_at}]}`. |
| POST | `/api/vocabulary` | A | Body `{word(1..80),ipa?,meaningVi?/meaning_vi?,detailVi?/detail_vi?,videoId?}` → 201 `{word}`. |
| DELETE | `/api/vocabulary/:word` | A | URL-encoded word, 1..80 chars → `{deleted:true}`. |

`cefr_level` ∈ A1..C2; `provider` = `youtube|file`. Sources: `video.controller.ts`, `video.types.ts`, `video.validation.ts`, `video.service.ts`.

### 2.5 Translate / translations — `backend/src/modules/translations/translations.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| POST | `/api/translate` | A | Body `{text,sourceLanguage,targetLanguage}` (only `en`↔`vi`, opposite directions) → 201 `TranslationResult`. |
| POST | `/api/translate/file` | A | Multipart field `file` (.txt, <=20 KB) **or** JSON `{text,fileName,sourceLanguage,targetLanguage}` — mobile reads the picked file and posts its UTF-8 content inline because Expo `FormData` cannot serialize `{uri}` parts. |
| GET | `/api/translations` | A | → `{translations:TranslationResult[]}`. |
| DELETE | `/api/translations` | A | → `{deleted:<number>}`. |

`TranslationResult` client fields are `id`, `originalText`, `sourceLanguage`, `translatedText`, `targetLanguage`, `fileName`, `wordDetails`, `createdAt`. Limits: text 1..10000 chars (413 over), file <=20 KB and valid UTF-8 without NUL, filename must end `.txt` (<=255 chars), single word vs long text use different provider paths; long text is chunked at 2000 chars. Sources: `translations.controller.ts`, `translations.validation.ts`, `translations.upload.ts`, `web/src/services/translationService.ts`.

### 2.6 Buddy / AI / study plan — `backend/src/modules/buddy/buddy.routes.ts`, `backend/src/modules/ai/ai.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/buddy/nudges` | A | Context feed for the voice orb. |
| POST | `/api/buddy/ask` | A | Single-turn companion. Body `{question}` (or `{message}`), optional `intent`, `context`; 20/min. → `BuddyAnswer {reply,language,followups,action,actions?,keepChatOpen?,feedback,suggestion,route:'open_prompt'|'navigate'}` or NDJSON. |
| POST | `/api/buddy/voice/session` | A | AssemblyAI streaming token → `{token:string|null}`; `null` means streaming disabled locally. |
| POST | `/api/buddy/reminder-suggestion` | A | Accept AI reminder → 201 `{reminder}`; validation in `buddy.validation.ts`. |
| GET | `/api/ai/study-plan` | A | → `StudyPlan {snapshot,steps,aiNote,generatedAt}`; snapshot includes level/xp/streak, weakTopics, nextLesson, due reviews; 3 deterministic steps + optional cached AI note. Supports NDJSON. |
| GET | `/api/ai/chats` | A | → `{chats}`. |
| POST | `/api/ai/chats` | A | Body `{topic}` ∈ DAILY_CONVERSATION, TRAVEL, FOOD, SHOPPING, SCHOOL, FAMILY, HOBBIES, JOB_INTERVIEW, STUDY_COACH → 201 `{chat}`. |
| GET | `/api/ai/chats/:chatId` | A | → chat + messages; `?include=destinations` adds per-reply destination buttons (used by Expo). |
| DELETE | `/api/ai/chats/:chatId` | A | → `{chat_id,deleted:true}`. |
| POST | `/api/ai/chats/:chatId/messages` | A | Body `{message(1..2000),intent?,context?}`; `intent` ∈ chat/plan/explain/how/practice (default chat), `context` ∈ `{tab,surface:'mobile'?,focus?<=240,detail?<=1000}` → 201 `{messages,feedback,actions}` or NDJSON. |
| GET | `/api/ai/chats/:chatId/feedback` | A | → `{feedback}`. |

`context.tab` ∈ study/videos/translate/compete/rankings/shop/profile/admin. Chat action kinds: open_video, open_lesson, open_tab, open_notebook, open_review, show_shop_item, buy_shop_item, spotlight; compound replies may include up to 3 `actions` plus legacy `action`. Navigation/purchases/reminders are confirmed in the app, not executed implicitly. Sources: `ai.types.ts`, `ai.validation.ts`, `ai.controller.ts`, `ai.service.ts`, `ai/README.md`, `buddy.controller.ts`.

### 2.7 Speech — `backend/src/modules/speech/speech.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/speech/status` | P | → `{backend:boolean,buddyStreaming?:true,speechModel,maxBytes}` (no secrets). |
| GET | `/api/speech/models` | P | → `{models,defaultModel}`. |
| POST | `/api/speech/transcribe` | A | **Raw audio body**, `Content-Type: audio/*` (webm/ogg/wav/mp3/m4a supported), 20/min; query `lang=en|vi`, `model=<id>` → `{text,...}` transcript object. |
| POST | `/api/speech/practice` | A | Raw audio + query `text=<prompt 1..500 chars>`; defaults to `lang=en` → transcript object. |
| POST | `/api/speech/synthesize` | A | JSON `{text(1..500 chars),lang:'en'|'vi'}` → **MP3 bytes**, 60/min. |

Empty transcript → HTTP 422 `{success:false,error:'...',code:'NO_SPEECH'}`; bad/missing Content-Type → 415, empty audio → 400, oversize → 413, unknown model → 422. Sources: `speech.controller.ts`, `speech.validation.ts`, `speech.models.ts`, `speech.service.ts`.

### 2.8 Gamification / wallet / shop / rewards / league / badges / ranking — `backend/src/modules/gamification/gamification.routes.ts`, `badges/badges.routes.ts`, `ranking/ranking.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/wallet` | A | → `{wallet}` with coins, xp, level, `level_progress`, streak, `streak_lost`, `race_points`, `tier`, `season_code`, `equipment`, `owned_count`, `boosters`. |
| GET | `/api/shop` | A | → items with `slot`, `rarity`, `price`, `unlock_type/value`, `visual_key`, `style`, `owned`, `equipped`, `unlocked`, `unlock_label`, `charges`, `active_until`; slots car/frame/nameplate/booster. |
| POST | `/api/shop/items/:itemId/purchase` | A | → 201 `{item,coins,...}`; errors `ITEM_LOCKED`, `INSUFFICIENT_COINS`. |
| POST | `/api/shop/items/:itemId/equip` | A | → `{item}`; `ITEM_NOT_OWNED`. |
| POST | `/api/shop/slots/:slot/unequip` | A | `slot` = car/frame/nameplate → `{item}`; `INVALID_SLOT`. |
| GET | `/api/rewards` | A | → quests with `code,kind,target,progress,rc_reward,xp_reward,rp_reward,claimable,claimed`. |
| POST | `/api/rewards/quests/:code/claim` | A | → reward payload; `QUEST_INCOMPLETE`, `QUEST_ALREADY_CLAIMED`. |
| GET | `/api/league` | A | → `{league:{season,tier,race_points,standings,my_rank,last_payout}}`; tiers coal/copper/iron/gold/redstone/diamond. |
| GET | `/api/badges/me` | A | → `{badges:[{code,name,description,icon,awarded_at}]}`. |
| GET | `/api/ranking` | A | → leaderboard for the active season (see `ranking.types.ts`). |

Sources: `gamification.controller.ts`, `gamification.service.ts`, `gamification.types.ts`, `badges.controller.ts`, `ranking.controller.ts`.

### 2.9 Battle REST + Socket.IO — `backend/src/modules/battle/battle.routes.ts`, `battle.socket.ts`

REST: `GET /api/battle/summary` (A) → `{played,wins,losses,win_rate,win_streak,last_played_at,recent:[{match_id,won,opponent_name,played_at}]}`.

Socket.IO namespace: default, path `/socket.io`. Handshake token via `auth.token` or `Authorization: Bearer <JWT>`; same JWT secret, 401-style `connect_error` on failure. CORS origin follows `CORS_ORIGINS`. Timings: 8 rounds × 25 s, 3 s reveal, 10 s reconnect grace, hints every 5 s (4 steps, never pre-shipped). Sources: `battle.socket.ts`, `battle.service.ts`, `battle.repository.ts`.

| Direction | Event | Payload / meaning |
| --- | --- | --- |
| C→S | `match:join` | Enter matchmaking (no payload). |
| C→S | `match:leave` | Cancel queue or forfeit active match (`reason:'left'`). |
| C→S | `game:resume` | `{matchId:number}` after reconnect. |
| C→S | `game:answer` | `{round,wordId,answer}`; answer 1..500 chars and must match active word. |
| C→S | `game:attempt` | `{text}` (max 48 chars) shown to opponent only on submit, never graded. |
| S→C | `match:found` | `{matchId,opponent:{userId,name}}`. |
| S→C | `game:start` | `{matchId,players,totalRounds,roundDurationMs}`. |
| S→C | `game:question` | `{matchId,round,totalRounds,wordId,translation,partOfSpeech,cefrLevel,explanation,example,exampleVi,letterCount,letterHints,revealedSteps,imageUrl,durationMs}`; example masks the answer while guessing. |
| S→C | `game:hint` | `{matchId,round,step,letters:[{position,letter}]}` per timer step. |
| S→C | `game:answerResult` | `{matchId,round,correct:false,responseTimeMs}`; correct answers go straight to round end. |
| S→C | `game:opponentAttempt` / `game:opponentAway` | `{text}` / `{away:true}`. |
| S→C | `game:roundEnd` | `{matchId,round,totalRounds,wordId,answer,example,winnerUserId,timedOut,scores}`. |
| S→C | `game:finish` | `{matchId,status,winnerUserId,scores,totalRounds,reason?,rewards?}`; rewards per user `{rc,xp,rp,counted,won,level_before,level_after}`. |
| S→C | `game:resume` / `game:resumeFailed` | Full state `{matchId,game,opponent,question,roundEnd,scores,remainingMs}` / `{matchId,message}`. |
| S→C | `game:error` | `{code,message}` with codes `ALREADY_IN_MATCH`, `ALREADY_QUEUED`, `USER_NOT_FOUND`, `MATCHMAKING_FAILED`, `MATCH_CREATION_FAILED`, `INVALID_RESUME`, `NOT_IN_MATCH`, `INVALID_ANSWER`, `STALE_QUESTION`, `PERSISTENCE_ERROR`. |

### 2.10 Reminders — `backend/src/modules/reminders/reminders.routes.ts`

| Method | Path | Auth | Purpose / key fields |
| --- | --- | --- | --- |
| GET | `/api/reminders` | A | → `{reminders}`. |
| POST | `/api/reminders` | A | Body `{title(1..160),body?<=500,in_minutes|inMinutes 1..43200,at_time|atTime 'H:mm',target?}` → 201 `{reminder}`. |
| POST | `/api/reminders/:reminderId/acknowledge` | A | Call once after the reminder is actually shown → `{acknowledged:true}`. |
| DELETE | `/api/reminders/:reminderId` | A | → `{dismissed:true}`. |

`target` supports `tab` (study/videos/translate/compete/rankings/shop/profile), `lessonId`, `videoId`, `mode:'open'|'reveal'`, `highlight` matching `^(lesson|video|word|tab|control|page|profile|wallet|rank|shop):[A-Za-z0-9_-]{1,60}$`. Missing timing → 422 `REMINDER_TIME_MISSING`. Local scheduling belongs in mobile; server only stores/delivers records. Sources: `reminders.controller.ts`, `reminders.validation.ts`, `reminders.types.ts`.

### 2.11 Admin CRUD / stats / publish — `backend/src/modules/admin/admin.routes.ts`

All ADM. Content: `GET /api/admin/content`, `GET /api/admin/lessons/:lessonId/questions`. Stages: `POST /api/admin/stages` (always 409 `FIXED_ROADMAP_STAGES` — roadmap has exactly six stages), `PATCH|DELETE /api/admin/stages/:stageId`, `POST .../move {direction:'up'|'down'}`. Lessons: `POST|GET` tree via content, `POST /api/admin/lessons`, `PATCH|DELETE /api/admin/lessons/:lessonId`, `POST .../move`. Questions: `POST /api/admin/lessons/:lessonId/questions`, `PATCH|DELETE /api/admin/questions/:questionId`, `POST .../move`. Shared videos: `GET|POST /api/admin/videos` (import body `{url}`, <=500 chars), `PATCH|DELETE /api/admin/videos/:videoId`, `POST .../move`, `GET|PUT /api/admin/videos/:videoId/segments` (1..500 segments, text <=300, ordered, within duration), `POST .../publish`, `POST .../unpublish` (draft videos hidden from learners until published). Catalogues: `GET|POST /api/admin/shop-items`, `PATCH|DELETE /api/admin/shop-items/:itemId`; `GET|POST /api/admin/battle-words`, `PATCH|DELETE /api/admin/battle-words/:wordId`; `GET|POST /api/admin/videos/:videoId/vocabulary`, `PATCH|DELETE /api/admin/video-vocabulary/:vocabularyId`. Users: `GET /api/admin/users` (query paging/search), `PATCH /api/admin/users/:userId`, `GET /api/admin/users/:userId/inventory`, `PUT|DELETE /api/admin/users/:userId/inventory/:itemId`. Stats: `GET /api/admin/stats/overview`, `GET /api/admin/stats/trend?days=14`, `GET /api/admin/stats/lessons`, `GET /api/admin/stats/content`, `GET /api/admin/stats/inactive-users?days=7&limit=50`. Admin responses use named `data` keys (`{stage}`, `{lesson}`, `{question}`, `{video}`, `{item}`, `{word}`, `{vocabulary}`, `{user}`, `{stages}`, `{items}`, `{overview}`, `{trend}`, `{content}`, `{users,days,limit}`). Notable constraints: exactly one correct answer per question; choice questions need >=2 answers; `audio_url` (<=2048) required for listening/speaking; `speaking` uses question text as sample (<=500); question_text <=5000, explanation <=2000; `word_bank` normalized from answers; `direction` only up/down; conflicts `CODE_TAKEN`, `LESSON_IN_USE`, `VIDEO_IN_USE`, `SHOP_ITEM_IN_USE`, `DEFAULT_SHOP_ITEM`, `VIDEO_ALREADY_IN_LIBRARY`, `NO_SEGMENTS`, `CANNOT_DEMOTE_SELF`, `LAST_ADMIN`. Sources: `admin.routes.ts`, `admin.controller.ts`, `admin.validation.ts`, `admin.catalog.validation.ts`, `admin.users.validation.ts`, `admin.service.ts`, `admin.repository.ts`.

## 3. Cross-cutting contracts

### 3.1 Upload / download / media

- Avatar: `POST /api/auth/avatar`, multipart field `avatar`, one file, 5 MB, image/jpeg|png|webp; Cloudinary when fully configured, otherwise local store served at `/media/avatars/...`. Cloudinary upload failure falls back to local with a warning; total failure → 502 `AVATAR_UPLOAD_FAILED`. `backend/src/modules/auth/auth.routes.ts`, `auth.service.ts`, `backend/src/utils/cloudinary.ts`, `backend/src/utils/localAvatarStore.ts`.
- Translation file: `POST /api/translate/file`, multipart field `file` (`.txt`, text/plain or application/octet-stream, <=20 KB, one file) or JSON inline text (preferred on mobile). `backend/src/modules/translations/translations.upload.ts`, `translations.controller.ts`.
- Audio upload: raw binary POST bodies, not multipart; `Content-Type` must be supported `audio/*`; limit `SPEECH_MAX_BYTES` (default 4 MiB) — see §2.7.
- Static media: `GET /media/*` from `backend/public` (e.g. `/media/flames/flame-happy.svg`, `/media/avatars/*`). No signed-download endpoint; upload/download is URL-based. `backend/src/app.ts`, `backend/README.md`.
- Video playback URLs are `video_url`/`thumbnail_url`/`subtitle_*` stored in DB (YouTube links for seeded/shared videos); no backend video-binary proxy or YouTube key is required for playback. `backend/src/modules/video/video.types.ts`.

### 3.2 NDJSON streaming (opt-in)

`Accept: application/x-ndjson` on `POST /api/buddy/ask`, `POST /api/ai/chats/:chatId/messages`, `GET /api/ai/study-plan`. `Vary: Accept`; `Content-Type: application/x-ndjson; charset=utf-8`, `Cache-Control: no-store`, `X-Accel-Buffering: no`. One JSON object per line, LF-terminated:

1. Preview lines: `{ "type": "draft", "text": "..." }` for buddy/chat; `{ "type": "plan", "data": <StudyPlan> }` for study-plan (early snapshot before the optional AI note).
2. Final line: `{ "type": "answer", "data": <BuddyAnswer | ChatAnswer | StudyPlan> }`; the server persists before sending it.
3. Failure after headers sent: `{ "type": "error" }` then stream ends (log-only, no error envelope). Before headers are sent, normal error envelope applies. Client disconnect aborts both provider attempts.
Without the header the same endpoints return the normal `{success,data}` envelope, status 201 for chat/ask and 200 for plan/buddy; Expo must accept both (older backends). Budget: chat turn capped by `AI_TURN_BUDGET_MS` (default 30 s), plan note ~12 s, web timeout ~35 s. Source: `backend/src/modules/ai/ai.reply-transport.ts`, `ai.controller.ts`, `buddy.controller.ts`, `ai/README.md`, `backend/src/config/env.ts`.

### 3.3 MP3 / TTS

`POST /api/speech/synthesize` returns raw `audio/mpeg` bytes with `Cache-Control: private, max-age=3600` (not JSON). Text is whitespace-normalized and XML-escaped, <=500 chars, `lang` en (`en-US-AriaNeural`) or vi (`vi-VN-HoaiMyNeural`). Provider is the unofficial Edge Read Aloud WebSocket (`msedge-tts`), no API key; 8 s deadline, 64 MB in-memory cache shared by identical text+voice, 20 s idle connection reuse. Long replies must be split client-side into <=500-char clips (web prefetches the next clip ~2 s before the current ends); the backend has no multi-clip or streaming MP3 endpoint. Errors use the standard JSON envelope. Sources: `speech.controller.ts`, `speech.tts.ts`, `speech.validation.ts`, `ai/README.md`.

## 4. Error codes / statuses (quick reference)

| Status | When / codes |
| --- | --- |
| 400 | Invalid path id, empty audio, missing/invalid TTS text or lang, `OTP_MISSING`, `OTP_EXPIRED`. |
| 401 | Missing/invalid JWT (`Authentication required.` / `Invalid or expired authentication token.`), bad login, `OTP_INVALID`. |
| 403 | `ADMIN_REQUIRED`, locked lesson, `ITEM_LOCKED`, `ITEM_NOT_OWNED`. |
| 404 | Unknown route, missing user/stage/lesson/question/video/chat/review item/shop item. |
| 409 | Duplicate email/code/word, `FIXED_ROADMAP_STAGES`, `LESSON_IN_USE`, `VIDEO_IN_USE`, `SHOP_ITEM_IN_USE`, `DEFAULT_SHOP_ITEM`, `VIDEO_ALREADY_IN_LIBRARY`, `QUEST_ALREADY_CLAIMED`. |
| 413 | Audio > `SPEECH_MAX_BYTES` or >60 s, avatar >5 MB, translation text >10000 chars or file >20 KB. |
| 415 | Missing/unsupported audio `Content-Type`. |
| 422 | Field validation failures, `OTP_*` resend/attempt limits when raised by OTP service, `NO_SPEECH` is a special 422 body, invalid intent/topic/tab, `QUEST_INCOMPLETE`. |
| 429 | Rate limits above, `OTP_TOO_MANY_ATTEMPTS`, `OTP_RESEND_COOLDOWN`, AI provider busy. |
| 500 | JWT secret missing, `Supabase storage is not configured for listening questions.` |
| 502/503/504 | AI/email/YouTube/avatar provider failures: `OTP_MAIL_FAILED`, `OTP_MAIL_NOT_CONFIGURED`, `VIDEO_IMPORT_TIMEOUT/UNAVAILABLE/RATE_LIMIT`, `AVATAR_UPLOAD_FAILED`, AI provider 503/504, DB down 503 on health. |

## 5. External-service limitations affecting mobile

- **AI generation:** Token Harbor (`TH_API_KEY/URL/MODEL`) + fallback Gemini (`AI_API_KEY`, `AI_FALLBACK_MODEL`), Buddy fallback `BUDDY_FALLBACK_MODEL`. Missing provider config → 503 with a "not configured" message; timeouts → 504; malformed JSON → 502. `backend/src/modules/ai/ai.provider.ts`, `backend/src/config/env.ts`.
- **Speech-to-text:** AssemblyAI key required for `/api/speech/*`; when absent, `GET /api/speech/status` reports `backend:false` and Buddy voice session returns `{token:null}` (web/mobile should use device speech recognition or the recorded-upload path only when configured). WebSocket streaming token is short-lived (120 s expiry / 60 s session) and is opened directly by the client to `wss://streaming.assemblyai.com/v3/ws`. `buddy.controller.ts`, `speech.service.ts`, `web/src/components/ai/buddyStreaming.ts`.
- **TTS:** Edge service is unofficial and can truncate/timeout; there is no key/config switch and no server-side queue across devices. Cache is per backend process.
- **Listening audio URLs:** `learning.service.ts::resolveAudioUrl` turns relative paths into `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/<encoded path>` only for `listening`, `listen_choice`, `speaking`; if either variable is missing it throws 500. Absolute `http(s)` URLs pass through. Mobile must not re-resolve relative paths itself.
- **Avatar:** Cloudinary needs all three `CLOUDINARY_*` values together, otherwise local `/media/avatars`; partial config is rejected at production startup by `backend/src/config/runtime.ts`.
- **YouTube import:** shared/private video import depends on YouTube captions availability; errors `VIDEO_NO_CAPTIONS`, `VIDEO_PRIVATE`, `VIDEO_UNAVAILABLE`, `VIDEO_LIVE`, `VIDEO_NO_DURATION`, `VIDEO_IMPORT_RATE_LIMIT` (503), `VIDEO_IMPORT_TIMEOUT` (504), `VIDEO_IMPORT_UNAVAILABLE` (502). `backend/src/modules/video/video.youtube.ts`.
- **Email/OTP:** without SMTP, production registration OTP flow returns 503 `OTP_MAIL_NOT_CONFIGURED`; dev may echo `dev_code` when `OTP_DEBUG=true`. `auth.service.ts`.
- **Rate limiter** is in-memory and per process; behind multiple instances limits are per instance, not global. `rate-limit.ts`.

## 6. Gaps / blockers for full web parity (backend read-only)

No backend route was found for a web feature that is completely unavailable; every web service call maps to an existing route. The following are *platform/UX gaps that mobile must absorb*, not backend bugs to fix:

1. **Browser-only voice path:** streaming STT needs a direct AssemblyAI WebSocket with a short-lived token (`/api/buddy/voice/session`); mobile must implement native audio capture, permissions, silence handling and either an equivalent WS client or fall back to raw-audio `/api/speech/transcribe`. Missing config → `{token:null}` / `backend:false`.
2. **No push notifications:** reminders are server-side records only; local notification scheduling, acknowledgement timing and deep-link targets (`target.highlight`, `lessonId`, `videoId`) must be implemented in mobile.
3. **No persistent media server for generated files:** TTS returns MP3 bytes and translation returns text; mobile must cache files locally and split long TTS text into <=500-char clips itself.
4. **YouTube playback parity:** web uses an iframe/WebView bridge; native mobile needs its own player/bridge and must treat `video_url` as data, not as a backend-proxied stream.
5. **Admin console scope:** all admin routes require `role=admin`; if the mobile product does not ship an admin surface, treat the whole group as web-only rather than requesting backend changes.
6. **Streaming resilience:** NDJSON has no replay/resume and emits a bare `{type:'error'}` line; mobile must keep the last draft on screen, tolerate both NDJSON and JSON responses, and abort requests on unmount.
7. **Social login SDK work:** backend validates Google ID tokens / Facebook access tokens only; native sign-in SDKs and token acquisition are client responsibilities; missing client IDs → 503.
8. **Web-only extras without API:** browser `media/flames` assets and browser Web Speech fallback have no dedicated mobile API; reuse `/media/*` or reproduce locally.

Any new endpoint, field, or behavior not in this document is a **blocker**: document it in `AI_MIGRATION/ISSUES.md` and implement an equivalent in mobile only when possible; never change backend source or DB.
