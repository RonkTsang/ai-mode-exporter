import { act } from 'react'
import { ChakraProvider } from '@chakra-ui/react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { system } from '@/components/ui/system'
import { defaults, type ExportSettings } from './exportSettings'
import { Settings } from './Settings'
import type { SettingsState } from './useSettings'

let container: HTMLDivElement | null = null
let root: Root | null = null

async function renderSettings(overrides: Omit<Partial<SettingsState>, 'values'> & { values?: Partial<ExportSettings> } = {}) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const update = overrides.update ?? vi.fn()
  const retry = overrides.retry ?? vi.fn()
  const state: SettingsState = {
    values: { ...defaults, ...overrides.values },
    status: overrides.status ?? 'saved',
    update,
    retry,
  }
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root!.render(
      <ChakraProvider value={system}>
        <Settings {...state} />
      </ChakraProvider>,
    )
  })
  return { container, update, retry }
}

function getButtonByText(el: HTMLElement, text: string): HTMLButtonElement {
  const button = Array.from(el.querySelectorAll('button')).find(node => node.textContent === text)
  if (!button) throw new Error(`Button "${text}" not found`)
  return button
}

function getInputByLabel(el: HTMLElement, labelText: string): HTMLInputElement {
  const label = Array.from(el.querySelectorAll('label')).find(node => node.textContent?.trim() === labelText)
  if (!label) throw new Error(`Label "${labelText}" not found`)
  const input = label.querySelector('input')
    ?? (label.htmlFor ? el.querySelector<HTMLInputElement>(`[id="${label.htmlFor}"]`) : null)
  if (!input) throw new Error(`Input for label "${labelText}" not found`)
  return input
}

async function click(el: HTMLElement) {
  await act(async () => {
    el.click()
  })
}

async function setTextareaValue(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  if (!setter) throw new Error('Textarea value setter not found')
  await act(async () => {
    setter.call(textarea, value)
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

afterEach(async () => {
  if (root) {
    await act(async () => {
      root!.unmount()
    })
    root = null
  }
  if (container) {
    container.remove()
    container = null
  }
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

describe('Settings', () => {
  it('renders a busy placeholder while loading without form controls', async () => {
    const { container } = await renderSettings({ status: 'loading' })
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(container.querySelector('textarea')).toBeNull()
    expect(container.querySelector('input[type="checkbox"]')).toBeNull()
  })

  it('renders a loadError alert with a working retry button', async () => {
    const { container, retry } = await renderSettings({ status: 'loadError' })
    const alert = container.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain('settings.loadError')
    await click(getButtonByText(container, 'settings.retry'))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('renders a save error alert in the footer with a working retry button', async () => {
    const { container, retry } = await renderSettings({ status: 'error' })
    const alert = container.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain('settings.error')
    expect(container.querySelector('[role="group"]')).not.toBeNull()
    await click(getButtonByText(container, 'settings.retry'))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('toggles before/after switches and edits enabled textarea values', async () => {
    const first = await renderSettings()
    expect(first.container.querySelector('textarea')).toBeNull()

    await click(getInputByLabel(first.container, 'settings.before'))
    expect(first.update).toHaveBeenLastCalledWith({ beforeEnabled: true })

    await click(getInputByLabel(first.container, 'settings.after'))
    expect(first.update).toHaveBeenLastCalledWith({ afterEnabled: true })

    await act(async () => {
      root!.unmount()
    })
    first.container.remove()
    root = null
    container = null

    const second = await renderSettings({ values: { beforeEnabled: true, before: 'Old' } })
    const textarea = second.container.querySelector<HTMLTextAreaElement>('textarea[aria-label="settings.before"]')
    expect(textarea).not.toBeNull()
    expect(textarea?.placeholder).toBe('settings.beforePlaceholder')
    expect(textarea?.value).toBe('Old')

    await setTextareaValue(textarea!, 'Intro')
    expect(second.update).toHaveBeenLastCalledWith({ before: 'Intro' })
  })

  it('updates export action checkboxes and shows empty status only when text is enabled with no actions', async () => {
    const first = await renderSettings({ values: { beforeEnabled: true } })
    expect(first.container.querySelector('[role="status"]')).toBeNull()

    await click(getInputByLabel(first.container, 'settings.markdown'))
    expect(first.update).toHaveBeenLastCalledWith({ markdown: false })

    await act(async () => {
      root!.unmount()
    })
    first.container.remove()
    root = null
    container = null

    const noActions = { transfer: false, markdown: false, copy: false, pdf: false }
    const emptyWarning = await renderSettings({ values: { ...noActions, afterEnabled: true } })
    expect(emptyWarning.container.querySelector('[role="status"]')?.textContent).toBe('settings.empty')

    await act(async () => {
      root!.unmount()
    })
    emptyWarning.container.remove()
    root = null
    container = null

    const disabledText = await renderSettings({ values: noActions })
    expect(disabledText.container.querySelector('[role="status"]')).toBeNull()
  })

  it('requires confirmation before resetting settings to defaults', async () => {
    const { container, update } = await renderSettings({
      values: { beforeEnabled: true, before: 'Custom', markdown: false },
    })

    await click(getButtonByText(container, 'settings.reset'))
    expect(container.textContent).toContain('settings.confirmReset')

    await click(getButtonByText(container, 'common.cancel'))
    expect(container.textContent).not.toContain('settings.confirmReset')
    expect(update).not.toHaveBeenCalled()

    await click(getButtonByText(container, 'settings.reset'))
    await click(getButtonByText(container, 'settings.confirm'))
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith(defaults)
    expect(container.textContent).not.toContain('settings.confirmReset')
  })
})
