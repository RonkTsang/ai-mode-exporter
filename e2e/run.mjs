import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile, access, readdir } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { once } from 'node:events'
import { chromium } from 'playwright-core'
import { capturePage, captureFailurePages, saveIncident } from './capture-dom.mjs'
import { createRunId, writeUnifiedReport } from './report.mjs'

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

async function check(page, worker, labels, baseline, printUrl, report, offline, hooks) {
  const { turns } = baseline
  const host = page.locator('[data-ampk-ui="continue"]')
  const dialog = host.getByRole('dialog')
  const button = name => host.getByRole('button', { name, exact: true })
  report.step = 'entry'
  const entryButton = button(labels.entry)
  await entryButton.waitFor()
  if (hooks?.onEntryReady) {
    await page.waitForTimeout(500)
    await entryButton.scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
    await hooks.onEntryReady(page)
  }
  await entryButton.click()
  report.step = 'dialog'
  await dialog.waitFor()
  assert.equal(await dialog.getByText(labels.unreadableTurns, { exact: true }).count(), 0)
  const expand = dialog.getByRole('button', { name: labels.expandAnswer, exact: true })
  report.actualTurns = await expand.count()
  assert.equal(report.actualTurns, turns.length)
  if (hooks?.onDialogReady) {
    await page.waitForTimeout(250)
    await hooks.onDialogReady(page)
  }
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
  if (!settings) {
    if (hooks?.closePdfPreview) await preview.close()
    return
  }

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
  await dialog.getByText(turns[0].question, { exact: true }).click()
  assert.equal(await first.isChecked(), true)

  await checkTargetTransfers(page, host, worker, labels, markdown, report)
}

const offlineCsp = "script-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"
const targetFixtures = {
  chatgpt: `<!doctype html><html><body>
    <main><form data-chatgpt-composer data-composer-placement="home">
      <div data-composer-markdown role="textbox" contenteditable="true" tabindex="0" style="min-height:32px;min-width:120px"></div>
      <button type="submit" disabled>Send</button>
    </form></main>
  </body></html>`,
  gemini: `<!doctype html><html><body>
    <input-area-v2>
      <simplified-input-menu>
        <gem-icon-button>
          <button type="button" aria-haspopup="menu" aria-expanded="false" style="min-height:32px;min-width:32px">Add</button>
        </gem-icon-button>
      </simplified-input-menu>
      <uploader-file-preview-container></uploader-file-preview-container>
    </input-area-v2>
  </body></html>`,
}

async function checkTargetTransfers(page, host, worker, labels, expectedMarkdown, report) {
  const button = name => host.getByRole('button', { name, exact: true })
  const waitForClearedTransfer = async () => {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      const stored = await worker.evaluate(() => chrome.storage.local.get(null))
      if (!Object.keys(stored).some(key => key.startsWith('aiModeTransfer:'))) return
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    const stored = await worker.evaluate(() => chrome.storage.local.get(null))
    assert.deepEqual(Object.keys(stored).filter(key => key.startsWith('aiModeTransfer:')), [])
  }

  await page.context().addInitScript(() => {
    if (location.origin === 'https://chatgpt.com') {
      const state = { text: null, files: null, submitted: false }
      window.__ameTransferTest = state
      document.addEventListener('click', event => {
        if (event.target instanceof Element && event.target.closest('button[type="submit"]')) state.submitted = true
      }, true)
      document.addEventListener('paste', event => {
        const editor = event.target instanceof Element ? event.target.closest('[data-composer-markdown]') : null
        if (!editor) return
        state.text = event.clipboardData?.getData('text/plain') ?? ''
        state.files = event.clipboardData?.files?.length ?? 0
        editor.textContent = state.text
      }, true)
    } else if (location.origin === 'https://gemini.google.com') {
      const state = { menuOpened: false, name: null, type: null, text: null }
      window.__ameTransferTest = state
      document.addEventListener('click', event => {
        const trigger = event.target instanceof Element ? event.target.closest('button[aria-haspopup="menu"]') : null
        if (!trigger || document.querySelector('[role="menu"]')) return
        state.menuOpened = true
        trigger.setAttribute('aria-expanded', 'true')
        const menu = document.createElement('div')
        menu.setAttribute('role', 'menu')
        const uploader = document.createElement('images-files-uploader')
        const uploadButton = document.createElement('button')
        uploadButton.type = 'button'
        uploadButton.dataset.testId = 'local-images-files-uploader-button'
        uploadButton.textContent = 'Upload'
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = '.md,text/markdown'
        uploader.append(uploadButton, input)
        menu.append(uploader)
        document.body.append(menu)
      }, true)
      document.addEventListener('change', async event => {
        const input = event.target
        if (!(input instanceof HTMLInputElement) || input.type !== 'file') return
        const file = input.files?.[0]
        if (!file) return
        state.name = file.name
        state.type = file.type
        state.text = await file.text()
        const tooltip = document.createElement('div')
        tooltip.id = 'ame-test-file-tooltip'
        tooltip.setAttribute('role', 'tooltip')
        tooltip.textContent = file.name
        document.body.append(tooltip)
        const preview = document.createElement('uploader-file-preview')
        const card = document.createElement('div')
        card.className = 'file-preview-container'
        card.setAttribute('aria-describedby', tooltip.id)
        const attachment = document.createElement('gem-attachment')
        const close = document.createElement('gem-icon-button')
        close.className = 'gem-attachment-close-button'
        attachment.append(close)
        card.append(attachment)
        preview.append(card)
        document.querySelector('uploader-file-preview-container')?.append(preview)
      }, true)
    }
  })

  async function openTarget(targetName, origin, pathname) {
    const dialog = host.getByRole('dialog')
    if (!(await dialog.isVisible())) {
      await button(labels.entry).click()
      await dialog.waitFor()
    }
    await button(labels.continueIn).click()
    const [tab] = await Promise.all([
      page.context().waitForEvent('page', async candidate => {
        return candidate.waitForURL(url => url.origin === origin && url.pathname === pathname, { waitUntil: 'commit' })
          .then(() => true, () => false)
      }),
      host.getByRole('menuitem', { name: targetName, exact: true }).click(),
    ])
    await tab.waitForFunction(() => location.hash === '', null, { timeout: 10000 })
    return tab
  }

  report.step = 'transfer.chatgpt'
  const chatgptTab = await openTarget('ChatGPT', 'https://chatgpt.com', '/')
  const chatgptState = await chatgptTab.evaluate(() => window.__ameTransferTest)
  assert.equal(chatgptState.files, 0)
  assert.equal(chatgptState.submitted, false)
  assert.equal(chatgptState.text, expectedMarkdown)
  await waitForClearedTransfer()
  await chatgptTab.close()

  report.step = 'transfer.gemini'
  const geminiTab = await openTarget('Gemini', 'https://gemini.google.com', '/app')
  const geminiState = await geminiTab.evaluate(() => window.__ameTransferTest)
  assert.equal(geminiState.menuOpened, true)
  assert.equal(geminiState.type, 'text/markdown')
  assert(geminiState.name?.endsWith('.md'))
  assert.equal(geminiState.text, expectedMarkdown)
  await waitForClearedTransfer()
  await geminiTab.close()
}

const setupUrls = {
  google: ['https://www.google.com/'],
  chatgpt: ['https://chatgpt.com/'],
  gemini: ['https://gemini.google.com/app'],
  targets: ['https://chatgpt.com/', 'https://gemini.google.com/app'],
  all: ['https://www.google.com/', 'https://chatgpt.com/', 'https://gemini.google.com/app'],
}

async function setup(report, target = 'google') {
  await mkdir(root, { recursive: true, mode: 0o700 })
  report.step = 'setup'
  report.target = target
  const urls = setupUrls[target]
  // Google/OpenAI may reject sign-in in a browser controlled by an automation driver.
  const browser = spawn(process.env.CHROME_PATH || chromium.executablePath(), [
    '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', ...urls,
  ], { stdio: 'ignore' })
  console.log('Complete sign-in on ' + urls.join(', ') + ' and quit this browser.')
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
  assert(['offline', 'setup', 'live', 'live-targets', 'live-all'].includes(mode), 'Expected offline, live, live-targets, live-all or setup')
  if (mode === 'offline' && args.length) {
    assert(args.length === 2 && args[0] === '--fixture' && args[1],
      'Usage: pnpm e2e [offline] [--fixture <name or directory>] | live | live-targets [--target chatgpt|gemini] | live-all | setup [google|chatgpt|gemini|targets|all]')
    return { mode, selected: args[1] }
  }
  if (mode === 'live-targets' && args.length) {
    assert(args.length === 2 && args[0] === '--target' && ['chatgpt', 'gemini'].includes(args[1]),
      'Usage: pnpm e2e live-targets [--target chatgpt|gemini]')
    return { mode, selected: args[1] }
  }
  if (mode === 'setup' && args.length) {
    assert(args.length === 1 && Object.hasOwn(setupUrls, args[0]),
      'Usage: pnpm e2e setup [google|chatgpt|gemini|targets|all]')
    return { mode, selected: args[0] }
  }
  assert(!args.length, 'Unexpected arguments')
  return { mode, selected: undefined }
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
            headers: { 'content-security-policy': offlineCsp },
          })
        }
        if (route.request().isNavigationRequest()) {
          const url = new URL(route.request().url())
          if (url.origin === 'https://chatgpt.com' && url.pathname === '/') {
            return route.fulfill({
              body: targetFixtures.chatgpt, contentType: 'text/html; charset=utf-8',
              headers: { 'content-security-policy': offlineCsp },
            })
          }
          if (url.origin === 'https://gemini.google.com' && url.pathname === '/app') {
            return route.fulfill({
              body: targetFixtures.gemini, contentType: 'text/html; charset=utf-8',
              headers: { 'content-security-policy': offlineCsp },
            })
          }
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

const liveTargetConfigs = {
  chatgpt: { origin: 'https://chatgpt.com', pathname: '/', url: 'https://chatgpt.com/' },
  gemini: { origin: 'https://gemini.google.com', pathname: '/app', url: 'https://gemini.google.com/app' },
}

function attachmentFilename(title, id) {
  const safeTitle = (title ?? '').replace(/[<>:"/\\|?*\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').trim()
  const base = Array.from(safeTitle).slice(0, 80).join('').replace(/^[. ]+|[. ]+$/g, '')
  return (base || 'AI-' + id.slice(0, 8)) + '.md'
}

async function inspectTargetPage(page, target, expectedFilename, marker) {
  return page.evaluate(({ target, expectedFilename, marker }) => {
    const title = document.title || ''
    const url = new URL(location.href)
    const bodyText = document.body?.innerText || ''
    const isChallenge = /just a moment|attention required|verify you are human|security check/i.test(title)
      || /陷入循环|请进行故障排除|verify you are human|checking your browser/i.test(bodyText)
      || Boolean(document.querySelector('#challenge-running, #challenge-form, iframe[src*="challenges.cloudflare.com"]'))
    const errorToast = document.querySelector('[data-ai-mode-exporter-transfer-status]')
    const hasErrorToast = Boolean(errorToast)

    if (target === 'chatgpt') {
      const editorSelector = 'main form[data-chatgpt-composer][data-composer-placement="home"] [data-composer-markdown][role="textbox"][contenteditable="true"]'
      const editors = Array.from(document.querySelectorAll(editorSelector))
      const visibleEditors = editors.filter(node => node.getClientRects().length > 0 && !node.closest('[inert]'))
      const editor = visibleEditors.length === 1 ? visibleEditors[0] : null
      const form = editor?.closest('form') ?? null
      const hasAttachment = Boolean(form?.querySelector('[data-composer-attachments][data-visible-attachments]'))
      const submitReady = Boolean(form?.querySelector('button[type="submit"]:not([disabled]):not([aria-disabled="true"])'))
      const markerPresent = Boolean(editor?.textContent?.includes(marker))
      const hasLoginLink = url.hostname === 'auth.openai.com' || url.pathname.startsWith('/auth')
        || Boolean(document.querySelector('a[href*="/auth/login"], button[data-testid="login-button"]'))
      return {
        landedOrigin: url.origin,
        landedPath: url.pathname,
        hashCleared: location.hash === '',
        isChallenge,
        hasLoginLink,
        hasErrorToast,
        markerPresent,
        hasAttachment,
        submitReady,
        diagnostics: {
          forms: document.querySelectorAll('main form').length,
          chatgptComposerForms: document.querySelectorAll('main form[data-chatgpt-composer]').length,
          homeComposerForms: document.querySelectorAll('main form[data-chatgpt-composer][data-composer-placement="home"]').length,
          editors: editors.length,
          visibleEditors: visibleEditors.length,
          contentEditables: document.querySelectorAll('main [contenteditable="true"]').length,
          promptTextareas: document.querySelectorAll('#prompt-textarea').length,
        },
      }
    }

    const triggerSelector = 'input-area-v2 simplified-input-menu gem-icon-button > button[aria-haspopup="menu"]'
    const fileInputSelector = '[role="menu"] images-files-uploader:has(button[data-test-id="local-images-files-uploader-button"]) input[type="file"]'
    const attachmentSelector = 'input-area-v2 uploader-file-preview-container uploader-file-preview > .file-preview-container[aria-describedby]:has(> gem-attachment gem-icon-button.gem-attachment-close-button)'
    const triggers = Array.from(document.querySelectorAll(triggerSelector))
    const fileInputs = Array.from(document.querySelectorAll(fileInputSelector))
    const attachments = Array.from(document.querySelectorAll(attachmentSelector))
    const matchingAttachment = attachments.some(card => {
      const ids = card.getAttribute('aria-describedby')?.trim().split(/\s+/) ?? []
      return ids.some(id => {
        const tooltip = document.getElementById(id)
        return tooltip?.getAttribute('role') === 'tooltip' && tooltip.textContent?.trim() === expectedFilename
      })
    })
    const hasLoginLink = url.hostname === 'accounts.google.com'
      || Boolean(document.querySelector('a[href*="accounts.google.com/ServiceLogin"]'))
    return {
      landedOrigin: url.origin,
      landedPath: url.pathname,
      hashCleared: location.hash === '',
      isChallenge,
      hasLoginLink,
      hasErrorToast,
      matchingAttachment,
      diagnostics: {
        inputAreaV2: document.querySelectorAll('input-area-v2').length,
        triggers: triggers.length,
        visibleTriggers: triggers.filter(node => node.getClientRects().length > 0).length,
        menus: document.querySelectorAll('[role="menu"]').length,
        fileInputs: fileInputs.length,
        fileInputAccepts: fileInputs.map(input => input.getAttribute('accept') || ''),
        anyFileInputs: document.querySelectorAll('input[type="file"]').length,
        attachments: attachments.length,
        gemAttachments: document.querySelectorAll('gem-attachment').length,
      },
    }
  }, { target, expectedFilename, marker })
}

async function clearChatGptDraftIfMatches(page, matchesText) {
  const editor = page.locator('main form[data-chatgpt-composer][data-composer-placement="home"] [data-composer-markdown][role="textbox"][contenteditable="true"]')
  if ((await editor.count()) !== 1) return false
  const text = (await editor.innerText().catch(() => '')) || ''
  if (!matchesText(text)) return false
  await editor.click().catch(() => {})
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A').catch(() => {})
  await page.keyboard.press('Backspace').catch(() => {})
  await page.waitForTimeout(500)
  return true
}

async function waitForGeminiUploadSettled(page, expectedFilename, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs
  let last = { uploadSettled: false, uploadingCount: 0, cardText: '' }
  while (Date.now() < deadline) {
    last = await page.evaluate(filename => {
      const cards = Array.from(document.querySelectorAll(
        'input-area-v2 uploader-file-preview-container uploader-file-preview > .file-preview-container[aria-describedby]:has(> gem-attachment gem-icon-button.gem-attachment-close-button)',
      ))
      const match = cards.find(card => {
        const ids = card.getAttribute('aria-describedby')?.trim().split(/\s+/) ?? []
        return ids.some(id => {
          const tooltip = document.getElementById(id)
          return tooltip?.getAttribute('role') === 'tooltip' && tooltip.textContent?.trim() === filename
        })
      })
      if (!match) return { uploadSettled: false, uploadingCount: 0, cardText: '' }
      const uploadingCount = match.querySelectorAll(
        'mat-spinner, [role="progressbar"], [aria-busy="true"], .gem-attachment-content.loading',
      ).length
      const cardText = (match.innerText || '').trim()
      return { uploadSettled: uploadingCount === 0 && cardText.length > 0, uploadingCount, cardText }
    }, expectedFilename).catch(() => last)
    if (last.uploadSettled) return last
    await page.waitForTimeout(300)
  }
  return last
}

async function waitAndVerifyTarget({ page, worker, target, key, expectedFilename, marker, isLongPaste, httpStatus, timeoutMs = 30000 }) {
  const cfg = liveTargetConfigs[target]
  const deadline = Date.now() + timeoutMs
  let state
  while (Date.now() < deadline) {
    state = await inspectTargetPage(page, target, expectedFilename, marker).catch(() => null)
    if (state) {
      if (state.isChallenge) break
      if (state.landedOrigin !== cfg.origin) break
      if (state.hasErrorToast) break
      if (state.hashCleared) break
    }
    await new Promise(resolve => setTimeout(resolve, 400))
  }
  state = state ?? await inspectTargetPage(page, target, expectedFilename, marker).catch(() => null)
  const stored = key ? await worker.evaluate(k => chrome.storage.local.get(k), key) : {}
  const result = {
    status: 'blocked',
    step: 'import',
    storageCleared: key ? !Object.hasOwn(stored, key) : false,
    isLongPaste: Boolean(isLongPaste),
    ...(httpStatus !== undefined ? { http: httpStatus } : {}),
  }
  if (state) {
    result.landedOrigin = state.landedOrigin
    result.landedPath = state.landedPath
    result.hashCleared = state.hashCleared
    result.hasErrorToast = state.hasErrorToast
    result.diagnostics = state.diagnostics
  }
  if (!state) {
    result.reason = httpStatus === 403 || httpStatus === 429 ? 'challenge' : 'page-unavailable'
  } else if (state.isChallenge || ((httpStatus === 403 || httpStatus === 429) && !state.diagnostics.visibleEditors && !state.diagnostics.visibleTriggers)) {
    result.reason = 'challenge'
  } else if (state.landedOrigin !== cfg.origin) {
    result.reason = 'login-or-redirect'
  } else if (target === 'chatgpt') {
    result.markerPresent = state.markerPresent
    result.hasAttachment = state.hasAttachment
    result.submitReady = state.submitReady
    const contentImported = state.markerPresent || (state.hasAttachment && state.submitReady)
    if (state.hashCleared && result.storageCleared && !state.hasErrorToast && contentImported) {
      result.status = 'passed'
      result.step = 'complete'
    } else if (state.hasLoginLink && state.diagnostics.visibleEditors === 0) {
      result.reason = 'login-required'
    } else {
      result.status = 'failed'
      result.reason = state.hasErrorToast ? 'transfer-error-toast' : 'draft-not-imported'
    }
  } else {
    result.matchingAttachment = state.matchingAttachment
    if (state.hashCleared && result.storageCleared && !state.hasErrorToast && state.matchingAttachment) {
      const upload = await waitForGeminiUploadSettled(page, expectedFilename, 15000)
      result.uploadSettled = upload.uploadSettled
      result.cardText = upload.cardText
      if (result.diagnostics) result.diagnostics.uploadingCount = upload.uploadingCount
      result.status = 'passed'
      result.step = 'complete'
    } else if (state.hasLoginLink && state.diagnostics.visibleTriggers === 0) {
      result.reason = 'login-required'
    } else {
      result.status = 'failed'
      result.reason = state.hasErrorToast ? 'transfer-error-toast' : 'attachment-not-imported'
    }
  }
  return result
}

async function runLiveTargets(selected) {
  const targets = selected ? [selected] : ['chatgpt', 'gemini']
  const report = newReport('live-targets')
  report.targets = {}
  let context
  try {
    report.step = 'profile'
    await access(resolve(profile, 'Default'))
    report.step = 'build'
    const manifest = await json(resolve(extension, 'manifest.json'))
    report.version = manifest.version
    report.buildSha256 = await buildDigest(extension)
    report.step = 'browser'
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium', executablePath: process.env.CHROME_PATH || undefined,
      headless: process.env.AME_HEADED === '0',
      ignoreDefaultArgs: ['--use-mock-keychain', '--password-store=basic'],
      viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce',
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    })
    context.setDefaultTimeout(15000)
    report.step = 'worker'
    const worker = context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))
      ?? await context.waitForEvent('serviceworker', w => w.url().startsWith('chrome-extension://'))
    const workerVersion = await worker.evaluate(() => chrome.runtime.getManifest().version)
    assert.equal(workerVersion, manifest.version)

    for (const target of targets) {
      const cfg = liveTargetConfigs[target]
      const targetReport = { status: 'blocked', step: 'prepare' }
      report.targets[target] = targetReport
      const id = randomUUID()
      const key = 'aiModeTransfer:' + id
      const marker = 'AME-LIVE-CHECK-' + id.slice(0, 8)
      const title = 'AI Mode Exporter Live Check'
      const text = '# ' + title + '\n\n' + marker + '\n\nDraft-only regression check. Do not send.'
      const expectedFilename = attachmentFilename(title, id)
      let page
      try {
        await worker.evaluate(({ key, value }) => chrome.storage.local.set({ [key]: value }), {
          key,
          value: { target, text, title, createdAt: Date.now() },
        })
        page = await context.newPage()
        targetReport.step = 'navigation'
        const response = await page.goto(cfg.url + '#ai-mode-exporter=' + id, {
          waitUntil: 'domcontentloaded',
          timeout: 60000,
        })
        const verified = await waitAndVerifyTarget({
          page, worker, target, key, expectedFilename, marker, isLongPaste: false, httpStatus: response?.status(), timeoutMs: 25000,
        })
        Object.assign(targetReport, verified, { http: response?.status() })
        if (target === 'chatgpt' && verified.status === 'passed') {
          await clearChatGptDraftIfMatches(page, text => text.includes(marker))
        }
      } catch (error) {
        targetReport.error = error.name
        targetReport.status = targetReport.step === 'navigation' ? 'blocked' : 'failed'
      } finally {
        await worker.evaluate(k => chrome.storage.local.remove(k), key).catch(() => {})
        await page?.close().catch(() => {})
      }
    }

    const statuses = targets.map(t => report.targets[t].status)
    report.status = statuses.every(s => s === 'passed')
      ? 'passed'
      : statuses.some(s => s === 'failed') ? 'failed' : 'blocked'
    report.step = 'complete'
  } catch (error) {
    report.error = error.name
  } finally {
    await context?.close().catch(() => {})
  }
  await mkdir(root, { recursive: true, mode: 0o700 })
  await writeFile(resolve(root, 'targets-latest.json'), JSON.stringify(report) + '\n', { mode: 0o600 })
  console.log(JSON.stringify(report))
  return report
}

async function runLiveAll() {
  const startedAt = Date.now()
  const runId = createRunId(new Date(startedAt))
  const runDir = resolve(root, 'runs', runId)
  await mkdir(runDir, { recursive: true, mode: 0o700 })
  const report = {
    mode: 'live-all',
    runId,
    started: new Date(startedAt).toISOString(),
    status: 'blocked',
    step: 'config',
    steps: [],
    screenshots: [],
  }
  const addStep = (id, label, status, details, reason) => {
    report.steps.push({ id, label, status, ...(reason ? { reason } : {}), ...(details ? { details } : {}) })
  }
  const takeScreenshot = async (targetPage, file, label, status) => {
    try {
      await targetPage.screenshot({ path: resolve(runDir, file), fullPage: false })
      report.screenshots.push({ file, label, status })
    } catch {
      addStep('screenshot-' + file, '截图失败：' + label, 'failed', { file })
    }
  }

  let context, page, worker, baseline
  try {
    baseline = await json(resolve(root, 'baseline.json'))
    validate(baseline)
    assert(baseline.turns.some(turn => turn.images > 0))
    report.step = 'profile'
    await access(resolve(profile, 'Default'))
    report.step = 'build'
    const manifest = await json(resolve(extension, 'manifest.json'))
    report.version = manifest.version
    report.buildSha256 = await buildDigest(extension)
    report.step = 'browser'
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium', executablePath: process.env.CHROME_PATH || undefined,
      headless: process.env.AME_HEADED === '0',
      ignoreDefaultArgs: ['--use-mock-keychain', '--password-store=basic'],
      viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce',
      args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension],
    })
    context.setDefaultTimeout(15000)
    report.step = 'worker'
    worker = context.serviceWorkers().find(w => w.url().startsWith('chrome-extension://'))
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
    const response = await page.goto(baseline.url, { waitUntil: 'domcontentloaded', timeout: 60000 })
    report.http = response?.status()
    assert(response?.ok() && isSearch(new URL(page.url())))
    report.step = 'conversation.ready'
    report.expectedTurns = baseline.turns.length
    await page.waitForFunction(turns => {
      const text = document.body.innerText
      return turns.every(({ question, answer }) => text.includes(question) && text.includes(answer))
    }, baseline.turns, { polling: 500, timeout: 60000 })
    const cards = baseline.turns.reduce((sum, turn) => sum + (turn.galleryImages ?? 0), 0)
    if (cards) {
      report.step = 'conversation.gallery'
      report.expectedGalleryImages = cards
      const gallery = page.locator('[data-viewer-group] [data-im]')
      await gallery.nth(cards - 1).waitFor({ state: 'attached' }).catch(() => {})
      report.actualGalleryImages = await gallery.count()
    }

    const aiModeReport = { status: 'failed', step: 'entry' }
    let entryCaptured = false
    let dialogCaptured = false
    try {
      await check(page, worker, labels, baseline, printUrl, aiModeReport, false, {
        closePdfPreview: true,
        onEntryReady: async targetPage => {
          await takeScreenshot(targetPage, '01-ai-mode-entry.png', 'AI Mode 页面（可见 Continue 入口按钮）', 'passed')
          entryCaptured = true
          addStep('ai-mode-entry', 'AI Mode 入口按钮', 'passed', { http: report.http, turns: baseline.turns.length })
        },
        onDialogReady: async targetPage => {
          await takeScreenshot(targetPage, '02-export-dialog.png', '导出窗口（可见对话轮次与 Continue in 按钮）', 'passed')
          dialogCaptured = true
          addStep('export-dialog', '导出窗口', 'passed', { actualTurns: aiModeReport.actualTurns })
        },
      })
      aiModeReport.status = 'passed'
      aiModeReport.step = 'complete'
      addStep('ai-mode-export', 'AI Mode 预览 / Markdown / PDF', 'passed', {
        actualTurns: aiModeReport.actualTurns,
        actualGalleryImages: report.actualGalleryImages,
        previewImages: aiModeReport.previewImages,
      })
    } catch (error) {
      if (!entryCaptured) await takeScreenshot(page, '01-ai-mode-entry.png', 'AI Mode 页面（异常）', 'failed')
      else if (!dialogCaptured) await takeScreenshot(page, '02-export-dialog.png', '导出窗口（异常）', 'failed')
      addStep('ai-mode-export', 'AI Mode 入口与导出', 'failed', { step: aiModeReport.step, error: error.name })
    }

    const host = page.locator('[data-ampk-ui="continue"]')
    const dialog = host.getByRole('dialog')
    const button = name => host.getByRole('button', { name, exact: true })
    const targetSpecs = [
      { target: 'gemini', menu: 'Gemini', file: '03-gemini-draft.png', label: 'Gemini 导入草稿（.md 附件，未发送）' },
      { target: 'chatgpt', menu: 'ChatGPT', file: '04-chatgpt-draft.png', label: 'ChatGPT 导入草稿（未发送）' },
    ]

    for (const spec of targetSpecs) {
      const cfg = liveTargetConfigs[spec.target]
      let targetPage
      let transferKey
      let transferId
      try {
        await page.bringToFront()
        if (!(await dialog.isVisible())) {
          await button(labels.entry).click()
          await dialog.waitFor()
        }
        const beforeKeys = new Set(Object.keys(await worker.evaluate(() => chrome.storage.local.get(null)))
          .filter(k => k.startsWith('aiModeTransfer:')))
        await button(labels.continueIn).click()
        const [opened] = await Promise.all([
          context.waitForEvent('page', async candidate => {
            return candidate.waitForURL(url => url.origin === cfg.origin, { waitUntil: 'commit' })
              .then(() => true, () => false)
          }),
          host.getByRole('menuitem', { name: spec.menu, exact: true }).click(),
        ])
        targetPage = opened
        const initialHash = new URL(targetPage.url()).hash
        const match = initialHash.match(/ai-mode-exporter=([^&]+)/)
        transferId = match?.[1]
        if (transferId) {
          transferKey = 'aiModeTransfer:' + transferId
        } else {
          const allNow = await worker.evaluate(() => chrome.storage.local.get(null))
          const created = Object.keys(allNow).find(k => k.startsWith('aiModeTransfer:') && !beforeKeys.has(k))
          if (created) {
            transferKey = created
            transferId = created.slice('aiModeTransfer:'.length)
          }
        }
        const storedRecord = transferKey ? (await worker.evaluate(k => chrome.storage.local.get(k), transferKey))[transferKey] : undefined
        const expectedFilename = transferId ? attachmentFilename(storedRecord?.title, transferId) : ''
        const isLongPaste = (storedRecord?.text?.length ?? 0) > 10_000
        const marker = baseline.turns[0].question

        let verified = await waitAndVerifyTarget({
          page: targetPage,
          worker,
          target: spec.target,
          key: transferKey,
          expectedFilename,
          marker,
          isLongPaste,
          timeoutMs: isLongPaste ? 45000 : 30000,
        })
        // Previous live-targets runs may leave an unsent synthetic draft persisted by ChatGPT.
        if (spec.target === 'chatgpt' && verified.status === 'failed' && verified.reason === 'transfer-error-toast') {
          const clearedStale = await clearChatGptDraftIfMatches(targetPage, text => text.includes('AME-LIVE-CHECK-'))
          if (clearedStale) {
            const retryButton = targetPage.locator('[data-ai-mode-exporter-transfer-status]').getByRole('button', { name: /retry/i })
            if ((await retryButton.count()) === 1) {
              await retryButton.click()
              verified = await waitAndVerifyTarget({
                page: targetPage,
                worker,
                target: spec.target,
                key: transferKey,
                expectedFilename,
                marker,
                isLongPaste,
                timeoutMs: isLongPaste ? 45000 : 30000,
              })
            }
          }
        }
        if (verified.status === 'passed') await targetPage.waitForTimeout(500)
        await takeScreenshot(targetPage, spec.file, spec.label, verified.status)
        if (spec.target === 'chatgpt' && verified.status === 'passed') {
          await clearChatGptDraftIfMatches(targetPage, text => text.includes(marker))
        }
        addStep('target-' + spec.target, spec.menu + ' 跳转与草稿校验', verified.status, {
          landedPath: verified.landedPath,
          hashCleared: verified.hashCleared,
          storageCleared: verified.storageCleared,
          isLongPaste: verified.isLongPaste,
          ...(spec.target === 'chatgpt'
            ? { markerPresent: verified.markerPresent, hasAttachment: verified.hasAttachment, submitReady: verified.submitReady }
            : { matchingAttachment: verified.matchingAttachment, uploadSettled: verified.uploadSettled, cardText: verified.cardText }),
          diagnostics: verified.diagnostics,
        }, verified.reason)
      } catch (error) {
        if (targetPage) await takeScreenshot(targetPage, spec.file, spec.label, 'failed')
        addStep('target-' + spec.target, spec.menu + ' 跳转与草稿校验', 'failed', { error: error.name })
      } finally {
        if (transferKey) await worker.evaluate(k => chrome.storage.local.remove(k), transferKey).catch(() => {})
        await targetPage?.close().catch(() => {})
      }
    }

    const statuses = report.steps.map(s => s.status)
    report.status = statuses.every(s => s === 'passed')
      ? 'passed'
      : statuses.some(s => s === 'failed') ? 'failed' : 'blocked'
    report.step = 'complete'
  } catch (error) {
    report.error = error.name
    if (page) await takeScreenshot(page, '00-error.png', '前置阶段异常页面', report.status)
    addStep(report.step, '前置阶段', report.status, { error: error.name, http: report.http })
  } finally {
    await context?.close().catch(() => {})
  }

  report.durationMs = Date.now() - startedAt
  const { jsonPath, htmlPath } = await writeUnifiedReport(root, runDir, report)
  console.log(JSON.stringify({
    mode: report.mode,
    runId: report.runId,
    status: report.status,
    version: report.version,
    buildSha256: report.buildSha256,
    durationMs: report.durationMs,
    steps: report.steps.map(s => ({ id: s.id, status: s.status, ...(s.reason ? { reason: s.reason } : {}) })),
    reportJson: jsonPath,
    reportHtml: htmlPath,
  }))
  return report
}

async function main() {
  const { mode, selected } = parseArguments(process.argv.slice(2))
  if (mode === 'setup') {
    const report = newReport(mode)
    try {
      await setup(report, selected || 'google')
    } catch (error) {
      report.error = error.name
      process.exitCode = 1
    }
    console.log(JSON.stringify(report))
  } else if (mode === 'live') {
    const report = await runBrowserCase(mode)
    await recordLive(report)
    if (report.status !== 'passed') process.exitCode = 1
  } else if (mode === 'live-targets') {
    const report = await runLiveTargets(selected)
    if (report.status !== 'passed') process.exitCode = 1
  } else if (mode === 'live-all') {
    const report = await runLiveAll()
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
