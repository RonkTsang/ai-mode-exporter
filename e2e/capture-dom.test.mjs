import { afterEach, describe, expect, it } from 'vitest'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { sanitizePage, saveIncident } from './capture-dom.mjs'

const turns = [
  { question: 'Show a puffin', answer: 'Puffins are seabirds.', images: 1, galleryImages: 1 },
]

afterEach(() => {
  document.body.replaceChildren()
  document.title = ''
})

describe('live DOM capture', () => {
  it('retains replayable question boundaries, gallery metadata, and linkage while masking unrelated information', () => {
    document.title = 'Private account title'
    document.body.innerHTML = `
      <div aria-label="private.account@example.com">Other account: private.account@example.com</div>
      <main role="main">
        <div data-xid="aim-mars-turn-root"><div data-tr-rsts>
          <div data-rfsp="private-turn-id"><span role="heading" aria-level="2" tabindex="-1">Show a <b>puffin</b></span></div>
          <div data-scope-id="private-scope-id">
            <h3 data-ignore-copy data-rfsp="private-turn-id">Reply for Show a puffin</h3>
            <div data-container-id="main-col">
              <p>Puffins are <span>seabirds.</span> Extra private words</p>
              <p><a href="https://private.example/private?token=secret-value">Website</a></p>
              <div data-viewer-group data-ignore-copy>
                <span role="button" data-im='[0,"private-image",["https://private.example/thumb?secret=012345",50,100],["https://private.example/full",200,400],{"2003":[null,null,"https://private.example/source"]}]'>
                  <img src="https://private.example/thumb?secret=012345" alt="Private caption">
                </span>
              </div>
              <div role="region" data-artifact-type="map"><img src="https://www.google.com/maps/vt/private-map-token" alt="Map"></div>
              <div data-unrecognized-component="private-token" aria-controls="private-target">Unknown widget</div>
              <div id="private-target" style="display:none">Hidden data</div>
              <input value="private-input">
              <script>window.privateSecret = 'private-script';</script>
            </div>
          </div>
        </div></div>
        <div data-xid="aim-mars-input-plate"><textarea>private-draft</textarea></div>
        <div data-ampk-host="ai-mode">Plugin text</div>
      </main>`

    const snapshot = sanitizePage({ turns })
    expect(snapshot.matchedQuestions).toBe(1)
    expect(snapshot.matchedAnswers).toBe(1)
    expect(snapshot.metadataOmitted).toBe(0)
    const replay = new DOMParser().parseFromString(snapshot.html, 'text/html')

    const question = replay.querySelector('[role="heading"]')
    expect(question.textContent).toBe('Show a puffin')
    expect(question.querySelector('b').textContent).toBe('puffin')
    expect(replay.querySelector('h3').textContent).toContain(turns[0].question)
    expect(question.closest('[data-rfsp]').dataset.rfsp).toBe(replay.querySelector('h3').dataset.rfsp)
    expect(replay.querySelector('[data-container-id="main-col"] p').textContent).toContain(turns[0].answer)
    const card = replay.querySelector('[data-im]')
    const [, imageId, thumbnail, original, details] = JSON.parse(card.dataset.im)
    expect(imageId).toMatch(/^ref-/)
    expect(thumbnail[0]).toBe(card.querySelector('img').getAttribute('src'))
    expect(thumbnail.slice(1)).toEqual([50, 100])
    expect(original[0]).not.toBe(thumbnail[0])
    expect(details['2003'][2]).toMatch(/^https:\/\/example.invalid\/fixture-resource\//)
    expect(replay.querySelector('[data-artifact-type="map"] img').getAttribute('src')).toMatch(/\/maps\/vt\//)
    const widget = replay.querySelector('[data-unrecognized-component]')
    expect(widget.getAttribute('aria-controls')).toBe(widget.nextElementSibling.id)
    expect(widget.nextElementSibling.getAttribute('style')).toBe('display:none')
    expect(replay.querySelector('[data-ampk-host]')).toBeNull()

    for (const privateValue of [
      'private.account@example.com', 'private-turn-id', 'private-scope-id', 'private.example',
      'secret-value', 'private-map-token', 'private-token', 'private-script', 'private-input',
      'private-draft', 'Private account title', 'Extra private words', 'Plugin text',
    ]) expect(snapshot.html).not.toContain(privateValue)
    expect(replay.querySelector('script').textContent).toBe('')
  })

  it('retains malformed and absent metadata distinctions', () => {
    document.body.innerHTML = `
      <p>Show a puffin</p><p>Puffins are seabirds.</p>
      <div data-im="broken metadata"></div><div data-im='[null,0,"not a url"]'></div>
      <img alt=""><img>`
    const replay = new DOMParser().parseFromString(sanitizePage({ turns }).html, 'text/html')
    const [malformed, valid] = replay.querySelectorAll('[data-im]')
    expect(() => JSON.parse(malformed.dataset.im)).toThrow()
    expect(JSON.parse(valid.dataset.im).slice(0, 2)).toEqual([null, 0])
    const [emptyAlt, absentAlt] = replay.querySelectorAll('img')
    expect(emptyAlt.getAttribute('alt')).toBe('')
    expect(absentAlt.hasAttribute('alt')).toBe(false)
  })

  it('skips unrelated pages where the configured conversation is absent', () => {
    document.body.innerHTML = '<p>Sign in with a private account</p>'
    expect(sanitizePage({ turns })).toEqual({ reason: 'test-conversation-not-visible' })
  })

  it('persists independent replay fixtures without the live URL', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ame-capture-test-'))
    try {
      const baseline = { url: 'https://www.google.com/search?udm=50&mtid=private-conversation-id', turns }
      const report = { mode: 'live', status: 'failed', step: 'preview.images.1' }
      const snapshot = { html: '<!doctype html><p>sample</p>', nodes: 2, matchedQuestions: 1 }
      const result = await saveIncident(root, report, baseline, {
        'before-check': snapshot, 'at-failure': { reason: 'page-unavailable' },
      })
      expect(result.status).toBe('saved')
      expect(await readFile(resolve(result.replay, 'page.html'), 'utf8')).toBe(snapshot.html)
      const expectations = JSON.parse(await readFile(resolve(result.replay, 'expected.json'), 'utf8'))
      expect(expectations).toEqual({
        url: 'https://www.google.com/search?udm=50&q=captured-fixture', turns,
      })
      const incident = JSON.parse(await readFile(resolve(result.directory, 'incident.json'), 'utf8'))
      expect(incident).toEqual({ report, snapshots: {
        'before-check': { nodes: 2, matchedQuestions: 1 },
        'at-failure': { reason: 'page-unavailable' },
      } })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  it('keeps a modal-obscured DOM as diagnostic evidence without creating a misleading fixture', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ame-capture-test-'))
    try {
      const report = { mode: 'live', status: 'failed', step: 'preview.images.1' }
      const snapshot = { html: '<main aria-hidden="true">sample</main>', replayable: false, context: 'extension-dialog-open' }
      const result = await saveIncident(root, report, { turns }, { 'at-failure': snapshot })
      expect(result.status).toBe('diagnostic-only')
      expect(result.replay).toBeUndefined()
      expect(await readFile(resolve(result.directory, 'at-failure', 'page.html'), 'utf8')).toBe(snapshot.html)
      await expect(readFile(resolve(result.directory, 'at-failure', 'expected.json'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
