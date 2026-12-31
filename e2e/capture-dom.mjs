import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

// Runs in the host page's browser realm. Do not reference extension selectors;
// a changed selector must never prevent capture of the conversation itself.
export function sanitizePage({ turns }) {
  const maxNodes = 50_000
  const maxText = 2_000_000
  const maxHtml = 8_000_000
  const body = document.body
  if (!body) return { reason: 'no-body' }

  // Only capture a deliberately configured test conversation. A sign-in page,
  // unrelated search or challenge may contain account information.
  const visibleText = body.innerText
  const matchedQuestions = turns.filter(turn => visibleText.includes(turn.question)).length
  if (!matchedQuestions) return { reason: 'test-conversation-not-visible' }

  const anchors = [...new Set(turns.flatMap(turn => [
    turn.question, turn.answer, turn.bold, ...(turn.tableCells ?? []),
  ]).filter(Boolean))]
  const omittedTags = new Set(['script', 'style', 'link', 'meta', 'base', 'iframe', 'frame',
    'object', 'embed', 'noscript', 'template', 'svg', 'math', 'canvas'])
  const nodes = []
  const texts = []
  let textSize = 0
  function collect(node) {
    if (nodes.length >= maxNodes || textSize > maxText) throw new Error('capture-limit')
    if (node.nodeType === Node.TEXT_NODE) {
      nodes.push(node)
      texts.push(node)
      textSize += (node.nodeValue ?? '').length
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.hasAttribute('data-ampk-host')) return
    nodes.push(node)
    // Keep inert element shells where they affect neighboring structure.
    // Their executable or foreign-namespace children cannot be replayed safely.
    if (!omittedTags.has(node.localName) && !['textarea', 'input'].includes(node.localName)) {
      for (const child of node.childNodes) collect(child)
    }
  }
  try {
    collect(body)
  } catch {
    return { reason: 'capture-limit' }
  }
  if (textSize > maxText) return { reason: 'capture-limit' }

  // Mark the exact test strings in the concatenated text so a question or
  // answer split between inline elements is preserved across node boundaries.
  // Other text retains whitespace, punctuation and character classes only.
  function redactText(text) {
    const keep = new Uint8Array(text.length)
    for (const anchor of anchors) {
      let match = text.indexOf(anchor)
      while (match !== -1) {
        keep.fill(1, match, match + anchor.length)
        match = text.indexOf(anchor, match + anchor.length)
      }
    }
    let offset = 0
    return Array.from(text, character => {
      const retained = keep[offset]
      offset += character.length
      if (retained || /[\s\p{P}\p{S}]/u.test(character)) return character
      if (/\p{Script=Han}/u.test(character)) return '文'.repeat(character.length)
      return (/\p{N}/u.test(character) ? '0' : 'x').repeat(character.length)
    }).join('')
  }
  const redacted = redactText(texts.map(node => node.nodeValue ?? '').join(''))
  const textValues = new Map()
  let textOffset = 0
  for (const node of texts) {
    const length = (node.nodeValue ?? '').length
    textValues.set(node, redacted.slice(textOffset, textOffset + length))
    textOffset += length
  }

  const aliases = new Map()
  const urls = new Map()
  const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jWZkAAAAASUVORK5CYII='
  function alias(value) {
    if (!value) return ''
    if (!aliases.has(value)) aliases.set(value, 'ref-' + (aliases.size + 1))
    return aliases.get(value)
  }
  function resource(value) {
    if (!value.trim()) return value.trim()
    if (/^data:image\//i.test(value)) return pixel
    if (/^blob:/i.test(value)) return 'blob:https://example.invalid/' + alias(value)
    let url
    try {
      url = new URL(value, document.baseURI)
    } catch {
      return 'about:blank'
    }
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return 'about:blank'

    if (!urls.has(url.href)) urls.set(url.href, urls.size + 1)
    const path = url.pathname.includes('/maps/vt/')
      ? '/maps/vt/fixture-' + urls.get(url.href)
      : '/fixture-resource/' + urls.get(url.href)
    if (/^https?:\/\//i.test(value)) return url.protocol + '//example.invalid' + path
    if (value.startsWith('//')) return '//example.invalid' + path
    // Keep a relative URL relative. Image-card metadata accepts absolute web URLs only.
    return value.startsWith('/') ? path : path.slice(1)
  }

  // Google stores nested image metadata in data-im. Keep container shapes,
  // numeric field keys, nulls and URL schemes while replacing their values.
  const structuralToken = /^[A-Za-z0-9_-]{1,64}$/
  const metadataKey = /^(?:[0-9]{1,8}|[a-zA-Z][a-zA-Z0-9_-]{0,31})$/
  let metadataOmitted = 0
  function metadata(value) {
    if (value.length > 64_000) {
      metadataOmitted++
      return alias(value)
    }
    let parsed
    try {
      parsed = JSON.parse(value)
    } catch {
      return alias(value) // Remains invalid JSON, including malformed data-im.
    }
    let count = 0
    function clean(entry, depth) {
      if (++count > 4_000 || depth > 24) throw new Error('metadata-limit')
      if (typeof entry === 'string') {
        return /^(?:https?:|data:|blob:|javascript:|\/)/i.test(entry) ? resource(entry) : alias(entry)
      }
      if (Array.isArray(entry)) return entry.map(item => clean(item, depth + 1))
      if (entry && typeof entry === 'object') {
        return Object.fromEntries(Object.entries(entry).map(([key, item]) => [
          metadataKey.test(key) ? key : alias(key), clean(item, depth + 1),
        ]))
      }
      if (typeof entry === 'number' && Math.abs(entry) > 100_000) return 100_001
      return entry
    }
    try {
      return JSON.stringify(clean(parsed, 0))
    } catch {
      metadataOmitted++
      return alias(value)
    }
  }

  const structuralAttributes = new Set([
    'role', 'data-xid', 'data-container-id', 'data-artifact-type', 'data-component',
    'data-role', 'data-testid', 'data-type', 'jsname', 'jscontroller',
  ])
  const tokenAttributes = new Set([
    'aria-level', 'aria-hidden', 'aria-expanded', 'aria-haspopup', 'aria-checked', 'aria-selected',
    'aria-disabled', 'aria-live', 'aria-busy', 'aria-current', 'aria-orientation', 'tabindex',
    'colspan', 'rowspan', 'width', 'height', 'type', 'loading', 'decoding', 'dir', 'lang',
  ])
  const referenceAttributes = new Set(['id', 'for', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'aria-owns'])
  const textAttributes = new Set(['alt', 'aria-label', 'aria-description', 'title', 'placeholder'])
  const booleanAttributes = new Set(['hidden', 'disabled', 'inert', 'multiple', 'checked', 'selected', 'readonly'])
  const documentCopy = document.implementation.createHTMLDocument(redactText(document.title))
  documentCopy.documentElement.lang = structuralToken.test(document.documentElement.lang)
    ? document.documentElement.lang : ''
  function copyAttributes(element, target) {
    // Preserve semantic tokens, structural classes and attribute presence;
    // session-bearing identifiers, URLs and arbitrary values use local aliases.
    for (const { name, value } of element.attributes) {
      if (structuralAttributes.has(name)) {
        target.setAttribute(name, value.split(/\s+/).map(token => structuralToken.test(token) ? token : alias(token)).join(' '))
      } else if (name === 'class') {
        target.setAttribute(name, value.split(/\s+/).map(token => structuralToken.test(token) ? token : alias(token)).join(' '))
      } else if (tokenAttributes.has(name)) {
        target.setAttribute(name, /^[-\w]{0,32}$/.test(value) ? value : alias(value))
      } else if (referenceAttributes.has(name)) {
        target.setAttribute(name, value.split(/\s+/).map(alias).join(' '))
      } else if (textAttributes.has(name)) {
        target.setAttribute(name, redactText(value))
      } else if (booleanAttributes.has(name)) {
        target.setAttribute(name, '')
      } else if (name === 'src' || name === 'href') {
        if (['img', 'source', 'a', 'area'].includes(element.localName)) target.setAttribute(name, resource(value))
      } else if (name === 'srcset' && ['img', 'source'].includes(element.localName)) {
        // Preserve the actual selected image when the host used responsive images.
        const chosen = element.currentSrc || element.getAttribute('src') || ''
        target.setAttribute(name, chosen ? resource(chosen) : '')
      } else if (name === 'data-im' || (name.startsWith('data-') && /^\s*[\[{]/.test(value))) {
        target.setAttribute(name, metadata(value))
      } else if (/^(?:data|aria|js)-?[a-z][a-z0-9_-]{0,70}$/.test(name)) {
        const safeValue = ['true', 'false', '0', '1'].includes(value) ? value : alias(value)
        target.setAttribute(name, safeValue)
      }
    }
    const style = getComputedStyle(element)
    // Keep CSS-hidden content CSS-hidden, without introducing a [hidden] match
    // that the original parser would not have seen.
    const visibility = []
    if (style.display === 'none') visibility.push('display:none')
    if (style.visibility === 'hidden' || style.visibility === 'collapse') visibility.push('visibility:' + style.visibility)
    if (style.contentVisibility === 'hidden') visibility.push('content-visibility:hidden')
    if (visibility.length) target.setAttribute('style', visibility.join(';'))
  }
  const included = new Set(nodes)
  function copy(node) {
    if (!included.has(node)) return null
    if (node.nodeType === Node.TEXT_NODE) return documentCopy.createTextNode(textValues.get(node))
    const name = node.localName
    if (!/^[a-z][a-z0-9-]*$/.test(name)) return null
    // These tags are represented by inert shells with their tag and safe
    // attributes preserved. In particular no Google scripts or CSS execute.
    const target = documentCopy.createElement(name)
    if (name === 'script') target.type = 'application/x-fixture'
    if (!['meta', 'base', 'link', 'iframe', 'frame', 'object', 'embed', 'script', 'style'].includes(name)) {
      copyAttributes(node, target)
    }
    for (const child of node.childNodes) {
      const copied = copy(child)
      if (copied) target.append(copied)
    }
    return target
  }
  const copiedBody = copy(body)
  documentCopy.body.replaceWith(copiedBody)
  const charset = documentCopy.createElement('meta')
  charset.setAttribute('charset', 'utf-8')
  documentCopy.head.prepend(charset)
  const html = '<!doctype html>\n' + documentCopy.documentElement.outerHTML
  if (html.length > maxHtml) return { reason: 'capture-limit' }
  return {
    html,
    nodes: nodes.length,
    matchedQuestions,
    matchedAnswers: turns.filter(turn => visibleText.includes(turn.answer)).length,
    metadataOmitted,
  }
}

export async function capturePage(page, baseline) {
  if (!page || !baseline || page.isClosed()) return { reason: 'page-unavailable' }
  const url = new URL(page.url())
  if (url.origin !== 'https://www.google.com' || url.pathname !== '/search' || url.searchParams.get('udm') !== '50') {
    return { reason: 'not-ai-mode' }
  }
  let timer
  try {
    // A crashed or unresponsive host tab must not prevent the failure report.
    return await Promise.race([
      page.evaluate(sanitizePage, { turns: baseline.turns }),
      new Promise(resolve => { timer = setTimeout(() => resolve({ reason: 'capture-timeout' }), 8000) }),
    ])
  } catch {
    return { reason: 'capture-error' }
  } finally {
    clearTimeout(timer)
  }
}

export async function captureFailurePages(page, baseline, beforeCheck) {
  const snapshots = { 'before-check': beforeCheck }
  const atFailure = await capturePage(page, baseline)
  if (page && !page.isClosed()) {
    const dialog = page.locator('[data-ampk-ui="continue"]').getByRole('dialog').first()
    if (await dialog.isVisible().catch(() => false)) {
      // The extension's modal can mark Google ancestors aria-hidden. An
      // exact copy is useful evidence, but starting a new run in that state
      // would introduce a failure that was not present before the click.
      if (atFailure.html) {
        atFailure.replayable = false
        atFailure.context = 'extension-dialog-open'
      }
      snapshots['at-failure'] = atFailure
      try {
        // Escape first dismisses an open menu and then the dialog. The raw
        // failure evidence has already been captured before these actions.
        for (let attempt = 0; attempt < 2 && await dialog.isVisible(); attempt++) {
          await page.keyboard.press('Escape')
          await dialog.waitFor({ state: 'hidden', timeout: 2000 }).catch(() => {})
        }
        if (await dialog.isVisible()) {
          snapshots['after-dismiss'] = { reason: 'extension-dialog-still-open' }
        } else {
          snapshots['after-dismiss'] = await capturePage(page, baseline)
        }
      } catch {
        snapshots['after-dismiss'] = { reason: 'extension-dialog-dismiss-failed' }
      }
      return snapshots
    }
  }
  snapshots['at-failure'] = atFailure
  return snapshots
}

function replayExpectations(baseline) {
  const keys = ['question', 'answer', 'images', 'galleryImages', 'links', 'table',
    'tableCells', 'orderedItems', 'bold', 'map']
  return {
    url: 'https://www.google.com/search?udm=50&q=captured-fixture',
    turns: baseline.turns.map(turn => Object.fromEntries(keys
      .filter(key => Object.hasOwn(turn, key)).map(key => [key, turn[key]]))),
  }
}

export async function saveIncident(root, report, baseline, snapshots) {
  const available = Object.entries(snapshots).filter(([, snapshot]) => snapshot?.html)
  if (!available.length) return { status: 'unavailable', reasons: Object.fromEntries(
    Object.entries(snapshots).map(([name, snapshot]) => [name, snapshot?.reason ?? 'not-captured']),
  ) }
  const directory = join(root, 'failures')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const incident = await mkdtemp(join(directory, new Date().toISOString().replace(/[:.]/g, '-') + '-'))
  const replayable = available.find(([, snapshot]) => snapshot.replayable !== false)
  const metadata = {}
  for (const [name, snapshot] of Object.entries(snapshots)) {
    if (!snapshot?.html) {
      metadata[name] = { reason: snapshot?.reason ?? 'not-captured' }
      continue
    }
    const path = join(incident, name)
    await mkdir(path, { mode: 0o700 })
    await writeFile(join(path, 'page.html'), snapshot.html, { mode: 0o600 })
    if (snapshot.replayable !== false) {
      await writeFile(join(path, 'expected.json'), JSON.stringify(replayExpectations(baseline), null, 2) + '\n', { mode: 0o600 })
    }
    const { html, ...details } = snapshot
    metadata[name] = details
  }
  await writeFile(join(incident, 'incident.json'), JSON.stringify({ report, snapshots: metadata }, null, 2) + '\n', { mode: 0o600 })
  return {
    status: replayable ? 'saved' : 'diagnostic-only',
    directory: relative(process.cwd(), incident),
    ...(replayable ? { replay: relative(process.cwd(), join(incident, replayable[0])) } : {}),
    snapshots: metadata,
  }
}
