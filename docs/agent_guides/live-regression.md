# AI Mode 桌面 Chrome 回归

离线检查用于发现代码改动引入的问题。线上检查在专用 Chromium 配置中重新打开固定对话以及 ChatGPT / Gemini 首页，发现 Google、ChatGPT 或 Gemini 页面改版。运行器只导航、展开预览、下载、打印、粘贴草稿或挂载附件，不主动提交或发送任何消息。普通搜索链接可能重新生成答案，基准应使用历史记录中可以稳定恢复的地址。

## 离线检查

在仓库根目录使用 Node 22.23.4 或更高版本。

```sh
pnpm install --frozen-lockfile
pnpm exec playwright-core install --no-shell --no-remove chromium
pnpm build
pnpm e2e
```

Linux 缺少系统库时给 install 增加 --with-deps。已安装匹配的 Chrome for Testing 时可以设置 CHROME_PATH。修改扩展后重新构建。相关 main PR 和推送、手动 Chrome regression 工作流和 Release Checks 使用离线模式。CI 不使用登录态。

每个 [Fixture](../../e2e/fixtures/) 独立启动临时 Chromium 配置，拦截 Google 搜索地址并返回该目录的 page.html。expected.json 独立定义问答、图片和格式等预期。所有 HTTP 请求均在本地响应或拦截，页面脚本禁止执行。Continue in… 按钮、弹窗、下载和打印页均来自实际加载的 MV3 扩展。覆盖历史问题和新问题、顺序和数量、逐轮展开、普通图片、图库缩略图和原图、链接、表格及工具栏过滤。检查下载的 Markdown 正文和文件扩展名。检查打印页问答与图片、自动打印调用，再用 Chromium 渲染并验证 PDF 文件头。系统保存窗口已拦截，未验证人工保存或 PDF 视觉排版。

此外，离线回归还会拦截 `https://chatgpt.com/` 和 `https://gemini.google.com/app` 导航请求，返回按适配器最小 DOM 契约构造的合成宿主页（保留 `script-src 'none'` CSP），验证从弹窗点击 **Continue in → ChatGPT / Gemini** 后真实 MV3 扩展的跨页链路（写入 `chrome.storage.local`、注入 `agent-draft.js`、派发纯文本 `paste` 或挂载 `.md` 文件并等待 tooltip 预览卡、清理 URL `#` hash 与临时存储记录、且不触发发送）。合成目标页只验证自身链路，不替代真实目标站改版监控。

默认逐个运行全部 Fixture，有失败时仍继续其余场景，最后汇总并以非零状态退出。要复测单个目录，使用：

```sh
pnpm e2e --fixture conversation-core
pnpm e2e --fixture split-turn
```

当前两个样本分别覆盖同一容器内的问答与跨分支的问答配对。新增宿主结构时保留旧样本。每个新增目录需要 page.html 和 expected.json，核心 Fixture 中的额外图片地址和 Markdown 内容断言也是由预期文件配置。

## 线上巡检

### 统一真机端到端入口（含核心步骤截图与 HTML 报告）

在已登录 Google AI Mode、Gemini 和 ChatGPT 的本机直接运行：

```sh
pnpm e2e:live
```

该命令等同于 `node e2e/run.mjs live-all`，会在**同一次** Chromium 会话中走完完整核心路径（绝不点击发送）：

1. 打开固定 AI Mode 对话，确认入口按钮可见并截图 `01-ai-mode-entry.png`
2. 打开导出窗口，确认对话轮次与 `Continue in` 按钮可见并截图 `02-export-dialog.png`，随后继续验证逐轮预览、Markdown 下载与 PDF 打印页
3. 通过弹窗点击 **Continue in → Gemini**，确认上传菜单、`.md` 附件 tooltip 卡片就绪、hash / storage 已清理，并等待卡片的上传 spinner（`mat-spinner` / `.gem-attachment-content.loading`）消失且文件名文本出现（最多 15s）后截图 `03-gemini-draft.png`
4. 重新打开弹窗点击 **Continue in → ChatGPT**，确认草稿文本（或长文本附件 + 可发送状态）就绪且 hash / storage 已清理，截图 `04-chatgpt-draft.png`

每次运行都会在 `.ame-monitor/runs/<时间戳>/` 下生成统一报告：

- `report.json`：结构化结果、版本、`buildSha256`、耗时、各步骤状态及真实 DOM 诊断计数字段
- `report.html`：自包含本地 HTML 报告，汇总每步状态并嵌入上述 4 张核心截图（异常或被拦截时也会尽量留存现场截图）
- `.ame-monitor/latest-full.json`：指向最近一次统一报告的 JSON/HTML 路径

### 分项运行与登录初始化

1. 在受信任的本地检出中按需初始化专用登录配置（直接启动浏览器，登录时不连接 Playwright）：
   - Google AI Mode：`pnpm e2e setup`（默认打开 `https://www.google.com/`）
   - ChatGPT：`pnpm e2e setup chatgpt`
   - Gemini：`pnpm e2e setup gemini`
   - 两个目标站一起：`pnpm e2e setup targets`
   - 全部三个站点：`pnpm e2e setup all`
   在独立窗口登录专用账号，确认能看到对应页面（AI Mode 固定对话 / ChatGPT 首页输入框 / Gemini 首页输入框），然后完全退出该浏览器（macOS 使用 ⌘Q）。
2. 将 [基准示例](../../e2e/baseline.example.json) 复制为 .ame-monitor/baseline.json。将 url 换成刚保存的完整地址。按页面原始顺序填写所有轮次。question 是完整问题，answer 是同时出现在页面和 Markdown 中的连续纯文本片段，避免跨格式、换行或时间敏感内容。images 和 links 是本轮至少应导出的图片和普通链接数。至少一轮要有图片。table 为 true 时要求预览和 Markdown 都保留表格。不要用扩展输出自动覆盖预期。
3. 单独巡检命令：
   - **仅 AI Mode（适合每小时 cron，不打开 Gemini/ChatGPT）**：`pnpm e2e live`（写入 `.ame-monitor/latest.json`）
   - **仅 ChatGPT / Gemini 目标页（使用合成草稿，不依赖 AI Mode）**：`pnpm e2e live-targets`（或加 `--target chatgpt` / `--target gemini`，写入 `.ame-monitor/targets-latest.json`）
   线上默认打开有界面浏览器，需可用桌面会话。本机无头模式返回了普通搜索页，无法验证 AI Mode。仅在验证其他环境时尝试 AME_HEADED=0。固定对话不要继续追加问题。报告不验证登录邮箱，公开可见的内容也可能通过。
4. 正式巡检将 AME_EXTENSION_DIR 指向单独保存的已解压发布包，避免日常构建覆盖。默认使用 .output/chrome-mv3。运行器校验扩展后台版本与磁盘清单一致，并记录解压构建文件的 SHA-256 摘要以区分同版本的不同构建。版本相同无法证明商店分发的包与本地一致。请勿让未审查的 PR 代码接触该目录或已登录配置。

.ame-monitor/ 已加入 Git 忽略，包含浏览器会话、私有地址、预期片段及本地截图报告，不上传或共享。测试依赖外部网站时，浏览器仍会正常请求页面和图片资源。线上图片检查验证数量和导出 URL 格式，离线额外检查图片地址和打印图片解码。

## 已验证的固定对话

测试账号的历史标题为 **Atlantic Puffin Gallery Iceland**。保留这条对话，避免追加、编辑或删除。已配置的机器直接运行 `pnpm e2e live`，无需再次 setup 或重新发问。历史地址仅保存在本机 .ame-monitor/baseline.json。

| 轮次 | 原始内容 | 巡检依据 |
| --- | --- | --- |
| 1 | 冰岛海鹦的喙部特写、飞行和群落三组图库 | galleryImages 等待 24 张图片元数据就绪，images 核对预览和 Markdown 至少 24 张 |
| 2 | 三种海鸟的比较表格 | tableCells 校验三种学名，links 要求至少一条普通链接 |
| 3 | 中文观鸟笔记 | orderedItems 至少三项，bold 核对指定粗体短语及中文正文 |
| 4 | 带重音字符的三个冰岛地点 | map 检查地图快照地址，images 至少一张 |

首次实测时，四轮文字全部出现之后图库元数据才写入。已知图库标记只用于等待加载的提示，超时后仍会检查扩展实际输出，避免旧的测试选择器阻塞新结构的适配。用户提前打开预览仍可能漏图。PDF 仅验证打印文档中的各轮文本、总图片数、打印请求和生成文件头。

## 故障采集与离线复现

线上检查在打开扩展之前保留一份宿主 DOM 快照在内存中。失败时再采集当时的原生页面，并在退出 Chromium 前写入 .ame-monitor/failures/。成功任务不落盘。运行器独立于扩展选择器，只有至少一道配置的测试问题仍然可见时才采集，避免误保存登录页和无关搜索。报告的 capture 字段注明采集状态、目录及可直接复跑的路径。

```text
.ame-monitor/failures/<时间>-<随机后缀>/
  incident.json
  before-check/
    page.html
    expected.json
  at-failure/
    page.html
    expected.json  # 仅当没有打开扩展弹窗
  after-dismiss/  # 如果故障时弹窗打开，尝试关闭后再次采集
    page.html
    expected.json
```

含 expected.json 的快照是独立的离线 Fixture。故障发生时若扩展对话框已经打开，原生 DOM 可能被弹窗标记为 aria-hidden。at-failure 保留这一现场，但不生成 expected.json，随后尝试关闭扩展弹窗并生成 after-dismiss 作为第二个离线样本，避免回放时把弹窗产生的遮罩当作 Google 的结构变化。page.html 采用真实宿主节点的清理副本，保留标签层级、节点顺序、结构标记、ID 引用关系、图库 JSON 的类型和形状、地图路径特征、隐藏状态及配置的测试文本。普通正文和标签文本掩码化，资源地址替换为合成地址，私有对话 URL 替换为合成搜索地址。脚本、第三方样式、事件处理器、表单内容和扩展注入节点均不复制。测试预期取自原始基准，不能从失败的扩展输出生成。

先使用故障报告中的 replay 路径和原构建复测：

```sh
pnpm e2e --fixture .ame-monitor/failures/<事件目录>/before-check
pnpm e2e --fixture .ame-monitor/failures/<事件目录>/after-dismiss
```

使用 AME_EXTENSION_DIR 指定当时的构建目录。修复后使用同一 Fixture 再跑一次，核对失败阶段和计数。确认样本能够重现并通过修复、且完成隐私审查后，可将其中一个目录复制到 e2e/fixtures/ 下以场景命名，使 GitHub Actions 永久覆盖该版本结构。不要把其他事件文件、浏览器 Profile 或原始基准提交到仓库。

捕获的 DOM 适合重现宿主结构和数据形状的兼容问题。如果页面在检查过程中发生变化，before-check 与 after-dismiss（无弹窗时为 at-failure）可供分别验证。快照不包含 Google 原始脚本、网络响应或动态执行时间线，无法自动复现纯网络故障、瞬时交互竞态和所有视觉布局问题。报告的 matchedQuestions、matchedAnswers、metadataOmitted 和 reason 说明采集覆盖情况，超出限制或页面不可用时不能宣称已完成复现。机器结构标记及人工定义的测试文本仍保留，样本在共享前需要审查，基准应始终使用合成对话。每次异常至多写三份有大小限制的 HTML，长期运行时可根据需要归档旧事件。

## 调度与定位

建议常在线的机器每小时运行一次。macOS 可用以下 cron 示例，先按机器设置 PATH、仓库路径和已验证的构建目录。AME_NOTIFY=1 通过 macOS 通知中心报告首次异常、失败阶段变化和恢复。需允许通知。机器休眠、运行器未启动或通知权限失效时，本地通知不能检测漏跑。

```cron
0 * * * * cd /path/to/ai-mode-enchance && AME_NOTIFY=1 AME_EXTENSION_DIR=/path/to/release /absolute/path/to/node e2e/run.mjs live
```

非零退出均需处理。查看 .ame-monitor/latest.json 及按状态保留的最近一次 passed.json、blocked.json、failed.json。报告包含阶段、版本、构建摘要、时间、状态、错误类型、计数及本地采集路径。先用同一发布包对捕获的 Fixture 复跑，修复后依次跑单测、全部离线样本和同一对话的线上检查。

| 阶段 | 先检查 |
| --- | --- |
| config / profile / browser / worker | 基准、专用登录目录、浏览器占用和构建版本 |
| navigation / conversation.ready | HTTP 状态、登录跳转、挑战页、历史对话是否恢复、预期文本是否变化。blocked 表示未能验证功能 |
| entry / dialog | [挂载服务](../../src/entrypoints/ai-mode-continue/service.tsx)、[宿主选择器](../../src/entrypoints/ai-mode-continue/dom-config.json) 和实际轮数 |
| preview.question / answer / images / table | [问答配对](../../src/entrypoints/ai-mode-continue/dom.ts)、[图库](../../src/entrypoints/ai-mode-continue/answer/image-gallery.ts) 和对应轮次 |
| markdown.download / turn | [导出菜单与下载](../../src/entrypoints/ai-mode-continue/ContinueDialog.tsx)、Markdown 序列化 |
| pdf.open / content / render | [后台打印任务](../../src/entrypoints/background/aiModePrint.ts)、[打印页](../../src/entrypoints/ai-mode-print/main.tsx) |
| target-chatgpt / target-gemini | [ChatGPT 导入](../../src/entrypoints/chatgpt-draft/importDraft.ts)、[Gemini 选择器](../../src/entrypoints/gemini-draft/dom.ts) 和报告中的 `diagnostics` 字段（`login-required` / `challenge` 属 `blocked`，其余为 `failed`） |
