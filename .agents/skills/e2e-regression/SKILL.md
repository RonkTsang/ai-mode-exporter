---
name: e2e-regression
description: >-
  Run and inspect AI Mode Exporter offline and live E2E regression tests in Chrome
  (Google AI Mode, Gemini, and ChatGPT). Use when asked to run E2E or real-browser
  tests (端到端 / 真机测试), check extension compatibility against external site changes,
  re-authenticate `.ame-monitor/profile`, or inspect E2E reports and screenshots.
---

# E2E Regression

Run offline and live Chrome MV3 end-to-end checks via `e2e/run.mjs`. For fixture format, incident capture, and cron scheduling details, see [live-regression.md](../../../docs/agent_guides/live-regression.md).

## 1. Choose the Right Mode

| Mode | Command | Hits Real Sites? | When to Use |
| --- | --- | --- | --- |
| **Offline** | `pnpm e2e` | No (intercepted) | Every code change, PR, CI, UI/settings/layout edits, and transfer-flow smoke checks (`conversation-core`, `split-turn`, plus synthetic ChatGPT/Gemini handoff). |
| **Offline (single)** | `pnpm e2e --fixture <name>` | No | Iterating on one fixture or replaying a captured `.ame-monitor/failures/...` snapshot. |
| **Live (AI Mode only)** | `pnpm e2e live` | Yes (Google) | Frequent/cron regression on the pinned conversation without risking ChatGPT/Gemini rate limits. |
| **Live (targets only)** | `pnpm e2e live-targets` (`--target chatgpt` or `gemini`) | Yes (ChatGPT/Gemini) | Checking external target DOM selectors independently with a synthetic draft (never sends). |
| **Live (unified full path)** | `pnpm e2e:live` (`live-all`) | Yes (all 3) | Release verification or full visual audit. Runs one browser session, captures 4 core screenshots, and writes a self-contained HTML report. |

Prefer **offline** first. Run **live** only when verifying external DOM compatibility, before releases, or after changing host selectors/adapters. Do not run repeated live checks back-to-back against ChatGPT (may trigger HTTP `403` / bot checks).

## 2. How to Start

1. **Build the current extension first** so `.output/chrome-mv3/manifest.json` matches `package.json`:
   ```sh
   pnpm build
   ```
   (To inspect a saved release build instead, set `AME_EXTENSION_DIR=/path/to/unpacked`.)
2. **Run the chosen command**:
   - Offline: `pnpm e2e` (works without network or login).
   - Live: `pnpm e2e:live`, `pnpm e2e live`, or `pnpm e2e live-targets` (requires network and a headed desktop session; `AME_HEADED=0` is unreliable on Google AI Mode).
3. **Never send messages**: all live modes only paste drafts or attach `.md` files and never click Send.

## 3. How to Check Results

| Mode | Output Files (all git-ignored under `.ame-monitor/`) |
| --- | --- |
| `offline` | Stdout JSON per fixture + summary `{ total, passed, unsuccessful }`. |
| `live` | `latest.json`, plus last `passed.json` / `blocked.json` / `failed.json`. Failures save DOM snapshots under `failures/<timestamp>/`. |
| `live-targets` | `targets-latest.json` (per-target `status`, `reason`, `diagnostics`, Gemini `uploadSettled` & `cardText`). |
| `e2e:live` (`live-all`) | `latest-full.json` + `runs/<runId>/report.json` + self-contained `runs/<runId>/report.html` (PNGs inlined as base64 data URIs). |

Core screenshots in `runs/<runId>/`:
1. `01-ai-mode-entry.png` — Google AI Mode page showing the `Continue in...` button.
2. `02-export-dialog.png` — Open export dialog with conversation turns and `Continue in` menu button.
3. `03-gemini-draft.png` — Gemini with uploaded `.md` attachment **after** spinner clears (`uploadSettled: true`).
4. `04-chatgpt-draft.png` — ChatGPT with pasted draft or long-paste attachment (unsent).

### Status Triage

- **`passed`**: All assertions and cleanups (`hashCleared`, `storageCleared`, no error toast) succeeded.
- **`blocked`**: Could not verify the app — typically `login-required`, redirect off target origin, or `challenge` (HTTP `403`/`429`, Cloudflare/CAPTCHA, or `陷入循环` / `请进行故障排除`). **Never attempt to bypass anti-bot/CAPTCHA checks.** Report the block to the user.
- **`failed`**: Target page loaded normally, so inspect `step`, `reason`, and `diagnostics` (e.g., `homeComposerForms`, `visibleEditors`, `inputAreaV2`, `fileInputs`, `attachments`, `uploadingCount`) to pinpoint DOM changes.

## 4. Login & Recovery

Sessions persist locally in `.ame-monitor/profile/` (git-ignored) and are reused across runs; re-login only when expired or challenged:

```sh
pnpm e2e setup          # Google (default)
pnpm e2e setup chatgpt  # ChatGPT
pnpm e2e setup gemini   # Gemini
pnpm e2e setup targets  # ChatGPT + Gemini
pnpm e2e setup all      # All three
```

- `setup` launches Chromium **without Playwright** attached so sign-in isn't flagged.
- On macOS, press **`⌘Q`** to quit the setup browser completely; closing the window alone leaves `.ame-monitor/profile` locked and cookies unflushed.
- ChatGPT persists unsent drafts across sessions; if a previous run leaves a synthetic draft (`AME-LIVE-CHECK-`), the extension intentionally refuses to overwrite it and shows an error toast. Clear the draft before re-running.
- Never commit, upload, or expose `.ame-monitor/` (contains active logins, private URLs, and screenshots).
