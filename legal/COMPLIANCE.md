# Stillnova — Data Protection & Compliance Summary

**Purpose.** A plain-language overview of how the Stillnova mobile/web app handles personal data, for a reviewer or legal adviser. It reflects the shipped code as of **2 December 2026**. It is a factual summary written by the developer, not legal advice.

- **Product:** Stillnova — a mindfulness, breathing and astrology app (Android, iOS, Web).
- **Controller:** _[confirm legal controller — the individual developer, or a company if one is formed]_.
- **Contact for data requests:** `stillnova.support@gmail.com` _(must be a monitored inbox — see Open items)_.
- **Architecture:** **Local-first.** By default all personal data lives on the device (AsyncStorage, `clarmind_*` keys). Only the specific flows in §2 leave the device. An **account is optional**; without one, nothing is uploaded except the items that individual features need.
- **Public policies:** Privacy Policy and Terms are hosted and linked in-app (Profile → Legal, at the paywall, and accepted at onboarding):
  - https://pechi23.github.io/clarmind/privacy.html
  - https://pechi23.github.io/clarmind/terms.html

---

## 1. Personal data the app handles

| Category | Examples | Where it lives by default |
|---|---|---|
| Identity / profile | First name or nickname, zodiac sign, wellness goal | Device only |
| Birth details (optional) | Birth date, time, city/country (for numerology / natal chart) | Device only (city is geocoded — see §2.4) |
| Activity | Meditation/breathing sessions, mood check-ins, evening-reflection journal, streaks, XP, achievements | Device only |
| Clara chat | Conversation transcripts with the "Clara" AI companion | **Device only — never synced** (see §2.3) |
| Preferences | Language, reminder time, cues | Device only |
| Device identifier | A random, app-generated id for the leaderboard | Device; sent to the leaderboard only with consent (§2.2) |

No special-category data is deliberately collected. Mood/journal/chat entries are free text and could contain sensitive content, which is why chat is kept on-device and the leaderboard is opt-in.

---

## 2. Data sent off the device (processors / sub-processors)

| # | Feature | Processor | Data sent | Purpose | Lawful basis |
|---|---|---|---|---|---|
| 2.1 | AI content, Clara chat, guided meditation, mood scan, horoscope, numerology reading | **Google Gemini**, reached via a **Cloudflare Worker proxy** (holds the API key; does not persist requests) | The text needed for that feature — may include first name, sign, goal, date, aggregate counts, or the text the user types/speaks | Generate the requested content | Performance of the service the user requested (and their action of using the feature) |
| 2.2 | Leaderboard | **Cloudflare Worker + D1** | Chosen display name (or nickname), sign, stats (XP/streak/minutes), random device id | Show a community ranking | **Consent** — opt-in prompt before first submit; no upload otherwise |
| 2.3 | Optional account & backup | **Supabase** (auth + `user_data` row, row-level security) | Backup of app data (profile, birth details, sessions, moods, streaks, stats). **Excludes Clara chat.** | Sign-in + cross-device backup/restore | Performance of the service (user creates the account) |
| 2.4 | Birth-chart geocoding | **Photon** (`photon.komoot.io`, OpenStreetMap data) | The birth **city** string | Convert city → coordinates for the chart | Performance of the requested feature |
| 2.5 | Purchases | **Apple App Store / Google Play** + **RevenueCat** | Purchase/subscription status (not card details) | Unlock premium features | Performance of a contract (the purchase) |
| 2.6 | Voice input | Device / browser speech-to-text | Audio is **not** recorded or stored; only resulting text is used as in 2.1 | Let the user dictate to Clara / mood scan | As 2.1 |
| 2.7 | Product analytics | **PostHog** (EU host) | Anonymous event + random device id; **no message/journal text** | Understand feature usage | **Currently inactive** (no key configured). If enabled: anonymous, with in-app opt-out |

No third-party advertising. No cross-app/website tracking. No sale of data.

---

## 3. Data-subject rights (how each is met)

- **Access / portability:** in-app **Backup & restore** exports all data as JSON.
- **Erasure (local):** Profile → Settings → **Reset** wipes all on-device data.
- **Erasure (account):** in-app **Delete account** removes the Supabase account and its backup (`delete_user` function). _Requires `supabase/delete_user.sql` deployed — see Open items._
- **Erasure (leaderboard):** in-app **Leave leaderboard** stops further submission and requests row removal; also by email. _Full row deletion needs the worker `DELETE /score` route — see Open items._
- **Withdraw consent:** leaderboard opt-out any time; analytics opt-out in Settings.
- **Rectification / objection / minimize:** editable profile; the app can be used offline to avoid AI calls, and the leaderboard avoided entirely.

Because the app is local-first, most rights are exercised directly on the device without contacting anyone.

---

## 4. Consent & age

- **Onboarding:** the user must tick **"I'm 16 or older and I agree to the Terms and Privacy Policy"** (with links) before finishing onboarding; acceptance is timestamped (`clarmind_legal_accepted`) as proof of consent. 16+ is used to stay above the GDPR consent-age range without per-country handling.
- **Leaderboard:** explicit opt-in prompt with a nickname option before any identifiable data is published; a decline path and a later "Leave" control.
- **Analytics:** opt-out model, EU host, anonymous only; currently inactive.
- **Children:** not directed to under-16s; no knowing collection from children.

---

## 5. Security, retention, residency

- **In transit:** all off-device calls are HTTPS. The Gemini API key is held server-side in the Cloudflare proxy (not shipped in the app); the proxy enforces an app key, origin CORS and a per-device rate cap when configured.
- **Account data:** protected by Supabase row-level security so only the owner can read their row.
- **Retention:** local data persists until the user deletes it; leaderboard rows until removal; AI/processor retention per each provider's own policy.
- **Data residency / transfers:** analytics uses PostHog's **EU** host. **To confirm:** the region of the Supabase project and the applicable transfer mechanism for Google (Gemini) and Cloudflare (standard contractual clauses / provider DPAs).

---

## 6. App-store compliance

- **Account deletion** is available in-app (Apple Guideline 5.1.1(v) and Google's account-deletion policy).
- **Data Safety / privacy nutrition labels** must mirror §2 (accounts, AI, leaderboard, analytics-if-enabled, geocoding, purchases) — the stale "no backend / no analytics" copy has been corrected in `STORE_LISTING.md`.

---

## 7. Open items before public (EU) launch

1. **Confirm the data controller identity** and put it (and a reachable address) in the policies.
2. **Monitor `stillnova.support@gmail.com`** so access/erasure requests are actually received; reconcile it as the single support contact everywhere.
3. **Deploy** `supabase/delete_user.sql` and the leaderboard-worker **`DELETE /score`** route so account and leaderboard erasure fully execute.
4. **Confirm data residency** (Supabase region) and have provider **DPAs / transfer terms** on file for Google, Cloudflare, Supabase, RevenueCat, PostHog.
5. **Rebuild the production app** — the current store build predates the leaderboard consent, onboarding age gate and chat-sync changes.
6. **Independent legal review** of the Terms + Privacy Policy and this summary before launch (GDPR + purchase/refund terms).

---

_Reference: in-app privacy policy and terms (linked above), repository `AUDIT.md` (full launch audit), `legal/STORE_LISTING.md` (store Data Safety copy). Last updated 2 December 2026._
