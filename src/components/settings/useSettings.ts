import { useCallback, useEffect, useRef, useState } from 'react'
import { browser } from 'wxt/browser'
import { defaults, readSettings, storageValues, type ExportSettings } from './exportSettings'

const keys = Object.keys(storageValues(defaults))

export interface SettingsState {
  values: ExportSettings
  status: 'loading' | 'loadError' | 'saving' | 'saved' | 'error'
  update: (patch: Partial<ExportSettings>) => void
  retry: () => void
}

export function useSettings(active: boolean): SettingsState {
  const [values, setValues] = useState(defaults)
  const [status, setStatus] = useState<SettingsState['status']>('loading')
  const pending = useRef<Partial<ExportSettings>>({})
  const revision = useRef(0)

  const load = useCallback(async () => {
    const request = ++revision.current
    try {
      const stored = await browser.storage.local.get(keys)
      if (request !== revision.current) return
      setValues(readSettings(stored))
      setStatus('saved')
    } catch {
      if (request !== revision.current) return
      setValues(defaults)
      setStatus('loadError')
    }
  }, [])

  useEffect(() => {
    if (!active) return
    function refresh(changes: Record<string, unknown>) {
      if (keys.some(key => key in changes) && !Object.keys(pending.current).length) void load()
    }
    browser.storage.local.onChanged.addListener(refresh)
    if (!Object.keys(pending.current).length) {
      setStatus('loading')
      void load()
    }
    return () => browser.storage.local.onChanged.removeListener(refresh)
  }, [active, load])

  async function update(patch: Partial<ExportSettings>) {
    const request = ++revision.current
    pending.current = { ...pending.current, ...patch }
    setValues(previous => ({ ...previous, ...patch }))
    setStatus('saving')
    try {
      await browser.storage.local.set(storageValues(pending.current))
      if (request !== revision.current) return
      pending.current = {}
      await load()
    } catch {
      if (request === revision.current) setStatus('error')
    }
  }

  return { values, status, update, retry: () => status === 'loadError' ? load() : update({}) }
}
