# XL Scraper Suite

![Manifest V3](https://img.shields.io/badge/Manifest-V3-0284c7?style=flat-square)
![Dependencies](https://img.shields.io/badge/Dependencies-Zero-22c55e?style=flat-square)
![Platform](https://img.shields.io/badge/Platform-Desktop%20%26%20Mobile%20Chromium-38bdf8?style=flat-square)
![Version](https://img.shields.io/badge/Version-3.1.0-60a5fa?style=flat-square)
![Tools](https://img.shields.io/badge/Suite-Metrics%20Scraper%20%2B%20Repost%20Checker-818cf8?style=flat-square)

**XL Scraper Suite** is a fast, lightweight, zero-dependency Chrome/Chromium extension that unifies two production tools inside a single, clean, mobile-and-desktop-ready dashboard:

1. **Metrics Scraper (X + LinkedIn):** Batch-scrape engagement metrics (`Name`, `Handle`, `Likes`, `Comments`, `Reposts`, `Views`, `URL`) from mixed **X (Twitter)** and **LinkedIn** post links simultaneously—with automatic platform splitting, independent pill-style column pickers, a live space-delimited text printer, self-healing repoll, and one-click dual file exports.
2. **X Repost Checker:** Cross-check whether partner X accounts reposted your target posts—with tap-to-paste chip inputs (supporting handles, URLs, and Google Sheets columns), live color-coded partner status chips, early-exit timeline scanning, configurable **Thread/Author Fallback** detection (default 18 hours), **Detailed (`#pos`)** vs. **Clean (Missing Only)** reports, crash-proof persistence, and one-tap **Repoll Missing**.

Built in pure vanilla HTML, CSS, and JavaScript (~122 KB uncompressed across 9 files, zero frameworks, zero bundlers, zero build steps), it works smoothly on **Desktop PCs** (Chrome, Edge, Brave, Vivaldi, Opera) and **Android extension-capable Chromium browsers** (like Titanium Browser)—even on weak mobile data or patchy coverage thanks to per-tab **Block Media** and **Slow Network Mode**.

> **Note:** This project was **vibe-coded** from scratch by me (HTN) and **Gemini**—iterating through real-world mobile and desktop testing, LinkedIn/X DOM quirks, weak-signal timeouts, a complete v2.0 UI/UX overhaul, and a unified v3.1 suite merge until it became a clean, fast, reliable tool that just works.

## Screenshots

### Desktop View

#### Metrics Scraper (1. Queue · 2. Export · 3. Results)
| 1. Queue | 2. Export | 3. Results |
| :---: | :---: | :---: |
| ![PC Metrics - Queue](xl-scraper-suite-v3.1/assets/pcm1.png) | ![PC Metrics - Export](xl-scraper-suite-v3.1/assets/pcm2.png) | ![PC Metrics - Results](xl-scraper-suite-v3.1/assets/pcm3.png) |

#### Repost Checker (1. Setup · 2. Report · 3. Activity Log)
| 1. Setup | 2. Report | 3. Activity Log |
| :---: | :---: | :---: |
| ![PC Repost Checker - Setup](xl-scraper-suite-v3.1/assets/pcr1.png) | ![PC Repost Checker - Report](xl-scraper-suite-v3.1/assets/pcr2.png) | ![PC Repost Checker - Activity Log](xl-scraper-suite-v3.1/assets/pcr3.png) |

---

### Mobile View (Titanium Browser)

#### Metrics Scraper (1. Queue · 2. Export · 3. Results)
<p align="left">
  <img src="xl-scraper-suite-v3.1/assets/mm1.jpg" alt="Mobile Metrics - Queue" width="240" />
  <img src="xl-scraper-suite-v3.1/assets/mm2.jpg" alt="Mobile Metrics - Export" width="240" />
  <img src="xl-scraper-suite-v3.1/assets/mm3.jpg" alt="Mobile Metrics - Results" width="240" />
</p>

#### Repost Checker (1. Setup · 2. Report · 3. Activity Log)
<p align="left">
  <img src="xl-scraper-suite-v3.1/assets/mr1.jpg" alt="Mobile Repost Checker - Setup" width="240" />
  <img src="xl-scraper-suite-v3.1/assets/mr2.jpg" alt="Mobile Repost Checker - Report" width="240" />
  <img src="xl-scraper-suite-v3.1/assets/mr3.jpg" alt="Mobile Repost Checker - Activity Log" width="240" />
</p>

---

## Table of Contents

- [What's New in v3.1](#whats-new-in-v31)
- [How It Works (Two Levels)](#how-it-works-two-levels)
  - [Level 1: For Beginners (Just Want Work Done)](#level-1-for-beginners-just-want-work-done)
  - [Level 2: For Experts & Developers (Under the Hood)](#level-2-for-experts--developers-under-the-hood)
- [Installation](#installation)
  - [Desktop PC (Chrome, Edge, Brave, Vivaldi, Opera)](#desktop-pc-chrome-edge-brave-vivaldi-opera)
  - [Android (Titanium Browser / Extension-Supported Chromium)](#android-titanium-browser--extension-supported-chromium)
  - [Updating from an Older Version](#updating-from-an-older-version)
- [Features in Detail](#features-in-detail)
  - [A. Shared Suite UI & Controls](#a-shared-suite-ui--controls)
  - [B. Workspace 1 — Metrics Scraper (X + LinkedIn)](#b-workspace-1--metrics-scraper-x--linkedin)
  - [C. Workspace 2 — X Repost Checker](#c-workspace-2--x-repost-checker)
- [Mix-and-Match Workflow Scenarios](#mix-and-match-workflow-scenarios)
- [How to Use XL Scraper Suite Effectively (Best Practices & Tuning)](#how-to-use-xl-scraper-suite-effectively-best-practices--tuning)
- [Privacy, Permissions & Disclaimer](#privacy-permissions--disclaimer)
- [Project Structure](#project-structure)

---

## What's New in v3.1

- **Unified 2-in-1 Suite:** Switch instantly between **Metrics Scraper** and **Repost Checker** from the glassmorphic sticky top bar without losing your inputs, settings, or results in either workspace.
- **3-Step Tabbed UI Overhaul:** Replaces long vertically stacked cards with clean segmented workspace tabs (`1. Queue` · `2. Export` · `3. Results` for Metrics Scraper; `1. Setup` · `2. Report` · `3. Activity Log` for Repost Checker), crisp inline SVG icons, pill-style column toggles, iOS-style switches, and zero jarring browser `alert()`/`confirm()` dialogs.
- **Per-Tab Block Media on Both Tools:** Repost Checker now hooks directly into `background.js`'s scoped `declarativeNetRequest` session rules (enabled **ON** by default for Repost Checker) to block `image`, `media`, and `font` requests during 60-tweet timeline scrolls—cutting RAM and mobile data usage by 70–90% without affecting your normal browsing tabs.
- **Slow Network Mode (Both Tools):** Dedicated toggle in both settings drawers for weak mobile signal or slow Wi-Fi—automatically extending tab-load timeouts, DOM hydration waits, and scroll patience so slow pages finish cleanly instead of timing out prematurely.
- **Adaptive Scroll Pacing (Repost Checker):** Replaced the hardcoded `1500ms` startup sleep and blind `1100ms` scroll waits with a `200ms` adaptive DOM loop that advances the instant new tweets mount—fast on good Wi-Fi, patient on slow data.
- **Crash-Proof Repost Persistence:** Saves target posts, partner profiles, per-profile results, and chip statuses to `chrome.storage.local` after every single profile, automatically restoring your entire session if Android suspends or closes the dashboard tab.
- **Lean IPC (Metrics Scraper):** `background.js` broadcasts only the single newly scraped row (`{ lastResult, rowIdx }`) on each progress tick instead of re-serializing the entire `results` array repeatedly.

---

## How It Works (Two Levels)

### Level 1: For Beginners (Just Want Work Done)

Think of **XL Scraper Suite** as two fast assistants sitting inside one browser tab. You don't need API keys, paid subscriptions, or external servers—everything runs locally using your already-logged-in browser session.

#### How Metrics Scraper Works
1. **Hand it your links (`1. Queue`):** Tap inside the dashed chip box to automatically paste all X and LinkedIn post links from your clipboard. It cleans tracking junk and removes duplicates automatically.
2. **Let it scrape:** Click **Start Scraping**. It quietly opens a few background tabs at a time, reads the public metrics (`Name`, `Handle`, `Likes`, `Comments`, `Reposts`, `Views`), and immediately closes each tab.
3. **Pick columns & export (`2. Export`):** Everything is automatically split into **X (Twitter)** and **LinkedIn**. Tap the column pills you want for each platform, click **Copy** for clean space-delimited text, or click **Download Both** to save two dated CSV or TXT files in one click.
4. **Search or verify (`3. Results`):** Filter by platform or missing/error rows, search any name/handle/URL, or click **Open ↗** to inspect a post directly.

#### How X Repost Checker Works
1. **Paste posts & partners (`1. Setup`):** Tap the left chip box to paste your target X post links, and tap the right chip box to paste your partner list (handles, `@handles`, full profile URLs, or even copied columns from Google Sheets).
2. **Let it verify:** Click **Start Repost Check**. It visits each partner's `/reposts` tab, scrolls through their recent reposts (stopping early the moment all target posts are found), and colors each partner chip:
   - **Blue:** Currently scanning
   - **Green:** All target posts reposted
   - **Amber:** Covered via **Thread/Author Fallback** (partner reposted another tweet from the same author within the last 18 hours)
   - **Red (Solid):** Missing one or more reposts
   - **Red (Dashed):** Timed out / rate-limited (ready for one-tap **Repoll Missing**)
3. **Copy or download your report (`2. Report`):** Switch between **Detailed (`#pos`)** for internal auditing or **Clean (Missing Only)** to send straight to partners, then click **Copy** or **Download TXT**.

---

### Level 2: For Experts & Developers (Under the Hood)

XL Scraper Suite is a **Manifest V3** extension engineered with zero external dependencies and zero build tooling, prioritizing resilience across both desktop Chromium and throttled mobile Chromium environments.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│  dashboard.html / dashboard.css / dashboard.js  (Unified 2-Mode SPA)         │
│  • Mode A (Metrics Scraper): URL normalization, deduplication, interleaving, │
│    pill column pickers, RFC-safe CSV & aligned space-delimited exporters     │
│  • Mode B (Repost Checker): Post/profile parsers, live chip status engine,   │
│    Detailed & Clean report builders, crash-proof storage.local sync          │
└──────────────────┬───────────────────────────────────────┬───────────────────┘
                   │ Metrics: runtime.sendMessage          │ Repost Checker:
                   │ (start/repoll/pause/stop/resetAll)    │ • runtime.sendMessage(blockTabMedia/unblockTabMedia)
                   ▼                                       │ • chrome.tabs.create + scripting.executeScript
┌──────────────────────────────────────────────────┐       ▼
│  background.js  (MV3 Service Worker)             │   ┌─────────────────────────────────────────────────┐
│  • Concurrent Worker Pool (N=1..15, repoll ≤ 2)  │   │  In-Tab Repost Scanner (x.com/<handle>/reposts) │
│  • Opens inactive tabs (active: false)           │   │  • Waits for article[data-testid="tweet"]       │
│  • Scoped DNR rules per tabId (image/media/font) │   │    (25s normal / 40s Slow Network Mode)         │
│  • Interruptible 300ms polls (20s / 35s slowNet) │   │  • Adaptive 200ms scroll loop (2.2s / 4.2s cap) │
│  • Lean IPC: sends { lastResult, rowIdx } only   │   │  • Early-exit once all target IDs are matched   │
│  • Guaranteed tab + DNR cleanup in try/finally   │   │  • Configurable (18h) same-author thread match  │
└──────────────────┬───────────────────────────────┘   └─────────────────────────────────────────────────┘
                   │ chrome.tabs.sendMessage ({ type: 'EXTRACT_METRICS' })
                   ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  content.js  (Injected on x.com, twitter.com, t.co, linkedin.com, lnkd.in)   │
│  • Instant synchronous response ({ pending: true, reason } if DOM not ready) │
│    — prevents MessagePort disconnects across SPA redirects & mobile tabs     │
│  • X Extractor: [data-testid="User-Name"] + [role="group"] aria-label regex  │
│    with individual data-testid fallbacks (like/unlike/reply/retweet)         │
│  • LinkedIn Extractor: JSON-LD author.name → scans ALL <a> tags matching     │
│    /in/<handle> or /company/<handle> → actor DOM selectors → meta tags,      │
│    filtering noise ("Post", "Feed", "LinkedIn", timestamps, counts, degrees) │
└──────────────────────────────────────────────────────────────────────────────┘
```

#### Key Engineering Decisions
- **Worker Pool vs. Fixed Batches (Metrics Scraper):** Instead of `Promise.all` on fixed chunks (where one slow or timing-out tab stalls the entire batch), `background.js` runs `N` independent async workers pulling from a shared index counter. As soon as one tab finishes and closes, that worker sleeps a randomized jitter (`minDelay`–`maxDelay`) and grabs the next URL.
- **Stateless Polling vs. Long-Lived `MutationObserver`:** Holding a `sendResponse` channel open while waiting for a `MutationObserver` frequently drops the message port across redirect chains (`twitter.com` → `x.com`, `t.co`, `lnkd.in`) and on Android Chromium. Returning `{ pending: true, reason }` immediately on `300ms` interruptible polls eliminates dropped ports and produces self-diagnosing timeout reasons.
- **Scoped Per-Tab Media Blocking (`declarativeNetRequest`):** Both tools call `addMediaBlockRule(tabId)` in `background.js`, registering a temporary session rule scoped strictly to `tabIds: [tabId]` for `['image', 'media', 'font']`. **`stylesheet` is intentionally NOT blocked** so X's virtualized infinite scroll height calculations never break. Every rule is torn down inside `try/finally` so normal browsing tabs are never affected.
- **Adaptive Scroll Pacing (Repost Checker):** Instead of blindly sleeping `1100ms` after every `window.scrollBy(0, 900)`, the scanner polls every `200ms` for newly mounted `article[data-testid="tweet"]` nodes and advances immediately when new tweets appear—while patiently waiting up to `2200ms` (`4200ms` in **Slow Network Mode**) before counting a stagnant tick (`4` ticks normal, `5` ticks slow network).
- **Multi-Layer LinkedIn Author Extraction:** Because LinkedIn's first profile `<a>` link in a post is often the avatar image (which has no innerText), `content.js` extracts the `/in/<handle>` or `/company/<handle>` slug first, checks `application/ld+json` `author.name`, then scans **every** `<a>` tag pointing to `/${handle}` across `span[aria-hidden="true"]`, `innerText`, `aria-label`, and `img[alt]`, stripping connection degrees (`1st`, `2nd`, `3rd+`), follower counts, timestamps (`2d`, `5h`), and `"Profile photo of ..."` prefixes.
- **Lean IPC & Crash-Proof Persistence:** Metrics Scraper broadcasts only `{ lastResult, rowIdx }` per completion to avoid serializing large arrays over `runtime.sendMessage`. Repost Checker persists `rcLastPosts`, `rcLastProfiles`, `rcLastResults`, and `rcStatuses` to `chrome.storage.local` after every profile so mobile tab suspension never loses progress.
- **Mobile-Safe Full-Tab Architecture:** `manifest.json` omits `default_popup` and listens to `chrome.action.onClicked` to open or focus `dashboard.html` in a full browser tab, avoiding Android popup overlays that auto-dismiss on touch.
- **RFC-Safe CSV & Aligned Space-Delimited Output:** CSV cells containing commas (e.g., `1,520` likes), quotes, or newlines are automatically quoted and escaped. Space-delimited exports optionally convert internal whitespace to `_` so `awk`, `cut`, Python `.split()`, and spreadsheet text-to-columns parsers never misalign on multi-word names.

---

## Installation

### Desktop PC (Chrome, Edge, Brave, Vivaldi, Opera)

1. **Download the extension:** Click **Code → Download ZIP** (or download the latest ZIP from **Releases**) and extract it to a permanent folder on your computer.
2. **Open Extensions:** Go to `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
3. **Enable Developer Mode:** Toggle **Developer mode** ON in the top-right corner.
4. **Load Unpacked:** Click **Load unpacked** and select the extracted folder containing `manifest.json`.
5. **Pin & Launch:** Pin **XL Scraper Suite** to your toolbar and click its icon to open the full-tab Dashboard.

### Android (Titanium Browser / Extension-Supported Chromium)

1. Download and extract the extension ZIP into a permanent folder on your device storage (e.g., `Download/xl-scraper-v3.1`).
2. Open `chrome://extensions` in **Titanium Browser** (or any Chromium browser supporting unpacked MV3 extensions).
3. Enable **Developer mode** and tap **Load unpacked**.
4. Select the extracted folder containing `manifest.json` and the `icons/` directory.
5. Tap **XL Scraper Suite** from your browser's extensions menu—it opens directly in a full browser tab.

### Updating from an Older Version

1. Download and extract the new version into a folder (or overwrite the files in your existing extension folder).
2. Open `chrome://extensions`.
   - If you overwrote the same folder: click the **Reload (↻)** icon on the extension card.
   - If you extracted to a new folder: remove the old unpacked extension(s) (including any standalone X Repost Checker), then click **Load unpacked** and select the new folder.

---

## Features in Detail

### A. Shared Suite UI & Controls

- **Glassmorphic Sticky Top Bar & Mode Switcher:** Pin-clean top bar with a two-button switcher (**`Metrics Scraper`** | **`Repost Checker`**). Your active mode is remembered across sessions, and switching modes never clears the other tool's data.
- **Dynamic 3px Status Frame (Zero-Clutter Feedback):** The outer viewport border and top-bar accent line automatically reflect the live state of the active tool:
  - **Black:** Idle / Ready / Cleared
  - **Yellow:** Actively Running or Paused
  - **Green:** Finished cleanly with zero missing or failed items
  - **Red:** Finished with one or more missing/error items (time to click **Repoll Missing**)
- **Context-Aware Settings Drawer:** Tapping the compact summary pill in the top-right (`3 tabs · 1–2s` in Scraper, or `3s · 60 tweets` in Repost Checker) slides open that specific tool's settings drawer without cluttering the workspace.
- **Two-Tap Safe Reset (`Reset` → `Tap again?`):** Replaces jarring browser confirmation popups. First tap arms the button in red for 3 seconds; second tap clears **only the active tool's** inputs and results while keeping your saved column pills and engine settings intact.
- **Floating Toast Notifications:** Subtle bottom pill alerts confirm clipboard pastes, link cleaning counts, copies, downloads, and scan completions without blocking your screen.

---

### B. Workspace 1 — Metrics Scraper (X + LinkedIn)

#### 1. Engine Settings Drawer
- **Concurrent Tabs (`1`–`15`, default `3`):** Parallel background tabs in the worker pool.
- **Min / Max Delay (default `1`–`2`s):** Randomized jitter per worker between consecutive tabs.
- **Block Media (default `OFF`):** Scoped per-tab blocker for `image`, `media`, and `font` resources. Safe for LinkedIn `img[alt]` extraction because the DOM element remains intact.
- **Slow Network Mode (default `OFF`):** Raises per-tab timeout from `20s` to `35s` (and Repoll timeout from `25s` to `40s`) so slow connections finish loading instead of timing out early.

#### 2. Persistent Live Progress & Automatic Repoll Banners
- **Live Banner:** Appears across all 3 tabs whenever scraping is running or paused, with a pulsing indicator, live `completed / total` counter, smooth progress bar, and **Pause / Resume** + **Stop** controls.
- **Repoll Missing Banner:** Automatically appears whenever scraping finishes with missing or failed rows (timeouts, `Unknown` Name/Handle, or all-zero X metrics). Clicking **Repoll Missing (N)** retries **only those rows** at a gentler concurrency (max `2` tabs) and extended timeout (`25s`, or `40s` in Slow Network Mode), updating them in place without touching good rows.

#### 3. Tab 1 — `1. Queue`
- **Chips View (Default):** Every valid link renders as a clean pill tagged `X` or `LI` with an individual `×` remove button. **Tapping anywhere inside the chip box reads your clipboard, cleans and deduplicates URLs, and appends them automatically.**
- **Manual View:** One-tap segmented switch to a monospace textarea for bulk editing or pasting when clipboard permissions are restricted.
- **Clean:** Strips tracking parameters (`utm_*`, `ref_src`, `s`, `t`), normalizes `twitter.com` / `mobile.x.com` → `x.com` and `m.linkedin.com` → `www.linkedin.com`, drops invalid lines, and removes duplicates.
- **Interleave:** Reorders a mixed queue to alternate platforms (`X → LI → X → LI`) to reduce platform rate-limiting.
- **Live Stats Strip:** Compact 4-card overview showing `Queue`, `X Scraped`, `LinkedIn`, and `Missing / Err`.

#### 4. Tab 2 — `2. Export` (Dual Export Studio)
Results split automatically into side-by-side **X (Twitter)** and **LinkedIn** cards (stacked cleanly on mobile):
- **Clickable Column Pills:** Independently toggle `Platform`, `Name`, `Handle`, `Likes`, `Comments`, `Reposts`, `Views`, and `URL` for X and LinkedIn. Preferences persist automatically.
- **Space-Delimited Print Box:** Live monospace preview delimited by a single space (` `), with iOS-style switches for:
  - **Header:** Toggle the column-name header row on/off.
  - **Spaces → `"_"`:** Converts spaces inside values (e.g., `John Doe` → `John_Doe`) so every row has an exact, parser-safe column count.
- **One-Click Copy & Dual File Download:** Copy either platform's text, download individual `CSV` or `TXT` files, or pick a format (`CSV (.csv)` or `Space-Delimited (.txt)`) and click **Download Both** to save two dated files at once:
  - `xl_scraper_X_YYYY-MM-DD.csv` (or `.txt`)
  - `xl_scraper_LinkedIn_YYYY-MM-DD.csv` (or `.txt`)

#### 5. Tab 3 — `3. Results`
- **Instant Search:** Filters across `Name`, `Handle`, `URL`, and error reasons as you type.
- **Platform & Status Filter:** Switch between **All Platforms**, **X Only**, **LinkedIn Only**, or **Missing / Errors Only** (highlighted in yellow/red), with direct **Open ↗** links on every row.

---

### C. Workspace 2 — X Repost Checker

#### 1. Engine Settings Drawer
- **Delay Between Profiles (`1`–`30`s, default `3`s):** Base pause between partner profiles (plus `0`–`1.5s` random jitter) to stay under X rate limits.
- **Max Tweets / Profile (`15`–`200`, default `60`):** Maximum reposts scanned per partner before moving on (early-exits sooner if all target post IDs are found).
- **Thread Fallback Window (`1`–`72` hrs, default `18`h):** If a partner reposted a different tweet in the same author's thread (e.g., tweet #1 instead of tweet #2), it is flagged as a **Thread/Author Fallback** if posted within this time window.
- **Block Media (default `ON`):** Blocks `image`, `media`, and `font` per scanned profile tab via `declarativeNetRequest`, cutting RAM and data usage by 70–90% during timeline scrolling.
- **Slow Network Mode (default `OFF`):** Extends tab-load wait (`15s` → `25s`), initial tweet-mount wait (`25s` → `40s`), per-scroll patience (`2.2s` → `4.2s`), and stagnant-scroll tolerance (`4` → `5` ticks).

#### 2. Tab 1 — `1. Setup`
- **Dual Tap-to-Paste Chip Boxes (`Chips` vs. `Manual`):**
  - **Target Post Links:** Tap to paste X/Twitter status URLs (`https://x.com/user/status/...`). Automatically deduplicated by post ID.
  - **Partner Profiles:** Tap to paste plain handles (`cctv_videos`), `@handles`, full profile URLs (`https://x.com/Oops_67`), or **directly copied Google Sheets columns** (tab/comma/space-separated rows—automatically extracts the handle and skips header words like `account`, `url`, `profile`, `handle`).
- **Live Color-Coded Partner Chips:** Watch progress directly on each partner chip:
  - **Blue Glow:** Scanning now
  - **Green:** All target posts reposted
  - **Amber:** All covered via Thread/Author Fallback
  - **Red (Solid):** Missing one or more target posts
  - **Red (Dashed):** Timed out or rate-limited
- **4-Card Live Stats Strip:** Tracks `Profiles`, `All Reposted`, `Fallback`, and `Missing / Err`, plus a quick **Copy Report** button right beside **Start Repost Check**.

#### 3. Tab 2 — `2. Report`
Toggle seamlessly between two report formats at any time:
- **Detailed (`#pos`):** Shows total tweets scanned per partner, exact feed position (`#3`, `#14`, etc.) for every matched post, fallback tweet URL + age in hours, missing URLs, and debug info for timed-out profiles.
- **Clean (Missing Only):** Partner-ready summary listing clean checkmarks for completed partners, only the missing post URLs for incomplete partners, concise thread-fallback notes, and a bottom list of any timed-out profiles to repoll.
- **One-Click Copy & Download TXT:** Copy to clipboard or export as `x_repost_report_YYYY-MM-DD.txt`.

#### 4. Tab 3 — `3. Activity Log`
- Timestamped live console logging every profile visited, tweet count scanned, exact/fallback/missing breakdown, rate-limit or timeout warnings, and repoll runs—with a **Clear Log** button.

#### 5. Crash-Proof Restore & Repoll Missing
- Every completed profile is written immediately to `chrome.storage.local`. If Titanium Browser suspends the tab mid-batch or you close the browser, reopening **XL Suite** restores your chips, statuses, and report.
- If any profiles timed out or missed posts, the yellow **Repoll Missing (N)** banner appears automatically—re-scanning only those partners while preserving already-verified results.

---

## Mix-and-Match Workflow Scenarios

### Scenario A: Daily Campaign Reporting (Excel / Google Sheets)
- **Goal:** Scrape 40 mixed X and LinkedIn post links and get two clean spreadsheets.
- **Mix:** `Metrics Scraper` → `1. Queue` (Tap Chip Box to paste) → **Interleave** → **Start Scraping** → **Repoll Missing** (if yellow banner appears) → `2. Export` → Select `CSV (.csv)` → **Download Both**.
- **Result:** Two RFC-escaped CSV files (`xl_scraper_X_...csv` and `xl_scraper_LinkedIn_...csv`) ready to drop straight into Excel or Google Sheets.

### Scenario B: Partner Repost Audit Straight from Google Sheets
- **Goal:** Verify 25 partner accounts against 4 campaign tweets and DM anyone who missed a post.
- **Mix:** Switch top bar to `Repost Checker` → Copy post links and tap **Target Post Links** chip box → Copy the Account/URL column from Google Sheets and tap **Partner Profiles** chip box → **Start Repost Check** → If any chips show dashed red, click **Repoll Missing** → Go to `2. Report` → Toggle **Clean (Missing Only)** → Click **Copy**.
- **Result:** Clean, partner-ready summary with exact missing links and automatic detection if a partner reposted tweet #1 of a thread instead of tweet #2.

### Scenario C: Weak Mobile Data / Traveling on Patchy 4G (Android)
- **Goal:** Run either Metrics Scraper or Repost Checker on Titanium Browser with slow or unstable mobile coverage without losing progress or burning data.
- **Mix:**
  - *In Metrics Scraper:* Open Settings → Set **Tabs** to `2`, **Delay** to `2–4s`, toggle **Block Media ON** and **Slow Network Mode ON** → **Interleave** → **Start Scraping**.
  - *In Repost Checker:* Open Settings → Keep **Block Media ON**, toggle **Slow Network Mode ON**, set **Delay** to `4s` → **Start Repost Check**.
- **Result:** 70–90% less mobile data used, patient `35s–40s` timeouts and `4.2s` adaptive scroll waits prevent premature failures, and crash-proof local storage protects your results if Android suspends the tab.

### Scenario D: Quick Data Drop for Scripts, CLI, or Chat
- **Goal:** Grab only `Handle` and `Likes` for LinkedIn posts and paste them into a terminal, Python script, or chat.
- **Mix:** `Metrics Scraper` → `2. Export` → In the **LinkedIn** card, tap column pills so only `Handle` and `Likes` are active → Toggle **Header** OFF (optional) → Keep **Spaces → `"_"`** ON → Click **Copy**.
- **Result:** Clean, aligned pairs like `itsmarcosruiz 989` ready to paste anywhere.

### Scenario E: End-to-End Campaign Workflow (Verify Reposts → Scrape Metrics)
- **Goal:** Confirm partners reposted your campaign posts, then pull final engagement metrics for the report—all inside one tab.
- **Mix:** Start in **Repost Checker** to verify partner reposts and export `x_repost_report_YYYY-MM-DD.txt` → Switch top bar to **Metrics Scraper** (your Repost Checker report stays saved) → Paste your X + LinkedIn links → Scrape and click **Download Both**.

### Scenario F: Multi-Client Fresh Batches
- **Goal:** Process Client A, export, then immediately process Client B with the exact same column pills and speed settings.
- **Mix:** Export Client A's files → Double-tap **Reset** (`Reset` → `Tap again?`) in the top bar (wipes only the active tool's queue/results while **preserving your saved column pills and engine settings**) → Tap the Chip Box to paste Client B's links → Start.

---

## How to Use XL Scraper Suite Effectively (Best Practices & Tuning)

1. **Stay Logged In:** Always stay signed into **X** and **LinkedIn** in the same browser profile before starting. Logged-out tabs frequently hit login walls and time out.
2. **Always Interleave Mixed Lists:** In Metrics Scraper, tap **Interleave** before starting mixed X + LinkedIn queues to spread requests across both platforms.
3. **Use Repoll Instead of Restarting:** If 2 out of 30 posts or profiles fail due to a network blip, never restart the whole batch—click the yellow **Repoll Missing** banner.
4. **Recommended Tuning Matrix:**

| Environment | Metrics Scraper Settings | Repost Checker Settings |
| :--- | :--- | :--- |
| **Desktop PC (Fast Wi-Fi)** | `3–5` tabs · `1–2s` delay · Block Media `ON/OFF` · Slow Net `OFF` | `3s` delay · `60` max tweets · Block Media `ON` · Slow Net `OFF` |
| **Mobile / Android (Normal 4G/5G)** | `2–3` tabs · `1–3s` delay · Block Media `OFF` (or `ON` to save data) · Slow Net `OFF` | `3–4s` delay · `60` max tweets · Block Media `ON` · Slow Net `OFF` |
| **Weak Signal / Patchy Data** | `2` tabs · `2–4s` delay · Block Media `ON` · **Slow Net `ON`** | `4–5s` delay · `60` max tweets · Block Media `ON` · **Slow Net `ON`** |

5. **Respect Platform Rate Limits:** Avoid running hundreds of links back-to-back with `0s` delay and `15` tabs; both X and LinkedIn monitor rapid automated browsing on authenticated accounts.

---

## Privacy, Permissions & Disclaimer

- **100% Local:** XL Scraper Suite has **no backend server, no analytics, no telemetry, and no external network calls**. All URLs, partner handles, settings, and results stay strictly inside your browser's `chrome.storage.local`.
- **Why Each Permission Is Requested:**
  - `tabs`: Open and close scraping/repost-checking tabs and focus the Dashboard tab.
  - `scripting`: Inject the adaptive in-tab repost scanner into `x.com/<handle>/reposts` tabs.
  - `storage` / `unlimitedStorage`: Persist queues, results, column selections, settings, and crash-proof repost check reports locally.
  - `clipboardRead`: Power one-tap clipboard pasting inside Chip Boxes.
  - `declarativeNetRequestWithHostAccess`: Register temporary per-tab rules to block `image`, `media`, and `font` when **Block Media** is enabled.
  - `host_permissions`: Restricted strictly to `x.com`, `twitter.com`, `t.co`, `linkedin.com`, and `lnkd.in`.
- **Disclaimer:** This tool is built for personal productivity, campaign reporting, and analytics. Use responsibly and respect the Terms of Service and rate limits of X and LinkedIn.

---

## Project Structure

```text
xl-scraper-v3.1/
├── manifest.json       # MV3 configuration, permissions, and host scopes
├── background.js       # Service worker: concurrent worker pool, repoll engine, lean IPC, per-tab DNR rules
├── content.js          # Stateless DOM extractors for X and LinkedIn
├── dashboard.html      # Unified 2-mode full-tab UI (Metrics Scraper + Repost Checker)
├── dashboard.css       # Dark glassmorphic theme, 3-step tabs, chip styles, dynamic status frame
├── dashboard.js        # Queue/profile parsers, export studio, adaptive repost scanner, storage persistence
└── icons/              # Extension icons (16px, 48px, 128px)
```
