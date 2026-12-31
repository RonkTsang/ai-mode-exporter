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
function View({ active = true }: { active?: boolean }) {
  settings = useSettings(active)
  return null
}

async function mount(active = true) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const root = createRoot(document.createElement('div'))
  await act(async () => {
    root.render(<View active={active} />)
  })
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
  await act(async () => {
    await settings.update({ before: 'New' })
  })
  expect(settings.status).toBe('error')
  expect(settings.values.before).toBe('New')
  local.get.mockResolvedValue({ 'export.before': 'New', 'export.pdf': true })
  await act(async () => {
    await settings.retry()
  })
  expect(local.set).toHaveBeenLastCalledWith({ 'export.before': 'New' })
  expect(settings.status).toBe('saved')
  expect(settings.values).toMatchObject({ before: 'New', pdf: true })
  await act(async () => {
    root.unmount()
  })
})

it('discards stale instructions when reading settings fails and allows recovery', async () => {
  local.get.mockResolvedValueOnce({ 'export.beforeEnabled': true, 'export.before': 'Private' })
  const root = await mount()
  local.get.mockRejectedValueOnce(new Error())
  await act(async () => {
    local.onChanged.addListener.mock.calls.at(0)?.[0]({ 'export.before': {} })
  })
  expect(settings.status).toBe('loadError')
  expect(settings.values.before).toBe('')
  local.get.mockResolvedValue({})
  await act(async () => {
    await settings.retry()
  })
  expect(settings.status).toBe('saved')
  await act(async () => {
    root.unmount()
  })
})

it('skips loading and subscribing while inactive and cleans up when deactivated', async () => {
  local.get.mockResolvedValue({ 'export.before': 'Loaded' })
  const root = await mount(false)
  expect(local.get).not.toHaveBeenCalled()
  expect(local.onChanged.addListener).not.toHaveBeenCalled()

  await act(async () => {
    root.render(<View active={true} />)
  })
  expect(local.get).toHaveBeenCalledTimes(1)
  expect(local.onChanged.addListener).toHaveBeenCalledTimes(1)
  expect(settings.values.before).toBe('Loaded')

  await act(async () => {
    root.render(<View active={false} />)
  })
  expect(local.onChanged.removeListener).toHaveBeenCalledTimes(1)
  await act(async () => {
    root.unmount()
  })
})

it('syncs external export changes, ignores unrelated keys, and preserves pending local edits', async () => {
  local.get.mockResolvedValueOnce({ 'export.before': 'Initial' })
  const root = await mount()
  const listener = local.onChanged.addListener.mock.calls.at(0)?.[0]

  await act(async () => {
    listener({ 'other.key': { newValue: 1 } })
  })
  expect(local.get).toHaveBeenCalledTimes(1)

  local.get.mockResolvedValueOnce({ 'export.before': 'External' })
  await act(async () => {
    listener({ 'export.before': { newValue: 'External' } })
  })
  expect(local.get).toHaveBeenCalledTimes(2)
  expect(settings.values.before).toBe('External')

  let resolveSet!: () => void
  local.set.mockReturnValueOnce(new Promise<void>(resolve => { resolveSet = resolve }))
  let updatePromise!: Promise<void>
  await act(async () => {
    updatePromise = Promise.resolve(settings.update({ before: 'Local edit' }))
  })
  await act(async () => {
    listener({ 'export.before': { newValue: 'Stale external' } })
  })
  expect(local.get).toHaveBeenCalledTimes(2)
  expect(settings.values.before).toBe('Local edit')

  local.get.mockResolvedValueOnce({ 'export.before': 'Local edit' })
  await act(async () => {
    resolveSet()
    await updatePromise
  })
  expect(settings.status).toBe('saved')
  expect(settings.values.before).toBe('Local edit')
  await act(async () => {
    root.unmount()
  })
})

it('ignores out-of-order storage reads that resolve after a newer update', async () => {
  let resolveOldRead!: (value: Record<string, unknown>) => void
  local.get.mockReturnValueOnce(new Promise<Record<string, unknown>>(resolve => { resolveOldRead = resolve }))
  const root = await mount()

  local.set.mockResolvedValueOnce(undefined)
  local.get.mockResolvedValueOnce({ 'export.before': 'Newer' })
  await act(async () => {
    await settings.update({ before: 'Newer' })
  })
  expect(settings.values.before).toBe('Newer')

  await act(async () => {
    resolveOldRead({ 'export.before': 'Stale' })
  })
  expect(settings.values.before).toBe('Newer')
  await act(async () => {
    root.unmount()
  })
})
