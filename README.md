# XL Scraper

![Manifest V3](https://img.shields.io/badge/Manifest-V3-0284c7?style=flat-square)
![Dependencies](https://img.shields.io/badge/Dependencies-Zero-22c55e?style=flat-square)
![Platform](https://img.shields.io/badge/Platform-Desktop%20%26%20Mobile%20Chromium-38bdf8?style=flat-square)
![Version](https://img.shields.io/badge/Version-1.5.0-60a5fa?style=flat-square)

**XL Scraper** is a fast, lightweight, zero-dependency Chrome/Chromium extension for batch-scraping engagement metrics from **X (Twitter)** and **LinkedIn** posts at the same time—with automatic platform splitting, independent column pickers, a live space-delimited text printer, and one-click dual file exports.

Built in pure vanilla HTML, CSS, and JavaScript (~56 KB uncompressed, no bundler or build step required), it works smoothly on both **Desktop PCs** (Chrome, Edge, Brave, Vivaldi, Opera) and **Android extension-capable Chromium browsers** (like Titanium Browser).

> **Note:** This project was **vibe-coded** from scratch by me (HTN) and **Gemini**—iterating through real-world mobile and desktop testing, DOM quirks, and workflow tweaks until it became a clean, fast tool that just works.

## Screenshots

### Desktop View
![XL Scraper Desktop Dashboard](xl-scraper-v1.5/assets/pc.png)

### Mobile View (Titanium Browser)
<p align="left">
  <img src="xl-scraper-v1.5/assets/phone1.jpg" alt="XL Scraper Mobile View 1" width="250" />
  <img src="xl-scraper-v1.5/assets/phone2.jpg" alt="XL Scraper Mobile View 2" width="250" />
  <img src="xl-scraper-v1.5/assets/phone3.jpg" alt="XL Scraper Mobile View 3" width="250" />
</p>
---

## Table of Contents

- [How It Works (Two Levels)](#how-it-works-two-levels)
  - [Level 1: For Beginners (Just Want Work Done)](#level-1-for-beginners-just-want-work-done)
  - [Level 2: For Experts & Developers (Under the Hood)](#level-2-for-experts--developers-under-the-hood)
- [Installation](#installation)
  - [Desktop PC (Chrome, Edge, Brave, etc.)](#desktop-pc-chrome-edge-brave-etc)
  - [Android (Titanium Browser / Extension-Supported Chromium)](#android-titanium-browser--extension-supported-chromium)
- [Features in Detail](#features-in-detail)
- [Mix-and-Match Workflow Scenarios](#mix-and-match-workflow-scenarios)
- [How to Use XL Scraper Effectively (Best Practices)](#how-to-use-xl-scraper-effectively-best-practices)
- [Privacy, Permissions & Disclaimer](#privacy-permissions--disclaimer)
- [Project Structure](#project-structure)

---

## How It Works (Two Levels)

### Level 1: For Beginners (Just Want Work Done)

Think of XL Scraper as a fast assistant sitting inside your browser:

1. **You hand it a mixed pile of links** (X and LinkedIn posts all together).
2. **It quietly opens a few background tabs at a time** using your already-logged-in browser session, reads the public numbers on each post (Author Name, Handle, Likes, Comments, Reposts, Views), and immediately closes the tab.
3. **It sorts everything automatically into two buckets:** one for **X** and one for **LinkedIn**.
4. **Before you download or copy anything**, you tick the exact columns you want for each platform, preview the clean text right on screen, and either **copy it to your clipboard** or **download two separate files** (one for X, one for LinkedIn) in a single click.

You don't need API keys, paid subscriptions, or external servers. Everything happens locally inside your browser.

---

### Level 2: For Experts & Developers (Under the Hood)

XL Scraper is a **Manifest V3** extension engineered with zero third-party libraries and zero build tooling, prioritizing resilience across both desktop and throttled mobile Chromium environments.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  dashboard.html / dashboard.js  (Full-Tab UI + Pre-Export Studio)       │
│  • URL normalization, deduplication & platform interleaving             │
│  • Persists queue, settings, results & column state in storage.local    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ chrome.runtime.sendMessage (start/repoll/pause/stop/resetAll)
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  background.js  (MV3 Service Worker — Concurrent Worker Pool)           │
│  • Spawns N async workers (default: 3, repoll: max 2) pulling from queue│
│  • Opens inactive tabs (active: false), optionally attaches per-tab     │
│    declarativeNetRequest session rules to block image/media/font        │
│  • Polls tab every 300ms (interruptible) up to 15s (20s on repoll)      │
│  • Guarantees tab removal + DNR rule cleanup in try/finally             │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ chrome.tabs.sendMessage ({ type: 'EXTRACT_METRICS' })
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  content.js  (Injected on x.com, twitter.com, t.co, linkedin.com, lnkd) │
│  • Synchronous instant response ({ pending: true } if DOM not ready)    │
│    — avoids long-lived MessagePort disconnects during SPA redirects     │
│  • X Extractor: waits for [data-testid="User-Name"] + [role="group"],   │
│    parses aria-label (singular/plural regex) + data-testid fallbacks    │
│  • LinkedIn Extractor: JSON-LD author.name → scans ALL <a> tags         │
│    matching /in/<handle> or /company/<handle> → actor selectors →       │
│    meta tags, with noise filtering for generic titles ("Post", "Feed")  │
└─────────────────────────────────────────────────────────────────────────┘
```

#### Key Engineering Decisions
* **Worker Pool vs. Fixed Batches:** Instead of `Promise.all` on fixed chunks (where one slow/timing-out tab stalls the entire batch), `background.js` runs `N` independent async workers pulling from a shared index counter. As soon as one tab finishes and closes, that worker sleeps a randomized jitter (`minDelay`–`maxDelay`) and grabs the next URL.
* **Stateless Polling vs. Long-Lived `MutationObserver`:** Holding a `sendResponse` channel open while waiting for a `MutationObserver` frequently drops the message port on redirect chains (`twitter.com` → `x.com`, `t.co`, `lnkd.in`) and on Android Chromium browsers. Returning `{ pending: true, reason }` immediately on 300ms polls eliminates dropped ports and makes timeouts self-diagnosing.
* **Scoped Media Blocking:** When **Block Media** is enabled, `background.js` registers a temporary `declarativeNetRequest.updateSessionRules` rule scoped strictly to `tabIds: [tabId]` for `['image', 'media', 'font']`, and tears it down in the `finally` block—so your normal browsing tabs are never affected.
* **Mobile-Safe Full-Tab Launch:** `manifest.json` omits `default_popup` and instead listens to `chrome.action.onClicked` to open or focus `dashboard.html` in a full tab. This avoids Android browser popup overlays that auto-dismiss on touch.
* **RFC-Safe CSV & Aligned Space-Delimited Output:** CSV cells containing commas (such as `1,520` likes), quotes, or newlines are automatically quoted and escaped. Space-delimited exports optionally replace internal whitespace with `_` so downstream `awk`, `cut`, Python `.split()`, or spreadsheet text-to-columns parsers never break on multi-word author names.

---

## Installation

### Desktop PC (Chrome, Edge, Brave, Vivaldi, Opera)

1. **Download the repository:** Click **Code → Download ZIP** (or `git clone` the repo) and extract it to a permanent folder on your computer.
2. **Open Extensions:** Go to `chrome://extensions` (or `edge://extensions` / `brave://extensions`).
3. **Enable Developer Mode:** Toggle **Developer mode** ON in the top-right corner.
4. **Load the Extension:** Click **Load unpacked** and select the folder containing `manifest.json`.
5. **Pin & Launch:** Pin **XL Scraper** to your toolbar and click its icon to open the full Dashboard tab.

### Android (Titanium Browser / Extension-Supported Chromium)

1. Download and extract the extension ZIP into a folder on your device storage (e.g., `Download/xl-scraper`).
2. Open `chrome://extensions` in **Titanium Browser** (or another Chromium browser with MV3 unpacked extension support).
3. Enable **Developer mode** and tap **Load unpacked**.
4. Select the extracted folder containing `manifest.json` and the `icons/` directory.
5. Tap **XL Scraper** from your browser's extensions menu—it opens directly in a full browser tab.

---

## Features in Detail

### 1. Visual Status Border (Zero-Clutter Feedback)
Instead of noisy popups or tiny status badges, the entire Dashboard outer border, header frame, and progress bar change color to show the live state at a glance:
* **Black:** Idle / Ready / Cleared
* **Yellow:** Actively Scraping or Paused
* **Green:** Finished cleanly with zero errors
* **Red:** Finished with one or more errors (time to hit **Repoll Missing**)

### 2. Target URL Input: Chips vs. Manual Text
* **Chips View (Default):** Every valid link is displayed as a neat pill tagged with `X` or `LI` and an individual `×` remove button. **Tapping anywhere inside the empty or populated chip box automatically reads your clipboard, cleans the links, deduplicates them, and appends them as chips.**
* **Manual Text View:** One-tap toggle to switch to a standard textarea for bulk editing, pasting from non-clipboard sources, or reviewing raw URLs.
* **✨ Clean:** Strips tracking parameters (`utm_*`, `ref_src`, `s`, `t`), converts `twitter.com` / `mobile.x.com` → `x.com` and `m.linkedin.com` → `www.linkedin.com`, removes invalid lines, and deduplicates.
* **⚡ Interleave:** Reorders a mixed queue to alternate platforms (`X → LI → X → LI`) so you don't hit one platform's rate limiter with consecutive requests.

### 3. Engine Controls & Self-Healing Repoll
* **Tabs (`1`–`15`, default `3`):** Concurrent background tabs in the worker pool.
* **Min / Max Delay (default `1`–`2`s):** Random jitter between requests per worker.
* **Block Media:** Optional per-tab blocker for images, video, and fonts (OFF by default for maximum SPA compatibility; toggle ON on desktop for extra speed).
* **🔄 Repoll Missing (N):** Automatically counts every row that timed out, returned `Unknown` for Name/Handle, or returned all zeros on X. Clicking it retries **only those missing rows** at a gentler concurrency (max `2` tabs) and longer timeout (`20s`), updating them in place without touching your good results.
* **↺ Reset All (Header):** Stops any active job and wipes URLs, results, search filters, and local storage so you can start a fresh batch in one tap.

### 4. Pre-Export Studio (Dual Output + Space-Delimited Printer)
Results are automatically separated into an **X Output** panel and a **LinkedIn Output** panel in real time:
* **Independent Column Pickers:** Toggle any combination of `Platform`, `Name`, `Handle`, `Likes`, `Comments`, `Reposts`, `Views`, and `URL` separately for X and LinkedIn. Your column preferences are saved automatically.
* **Space-Delimited Text Print Box:** Live monospace preview for each platform using a single space (` `) as the delimiter.
  * **Include Header:** Toggle the top column-name row on/off.
  * **Replace spaces with `_`:** Converts multi-word names (e.g., `John Doe` → `John_Doe`) so every row has an exact, predictable column count.
  * **📋 Copy:** One-click copy to clipboard for either platform.
* **Dual File Export:** Choose `CSV (.csv)` or `Space-Delimited (.txt)` and click **⬇ Download Both (X + LI)** to generate two dated files automatically:
  * `xl_scraper_X_YYYY-MM-DD.csv` (or `.txt`)
  * `xl_scraper_LinkedIn_YYYY-MM-DD.csv` (or `.txt`)
  *(You can also download X or LinkedIn individually.)*

### 5. Live Results Preview
A searchable, filterable table at the bottom of the Dashboard:
* **Search:** Instant filter across Name, Handle, URL, and Error messages.
* **Filter Dropdown:** View **All Platforms**, **X Only**, **LinkedIn Only**, or **Missing / Errors Only** (highlighted in yellow/red), with direct **Open →** links to inspect any post manually.

---

## Mix-and-Match Workflow Scenarios

### Scenario A: Daily Campaign Reporting (Excel / Google Sheets)
* **Goal:** Dump 40 mixed X and LinkedIn post links and get two clean spreadsheets.
* **Mix:** `Chips View (Tap to Paste)` → `⚡ Interleave` → `▶ Start Scraping` → `🔄 Repoll Missing` (if needed) → Select `Format: CSV (.csv)` → `⬇ Download Both (X + LI)`.
* **Result:** Two properly escaped CSV files ready to import directly into Excel or Google Sheets without comma-splitting issues.

### Scenario B: Quick Data Drop for Scripts, CLI, or Chat
* **Goal:** Grab just `Handle` and `Likes` for LinkedIn posts and paste them straight into a script, terminal, or message.
* **Mix:** Uncheck everything except `Handle` and `Likes` in the **LinkedIn Output** panel → Uncheck `Include Header` (optional) → Keep `Replace spaces with "_"` checked → Click **📋 Copy**.
* **Result:** Clean, space-separated pairs like `itsmarcosruiz 989` ready to paste anywhere.

### Scenario C: Large Mixed Batch on Mobile or Slow Wi-Fi
* **Goal:** Scrape 50+ links on Android without timeouts or rate limits.
* **Mix:** Set **Tabs** to `2`, **Min/Max Delay** to `2`–`4`s, leave **Block Media** unchecked → Click `✨ Clean` + `⚡ Interleave` → `▶ Start Scraping` → If the border turns **Red** or shows missing items, switch the table filter to `Missing / Errors Only` and tap `🔄 Repoll Missing`.
* **Result:** High completion rate without overwhelming mobile RAM or triggering platform throttling.

### Scenario D: Fresh Multi-Batch Workflow
* **Goal:** Process Client A's links, export, then immediately process Client B's links with the same column setup.
* **Mix:** Export Client A's files → Tap **↺ Reset All** in the header (clears URLs and results while **keeping your saved column checkboxes and speed settings**) → Tap the Chip Box to paste Client B's links → `▶ Start Scraping`.

---

## How to Use XL Scraper Effectively (Best Practices)

1. **Stay Logged In:** Always make sure you are signed into both **X** and **LinkedIn** in the same browser profile before starting a batch. Logged-out sessions frequently hit login walls and time out.
2. **Always Interleave Mixed Lists:** Clicking **⚡ Interleave** before starting spreads out requests between X and LinkedIn, cutting down on platform rate-limiting.
3. **Tune Concurrency to Your Device:**
   * **Desktop PC:** `3`–`5` tabs with `1`–`2`s delay works great. You can also test **Block Media** ON for faster loads.
   * **Mobile / Android:** Keep **Tabs** at `2`–`3` and **Block Media** OFF so background tabs hydrate reliably.
4. **Use Repoll Instead of Restarting:** If 2 out of 30 posts fail due to a network blip, don't re-run the whole list—just tap **🔄 Repoll Missing (2)**.
5. **Mind Platform Rate Limits:** Avoid running hundreds of links back-to-back with `0`s delay and `15` tabs; both X and LinkedIn monitor rapid automated page loads on authenticated accounts.

---

## Privacy, Permissions & Disclaimer

* **100% Local:** XL Scraper has **no backend server, no analytics, no telemetry, and no external network calls**. All URLs, settings, and scraped results stay strictly in your browser's `chrome.storage.local`.
* **Why Each Permission Is Requested:**
  * `tabs`: Open and close background tabs for scraping and focus the Dashboard tab.
  * `storage` / `unlimitedStorage`: Save your URL queue, results, and column preferences locally.
  * `clipboardRead`: Power the one-tap paste inside the default Chip View.
  * `declarativeNetRequestWithHostAccess`: Optionally block images/media/fonts on scraping tabs only.
  * `host_permissions`: Restricted strictly to `x.com`, `twitter.com`, `t.co`, `linkedin.com`, and `lnkd.in`.
* **Disclaimer:** This tool is intended for personal productivity, analytics, and research. Use responsibly and respect the Terms of Service and rate limits of X and LinkedIn.

---

## Project Structure

```text
xl-scraper/
├── manifest.json       # MV3 configuration, permissions, and host scopes
├── background.js       # Service worker: concurrent worker pool, repoll engine, DNR rules
├── content.js          # DOM extractors for X and LinkedIn
├── dashboard.html      # Full-tab UI & Pre-Export Studio layout
├── dashboard.css       # Dark theme, chip view styles, and dynamic status borders
├── dashboard.js        # Queue cleaning, interleaving, column pickers, CSV/TXT exporters
└── icons/              # Extension icons (16px, 48px, 128px)
```
