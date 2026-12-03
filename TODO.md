# ClarMind — Roadmap, Architecture & Idea Bank

> **Handoff document.** Written so a fresh agent (or developer) can pick any item
> and implement it without prior context. Read `CLAUDE.md` first for conventions,
> then this file for *what to build next and how*.
> Update the Session Log at the bottom after every working session.

---

## 0. Launch checklist — open items (added 2026-12-02)

Everything code-side for a compliant launch is done; what remains is external
accounts, deploys and decisions only George can do. Full rationale in
`legal/COMPLIANCE.md`. Check off as completed.

**GDPR / compliance**
- [ ] Confirm the **data controller** identity (George personally vs a company) + a reachable address; put it in Privacy + Terms.
- [ ] Make **`stillnova.support@gmail.com`** a monitored inbox and the single support contact everywhere (reconcile the `george.pecherle@gmail.com` in `STORE_LISTING.md`).
- [ ] Confirm the **Supabase project region** (data residency) and keep provider **DPAs / transfer terms** on file (Google, Cloudflare, Supabase, RevenueCat, PostHog).
- [ ] **Independent legal review** of Terms + Privacy + `COMPLIANCE.md` before the EU launch.

**Infra / deploys**
- [ ] `wrangler deploy` the hardened **AI proxy** (set `APP_KEY` secret + create `RATE_KV`), then rebuild the app with `EXPO_PUBLIC_AI_APP_KEY`.
- [ ] `wrangler deploy` the **leaderboard-worker** (score sanitization + 1-write/min rate limit from #11).
- [ ] Add a **`DELETE /score`** route to the leaderboard-worker (keyed by `X-Device-Id`) + `wrangler deploy`, so in-app "Leave leaderboard" also removes the existing row (`removeScore()` already calls it; currently 404s gracefully).
- [ ] Run **`supabase/user_data.sql`** (cloud sync) and **`supabase/delete_user.sql`** (account deletion) in the Supabase SQL editor if not already applied.
- [ ] Create **store products + a RevenueCat offering** (annual + monthly) in App Store Connect / Play Console so the paywall shows real plans.
- [ ] (optional) Activate **PostHog** (`EXPO_PUBLIC_POSTHOG_KEY`) for analytics; add a **Sentry DSN** for crash reporting.

**Release**
- [x] **Bump the version** — DONE 2026-12-02: `app.json` + `package.json` to **1.7.4**, `versionCode` **11**. The committed code has the leaderboard consent, onboarding age gate, chat-sync exclusion and geocoder-disclosure fix that the last built AAB (1.7.3 / vc10) does NOT. Next: rebuild the AAB.
- [x] **Rebuild** — DONE 2026-12-03: signed production AAB built locally (`gradlew bundleRelease`, JDK 17), versionCode 11 / 1.7.4, upload key verified (`jarsigner`: jar verified, CN=George P). At `android/app/build/outputs/bundle/release/app-release.aab`, copied to `Stillnova-1.7.4.aab`. (Build note: the Android Studio JBR was broken — missing `lib/jvm.cfg`; used the Gradle-cached Adoptium JDK 17 instead.)
- [ ] **Upload + promote** (George): upload `Stillnova-1.7.4.aab` to the Play **testing track**, verify, then **promote to Production** (`SHIPPING.md` §5).
- [ ] #9 remainder (iOS only): **Sign in with Apple** — needs the Apple Developer account.

---

## 1. Architecture snapshot (current state)

**Local-first, zero-backend.** Everything persists in AsyncStorage under `clarmind_*` keys. The only network calls are to Gemini (daily content, Clara chat, weekly reflection — all language-aware). Soundscapes are procedurally-generated WAVs bundled in `assets/sounds/` (offline). Full EN/RO i18n via `src/i18n/`. See `CLAUDE.md` for the current file-by-file layout.

```
┌─────────────────────────────────────────────────────────────┐
│ App.tsx — fonts, splash, profile gate                       │
│   ├── OnboardingScreen (no profile yet)                     │
│   └── AppNavigator — bottom tabs, custom glass tab bar      │
│         ├── HomeScreen      daily AI content + challenges   │
│         ├── BreatheScreen   patterns, timer, soundscapes    │
│         ├── LeaderboardScreen  seeded fake users + you      │
│         └── ProfileScreen   rank, badges, heatmap, settings │
├─────────────────────────────────────────────────────────────┤
│ services/                                                   │
│   claude.ts        Gemini REST (gemini-2.0-flash), daily    │
│                    JSON content, cached 1/day               │
│   storage.ts       AsyncStorage CRUD: profile, content,     │
│                    streak, sessions, moods, prefs           │
│   gamification.ts  XP, levels, achievements, challenges     │
│   leaderboard.ts   date-seeded fake users                   │
│   soundscape.ts    expo-av loop player                      │
│   notifications.ts daily reminder scheduling                │
├─────────────────────────────────────────────────────────────┤
│ constants/  theme.ts (ALL design tokens) · zodiac.ts ·      │
│             breathing.ts · achievements.ts (XP, ranks)      │
│ components/ GradientCard · BreathingCircle · StreakBadge ·  │
│             ActivityHeatmap                                 │
└─────────────────────────────────────────────────────────────┘
```

**Key patterns an implementing agent must follow:**
- **Date-seeded determinism** — daily variation without a backend: seed `Math.sin`-style PRNG with `YYYYMMDD` (see `leaderboard.ts`, `gamification.ts getTodayChallenges`). Reuse this for any "changes daily" feature.
- **Screens refresh on tab focus** via `useFocusEffect` (navigation keeps tabs mounted).
- **Native APIs guarded** with `Platform.OS !== 'web'` (haptics, notifications, audio).
- **All colors/spacing from `theme.ts`** — never hardcode. Gradient arrays must be `as const` (tuple types).
- **XP flows through `gamification.ts` only** — never write `clarmind_xp_total` directly.
- After native module installs: `npx expo install --fix`, restart Metro with `--clear`.

**Data model (types/index.ts):** `UserProfile { name, zodiacSign, onboardingComplete }` · `DailyContent` (6 AI fields + generatedAt) · `MeditationSession { date, durationMinutes, pattern, completedAt }` · `MoodEntry { date, mood 1-5, context }`.

---

## 2. Shipped

### v1.0 — Core (2026-04-25)
Onboarding (name + zodiac, RO names) · Home with 5 AI daily cards (Gemini, cached 1/day, 429 handling) · Breathe (3 patterns, animated circle, haptics, 5 soundscapes, wind-down mode after 21:00, mood check-in) · Leaderboard (streak/time tabs, seeded fakes, gold highlight) · Profile (stats, 30-day heatmap, reminder toggle, reset) · custom tab bar · EAS config · docs (CLAUDE.md, README.md, SHIPPING.md).

### v1.1 — Gamification (2026-06-13)
Persisted XP economy (+10/min session, +10 daily open, +15 guide read, +25/challenge, +50 perfect day, +5 mood) · 13 named Mind Ranks with XP curve · 16 achievements with auto-unlock + celebration cards · 3 date-seeded daily challenges with session auto-completion · level chip + XP toast on Home · rank card with progress bar + badge grid on Profile · full reset wipes all keys. Design rationale in `IMPROVEMENTS.md`.

### v1.2 — Retention sprint (2026-06-26)
**🌌 Constellation Sky** (new tab): one star per session, 7 consecutive days form the user's zodiac constellation (12 hand-tuned SVG shapes), active-streak stars glow brighter, empty-state + "days to next constellation" hint. Pure `react-native-svg`, derived entirely from `MeditationSession[]` — no new storage. · **Stardust Shield streak freeze**: earn 1 shield per 7-day streak (max 2), auto-consume on a single missed day so streak survives, shield chip on Home + toast messaging. · **Onboarding goal quiz** (step 3): Sleep/Stress/Focus/Curiosity, stored on profile, injected into the Gemini daily-content prompt. · **Personalized notifications**: copy references streak count + rank name. · **Reminder time picker**: 5 preset chips in Profile, persisted, reschedules live. · soundscape now stored per session (sound-bather achievement honest).

---

## 3. Implementation queue (priority order)

### P0 — Ship blockers (do before store submission)
| # | Task | Implementation notes |
|---|---|---|
| 0.1 | **App icon + splash** | Replace `assets/icon.png` (1024², no transparency), `adaptive-icon.png`, `splash-icon.png`. Design prompt in SHIPPING.md §2.1 |
| 0.2 | **Bundle soundscapes locally** | Download 5 CC0 loops → `assets/sounds/`, switch `soundscape.ts` URLs to `require(...)`. Kills CDN dependency + enables offline |
| 0.3 | **Privacy policy URL** | SHIPPING.md §2.3. Host on GitHub Pages |
| 0.4 | **EAS init + preview builds** | `eas init`, set `EXPO_PUBLIC_GEMINI_API_KEY` via `eas env:create`, build preview APK + TestFlight |
| 0.5 | ✅ **Reminder time picker** | DONE v1.2 — 5 preset chips in Profile, persisted to `clarmind_reminder_time`, reschedules live |

### P1 — Retention loop (the "make it the best" sprint)

| # | Feature | Why + how |
|---|---|---|
| 1.1 | ✅ **🌌 Constellation Sky** | DONE v1.2 — new tab, one star/session, 7-day runs form zodiac constellations, active stars glow. `ConstellationSky.tsx` + `constants/constellations.ts`. Premium skins still open for v2 |
| 1.2 | ✅ **Streak freeze ("Stardust Shield")** | DONE v1.2 — 1 shield/7-day streak (max 2), auto-consumed on single missed day, chip on Home |
| 1.3 | ✅ **Weekly recap card** | DONE v1.3 — once-per-ISO-week modal with this-vs-last-week minutes/sessions/active-days/mood deltas + Gemini reflection (offline fallback). `weeklyRecapLogic.ts` + `WeeklyRecapModal.tsx`. Share-image still open for P4 |
| 1.4 | ✅ **Smarter notification copy** | DONE v1.2 — `buildPersonalizedMessage()` references streak + rank, mixed with generic pool |
| 1.5 | ✅ **Onboarding goal quiz** | DONE v1.2 — step 3 Sleep/Stress/Focus/Curiosity, injected into Gemini prompt via `GOAL_CONTEXT` |

### P1.6 — UX & wording backlog (George feedback, 2026-09-01)
Small-to-medium polish + a few features. Faithful to how George wrote them, with impl pointers.

| # | Item (as requested) | Notes / where |
|---|---|---|
| a | ✅ **App name international** | DECIDED — keep **ClarMind**. Verified AstroMind/ClearMind are heavily taken; the distinctive spelling reads as a coined brand internationally. |
| b | **Home: "Citatul zilei" (Quote of the day) = the FIRST card** | Reorder `HomeScreen.tsx` so the daily quote is card #1. |
| c | **Rename "Afirmația de azi" → "Obiectivul de azi" / "Targetul de azi"** | i18n `home.*` (+ maybe reframe the affirmation as a daily objective). |
| d | **Challenges info pop-up** | Add an (i) button on "Provocările de azi" opening a modal explaining challenges/XP. `HomeScreen.tsx`. |
| e | **"Zodia ta azi" → "Horoscopul zilnic"; MOVE to the top of Home** | Make birth **date/time/place optional** with a note that it personalizes the horoscope, editable later. Reuses numerology/birth data. |
| f | ⏸️ **Scroll past the bottom → jump to the next navbar tab** | DEFERRED (UX risk) — hijacking over-scroll to switch tabs fights the natural "I've hit the end" gesture and misfires on momentum scroll. Safer alternative if wanted: horizontal swipe between tabs (react-navigation material-top / gesture). Left as-is for now. |
| g | **Breathe tab: show the meditation title** | Replace the fixed "Găsește-ți calmul" header with the selected pattern's title. `BreatheScreen.tsx`. |
| h | **Leaderboard ranked by XP** | Add/switch an XP ranking (currently streak/minutes). `LeaderboardScreen.tsx` + `leaderboard.ts`. |
| i | ✅ **Separate Profile from Settings** | DONE — Settings live in a gear-opened modal (language, reminder, premium-testing toggle, reset); Profile shows identity/rank/stats. |
| j | **Share progress → include App Store / Play Store link** | Append the store link to the shared card/text. `ShareCardModal.tsx` (link TBD until published). |
| k | **More languages** (English, Italian, French, Spanish, …) | Add dictionaries in `src/i18n/` beyond EN/RO; the i18n parity test enforces full key coverage. |
| l | **Custom hour field** ("la moment" — pick your own hour) | Let the user type/pick an exact hour instead of only presets (reminder time → native time picker). `ProfileScreen.tsx`. |
| m | **Session: fix the "Termină" (End) button layout** | `BreatheScreen.tsx` session mode. |
| n | **Session: add a Pause / Resume button** | Pause the timers + soundscape and resume. `BreatheScreen.tsx`. |
| o | ✅ **Resume an abandoned session** | DONE — in-progress session state persists (`InProgressSession`); Breathe offers to resume a session left mid-way. |
| p | **Session End button — fix specifically on Android** | The "Termină" button placement/layout on Android session mode. `BreatheScreen.tsx`. |
| q | ✅ **Rename the Clara "AI" badge** | DONE — the floating button's pill now reads "Clara" instead of "AI". `FloatingClara.tsx`. |
| r | ✅ **Microphone / voice input for Clara** | DONE — mic button in Clara's input bar. Native: `expo-speech-recognition@3.1.3`. Web: browser Web Speech API (`services/speechRecognition.web.ts`); button hides where unsupported. |
| s | **Notification permission on first entry** | On first launch ask for notification permission (or let the user enable it from settings). Ties into `notifications.ts` + onboarding. |
| t | ✅ **Landing / presentation site + web app** | DONE — `landing/index.html` marketing page; **web app** via React Native Web (`npm run build:web` → `dist/`), verified end-to-end in-browser. Deploy: `WEB.md` + `.github/workflows/deploy-web.yml` (GitHub Pages). Native-only modules degrade gracefully (see `WEB.md` matrix). |

### P2 — Content depth
| # | Feature | Notes |
|---|---|---|
| 2.1 | ✅ **"Clara" — AI companion chat** | DONE v1.4 — floating 🌙 button on Home → full chat screen (Gemini w/ systemInstruction, warm-coach persona + crisis safety guardrail, 20 msgs/day). Rolling transcript in AsyncStorage, offline fallback lines. `services/clara.ts` + `ClaraScreen.tsx` |
| 2.2 | ✅ **7-day micro-courses** | DONE v1.6 — 3 programs, calendar-gated day unlock, AI day content (cached, offline fallback), CoursesScreen + Home entry. `courseLogic.ts` (13 tests) + `services/courses.ts` |
| 2.3 | ✅ **Mood-aware sessions** | DONE v1.5 — `suggestSession()` recommends pattern+duration from recent mood + time; tappable localized banner on Breathe; 6 tests. (Post-vs-pre mood delta on completion still open.) |
| 2.4 | ✅ **Evening reflection journal** | DONE v1.6 — after 20:00 Home shows a seeded localized question + text input, saved locally (`reflectionLogic.ts` + `ReflectionCard.tsx`, 6 tests) |
| 2.5 | ✅ **Sound mixer** | DONE v1.6 — multi-select soundscape layers with per-layer volume sliders; `soundscapeMixer.ts` (pure, 11 tests) + layered expo-av player (syncMix/stopMix/fadeOutMix) |
| 2.6 | ✅ **Romanian localization** | DONE v1.5 — full en/ro i18n (`src/i18n/`), EN/RO switcher in onboarding + Profile, expo-localization default, every screen localized incl. content (patterns/soundscapes/challenges/achievements/ranks/elements), AI (daily content, Clara, weekly reflection) responds in the chosen language |
| 2.7 | ✅ **Seasonal events** | DONE v1.6 — full moon (accurate lunar calc) + solstices/equinoxes + New Year themed banner on Home (`seasonalEvents.ts`, 10 tests) |
| 2.8 | ✅ **Daily numerology + Destiny Matrix + Ascendant** | DONE 2026-09-01 — birth details (name, gender, date/time via native pickers, birth locality+country), Life Path/Expression/Soul Urge/Personality, interactive Destiny Matrix (octagram, 22 arcana, age timeline), 7-chakra energy map, approximate Ascendant from birth time, daily AI reading. `services/numerology.ts` + `destinyMatrix.ts` + `ascendant.ts` + `numerologyReading.ts`, `NumerologyScreen.tsx`. **→ becomes premium (see P3).** |
| 2.9 | 🔭 **Birth chart (natal chart)** — NEW, premium | Full natal chart from birth date + **exact time + birth place**. Reference for scope/output: https://astro.cafeastrology.com/natal.php. Needs geocoding the birth city → lat/long (offline city dataset, or a one-time API result cached on the profile), then compute an **exact Ascendant** (replacing the current time-only approximation in `ascendant.ts`) + Sun/Moon/planet placements + houses. Render a wheel chart (react-native-svg, like `DestinyMatrixChart`). Pair with numerology under a combined "Cosmic"/astrology section. This is the "exact result" the ascendant hint now promises. |
| 2.10 | ✅ 🎙️ **AI-guided voice meditation — PREMIUM** (DONE 2026-09-08) | Shipped: `guidedMeditation.ts` (AI script via `ai.ts` + offline fallback, 8 tests), `GuidedMeditationScreen` (4 voice avatars Luna/Sol/Aria/Terra, focus + length, generate → expo-speech reads line-by-line with pauses over a pulsing orb, pause/resume/end), premium-gated (paywall for free users), entry card on Breathe. Verified live on web. Audio quality to confirm on-device. Original spec: A guided meditation the app **writes with AI and reads aloud in a calm voice**, with **multiple voice avatars** to choose from. Locked behind premium (`isPremium()` / `isFeatureLocked`; free users get a preview or the paywall). **Script:** generate via the `services/ai.ts` gateway — prompt for a spoken guided meditation of the chosen length (e.g. 3/5/10 min), personalised to the user's goal + mood + optionally the day's Cosmic Energy / moon; return timed segments/lines (with pause hints) rather than one blob. Cache per (goal,duration,day) like other AI content; offline fallback script. **Voice:** read it with **`expo-speech`** (already used in Clara) at a slow, calm rate + gentle pitch, pausing between lines (chain utterances / use `onDone`); on web use the Web Speech API (works). **Avatars:** a small set of named voice personas (e.g. "Luna", "Sol", "Aria") — each maps to a voice (via `Speech.getAvailableVoicesAsync()` per language, or persona-tuned rate/pitch) + an avatar image; store the chosen avatar in prefs. **UX:** a new "Guided" entry (in Breathe, or its own screen) → pick avatar + focus + duration → generate → play over the breathing visuals, with pause/resume (reuse the session controls) and the soundscape mixer underneath. Counts toward the AI usage quota. Ties into P3 monetization as a headline paid feature. |

### P3 — Monetization (FREEMIUM model — decided 2026-09-01)

**The app is freemium.** Free forever: meditations, XP, streaks, daily content, basic horoscope. Paid unlocks the AI-heavy + astrology-depth features and a higher usage quota.

**Subscription: $5/month** (single tier for now; annual TBD).

**Free-tier daily limits:**
- **Clara chat: 3 messages/day** (currently `CLARA_DAILY_LIMIT` in `services/clara.ts` = 20 — lower to 3, gate the rest behind the paywall).
- **Numerology + Birth chart: premium** (behind the paywall).

**Paid tier:**
- Clara + AI features: **daily request quota, Claude-style (~50 requests/day)**, surfaced as a **usage meter** (like Claude's usage screen) so the user sees requests used / remaining + reset time.
- Full numerology + birth chart unlocked.

**⚠️ Testing bypass — build this FIRST (needed now):** a single flag that unlocks everything and skips the paywall so we can keep testing without payments while the model is still being finalized. Suggest `clarmind_premium_override` in AsyncStorage (toggle in Profile dev section) **or** a build-time `EXPO_PUBLIC_PREMIUM_BYPASS=1`. `entitlements.ts` must treat this as "premium, unlimited".

**Implementation sketch:**
- RevenueCat (`react-native-purchases`) for the $5/mo subscription (needs a dev build — not in Expo Go).
- `services/entitlements.ts` resolves the current tier (`free` / `premium` / `testing-override`) and exposes `canUseClara()`, `remainingRequests()`, `isPremiumFeature('numerology'|'birthchart')`.
- Generalize the Clara daily counter into an AI-usage store `clarmind_ai_usage_{date}` covering ALL AI calls (daily content, Clara, numerology reading, courses, birth chart).
- Paywall moments: tap a locked numerology/birth-chart card, Clara's 4th message of the day, usage-limit reached.
- **Usage screen (like Claude):** a "Usage" card in Profile showing today's AI requests used / remaining + reset time.

### P4 — Social & platform
- ✅ **Share cards** — DONE v1.6: `ShareCardModal` captures a branded rank/streak/minutes/stars card via `react-native-view-shot` and shares it through `expo-sharing`'s OS sheet. "Share my progress" button in Profile.
- ✅ **Real leaderboard** — DONE 2026-09-09 via a free **Cloudflare Worker + D1** (`leaderboard-worker/`), anonymous per-device id. (A backend for **friends / cross-device accounts** is still open — could extend the same Worker/D1, or Supabase.)
- Home-screen widgets (streak + quote) — needs dev-build, `expo-apple-targets` / Glance.
- Watch companions (breathe haptics on wrist).

### P5 — Product analytics & release strategy (NOT YET — George, 2026-09-09; noted only, do not implement)
- 📊 **Product analytics / usage monitoring** — ✅ **DONE 2026-09-10.** `services/analytics.ts` — a dependency-free fetch wrapper over PostHog's capture API (no-op until `EXPO_PUBLIC_POSTHOG_KEY` set; EU host default), anonymous device id only, in-app opt-out (Settings), Privacy Policy updated. Events tagged with app **variant** for the A/B. Instrumented: app_open, screen_view, onboarding_complete, session_complete, guided_meditation_start, clara_message, paywall_view, purchase_start, mood_checkin, share. **To activate:** George creates a PostHog project → put the `phc_...` key in `.env` + a GitHub Actions variable. (3 tests.)
- 🆎 **Two-app A/B release** (George's plan) — ship **two identical apps from one codebase**: a **free** one and a **one-time-paid** one, and compare which performs better and why (installs → retention → revenue → reviews). ✅ **Variant flag DONE 2026-09-10:** `EXPO_PUBLIC_APP_VARIANT=paid` → `constants/appVariant.ts`; `isPremium()` unlocks everything in the paid build, `app.config.js` gives it a distinct name + `.pro` bundle id, and the testing toggle hides (5 tests). **Still to do:** (a) tag analytics events with the variant (needs analytics above), (b) actually build/submit the two listings, (c) for the paid app decide paid-app vs one-time IAP. ⚠️ Reminder: **Apple often rejects two near-duplicate apps (guideline 4.3)** — a safer A/B is one app + store-level pricing/listing experiments or a remote feature-flag; discuss before building two.
- ✅ **DECIDED 2026-09-18: Romanian stays in the app** (it is the only complete locale besides EN, costs nothing to keep, and RO is the cheapest test market + a large euro-paying diaspora). It just drops from the international marketing narrative: order the language picker by market size, replace the Romanian seeded leaderboard names, fix the Romanian month abbreviations in `zodiac.ts` date ranges. Full reasoning + the launch audit in `AUDIT.md`.
- 🌍 **International languages for the release** — the two apps target **EN / FR / DE / ES / IT (+ maybe PT)**; currently we have EN/RO/IT/FR/ES. **TODO: add German (`de`) + Portuguese (`pt`)** dictionaries (deep-partial, English fallback, like it/fr/es). Romanian stays for the RO market / drops from the international listings.
- ⚖️ **Legal: Terms & Conditions + Privacy Policy** — ✅ **MOSTLY DONE 2026-09-10.** Written, styled, hosted & linked in-app. Live: https://pechi23.github.io/clarmind/privacy.html + `/terms.html` (`public/*.html`, copied into the deploy by `web-postbuild.js`); "Legal" section in Profile→Settings links both. **Still to do before store submission:** (1) fill the **contact-email** placeholder in both pages, (2) confirm the **governing-law** choice in Terms, (3) a **qualified/lawyer review** (GDPR + EU release). Original scope for reference:
  - **Terms & Conditions / EULA — does NOT exist yet.** Write one (custom is recommended over Apple's standard EULA because we have purchases + AI + astrology): usage terms, one-time-purchase/subscription + refund terms, **"astrology & readings are for entertainment," "not medical / mental-health / professional advice"** (crisis line note), AI-generated-content notice, limitation of liability, governing law.
  - **Privacy Policy — exists (`legal/privacy-policy.md` + `legal/index.html`) but must be updated** for the current data flows: Gemini via the **Cloudflare proxy**, the **Cloudflare D1 leaderboard** (anonymous device id, name/sign/stats shared), **RevenueCat**, geocoding (Nominatim), and **analytics if added** (P5). Note it's local-first (data stays on device except the above).
  - **Host both** as public URLs — easiest on the existing GitHub Pages site (e.g. `/clarmind/privacy` + `/clarmind/terms`, add to `scripts/web-postbuild.js` or a static route).
  - **Surface in-app** — a "Legal" section in Profile → Settings linking Privacy + Terms (app currently links neither), and show/accept at onboarding + at purchase. Consolidate the existing inline disclaimers (Clara "not a substitute for professional care," numerology "for reflection/entertainment") to point here.
  - ⚠️ **Have the final Terms + Privacy reviewed by a qualified person / lawyer before public launch** — what we generate are solid templates, not legal advice; a quick professional check (esp. GDPR + purchase/refund terms for the EU release) before submitting to the stores.

---

## 4. Idea bank (unprioritized, for inspiration)
- **Haptic-only mode** — phone face down, breathing guided purely by vibration pattern. (Largely covered now: the per-phase haptic cues already vibrate distinctly for inhale/hold/exhale, so a session can be followed eyes-closed. A dedicated "screen-off" mode is still open.)
- ✅ **Breath calibration** — DONE 2026-09-10 — "🫁 Calibrate to my breath" on Breathe opens a modal where you tap along your natural inhale/exhale for a few breaths; the app scales every pattern to your pace while preserving its proportions (4-7-8 stays 4-7-8-shaped). Persisted as a single multiplier (`getBreathCalibration`). `services/breathCalibration.ts` (10 tests) + `BreathCalibrationModal`, 7 languages.
- ✅ **"The world is breathing" counter** — DONE 2026-09-05 — live "🌍 {n} minds breathing right now" on Breathe (smooth time-of-day rhythm + seeded jitter, refreshes every 4s). `services/breathingNow.ts` (6 tests).
- ✅ **Zodiac energy meter** ("Cosmic Energy") — DONE 2026-09-05 — daily seeded 1–10 gauge for the user's sign with 3 facets (Vitality/Clarity/Harmony) on Home. `services/cosmicEnergy.ts` (10 tests) + `CosmicEnergyCard`. (Feeding it into the AI message still open.)
- ✅ **Sleep timer auto-fade** — DONE 2026-09-10 — "Fade sounds to sleep" toggle in Settings; after a session the soundscape fades over ~90s (`getSleepFade`).
- **App shortcuts / quick actions** — long-press icon → "2-min breather" straight into a session. (Needs a native config plugin — still open.)
- ✅ **Mood → music** — DONE 2026-09-10 — the mood/time session suggestion pre-selects a fitting soundscape (night→rain, low→ocean, high→forest) when you tap "Use this".

### From George's "MindSpace" brainstorm (Aug 2025) — DONE 2026-09-09
Most of that brainstorm ClarMind already had; these were the genuinely-new ones, now shipped:
- ✅ 🎙️ **Voice mood scan** — `moodScan.ts` (5 tests) + `VoiceMoodScan` modal on Breathe: speak/type how you feel → Gemini infers a 1–5 mood (logged → feeds the trend), replies warmly, suggests a breathing pattern. Mic reuses the speechRecognition wrapper (Web Speech on web).
- ✅ 🧠 **AI pattern insights** — `insights.ts` (6 tests) + `InsightsCard` on Profile: weekly-cached Gemini observation from sessions + moods ("you're calmest after evening sessions"); gentle fallback offline.
- ✅ 📈 **Mood trends** — `moodTrend.ts` (7 tests) + `MoodTrendCard` on Profile: daily-average mood over 14 days (SVG line + trend label).
- ✅ 🎲 **Intuition mini-game** — `intuition.ts` (5 tests) + `IntuitionGame` modal on Sky: "sense the hidden star," playful hit streak.
- ✅ 🔔 **Per-phase breathing cues** — the per-phase haptic is now distinct per phase (inhale/hold/exhale) and toggleable in Settings (`getPhaseCues`).
- ✅ 💾 **Export / import progress (.json)** — `backup.ts` (5 tests): dump/restore all `clarmind_*` data via clipboard, in Profile → Settings.
- ⏸️ *(off-theme, note only)* **Zen planner / to-do with mindful breaks** — productivity planner is a scope shift away from mindfulness+astrology; a lighter fit would be daytime "mindful break" reminders, not a full task manager.

---

## 5. Known issues / tech debt
- **Do NOT add `@babel/plugin-transform-*` private-field plugins with `loose:true`** — they were tried to work around the local Windows hermesc export failure, but `loose` mode caused a real runtime crash in Expo Go: `TypeError: Cannot assign to read-only property 'NONE'` on startup. Reverted; `babel.config.js` is just `babel-preset-expo` + the reanimated plugin. (Caught only by a live Expo Go smoke test — tsc/jest/`expo export` all passed.)
- **Local `expo export` Hermes step fails on Windows** — the bundled `sdks/hermesc/win64-bin/hermesc.exe` is an old DEBUG build (LLVM 8.0.0svn) that rejects modern syntax (private fields). The **JS bundle itself is valid** (a `jsEngine: jsc` export produces a complete ~2.7MB bundle) and the app **runs fine in Expo Go** (its own Hermes runs the JS directly, no bytecode precompile). **EAS Build compiles Hermes server-side with the correct toolchain**, so this does not affect real builds. To sanity-check the JS bundle locally, temporarily set `"jsEngine": "jsc"` in app.json and run `npx expo export --platform android`.
- **Runtime smoke test** (highest-signal local check): boot the emulator, `npx expo start` (plain, no `--android`), `adb reverse tcp:8081 tcp:8081`, then `adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" host.exp.exponent`; screenshot with `adb exec-out screencap -p > shot.png`. Bypasses the interactive Expo Go upgrade prompt that `--android`/`CI=1` choke on.
- Expo Go SDK-54 dropped remote push notifications — reminder toggle is a no-op in Expo Go; works in dev/production builds. Non-blocking.
- `expo start --android` can hit interactive prompts (port busy, Expo Go version upgrade) in non-interactive shells — run in a real terminal, or pre-install matching Expo Go.
- TypeScript strict mode on for app code; tests excluded from tsc. `npm test` = 84 tests / 9 suites (pure logic + AsyncStorage-mocked integration).
- Soundscapes are procedurally-generated WAVs (`scripts/generate-sounds.js`). Fine for launch; could be swapped for higher-fidelity recordings later.

### On-device testing feedback — George, 2026-09-10/11 (from the arm64 APK, real phone)
1. ✅ **Onboarding "Choose your language" doesn't scroll** — DONE 2026-09-11 — step 0 wrapped in a `ScrollView` (`stepScroll` contentContainer) so all 7 languages are reachable on any screen size.
2. ✅ **Name input box not visible / keyboard covers it** — DONE 2026-09-11 — step 1 restructured into a `ScrollView` (`keyboardShouldPersistTaps="handled"`) with the name field moved directly under the header (top of screen) instead of anchored to the bottom, so the Android keyboard can't cover it. (Same root cause as the general "keyboard covers text" report.)
3. ✅ **How to unlock premium for testing** — ANSWERED: **Profile → Settings → "Premium (testing)"** toggle. Hidden in the paid variant.
4. ✅ **Robotic AI voice → natural female voice** — DONE 2026-09-11 — `services/voiceSelect.ts` (pure, 7 tests) scores available voices (female-name hints, enhanced/neural/network quality, exact-locale match); `services/voice.ts` resolves+caches the best female voice per locale and `speakCalm()` speaks with pitch 1.0 (a raised pitch is what sounded robotic). Wired into Clara + guided meditation. NOTE: on-device TTS quality varies; true Gemini/ElevenLabs-grade neural voice would need cloud TTS (future — a bigger infra add).

### On-device requests — George, 2026-09-11
5. ✅ **Regenerate AI text when language changes** — DONE — daily content now stamps its `language`; HomeScreen regenerates when it differs from the current app language (numerology reading already cached per-language). Captions were already reactive.
6. ✅ **Limit language switches** — DONE — `services/languageLimit.ts` (pure, 6 tests): max 3/day + 15-min cooldown; Settings shows an explaining alert when blocked. (Onboarding's first pick is exempt.)
7. ✅ **City & country as selects (worldwide)** — DONE — **Country**: offline searchable picker (`constants/countries.ts`, ~195 ISO countries, derived flag emoji) → `CountryPicker`. **City**: `CityAutocomplete` typeahead backed by OpenStreetMap **Nominatim** (the geocoder already in use), biased to the chosen country. A true "dropdown of every city on Earth" isn't feasible (millions), so this is the standard autocomplete other apps use. Wired into the Numerology birth-details form.
8. ⏳ **Android keyboard covering text (general)** — the onboarding + birth-details cases are fixed via #2/#7 (inputs no longer bottom-anchored; birth city/country are now selects/typeahead). `app.json` stays `softwareKeyboardLayoutMode: "pan"`. If other screens still show the keyboard covering an input, consider `react-native-keyboard-controller` — left as follow-up only if reported.
9. ✅ **AI voice + female/male choice** — DONE 2026-09-11 — Settings has an "AI voice" female/male picker (`getVoiceGender`); voiceSelect now scores by chosen gender and prefers enhanced/neural/siri/network quality (what stops it sounding robotic). NOTE STILL OPEN: on-device TTS is not truly neural. George wants Siri/English-accent quality, which needs cloud TTS (proxy the request, stream returned audio). Follow-up.
10. ✅ **Confirm before changing language** — DONE 2026-09-11 — Settings shows an "Change language?" confirm dialog (with remaining-changes-today count) before switching.
11. ✅ **City-select bug** — DONE 2026-09-11 — `placeSearch.ts` built the query with `URLSearchParams`, which is unreliable in React Native/Hermes; switched to manual `encodeURIComponent` like `geocode.ts`.
12. ✅ **Rate-limit rule tweak** — DONE 2026-09-11 — first 2 language changes are back to back (no cooldown); the 15-min cooldown now only gates the 3rd (last) change of the day.
13. ✅ **No dashes / do not look AI** — DONE 2026-09-11 — hard rule added to `CLAUDE.md`; swept em/en dashes from `i18n/en.ts` + `ro.ts`. STILL OPEN: sweep the other 5 locale files (it/fr/es/de/pt) on their next edit.
14. ✅ **Neural AI voice (Gemini TTS)** — DONE 2026-09-11 (code) — cloud neural TTS via Gemini `gemini-2.5-flash-preview-tts` through the proxy (`?mode=tts`), voices Kore (female) / Charon (male), PCM wrapped to WAV (`wav.ts`, tested) and played with expo-av; falls back to on-device voice if unavailable. **ACTION NEEDED FROM GEORGE:** redeploy the proxy worker (`cd proxy && wrangler deploy`) so `?mode=tts` routes to the TTS model, and confirm the Gemini key has access to the preview TTS model. Until then it uses the on-device voice.
15. ✅ **Onboarding EN/RO toggle removed** — DONE 2026-09-11 — the old 2-language toggle on the name step is gone now that language is chosen on step 0 (7 languages).
17. ✅ **Ascendant mismatch fixed** — DONE 2026-09-11 — the Numerology summary showed the rough Sun+time estimate (e.g. Leo) while the full birth chart showed the accurate location-based value (e.g. Pisces). Numerology now geocodes the birth place and uses the same `computeNatalChart` ascendant, so both match. The estimate is only a fallback when no location is set.
16. ✅ **User accounts / login** — DONE 2026-09-12 (code) — Supabase auth, **optional** (app still works offline). Email/password + password reset fully wired, Google/Apple via OAuth (PKCE + expo-web-browser). `services/auth.ts` + `authValidate.ts` (5 tests) + `AccountModal` + an Account row in Profile. Leaderboard stays on Cloudflare D1. **ACTION NEEDED FROM GEORGE:** create a free Supabase project, put `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env` (see `AUTH_SETUP.md`). Email/password works right after that; Google needs provider config + a prebuild for the `clarmind://` scheme; Apple needs the Apple dev account.
19. ✅ **Cloud sync (accounts save your data)** — DONE 2026-09-17 — signing in backs up the whole app state (birth details, streaks, sessions, moods, prefs, leaderboard device id) to Supabase as one JSON blob (`user_data` table + RLS in `supabase/user_data.sql`) and restores it on a new device. Newest-wins (`syncLogic.decideSync`, tested); syncs on app start when signed in + on background; "Back up now" in Account. Reuses `backup.ts`, so restore also carries the leaderboard identity. Privacy page + AUTH_SETUP updated. **ACTION: run `supabase/user_data.sql` in the Supabase SQL editor.**
16b. ⏳ **User accounts / login** (superseded by #16) — sign in with Google, Apple, or email + password; forgot-password flow, account management, cross-device sync. Needs an auth backend (e.g. Supabase Auth, Firebase Auth, or Clerk) and moving from local-only storage to a synced user record. Big piece, defer until after launch. Ties into the friends/social backlog.

---

## 6. Session log

| Date | Focus | Outcome |
|---|---|---|
| 2026-04-25 | Scaffold | Onboarding, Home, Gemini (switched from Claude to free tier) |
| 2026-04-25 | Feature build | Breathe, Leaderboard, Profile, navigation, soundscapes, notifications, heatmap |
| 2026-04-25 | Ship prep | EAS config, CLAUDE.md, README.md, SHIPPING.md; 17/17 expo-doctor |
| 2026-06-13 | Gamification v1.1 | XP/ranks/achievements/challenges live; IMPROVEMENTS.md; emulator smoke test |
| 2026-06-13 | Handoff doc | This file rewritten as architecture + prioritized implementation queue for next agent |
| 2026-06-26 | Retention v1.2 | Constellation Sky tab, Stardust Shield streak freeze, onboarding goal quiz, personalized notifications, reminder time picker, per-session soundscape tracking; tsc clean |
| 2026-06-27 | Test harness | Extracted pure logic (streakLogic, skyLogic, challengeLogic); Jest + ts-jest; 43 unit tests across 5 suites, all green; `npm test` / `npm run typecheck` scripts |
| 2026-06-27 | Weekly Recap (v1.3) | Once-per-week recap modal with this-vs-last-week deltas + Gemini reflection (offline fallback); weeklyRecapLogic + 11 tests (caught a real getMondayKey timezone bug); 54 tests total |
| 2026-06-27 | Deploy assets + Clara + audio fix (v1.4) | Branded icon/splash (sharp); privacy/terms/store copy; loading skeleton; Clara AI chat; bundled real ambient audio (URLs were 403); bells + fade; build-integrity fixes (babel-preset-expo, private-field lowering); 84-test data-layer suite |
| 2026-06-27 | Romanian i18n + mood suggestion (v1.5) | Full EN/RO localization across every screen + content + AI; language switcher; mood-aware session suggestion; 90 tests / 10 suites; production bundle verified |
| 2026-06-27 | Live emulator smoke test + 2 critical fixes | Ran the app end-to-end in Expo Go — caught two bugs that tsc/jest/bundle all passed: (1) `loose:true` babel plugins crashed startup (`Cannot assign to read-only property 'NONE'`) — reverted; (2) Gemini `2.0-flash` model 404'd (dead) so daily content never loaded — updated to `3.6-flash` + raised token limits for the thinking model. Also fixed babel-preset-expo pinned to wrong v57. Verified working: onboarding→Home, AI quote+affirmation+challenges, gamification, 5 tabs. 102 tests / 11 suites. |
| 2026-08-24 | P2 content-depth complete (v1.6) | Seasonal events banner, evening reflection journal, sound mixer (layers + volume sliders), 7-day micro-courses. All P2 items now done. 138 tests / 16 suites. |
| 2026-08-24 | Share card + runtime verify (v1.6) | Shareable progress card (view-shot + expo-sharing). Runtime-verified on emulator: daily content (Gemini 3.6), sound mixer + native slider, mood suggestion banner, Profile rank card, share card modal all render correctly. Entire implementable roadmap (P0–P2 + P4 share) complete; remaining P3/P4 need external accounts/backend/dev-build. |
| 2026-06-27 | Deploy prep + Clara (v1.4) | Real branded icon/splash/favicon (sharp generator); privacy policy + terms + store listing copy; Home loading skeleton; "Clara" AI companion chat with safety guardrail + daily cap |
| 2026-06-27 | Build integrity + full test suite | Headless `expo export` caught & fixed: missing babel-preset-expo, private-field lowering for Hermes, removed unused AI SDKs; bundled real ambient audio (soundscape URLs were 403). Added AsyncStorage-mocked integration tests for storage + gamification + Clara. 84 tests / 9 suites green |
| 2026-09-01 | Numerology + Ascendant + Destiny Matrix | Daily numerology feature: birth details form, Life Path/Expression/Soul Urge/Personality, interactive Destiny Matrix octagram (22 arcana, age timeline, chakra map), approximate Ascendant from birth time, daily AI reading (Gemini). `numerology.ts`/`destinyMatrix.ts`/`ascendant.ts`/`numerologyReading.ts` + `NumerologyScreen`. |
| 2026-09-01 | UX polish + native builds | Draggable global Clara button (snaps to nearest edge, on every tab); first-run guide with **spotlight ring on the real nav item**; language-first onboarding step; native date/time pickers for birth details; birthplace split into Localitate + Țară fields. Fixed: floating tab bar overlapping content (safe-area clearance + immersive breathe session), tappable achievement detail modal, clearer meditation cancel, and the **edge-to-edge keyboard bug** (RN KeyboardAvoidingView is broken under Expo SDK 54 edge-to-edge → switched Android to `softwareKeyboardLayoutMode: "pan"`). Built + installed the **standalone APK** locally (arm64 for phones, arm64+x86_64 for emulator testing) — verified it boots and all fixes work; the earlier "keeps stopping" was purely arm64-APK-on-x86_64-emulator ABI mismatch, not a bug. Local Gradle build works on Windows (JAVA_HOME = Android Studio JBR, bump `org.gradle.jvmargs` to `-Xmx4096m -XX:MaxMetaspaceSize=2048m` to avoid Kotlin OOM; `reactNativeArchitectures` controls APK size). Freemium model decided → see P3. |

---

| 2026-09-02 | P1.6 + P2.9 + P3 + languages + AI security | Implemented most of P1.6 (quote/objective/horoscope rewording + reorder, challenges info popup, breathe meditation title, XP leaderboard, session pause/resume, safe-area End button, custom reminder time, first-run notification permission, Clara badge rename); P2.9 birth-chart "big three" (Sun/Moon/Rising, computed Moon via Schlyter, `birthChart.ts` + 4 tests); P3 freemium (`entitlements.ts`: testing bypass, 3 free/50 premium AI-per-day quota, Clara + numerology gated, usage card in Profile); IT/FR/ES languages (deep-partial dicts, English fallback; `i18n/languages.ts` extracted so services import it without JSX; AI prompts localized via `languageName`). **AI key security:** all Gemini calls go through `services/ai.ts` gateway → uses `EXPO_PUBLIC_AI_PROXY_URL` (server holds key) when set, direct key only for dev; deployable Cloudflare Worker in `proxy/`. 170 tests. Remaining P1.6: a (name — leaning keep ClarMind), f, i, o, j, r, t. |
| 2026-09-04 | Clara voice + web app | **Clara voice:** text-to-speech (expo-speech, per-message 🔊 + auto-speak toggle) and mic speech-to-text (`expo-speech-recognition@3.1.3` native; `@react-native-voice/voice` rejected — legacy support-lib build conflict). **Web app (P1.6 t):** ClarMind now runs in the browser via React Native Web. Platform-safe wrappers so native-only modules degrade gracefully: `DateTimePicker.web.tsx` (browser `<input type=date/time>`), `speechRecognition.web.ts` (Clara mic on the Web Speech API). `npm run build:web` → static `dist/`; `WEB.md` + GitHub Pages workflow (`app.config.js` bakes `experiments.baseUrl` for subpath hosting). **Verified live in-browser (every screen):** onboarding → all 5 tabs → Gemini daily content (no CORS) → Clara chat round-trip + freemium quota + Web-Speech mic → premium-testing unlock → numerology date picker → **full natal wheel** (SVG + Nominatim geocoding + tap-to-interpret) → Breathe immersive session (pause/resume) → courses. **Bugs found & fixed via web testing:** (1) birth chart opened to "Add your birth details first" even after calculating — HomeScreen's `onUpdated` was a no-op so `profile.birth` never refreshed; now the natal modal uses local birth state and `onUpdated` refreshes the app profile (this also finally live-verified the natal wheel, previously blocked by the broken emulator screencap). (2) "Share my progress" silently did nothing on web (Alert.alert is a no-op there) — now uses the Web Share API with clipboard fallback. **CI:** GitHub Pages workflow's build job verified passing on Ubuntu; deploy waits on the one-time Settings→Pages→Source=GitHub Actions toggle. 172 tests. Remaining P1.6: **f** (deferred, UX risk), **j** (store link — needs published store URL). |
| 2026-09-05 | New features (idea bank) + web polish | **Cosmic Energy** (Home): date-seeded daily 1–10 gauge for the user's sign, 3 facets (Vitality/Clarity/Harmony), Co-Star-style hook. `cosmicEnergy.ts` (10 tests) + `CosmicEnergyCard`. **"Minds breathing now"** (Breathe): live seeded presence counter, smooth daily rhythm + jitter, refreshes every 4s. `breathingNow.ts` (6 tests). **Moon phase** (Sky): live phase card (emoji, name, % illuminated), lunar math anchored to the same reference full moon as `seasonalEvents.ts`. `moonPhase.ts` (7 tests). **PWA** (web): `build:web` now runs `scripts/web-postbuild.js` → adds web manifest (installable / Add-to-Home-Screen), Apple touch icon, theme-color + OG/Twitter tags; no service worker (avoids stale-content). All verified live in-browser; CI build stays green. 195 tests. |
| 2026-09-08 | Live launch + proxy + RevenueCat + guided meditation | **Web app LIVE** at https://pechi23.github.io/clarmind/ (Pages Source→GitHub Actions; auto-deploys on push). **AI key secured:** Cloudflare Worker proxy deployed (`clarmind-ai-proxy.george-pecherle.workers.dev`), old Gemini key deleted; live bundle verified key-free, calls go through the proxy; `EXPO_PUBLIC_AI_PROXY_URL` set as a GitHub Actions variable + in `.env`. **AI horoscope** now weaves in the day's Cosmic Energy + moon phase (verified live). **RevenueCat (P3):** `react-native-purchases@10` behind a platform seam (`purchases.ts`/`purchases.web.ts`), `isPremium()` honors the `premium` entitlement, `PaywallModal` from Profile→Settings→Upgrade; Test Store key wired (`EXPO_PUBLIC_REVENUECAT_KEY`), real purchase still needs store products (Apple/Google deferred). **P2.10 guided voice meditation** shipped (see above). **Gotcha found:** Metro caches inlined `EXPO_PUBLIC_*` env — rebuild with `--clear` after `.env` changes (CI immune). 206 tests. |
| 2026-09-09 | Real leaderboard + MindSpace-brainstorm features | **Real leaderboard** via a free **Cloudflare Worker + D1** (`leaderboard-worker/`; deployed at `clarmind-leaderboard.george-pecherle.workers.dev`) — anonymous per-device id, `submitScore`/`fetchTop`, device_ids never leaked (isYou via `X-Device-Id`), seeded fallback when unset/offline; `EXPO_PUBLIC_LEADERBOARD_URL` in `.env` + GitHub Actions var (workflow updated to pass it). Verified live. **6 new features** from George's old ChatGPT "MindSpace" brainstorm (only the genuinely-new ones): export/import backup, mood trend chart, intuition mini-game, AI pattern insights, voice/text mood check-in, richer toggleable per-phase breathing cues. 238 tests. |
| 2026-09-10 | Legal, languages, variant, analytics & polish | **Legal:** hosted Privacy Policy + Terms (`public/*.html` → `/clarmind/privacy.html` & `/terms.html`) + in-app "Legal" links (still: contact email, governing law, lawyer review). **Languages:** added **German + Portuguese** (7 total). **Variant flag:** `EXPO_PUBLIC_APP_VARIANT=paid` unlocks premium + distinct name/bundle id for the free-vs-paid A/B. **Analytics:** dependency-free PostHog capture wrapper (no-op without a key, opt-out, variant-tagged, 10 events). **Optional features:** mood→soundscape, sleep-timer auto-fade. 246 tests. Remaining before launch: George's decisions (name, email, free/paid), on-device testing, store accounts + submission, activate analytics (PostHog key). |

| 2026-09-10 | Breath calibration | Last self-contained idea-bank feature: **"🫁 Calibrate to my breath"** on Breathe → tap along your natural inhale/exhale for a few breaths; the app scales every pattern to your pace, preserving proportions (a 4-7-8 stays 4-7-8-shaped), clamped 0.6–1.7×. Persisted as one multiplier (`getBreathCalibration`), applied on top of the base pattern so it never compounds. `services/breathCalibration.ts` (10 tests) + `BreathCalibrationModal`, all 7 languages. 256 tests. |

| 2026-09-18 | Launch audit | Full pre-launch audit written to **`AUDIT.md`**: localization gap (it/fr/es/de/pt each miss the same 263 of 527 keys, including the language-limit alerts; hardcoded English in notifications, streak badge, zodiac date ranges, astro/numerology tables), 12 P0 launch blockers (testing-premium toggle visible in free build, open AI proxy, `Alert.alert` no-op on web, UTC day boundary, no keep-awake in sessions, English-only notifications, Nominatim autocomplete policy, store compliance, birth time treated as UT), ~60 more findings, feature ideas, monetization/GTM plan. Appendices: drop-in locale parity test, verified drafts of all 263 keys x5 languages, new keys for the hardcoded text. Decision: keep Romanian. Nothing implemented yet. |
| 2026-09-23 | Audit quick wins | Worked the easy/contained items from AUDIT.md. **DONE:** P0 #1 i18n — merged Appendix B so es/it/fr/de/pt reach full parity (527 keys), swept the 12 em dashes/file, flipped `DeepPartial`→`TranslationShape` (missing key = compile error), added the parity test + `i18n:check` (this fixes George's Spanish-shows-English report). P0 #2 hide Premium-testing toggle behind `__DEV__` + blocklist `premium_override`/`device_id` on backup import. P0 #4 `showDialog` helper so web alerts/confirms work. Item 18 version alignment (package 1.7.1, footer from expo-constants, versionCode 8) + PWA renamed Stillnova. Item 23 language-aware insight cache. Item 27 notif handler guarded off web. Item 9 iOS `ITSAppUsesNonExemptEncryption:false` + `CFBundleLocalizations`. 314 tests pass, typecheck clean, 7 commits pushed. |
| 2026-09-23 | Deeper P0s #5 + #10 | **P0 #5 UTC day boundary:** added pure `localDateKey()` to `streakLogic.ts` and routed every "today" key through it (streak/last-open, AI quota, session date, XP/challenges/guide-read, course start+unlock, daily-content + numerology cache, Sky today/yesterday, constellation, reflection, heatmap); kept `weeklyRecapLogic` internally consistent (local today + local mood-day); `getMondayKey` stays UTC by design. **P0 #10 birth time as UT:** added `tz-lookup` (offline), convert local birth time -> UT via the birth place's IANA zone (DST-aware, date rollover handled) in `birthChart.ts` `computeNatalChart`/`moonSign`; device-zone fallback flagged via `NatalChart.exactTime`/`zone`; Intl failures degrade gracefully. 322 tests pass. Requested order: do #5 and #10 first, leave #9 last. **P0 #3 open AI proxy DONE 2026-09-23:** `proxy/worker.js` now enforces `X-App-Key` (only when the `APP_KEY` secret is set), CORS limited to the web origin, server-side `maxOutputTokens` clamp, and a per-device daily cap in Workers KV (skipped if `RATE_KV` unbound); client sends `X-App-Key`/`X-Device-Id` via `proxyHeaders()` in `ai.ts`, used by `tts.ts` too. **Activation needs George:** `wrangler deploy` + `wrangler secret put APP_KEY` + create `RATE_KV`, then rebuild the app with `EXPO_PUBLIC_AI_APP_KEY`. Secondary from #10 not done: NumerologyScreen shows self-selected `zodiacSign` as Sun (offer to correct from computed Sun); UI copy for inexact birth zone (needs 7-lang i18n). |
| 2026-09-23 | Deeper P0s #6 + #7 + #8 | **P0 #6 keep-awake:** `useKeepAwake` during an active breathing session and while a guided meditation is spoken; breathing countdown now driven by a wall-clock `endsAt` deadline + AppState 'active' reconcile so a backgrounded timer still ends correctly; audio `staysActiveInBackground: true` + iOS `UIBackgroundModes:['audio']`; declared `expo-keep-awake`. **P0 #7 notifications:** added localized `notifications.*` to all 7 locales, body via `translate()` + localized `rankName`, Android channel named + `channelId` passed, reschedule on every app open so it rotates and follows language. **P0 #8 geocoding:** moved birth-place autocomplete AND one-shot geocode off Nominatim (autocomplete violates its policy) to Photon (keyless, built for type-ahead); filter to populated places, honor country client-side, pass app language. 322 tests pass. **STILL OPEN P0: only #9** (account deletion + Sign in with Apple + paywall Terms/Privacy legal links) — LEFT UNDONE on purpose: needs George's Apple Developer + Supabase Edge Function setup, Claude can't do it. All other P0s (#1-#8, #10) done. |

---

| 2026-09-23 | P1 bugs + more tests | **P1 #15** resume-crash fix: `patternRef` drives the phase timer so resuming a differently-shaped abandoned session (3-phase 4-7-8 vs 4-phase Box) can't read `phases[3]` on a 3-phase array; clamp resumed phaseIndex. **P1 #14** premium cold-start: `await` configurePurchases (3s cap) before UI mounts + `refreshPremium()` on AppState active, so a subscriber doesn't see the paywall on launch. **P1 #21** `pruneOldKeys()` on app start removes `ai_usage`/`numerology` date-keyed entries >7 days. **More tests (357 total):** localized alerts/notifications in all 6 non-English locales + placeholder interpolation + titles differ from English (the reported bug); web `showDialog` routes to window.alert/confirm; Photon place parsing (keeps cities, drops streets/POIs, country filter, lang mapping); `pruneOldKeys`; `localDateKey`; birth-time UT conversion. Verified all 7 languages' alert/notif strings by hand too. Built Stillnova-1.7.1 arm64 APK with everything. |

---

| 2026-09-24 | P1 #11/#12/#13/#18 | **#11 leaderboard integrity:** worker sanitizes names (profanity + letter-less -> Anon), clamps scores with cross-field plausibility (xp <= minutes*100+50k kills "0min 9999999xp"), 1 write/min per device (needs `wrangler deploy` of leaderboard-worker). **#12 fake users:** shipped builds never mix in samples (only real rows + you); samples kept only for no-backend dev, diversified to an international mix and labeled via localized `leaderboard.sampleNote` (7 locales). **#13 home fallback:** keep last-good content while regenerating, `responseMimeType: application/json`, and a localized `dailyFallback` (7 locales) so Home is never blank offline. **#18 stale copy:** corrected STORE_LISTING.md Data Safety (accurate per-service disclosure, 7 langs, support email, URLs), landing page (5 free msgs, 7 langs), CLAUDE.md refresh. 357 tests. |

---

| 2026-09-24 | Pricing + landing | Landing page now publishes to `dist/welcome.html` on build:web (was not deployed at all; the "3 free" the user saw was this stale, undeployed file). **Paywall** rebuilt to present annual (highlighted, computed save %, best-value) vs monthly, a free-trial badge when the product has an intro trial, and the required auto-renewal disclosure + tappable Terms/Privacy links — this completes the **paywall sub-item of #9**. Decision recorded: keep a **recurring** plan (AI cost is per-use/recurring; one-time = unbounded cost), add **annual + 7-day trial** as the default, keep monthly; optional capped lifetime later. Products must be created in App Store Connect / Play Console + a RevenueCat offering (annual + monthly) before the new UI shows real plans. 357 tests. |

---

| 2026-09-24 | P1 #16/#19/#28 + CI | **#16 sync merge:** `syncOnLogin` now MERGES local+cloud (union append-only collections, max counters, scalars by newer side) instead of destructive newest-wins, so a two-device user never loses offline activity; pure `mergeBlobs` unit-tested. Also fixed the regression from #2: cloud restore is a "trusted" path (`restoreState`) that keeps `clarmind_device_id` for identity continuity while pasted backups still drop it. **#19:** untracked the 15 committed APKs + gitignore `*.apk/*.aab` (history rewrite left as a coordinated follow-up). **#28:** KeyboardAvoidingView iOS-only (Android uses pan). **#30:** added CI workflow (typecheck + tests on push/PR). 364 tests. Built Stillnova 1.7.2 (versionCode 9) with everything. |

---

| 2026-12-02 | #17 leaderboard consent (GDPR) | **The leaderboard is now opt-in.** Before this, opening the "Top" tab auto-uploaded the user's real name + sign + stats to the public Cloudflare D1 board on first view with no consent step (no GDPR lawful basis). Now `LeaderboardScreen` never calls `submitScore` until the user explicitly opts in via a new `LeaderboardConsentModal` (consent stored in `clarmind_leaderboard_consent` = granted/declined/null; chosen display name in `clarmind_leaderboard_name`). The modal lets them **use a nickname** instead of their real name. Reading the public board needs no consent, so declined users still see the board + their own local-only "You" row, with a "You are not on the leaderboard. Tap to join." CTA. Opted-in users get a "Leaderboard visibility" link to edit their name or **Leave** (sets declined + best-effort `removeScore()` DELETE /score — route not yet in the worker, degrades gracefully). New `leaderboard.consent*`/`nickname`/`leave`/`manageVisibility`/`notListed` keys in all 7 locales (from AUDIT Appendix). `public/privacy.html` leaderboard section updated to describe the opt-in + nickname + in-app leave. Typecheck clean, 364 tests pass. **Live-verified on web:** first visit shows the modal and submits nothing (server confirmed no "TestUser" row); "Not now" declines with no upload; editing the nickname + Join uploads under the nickname only (server confirmed "CalmFox" row, real name never sent). **George action:** add a `DELETE /score` route to `leaderboard-worker` (keyed by `X-Device-Id`) + `wrangler deploy` so "Leave" also removes the existing row. Still open from #17: exclude Clara chat history from cloud sync (or disclose it in the backup list). |

---

| 2026-12-02 | #17 exclude Clara chat from cloud sync (GDPR) | **Clara chat transcripts no longer leave the device via cloud sync.** They are sensitive (mental-health-adjacent), so `clarmind_chat_history` is now a local-only key: `syncLogic.stripLocalOnly()` (pure, tested) removes it from the blob `pushUserData` uploads, from the incoming cloud map in `syncOnLogin` (so old cloud chat is ignored AND purged on the next push), and from the merged copy pushed back. Local chat is preserved because the merge keeps the local side and `restoreState` rewrites it; a fresh device simply starts with no chat (chat isn't cross-device). Manual clipboard backups still include chat (user's own copy). `public/privacy.html` section 3 now states chat stays on-device and isn't backed up. 368 tests (+5 sync). Verified by unit tests (the Supabase path needs a signed-in account, not browser-testable). Completes #17. |

| 2026-12-02 | Onboarding consent + age gate (GDPR / store) | **First-run Terms + Privacy acceptance and a 16+ age gate.** The final onboarding step (goal) now has a required checkbox "I'm 16 or older and I agree to the Terms and Privacy Policy." with tappable Terms & Privacy links (reuses `constants/legal.ts` URLs + `legal.terms`/`legal.privacy` labels); "Start my journey" stays disabled until a goal is chosen AND the box is ticked. On finish, `setLegalAccepted()` records an ISO timestamp in `clarmind_legal_accepted` as proof of consent. New `onboarding.consentLabel` in all 7 locales. `OnboardingScreen.tsx` + `storage.ts`. Typecheck clean, 364 tests pass. **Live-verified on web:** gate renders; Start disabled with a goal but no tick; ticking enables it; finishing stores `clarmind_legal_accepted` (2026-12-02T19:47Z). This closes the audit's "no first-run consent / age gate" GDPR gap. |

---

**Last updated:** 2026-12-02 (Done: P0 #1-#8+#10; P1 #11-#16, #18, #19, #21, #28; #30 CI; paywall annual/monthly+trial+legal (the paywall sub-item of #9); **#17 leaderboard consent (GDPR opt-in + nickname, live-verified 2026-12-02)**; **onboarding Terms/Privacy acceptance + 16+ age gate (live-verified 2026-12-02)**; **#17 complete — Clara chat excluded from cloud sync (2026-12-02)**; 368 tests. Built Stillnova 1.7.2 vc9 (pre-consent/pre-gate; rebuild before submitting). REMAINING #9 (George): in-app account deletion + Sign in with Apple. Open non-#9 items left as product decisions / larger efforts: #20 accessibility pass, #22 quota covers all AI calls, #24 guide-read XP without scroll, #25 streak = session-day (product decision), #26 per-language daily cache, #27 web linking/module-scope Dimensions, #29 crash reporting (needs Sentry DSN), #31/#32 onboarding+notif UX, #33 remote rank, #34 expo-av->expo-audio (post-launch), #35 dead code, #36 minor correctness. George also owns: create store products + RevenueCat offering; wrangler deploy the hardened AI proxy AND leaderboard-worker.)
