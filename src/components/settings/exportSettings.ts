export const actions = ['transfer', 'markdown', 'copy', 'pdf'] as const
export type ExportAction = typeof actions[number]

export const defaults = {
  beforeEnabled: false,
  before: '',
  afterEnabled: false,
  after: '',
  transfer: true,
  markdown: true,
  copy: false,
  pdf: false,
}
export type ExportSettings = typeof defaults

export function storageValues(settings: Partial<ExportSettings>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(settings).map(([key, value]) => ['export.' + key, value]))
}

export function readSettings(values: Record<string, unknown>): ExportSettings {
  const result = { ...defaults }
  for (const [key, fallback] of Object.entries(defaults)) {
    const value = values['export.' + key]
    if (typeof value === typeof fallback) Object.assign(result, { [key]: value })
  }
  return result
}

function customText(settings: ExportSettings, position: 'before' | 'after'): string {
  const text = settings[position]
  return settings[`${position}Enabled`] && text.trim() ? text.replace(/\n+$/, '') : ''
}

export function hasCustomText(settings: ExportSettings): boolean {
  return actions.some(action => settings[action]) && Boolean(customText(settings, 'before') || customText(settings, 'after'))
}

export function customize(transcript: string, action: ExportAction, settings: ExportSettings): string {
  if (!settings[action]) return transcript
  const before = customText(settings, 'before')
  const after = customText(settings, 'after')
  return (before && before + '\n\n') + transcript + (after && '\n' + after + '\n')
}
