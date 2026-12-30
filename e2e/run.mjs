import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile, access, readdir } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { capturePage, captureFailurePages, saveIncident } from './capture-dom.mjs'

const root = resolve('.ame-monitor')
const profile = resolve(root, 'profile')
const extension = resolve(process.env.AME_EXTENSION_DIR || '.output/chrome-mv3')
const json = async path => JSON.parse(await readFile(path, 'utf8'))
const isSearch = url => url.origin === 'https://www.google.com' && url.pathname === '/search'
  && url.searchParams.get('udm') === '50' && !url.username && !url.password

async function buildDigest(directory) {
  const hash = createHash('sha256')
  async function visit(path, prefix = '') {
    const entries = (await readdir(path, { withFileTypes: true }))
      .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
    for (const entry of entries) {
      const file = resolve(path, entry.name)
      const name = prefix + entry.name
      if (entry.isDirectory()) await visit(file, name + '/')
      else if (entry.isFile()) {
        const digest = createHash('sha256').update(await readFile(file)).digest('hex')
        hash.update(JSON.stringify([name, digest]))
      }
    }
  }
  await visit(directory)
  return hash.digest('hex')
}

function validate({ url, turns, markdownIncludes, markdownExcludes }) {
  assert(isSearch(new URL(url)))
  assert(Array.isArray(turns) && turns.length)
  for (const turn of turns) {
    for (const key of ['question', 'answer']) assert(typeof turn[key] === 'string' && turn[key].trim())
    for (const key of ['images', 'links', 'orderedItems', 'galleryImages']) assert(Number.isInteger(turn[key] ?? 0) && (turn[key] ?? 0) >= 0)
    if (turn.galleryImages) assert(turn.images >= turn.galleryImages)
    if (turn.tableCells) assert(turn.table && Array.isArray(turn.tableCells)
      && turn.tableCells.every(cell => typeof cell === 'string' && cell.trim()))
    assert(typeof (turn.map ?? false) === 'boolean')
    if (turn.bold !== undefined) assert(typeof turn.bold === 'string' && turn.bold.trim())
    assert(typeof (turn.table ?? false) === 'boolean')
    if (turn.previewSources) assert(Array.isArray(turn.previewSources)
      && turn.previewSources.every(src => typeof src === 'string'))
  }
  for (const values of [markdownIncludes, markdownExcludes]) {
    if (values) assert(Array.isArray(values) && values.every(value => typeof value === 'string'))
  }
}

async function check(page, worker, labels, baseline, printUrl, report, offline) {
  const { turns } = baseline
  const host = page.locator('[data-ampk-ui="continue"]')
  const dialog = host.getByRole('dialog')
  const button = name => host.getByRole('button', { name, exact: true })
  report.step = 'entry'
  await button(labels.entry).click()
  report.step = 'dialog'
  await dialog.waitFor()
  assert.equal(await dialog.getByText(labels.unreadableTurns, { exact: true }).count(), 0)
  const expand = dialog.getByRole('button', { name: labels.expandAnswer, exact: true })
  report.actualTurns = await expand.count()
  assert.equal(report.actualTurns, turns.length)
  const settings = offline && turns.length >= 2 ? await worker.evaluate(() =>
    Object.fromEntries(['title', 'back', 'before', 'after', 'beforePlaceholder', 'afterPlaceholder', 'applyTo', 'markdown', 'pdf', 'empty', 'skip', 'reset', 'confirm']
      .map(key => [key, chrome.i18n.getMessage('settings_' + key)]))) : null
  async function waitForStored(expected) {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      const stored = await worker.evaluate(keys => chrome.storage.local.get(keys), Object.keys(expected))
      if (Object.entries(expected).every(([key, value]) => stored[key] === value)) return
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    assert.deepEqual(await worker.evaluate(keys => chrome.storage.local.get(keys), Object.keys(expected)), expected)
  }
  let collapsedBounds
  if (settings) {
    report.step = 'settings.collapsed'
    collapsedBounds = await dialog.boundingBox()
    assert(collapsedBounds.height >= 560, `Short conversation height: ${collapsedBounds.height}px`)
    const original = page.viewportSize()
    async function checkSmallScreens(footerAction, headerAction) {
      for (const [width, height, margin] of [[900, 600, 24], [640, 480, 16], [844, 260, 24], [375, 450, 0]]) {
        await page.setViewportSize({ width, height })
        const box = await dialog.boundingBox()
        assert.equal(box.height, height - 2 * margin)
        assert.equal(box.y, margin)
        assert(box.x >= 0 && box.x + box.width <= width)
        if (height === 260) {
          await button(footerAction).click({ trial: true })
          await button(headerAction).click({ trial: true })
        }
      }
      await page.setViewportSize(original)
      assert.deepEqual(await dialog.boundingBox(), collapsedBounds)
    }
    await checkSmallScreens(labels.continueIn, settings.title)
    await button(settings.title).click()
    await button(settings.back).waitFor()
    await checkSmallScreens(settings.reset, settings.back)
    assert.deepEqual(await dialog.boundingBox(), collapsedBounds)
    await button(settings.back).click()
    assert.deepEqual(await dialog.boundingBox(), collapsedBounds)
  }
  let images = 0
  report.previewImages = []
  for (const [index, turn] of turns.entries()) {
    report.step = 'preview.question.' + (index + 1)
    await dialog.getByText(turn.question, { exact: true }).waitFor()
    report.step = 'preview.answer.' + (index + 1)
    const trigger = expand.first()
    const content = await trigger.getAttribute('aria-controls')
    await trigger.click()
    const answer = dialog.locator('[id="' + content + '"]')
    await answer.waitFor()
    assert((await answer.innerText()).includes(turn.answer))
    images += turn.images ?? 0
    if (turn.images) {
      report.step = 'preview.images.' + (index + 1)
      const pictures = answer.locator('img[src]')
      report.expectedImages = turn.images
      report.actualImages = await pictures.count()
      report.previewImages.push({ turn: index + 1, expected: turn.images, actual: report.actualImages })
      assert(report.actualImages >= turn.images)
      if (turn.previewSources) {
        assert.deepEqual(await pictures.evaluateAll(nodes => nodes.map(node => node.src)), turn.previewSources)
      }
      delete report.expectedImages
      delete report.actualImages
    }
    if (turn.map) {
      report.step = 'preview.map.' + (index + 1)
      await answer.locator('img[src*="/maps/vt/"]').first().waitFor({ state: 'attached' })
    }
    if (turn.orderedItems || turn.bold) {
      report.step = 'preview.format.' + (index + 1)
      if (turn.orderedItems) assert(await answer.locator('ol > li').count() >= turn.orderedItems)
      if (turn.bold) await answer.locator('strong').filter({ hasText: turn.bold }).first().waitFor()
    }
    if (turn.table) {
      report.step = 'preview.table.' + (index + 1)
      const table = answer.locator('table').first()
      await table.waitFor()
      for (const cell of turn.tableCells ?? []) assert((await table.innerText()).includes(cell))
    }
  }

  async function save(label) {
    await button(labels.continueIn).click()
    await host.getByRole('menuitem', { name: labels.saveAs, exact: true }).hover()
    await host.getByRole('menuitem', { name: label, exact: true }).click()
  }

  report.step = 'markdown.download'
  const [file] = await Promise.all([page.waitForEvent('download'), save(labels.markdown)])
  assert(file.suggestedFilename().endsWith('.md'))
  const markdown = await readFile(await file.path(), 'utf8')
  const blocks = markdown.split(/^## Turn (\d+)\n\nQuestion: /m)
  assert.equal(blocks.length, turns.length * 2 + 1)
  for (const [index, turn] of turns.entries()) {
    report.step = 'markdown.turn.' + (index + 1)
    assert.equal(Number(blocks[index * 2 + 1]), index + 1)
    const [question, answer] = blocks[index * 2 + 2].split('\n\nAnswer:\n\n')
    assert.equal(question, turn.question)
    assert(answer.includes(turn.answer))
    assert([...answer.matchAll(/!\[.*?\]\(<?https?:\/\//g)].length >= (turn.images ?? 0))
    assert([...answer.matchAll(/(?<!!)\[[^\]]+\]\(<?https?:\/\//g)].length >= (turn.links ?? 0))
    for (const cell of turn.tableCells ?? []) assert(answer.includes(cell))
    if (turn.map) assert.match(answer, /!\[.*?\]\(https:\/\/[^/]+\/maps\/vt\//)
    if (turn.orderedItems) assert([...answer.matchAll(/^\d+\. /gm)].length >= turn.orderedItems)
    if (turn.bold) assert(answer.includes('**' + turn.bold + '**'))
    if (turn.table) assert.match(answer, /^\|[ :|-]*---[ :|-]*\|$/m)
  }
  for (const value of baseline.markdownIncludes ?? []) assert(markdown.includes(value))
  for (const value of baseline.markdownExcludes ?? []) assert(!markdown.includes(value))

  report.step = 'pdf.open'
  // Observe the extension's automatic print request without opening a system dialog.
  await page.context().addInitScript(() => {
    if (location.protocol === 'chrome-extension:' && location.pathname === '/ai-mode-print.html') {
      window.print = () => { document.documentElement.dataset.printRequested = 'yes' }
    }
  })
  const [preview] = await Promise.all([
    page.context().waitForEvent('page', async tab => {
      // On first install the welcome page can arrive during this check.
      return tab.waitForURL(url => url.href.split('#')[0] === printUrl, { waitUntil: 'commit' })
        .then(() => true, () => false)
    }),
    save(labels.pdf),
  ])
  report.step = 'pdf.content'
  const article = preview.locator('article')
  await article.waitFor()
  const body = await article.innerText()
  for (const turn of turns) assert(body.includes(turn.question) && body.includes(turn.answer))
  const printImages = article.locator('img[src]')
  assert(await printImages.count() >= images)
  if (offline) await printImages.evaluateAll(nodes => Promise.all(nodes.map(node => node.decode())))
  report.step = 'pdf.render'
  await preview.locator('html[data-print-requested="yes"]').waitFor({ state: 'attached', timeout: 12000 })
  assert((await preview.pdf()).toString('ascii', 0, 5) === '%PDF-')
  if (!settings) return

  report.step = 'settings'
  await preview.close()
  const first = dialog.getByRole('checkbox', { name: turns[0].question, exact: true })
  await dialog.getByText(turns[0].question, { exact: true }).click()
  assert.equal(await first.isChecked(), false)
  const bounds = await dialog.boundingBox()
  report.dialogHeights = { collapsed: collapsedBounds.height, expanded: bounds.height }
  const maxHeight = await dialog.evaluate(node => parseFloat(getComputedStyle(node).maxHeight))
  if (turns.some(turn => turn.images) && collapsedBounds.height < maxHeight) {
    assert(bounds.height > collapsedBounds.height, `Expected expanded answers to grow the dialog from ${collapsedBounds.height}px, got ${bounds.height}px`)
  }
  await button(settings.title).click()
  assert.deepEqual(await dialog.boundingBox(), bounds)
  await dialog.getByText(settings.applyTo, { exact: true }).waitFor()
  assert.equal(await dialog.getByRole('checkbox', { checked: true }).count(), 4)
  assert((await dialog.locator('.chakra-dialog__header').boundingBox()).height <= 52)
  for (const [label, visible] of [[settings.before, true], [settings.after, true], [settings.after, false], [settings.before, false]]) {
    await dialog.getByText(label, { exact: true }).click()
    const field = dialog.getByRole('textbox', { name: label })
    await field.waitFor({ state: visible ? 'visible' : 'hidden' })
    if (visible) {
      assert.equal(await field.inputValue(), '')
      assert.equal(await field.getAttribute('placeholder'), label === settings.before ? settings.beforePlaceholder : settings.afterPlaceholder)
    }
    assert.deepEqual(await dialog.boundingBox(), bounds)
    if (label === settings.after && visible) {
      const original = page.viewportSize()
      await page.setViewportSize({ width: 844, height: 260 })
      const shortBox = await dialog.boundingBox()
      assert.equal(shortBox.height, 260 - 48)
      assert.equal(shortBox.y, 24)
      await button(settings.reset).click({ trial: true })
      await button(settings.back).click({ trial: true })
      await page.setViewportSize(original)
      assert.deepEqual(await dialog.boundingBox(), bounds)
    }
  }
  await button(settings.back).click()
  assert.deepEqual(await dialog.boundingBox(), bounds)
  await page.setViewportSize({ width: 900, height: 540 })
  const list = dialog.locator('.chakra-dialog__body').first()
  const offset = await list.evaluate(node => {
    node.scrollTop = 60
    return node.scrollTop
  })
  assert(offset > 0)
  await button(settings.title).click()
  await dialog.getByText(settings.before, { exact: true }).click()
  await dialog.getByRole('textbox').fill('Continue this thread')
  await waitForStored({ 'export.beforeEnabled': true, 'export.before': 'Continue this thread' })
  await page.keyboard.press('Escape')
  await button(labels.continueIn).waitFor()
  assert.equal(await first.isChecked(), false)
  assert.equal(await expand.count(), 0)
  assert.equal(await list.evaluate(node => node.scrollTop), offset)

  report.step = 'settings.popup'
  const popup = await page.context().newPage()
  await popup.goto(new URL('popup.html', printUrl).href)
  const popupButton = name => popup.getByRole('button', { name, exact: true })
  await popup.getByRole('textbox').fill('Keep this question')
  await popupButton(settings.title).click()
  const prompt = popup.getByRole('textbox')
  assert.equal(await prompt.inputValue(), 'Continue this thread')
  await prompt.fill('Read this thread')
  await waitForStored({ 'export.before': 'Read this thread' })
  await popup.getByText(settings.after, { exact: true }).click()
  await popup.getByRole('textbox', { name: settings.after }).fill('After note')
  await waitForStored({ 'export.afterEnabled': true, 'export.after': 'After note' })
  assert((await popup.locator('main').boundingBox()).height <= 600)
  await popup.getByText(settings.pdf, { exact: true }).click({ trial: true })
  await popupButton(settings.reset).click({ trial: true })
  await popupButton(settings.back).click()
  assert.equal(await popup.getByRole('textbox').inputValue(), 'Keep this question')
  await popup.close()
  report.step = 'settings.markdown'

  async function downloadText() {
    const [download] = await Promise.all([page.waitForEvent('download'), save(labels.markdown)])
    return readFile(await download.path(), 'utf8')
  }
  const custom = await downloadText()
  assert(custom.startsWith('Read this thread\n\n# '))
  assert(custom.endsWith('\nAfter note\n'))
  assert(!custom.includes('## Turn 1\n'))
  await dialog.getByText(settings.skip, { exact: true }).click()
  const skipped = await downloadText()
  assert.equal(skipped, custom.slice('Read this thread\n\n'.length, -'\nAfter note\n'.length))
  await dialog.getByText(settings.skip, { exact: true }).click()
  await button(settings.title).click()
  await dialog.getByText(settings.markdown, { exact: true }).click()
  await waitForStored({ 'export.markdown': false })
  await button(settings.back).click()
  assert.equal(await downloadText(), skipped)
  const [pdfPreview] = await Promise.all([
    page.context().waitForEvent('page', async tab => {
      return tab.waitForURL(url => url.href.split('#')[0] === printUrl, { waitUntil: 'commit' })
        .then(() => true, () => false)
    }),
    save(labels.pdf),
  ])
  const pdfArticle = pdfPreview.locator('article')
  await pdfArticle.waitFor()
  const pdfText = await pdfArticle.innerText()
  assert(pdfText.includes('Read this thread') && pdfText.includes('After note'))
  await pdfPreview.close()
  await button(settings.title).click()
  await button(settings.reset).click()
  await button(settings.confirm).click()
  await waitForStored({ 'export.beforeEnabled': false, 'export.before': '', 'export.afterEnabled': false, 'export.after': '', 'export.markdown': true })
  assert.equal(await dialog.getByRole('textbox').count(), 0)
  assert.equal(await dialog.getByRole('checkbox', { checked: true }).count(), 4)
  await button(settings.back).click()
  assert.equal(await dialog.getByText(settings.skip, { exact: true }).count(), 0)
  assert.equal(await first.isChecked(), false)
}

async function setup(report) {
  await mkdir(root, { recursive: true, mode: 0o700 })
  report.step = 'setup'
  // Google may reject sign-in in a browser controlled by an automation driver.
  const browser = spawn(process.env.CHROME_PATH || chromium.executablePath(), [
    '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', 'https://www.google.com/',
  ], { stdio: 'ignore' })
  console.log('Open the test conversation, copy the URL into .ame-monitor/baseline.json and quit this browser.')
  const [code] = await once(browser, 'exit')
  assert.equal(code, 0)
  report.status = 'prepared'
}

function newReport(mode, fixture) {
  return {
    mode, ...(fixture ? { fixture } : {}),
    started: new Date().toISOString(), status: 'blocked', step: 'config',
  }
}

const fixturesRoot = resolve('e2e/fixtures')

function parseArguments(args) {
  const mode = args[0] && !args[0].startsWith('--') ? args.shift() : 'offline'
  assert(['offline', 'setup', 'live'].includes(mode), 'Expected offline, live or setup')
  if (args.length) {
    assert(mode === 'offline' && args.length === 2 && args[0] === '--fixture' && args[1],
      'Usage: pnpm e2e [offline] [--fixture <name or directory>] | live | setup')
  }
  return { mode, selected: args[1] }
}

async function fixtureDirectories(selected) {
  if (selected) {
    const directory = /^[a-z0-9-]+$/.test(selected) ? resolve(fixturesRoot, selected) : resolve(selected)
    return [directory]
  }
  const entries = await readdir(fixturesRoot, { withFileTypes: true })
  const directories = entries.filter(entry => entry.isDirectory()).map(entry => resolve(fixturesRoot, entry.name)).sort()
  assert(directories.length, 'No regression fixtures found')
  return directories
}

async function runBrowserCase(mode, fixture) {
  const offline = mode === 'offline'
  const report = newReport(mode, fixture && basename(fixture))
  let context, page, baseline, beforeCheck
  try {
    baseline = await json(offline ? resolve(fixture, 'expected.json') : resolve(root, 'baseline.json'))
    validate(baseline)
    const fixtureHtml = offline ? await readFile(resolve(fixture, 'page.html'), 'utf8') : undefined
    if (!offline) {
      assert(baseline.turns.some(turn => turn.images > 0))
      report.step = 'profile'
      await access(resolve(profile, 'Default'))
    }

    report.step = 'build'
    const manifest = await json(resolve(extension, 'manifest.json'))
    report.version = manifest.version
    report.buildSha256 = await buildDigest(extension)
    report.step = 'browser'
    context = await chromium.launchPersistentContext(offline ? '' : profile, {
      channel: 'chromium', executablePath: process.env.CHROME_PATH || undefined,
      headless: offline ? process.env.AME_HEADED !== '1' : process.env.AME_HEADED === '0',
      ignoreDefaultArgs: offline ? [] : ['--use-mock-keychain', '--password-store=basic'],
      offline, viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce',
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    })
    context.setDefaultTimeout(offline ? 5000 : 15000)
    report.step = 'worker'
    const worker = context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))
      ?? await context.waitForEvent('serviceworker', w => w.url().startsWith('chrome-extension://'))
    const { version, labels, printUrl } = await worker.evaluate(() => ({
      printUrl: chrome.runtime.getURL('ai-mode-print.html'),
      version: chrome.runtime.getManifest().version,
      labels: Object.fromEntries(['entry', 'continueIn', 'expandAnswer', 'saveAs', 'markdown', 'pdf', 'unreadableTurns']
        .map(key => [key, chrome.i18n.getMessage('aiModeContinue_' + key)])),
    }))
    assert.equal(version, manifest.version)
    assert(Object.values(labels).every(Boolean))
    page = await context.newPage()
    report.step = 'navigation'
    if (offline) {
      await context.route(/^https?:\/\//, route => {
        if (route.request().url() === baseline.url && route.request().isNavigationRequest()) {
          return route.fulfill({
            body: fixtureHtml, contentType: 'text/html; charset=utf-8',
            headers: { 'content-security-policy': "script-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'" },
          })
        }
        if (route.request().resourceType() === 'image') return route.fulfill({
          contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>',
        })
        return route.abort()
      })
    }
    const response = await page.goto(baseline.url, { waitUntil: 'domcontentloaded', timeout: offline ? 15000 : 60000 })
    report.http = response?.status()
    assert(response?.ok() && isSearch(new URL(page.url())))
    report.step = 'conversation.ready'
    report.expectedTurns = baseline.turns.length
    await page.waitForFunction(turns => {
      const text = document.body.innerText
      return turns.every(({ question, answer }) => text.includes(question) && text.includes(answer))
    }, baseline.turns, { polling: 500, timeout: offline ? 5000 : 60000 })
    report.status = 'failed'
    // A known gallery selector is only a readiness hint. An updated host
    // could render its images with different markup and still export them.
    const cards = baseline.turns.reduce((sum, turn) => sum + (turn.galleryImages ?? 0), 0)
    if (!offline && cards) {
      report.step = 'conversation.gallery'
      report.expectedGalleryImages = cards
      const gallery = page.locator('[data-viewer-group] [data-im]')
      await gallery.nth(cards - 1).waitFor({ state: 'attached' }).catch(() => {})
      report.actualGalleryImages = await gallery.count()
    }
    // Keep the DOM immediately before the first extension action in memory.
    // Only persist it when this run fails, even if the page later changes.
    if (!offline) beforeCheck = await capturePage(page, baseline)
    await check(page, worker, labels, baseline, printUrl, report, offline)
    report.status = 'passed'
    report.step = 'complete'
  } catch (error) {
    report.error = error.name
    if (offline) console.error(error)
    else {
      try {
        const snapshots = await captureFailurePages(page, baseline, beforeCheck)
        report.capture = await saveIncident(root, report, baseline, snapshots)
      } catch {
        report.capture = { status: 'error' }
      }
    }
  } finally {
    await context?.close().catch(() => {
      if (report.status === 'passed') {
        report.status = 'blocked'
        report.step = 'browser.close'
      }
    })
  }
  console.log(JSON.stringify(report))
  return report
}

async function recordLive(report) {
  await mkdir(root, { recursive: true, mode: 0o700 })
  const previous = await json(resolve(root, 'latest.json')).catch(() => null)
  for (const name of ['latest', report.status]) {
    await writeFile(resolve(root, name + '.json'), JSON.stringify(report) + '\n', { mode: 0o600 })
  }
  const changed = previous?.status !== report.status || previous?.step !== report.step
  if (process.env.AME_NOTIFY === '1' && changed && (previous || report.status !== 'passed')) {
    const message = report.status + ' · ' + report.step
    execFileSync('/usr/bin/osascript', ['-e', 'display notification "' + message + '" with title "AI Mode Exporter"'])
  }
}

async function main() {
  const { mode, selected } = parseArguments(process.argv.slice(2))
  if (mode === 'setup') {
    const report = newReport(mode)
    try {
      await setup(report)
    } catch (error) {
      report.error = error.name
      process.exitCode = 1
    }
    console.log(JSON.stringify(report))
  } else if (mode === 'live') {
    const report = await runBrowserCase(mode)
    await recordLive(report)
    if (report.status !== 'passed') process.exitCode = 1
  } else {
    const reports = []
    for (const fixture of await fixtureDirectories(selected)) {
      reports.push(await runBrowserCase(mode, fixture))
    }
    const passed = reports.filter(report => report.status === 'passed').length
    console.log(JSON.stringify({ mode, total: reports.length, passed, unsuccessful: reports.length - passed }))
    if (passed !== reports.length) process.exitCode = 1
  }
}

try {
  await main()
} catch (error) {
  console.error(error)
  process.exitCode = 1
}
