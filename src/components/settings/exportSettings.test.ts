import { expect, it } from 'vitest'
import { customize, defaults, hasCustomText, readSettings } from './exportSettings'

const transcript = '# Example\n'
const configured = { ...defaults, before: 'Start', after: 'End', beforeEnabled: true, afterEnabled: true }

it('keeps existing exports unchanged until enabled', () => {
  expect(customize(transcript, 'markdown', defaults)).toBe(transcript)
  expect(customize(transcript, 'markdown', { ...defaults, before: 'Hidden', after: 'Hidden' })).toBe(transcript)
  expect(customize(transcript, 'transfer', { ...configured, beforeEnabled: false, afterEnabled: false })).toBe(transcript)
})

it.each(['transfer', 'markdown', 'pdf', 'copy'] as const)('respects the %s destination', action => {
  expect(customize(transcript, action, { ...configured, [action]: false })).toBe(transcript)
  expect(customize(transcript, action, { ...configured, [action]: true })).toBe('Start\n\n# Example\n\nEnd\n')
})

it('preserves Markdown indentation and ignores blank fields', () => {
  expect(customize(transcript, 'markdown', { ...configured, before: '    code\n', after: '  ' })).toBe('    code\n\n# Example\n')
  expect(customize(transcript, 'transfer', { ...configured, beforeEnabled: false })).toBe('# Example\n\nEnd\n')
})

it('accepts only correctly typed preferences and defaults to all actions', () => {
  expect(readSettings({ 'export.before': 'Hi', 'export.copy': 'false', 'export.after': 2 })).toEqual({ ...defaults, before: 'Hi' })
  expect(readSettings({})).toMatchObject({ copy: true, pdf: true, transfer: true, markdown: true })
  expect(readSettings({ 'export.copy': false, 'export.pdf': false })).toMatchObject({ copy: false, pdf: false })
})

it('offers the session override only when text applies to an action', () => {
  expect(hasCustomText(defaults)).toBe(false)
  expect(hasCustomText({ ...configured, before: ' ', after: '' })).toBe(false)
  expect(hasCustomText({ ...configured, transfer: false, markdown: false, pdf: false, copy: false })).toBe(false)
  expect(hasCustomText({ ...configured, beforeEnabled: false })).toBe(true)
  expect(hasCustomText({ ...configured, afterEnabled: false })).toBe(true)
})
