import { afterEach, describe, expect, it, vi } from 'vitest'
import { getAiModeAttachmentFilename, type AiModeTransfer } from '@/common/aiModeTransfer'
import { importGeminiDraft } from './importDraft'

const transfer: AiModeTransfer = {
  target: 'gemini',
  title: 'Atlantic Puffin Gallery',
  text: '# AI Mode\n\nQuestion and answer',
  createdAt: 0,
}

function makeVisible(element: HTMLElement): void {
  const rect = new DOMRect(0, 0, 32, 32)
  vi.spyOn(element, 'getClientRects').mockReturnValue(Object.assign([rect], { item: () => rect }))
}

function mountInputArea(accept = '.md,text/markdown') {
  document.body.innerHTML = `
    <input-area-v2>
      <simplified-input-menu>
        <gem-icon-button>
          <button type="button" aria-haspopup="menu" aria-expanded="false">Add</button>
        </gem-icon-button>
      </simplified-input-menu>
      <uploader-file-preview-container></uploader-file-preview-container>
    </input-area-v2>
  `
  const trigger = document.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')!
  const previewContainer = document.querySelector<HTMLElement>('uploader-file-preview-container')!
  makeVisible(trigger)

  const mountMenu = () => {
    trigger.setAttribute('aria-expanded', 'true')
    const menu = document.createElement('div')
    menu.setAttribute('role', 'menu')
    menu.innerHTML = `
      <images-files-uploader>
        <button type="button" data-test-id="local-images-files-uploader-button">Upload</button>
        <input type="file" accept="${accept}" />
      </images-files-uploader>
    `
    document.body.append(menu)
    return menu.querySelector<HTMLInputElement>('input[type="file"]')!
  }

  return { trigger, previewContainer, mountMenu }
}

function appendAttachment(previewContainer: HTMLElement, filename: string, id = 'attachment-tooltip') {
  const tooltip = document.createElement('div')
  tooltip.id = id
  tooltip.setAttribute('role', 'tooltip')
  tooltip.textContent = filename
  document.body.append(tooltip)

  const preview = document.createElement('uploader-file-preview')
  preview.innerHTML = `
    <div class="file-preview-container" aria-describedby="${id}">
      <gem-attachment>
        <gem-icon-button class="gem-attachment-close-button"></gem-icon-button>
      </gem-attachment>
    </div>
  `
  previewContainer.append(preview)
}

describe('Gemini draft import', () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.replaceChildren()
  })

  it('opens the upload menu, attaches a markdown file, and waits for its tooltip card', async () => {
    vi.useFakeTimers()
    const { trigger, previewContainer, mountMenu } = mountInputArea()
    const expectedFilename = getAiModeAttachmentFilename(transfer.title, 'id-1')
    let capturedFile: File | undefined
    const events: string[] = []

    trigger.addEventListener('click', () => {
      const input = mountMenu()
      input.addEventListener('input', () => events.push('input'))
      input.addEventListener('change', () => {
        events.push('change')
        capturedFile = input.files?.[0]
        if (capturedFile) appendAttachment(previewContainer, capturedFile.name)
      })
    })

    const done = importGeminiDraft(transfer, 'id-1', () => true)
    await vi.advanceTimersByTimeAsync(200)
    expect(await done).toBe(true)
    expect(events).toEqual(['input', 'change'])
    expect(capturedFile?.name).toBe(expectedFilename)
    expect(capturedFile?.type).toBe('text/markdown')
    expect(await capturedFile?.text()).toBe(transfer.text)
  })

  it('returns true immediately if the matching attachment is already present', async () => {
    const { trigger, previewContainer } = mountInputArea()
    const click = vi.fn()
    trigger.addEventListener('click', click)
    appendAttachment(previewContainer, getAiModeAttachmentFilename(transfer.title, 'id-2'))

    expect(await importGeminiDraft(transfer, 'id-2', () => true)).toBe(true)
    expect(click).not.toHaveBeenCalled()
  })

  it('ignores file inputs that do not accept markdown', async () => {
    vi.useFakeTimers()
    const { trigger, mountMenu } = mountInputArea('image/png,image/jpeg')
    trigger.addEventListener('click', () => {
      mountMenu()
    })

    const done = importGeminiDraft(transfer, 'id-3', () => true)
    await vi.advanceTimersByTimeAsync(5_500)
    expect(await done).toBe(false)
  })
})
