import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { useSettings, type SettingsState } from './useSettings'

const local = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
}))
vi.mock('wxt/browser', () => ({ browser: { storage: { local } } }))

let settings: SettingsState
function View() {
  settings = useSettings(true)
  return null
}

async function mount() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const root = createRoot(document.createElement('div'))
  await act(() => root.render(<View />))
  return root
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

it('keeps edits after a failed save and retries only the changed fields', async () => {
  local.get.mockResolvedValue({ 'export.before': 'Old' })
  const root = await mount()
  local.set.mockRejectedValueOnce(new Error())
  await act(() => settings.update({ before: 'New' }))
  expect(settings.status).toBe('error')
  expect(settings.values.before).toBe('New')
  local.get.mockResolvedValue({ 'export.before': 'New', 'export.pdf': true })
  await act(() => settings.retry())
  expect(local.set).toHaveBeenLastCalledWith({ 'export.before': 'New' })
  expect(settings.status).toBe('saved')
  expect(settings.values).toMatchObject({ before: 'New', pdf: true })
  await act(() => root.unmount())
})

it('discards stale instructions when reading settings fails and allows recovery', async () => {
  local.get.mockResolvedValueOnce({ 'export.beforeEnabled': true, 'export.before': 'Private' })
  const root = await mount()
  local.get.mockRejectedValueOnce(new Error())
  await act(async () => local.onChanged.addListener.mock.calls.at(0)?.[0]({ 'export.before': {} }))
  expect(settings.status).toBe('loadError')
  expect(settings.values.before).toBe('')
  local.get.mockResolvedValue({})
  await act(() => settings.retry())
  expect(settings.status).toBe('saved')
  await act(() => root.unmount())
})
