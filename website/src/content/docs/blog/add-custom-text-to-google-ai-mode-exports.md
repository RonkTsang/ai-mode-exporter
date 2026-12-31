---
title: How to add custom text to Google AI Mode exports
description: Automatically add reusable prompts, notes, or Markdown headers before or after Google AI Mode exports in Gemini, ChatGPT, Markdown, Copy, or PDF.
---

Use **Custom text** in AI Mode Exporter to automatically prepend or append reusable text—such as follow-up instructions, Markdown frontmatter, or report disclaimers—whenever you export or continue a Google AI Mode conversation. You can choose which export actions include your text and skip it for a single session whenever you want a clean transcript.

## Where to open Settings

You can open the exact same **Settings** view from two places:

### From the conversation dialog

On a Google AI Mode page, click **Continue in…** above the input box (or **Continue this chat…** in the toolbar popup), then click **Settings** in the top-right corner of the dialog. Your selected questions and answers stay intact—click **Back** (or press **Esc**) to return to the selection, or **Close** to exit.

![The Settings button highlighted in the top-right corner of the Continue the conversation dialog](/images/custom-text-dialog-entry.webp)

### From the Chrome toolbar popup

On any webpage, click the pinned **AI Mode Exporter** icon in the toolbar, then click **Settings** in the top-right corner. Any draft typed into **Ask AI Mode** stays intact when you click **Back** or press **Esc**. If you have not pinned the icon yet, see [how to open Google AI Mode from the Chrome toolbar](/blog/open-google-ai-mode-from-chrome-toolbar/).

![The Settings button highlighted in the top-right corner of the Chrome toolbar popup](/images/custom-text-popup-entry.webp)

Clicking **Settings** opens the same custom text controls directly inside the popup, where you can scroll to reach all four **Export actions** checkboxes and **Restore defaults**.

![The Settings panel opened inside the Chrome toolbar popup showing Custom text and Export actions](/images/custom-text-popup-settings.webp)

:::note[Saved automatically and stored locally]
Changes save automatically to your browser’s local extension storage and stay in sync between the toolbar popup and open conversation dialogs. Your custom text is never sent to an external server.
:::

## What you can configure

Inside **Settings**, you can control what text is added, where it appears, and which export actions receive it.

![AI Mode Exporter Settings panel showing Before conversation and After conversation fields and Export actions checkboxes](/images/custom-text-settings.webp)

- **Before conversation:** Toggle on to show a resizable multi-line input box (off by default). Text entered here is inserted before the exported conversation, separated by a blank line. Markdown syntax and indentation are preserved, and whitespace-only entries are ignored. Turning the switch off hides and disables the text without erasing what you wrote.
- **After conversation:** Toggle on to show a resizable multi-line input box (off by default). Text entered here is appended after the last selected turn, separated by a blank line. Turning the switch off also preserves your saved text for later.
- **Export actions:** Choose which actions include both enabled text blocks:
  - **Continue in Gemini or ChatGPT**
  - **Markdown download**
  - **Copy to clipboard**
  - **PDF**

  All four actions are checked by default and shared by both **Before conversation** and **After conversation**. If you uncheck all four while at least one text switch is enabled, a reminder appears (*“Select at least one action to include custom text.”*).
- **Restore defaults:** Located in the footer. Click **Restore defaults** and confirm with **Clear and reset** (or click **Cancel** to keep your changes). This clears both text fields, switches them off, and re-enables all four export actions.

## Skip custom text for a single export

You do not have to edit your settings just to run one clean export. When at least one text switch is enabled with non-blank text and at least one export action is checked, the **Continue the conversation** dialog shows a **Skip custom text for this export session** checkbox in the footer.

![The Skip custom text for this export session checkbox highlighted in the footer of the Continue the conversation dialog](/images/custom-text-skip.webp)

Check it to export the raw conversation for that dialog session only. Your saved settings stay untouched, and the checkbox resets automatically the next time you open the dialog.

## Practical use cases

### 1. Reusable handoff prompts for Gemini and ChatGPT

Check only **Continue in Gemini or ChatGPT** (and uncheck the Markdown, Copy, and PDF actions) so your saved notes stay free of chat instructions.

- **Before conversation:** *“The following conversation was exported from Google AI Mode. Please review the transcript below and continue assisting from where it left off.”*
- **After conversation:** *“Summarize the key trade-offs and list the next 3 steps.”*

Read more about handing off chats in [continuing in Gemini](/blog/continue-google-ai-mode-in-gemini/) and [continuing in ChatGPT](/blog/continue-google-ai-mode-in-chatgpt/).

### 2. Markdown frontmatter and note templates (Obsidian, Notion, Logseq)

Check **Markdown download** and **Copy to clipboard** to stamp exported conversations into your notes workflow automatically.

- **Before conversation:**

  ```markdown
  ---
  source: Google AI Mode
  tags:
    - ai-mode
    - research
  ---
  ```

- **After conversation:**

  ```markdown
  ## My notes

  - Key takeaway:
  - Follow-up to verify:
  ```

See [how to save Google AI Mode answers as Markdown](/blog/save-google-ai-mode-as-markdown/) for details on downloaded `.md` files and clipboard exports.

### 3. Context headers and disclaimers for PDF reports

Check **PDF** (and optionally **Markdown download**) when sharing exported transcripts with teammates or archiving them for reference.

- **Before conversation:** `> Exported from Google AI Mode for internal review.`
- **After conversation:** `> Note: Verify citations and figures against primary sources before publishing.`

See [how to save Google AI Mode answers as a PDF](/blog/save-google-ai-mode-as-pdf/) to review the local preview and Chrome print dialog.

:::tip[Markdown formatting carries through]
Headings, lists, blockquotes, and emphasis in your custom text are preserved in Markdown downloads and clipboard copies, and rendered cleanly in the local PDF preview.
:::

## Troubleshooting

- **Custom text is missing from an export:** Confirm that **Before conversation** or **After conversation** is toggled on with non-blank text, the export action you used is checked under **Export actions**, and **Skip custom text for this export session** is not checked.
- **“Skip custom text for this export session” does not appear:** The checkbox only appears when at least one text position is enabled with non-empty text and at least one export action is selected.
- **Changes fail to load or save:** Click **Retry** in the inline alert. If the issue persists right after updating the extension, reload the Google AI Mode tab and try again.

If you still run into trouble, check the [installation and troubleshooting guide](/guide/install-and-troubleshoot/) or [contact the developer](/support/).
