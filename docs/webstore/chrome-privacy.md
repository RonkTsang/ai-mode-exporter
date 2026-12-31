# Chrome Web Store — Privacy Tab Copy & Justifications

用于填写 Chrome Web Store Developer Dashboard **Privacy**（隐私设置）页面的对照文案。下方各代码块（`text`）可直接复制粘贴到对应输入框中；所有权限与匹配模式均对应 `wxt.config.ts` 生成的 Chrome Manifest V3 配置。

---

## 1. Single purpose（单一用途）

**Dashboard 说明**：An extension must have a single purpose that is narrow and easy-to-understand.

```text
Export selected questions and answers from Google Search AI Mode conversations as Markdown or PDF, or transfer them into a new draft in Gemini or ChatGPT, with quick Google AI Mode search from the browser toolbar.
```

---

## 2. Permission justification（权限说明）

当前 Chrome 打包清单（Manifest V3）包含以下权限与主机匹配模式：

- `permissions`: `storage`, `scripting`
- `host_permissions`: `https://www.google.com/search*`
- `content_scripts` matches:
  - `https://www.google.com/search*`
  - `https://gemini.google.com/app*`
  - `https://chatgpt.com/`

### Storage justification（`storage`，`794 / 1000` 字符）

```text
Used only for temporary, local-only handoffs initiated by the user—never for tracking, analytics, or cross-device sync:

1. Draft transfer (storage.local): When the user continues selected Google AI Mode turns in Gemini or ChatGPT, the extension temporarily saves the selection, optional title, target, and timestamp under a single-use UUID key. The destination script deletes it right after inserting it into the draft composer. Unused records expire after 10 minutes and are cleared on startup or the next transfer.
2. PDF preview (storage.session): When the user exports to PDF, the extension temporarily stores the selected text and bounded preview image data so the local print preview page can render it. It is deleted once read, expires after 5 minutes, and clears when the session ends.
```

### Scripting justification（`scripting`，`555 / 1000` 字符）

```text
Used solely on extension install or update (runtime.onInstalled) to re-inject the extension's local AI Mode content script into already-open, non-discarded Google Search tabs (https://www.google.com/search*). Chrome does not automatically inject declarative content scripts into tabs that were open before installation or an update; without this permission, users would have to manually reload active Google Search AI Mode tabs—losing their current conversation state—before they could export or continue their chat. No remote code is fetched or executed.
```

### Host permission justification（`host_permissions` 与 `content_scripts`，`922 / 1000` 字符）

> Chrome Web Store 将 `host_permissions` 以及 `content_scripts` 中的所有 `matches` 均视为主机权限（Host Permissions）。以下文案已逐一覆盖清单中的全部 3 个匹配模式。

```text
Access is strictly limited to three URL patterns needed for the extension's single purpose (no <all_urls>):

1. https://www.google.com/search* (host_permissions & content_scripts): Injects the UI on Google Search AI Mode pages so users can select turns, export Markdown/PDF, or start handoffs, and lets the toolbar popup connect to the active tab. Also paired with scripting to re-inject the local script into open search tabs on install or update.
2. https://gemini.google.com/app* (content_scripts): Checks for the #ai-mode-exporter=<uuid> URL fragment; when present, attaches the local Markdown transfer to a new Gemini draft without sending it, then clears the fragment and storage record. Exits immediately otherwise.
3. https://chatgpt.com/ (content_scripts): Checks for the same fragment; when present, inserts the transfer into a new ChatGPT draft without sending it, then clears both. Exits immediately otherwise.
```

---

## 3. Data Usage & Remote Code 参考（CWS Privacy 表单其余必填项对照）

- **Remote code**：`No, I am not using Remote code`
  - 所有脚本均为构建产物内打包的本地代码；`scripting.executeScript` 仅注入扩展包内的 `/content-scripts/ai-mode.js`。
- **Privacy policy URL**：`https://ai-mode-exporter.ronktsang.com/privacy/`
- **Data collection / Limited Use 核对**：
  - 扩展无开发者后端、无分析统计（analytics）、无广告、不记录浏览历史，也不向第三方出售用户数据。
  - 若 Google 审核团队询问页面内容读取：扩展仅在用户主动操作时，在本地浏览器内读取用户当前打开的 Google Search AI Mode 问答内容，用于生成预览、Markdown/PDF 导出，或写入用户主动选择的 Gemini / ChatGPT 新草稿输入框（且绝不自动发送）。
  - 卸载反馈问卷（`runtime.setUninstallURL`）仅在用户卸载后自行打开并提交 Google Forms 时才由开发者收到表单回复，不自动回传任何扩展数据。
