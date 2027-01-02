import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[char])
}

export function createRunId(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-').replace(/Z$/, 'Z')
}

export function renderHtmlReport(report, embeddedImages = {}) {
  const statusClass = report.status === 'passed' ? 'pass' : report.status === 'failed' ? 'fail' : 'blocked'
  const stepRows = (report.steps ?? []).map(step => {
    const cls = step.status === 'passed' ? 'pass' : step.status === 'failed' ? 'fail' : 'blocked'
    const details = step.details ? `<code>${escapeHtml(JSON.stringify(step.details))}</code>` : ''
    const reason = step.reason ? ` <span class="muted">(${escapeHtml(step.reason)})</span>` : ''
    return `<tr>
      <td>${escapeHtml(step.label)}</td>
      <td><span class="badge ${cls}">${escapeHtml(step.status)}</span>${reason}</td>
      <td>${details}</td>
    </tr>`
  }).join('\n')

  const screenshotCards = (report.screenshots ?? []).map(shot => {
    const cls = shot.status === 'passed' ? 'pass' : shot.status === 'failed' ? 'fail' : 'blocked'
    const src = embeddedImages[shot.file] ?? shot.file
    return `<figure class="shot">
      <figcaption>
        <span class="shot-title">${escapeHtml(shot.label)}</span>
        <span class="badge ${cls}">${escapeHtml(shot.status)}</span>
      </figcaption>
      <img src="${escapeHtml(src)}" alt="${escapeHtml(shot.label)}" />
      <div class="shot-meta">${escapeHtml(shot.file)}</div>
    </figure>`
  }).join('\n')

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Mode Exporter E2E 报告 · ${escapeHtml(report.runId)}</title>
  <style>
    :root { color-scheme: light dark; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    body { max-width: 1120px; margin: 0 auto; padding: 24px; line-height: 1.5; background: #f8fafc; color: #0f172a; }
    @media (prefers-color-scheme: dark) {
      body { background: #0b1120; color: #e2e8f0; }
      .card, .shot { background: #111827 !important; border-color: #1f2937 !important; }
      th, td { border-color: #1f2937 !important; }
      code { background: #1f2937 !important; }
    }
    header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
    h1 { margin: 0; font-size: 22px; }
    h2 { margin: 0 0 12px; font-size: 16px; }
    .meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 13px; color: #64748b; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    td:first-child { white-space: nowrap; font-weight: 500; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; background: #f1f5f9; padding: 2px 6px; border-radius: 6px; word-break: break-all; display: inline-block; max-width: 680px; }
    .badge { display: inline-block; font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.03em; }
    .badge.pass { background: #dcfce7; color: #166534; }
    .badge.fail { background: #fee2e2; color: #991b1b; }
    .badge.blocked { background: #fef3c7; color: #92400e; }
    .muted { color: #64748b; font-size: 12px; }
    .shots { display: grid; grid-template-columns: 1fr; gap: 20px; }
    .shot { margin: 0; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
    .shot figcaption { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-weight: 600; font-size: 14px; }
    .shot img { display: block; width: 100%; height: auto; }
    .shot-meta { padding: 8px 14px; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>AI Mode Exporter 真机端到端报告</h1>
      <div class="meta">
        <span>时间：${escapeHtml(report.started)}</span>
        <span>版本：${escapeHtml(report.version ?? '-')}</span>
        <span>构建摘要：<code>${escapeHtml((report.buildSha256 ?? '-').slice(0, 16))}…</code></span>
        <span>耗时：${escapeHtml(report.durationMs ?? '-')} ms</span>
      </div>
    </div>
    <span class="badge ${statusClass}" style="font-size:13px;padding:4px 12px;">${escapeHtml(report.status)}</span>
  </header>

  <section class="card">
    <h2>核心步骤结果</h2>
    <table>
      <thead><tr><th>步骤</th><th>状态</th><th>详情 / 诊断</th></tr></thead>
      <tbody>${stepRows}</tbody>
    </table>
  </section>

  <section class="shots">
    ${screenshotCards || '<div class="card muted">未采集到截图</div>'}
  </section>
</body>
</html>
`
}

export async function writeUnifiedReport(rootDir, runDir, report) {
  await mkdir(runDir, { recursive: true, mode: 0o700 })
  const embeddedImages = {}
  for (const shot of report.screenshots ?? []) {
    try {
      const data = await readFile(resolve(runDir, shot.file))
      embeddedImages[shot.file] = `data:image/png;base64,${data.toString('base64')}`
    } catch {
      // Leave relative path fallback when the image file is missing.
    }
  }
  const jsonPath = resolve(runDir, 'report.json')
  const htmlPath = resolve(runDir, 'report.html')
  await writeFile(jsonPath, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 })
  await writeFile(htmlPath, renderHtmlReport(report, embeddedImages), { mode: 0o600 })
  await writeFile(resolve(rootDir, 'latest-full.json'), JSON.stringify({
    ...report,
    reportJson: jsonPath,
    reportHtml: htmlPath,
  }) + '\n', { mode: 0o600 })
  return { jsonPath, htmlPath }
}
