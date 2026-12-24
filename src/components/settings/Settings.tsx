import { useState, type ReactElement } from 'react'
import { Button, Checkbox, Flex, Heading, Stack, Switch, Text, Textarea } from '@chakra-ui/react'
import { i18n } from '#i18n'
import { actions, defaults } from './exportSettings'
import type { SettingsState } from './useSettings'

export function SettingsButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }): ReactElement {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} disabled={disabled} color="fg.muted" px="2">
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M3 6h4m4 0h10M3 18h10m4 0h4M3 12h10m4 0h4" />
        <circle cx="9" cy="6" r="2" />
        <circle cx="15" cy="12" r="2" />
        <circle cx="15" cy="18" r="2" />
      </svg>
      {i18n.t('settings.title')}
    </Button>
  )
}

export function Settings({ values, status, update, retry }: SettingsState): ReactElement {
  const [confirm, setConfirm] = useState(false)
  const enabled = values.beforeEnabled || values.afterEnabled

  if (status === 'loading') return <Stack minH="24" aria-busy />
  if (status === 'loadError') return (
    <Flex align="center" gap="3" role="alert">
      {i18n.t('settings.loadError')}
      <Button size="sm" onClick={retry}>{i18n.t('settings.retry')}</Button>
    </Flex>
  )

  return (
    <Stack gap="4" fontSize="sm">
      <Stack gap="1">
        <Heading size="sm">{i18n.t('settings.section')}</Heading>
        <Text color="fg.muted">{i18n.t('settings.description')}</Text>
      </Stack>
      {(['before', 'after'] as const).map(position => {
        const key = `${position}Enabled` as const
        const label = i18n.t(`settings.${position}`)
        return (
          <Stack key={position} gap="2">
            <Switch.Root checked={values[key]} onCheckedChange={({ checked }) => update({ [key]: checked })} justifyContent="space-between" cursor="pointer">
              <Switch.HiddenInput />
              <Switch.Label>{label}</Switch.Label>
              <Switch.Control />
            </Switch.Root>
            {values[key] && (
              <Textarea aria-label={label} rows={3} resize="vertical" value={values[position]}
                onChange={event => update({ [position]: event.target.value })} />
            )}
          </Stack>
        )
      })}
      {enabled && (
        <Stack as="fieldset" gap="3" borderTopWidth="1px" pt="3">
          <Text as="legend" fontWeight="medium">{i18n.t('settings.applyTo')}</Text>
          {actions.map(action => (
            <Checkbox.Root key={action} checked={values[action]} cursor="pointer" onCheckedChange={({ checked }) => update({ [action]: checked === true })}>
              <Checkbox.HiddenInput />
              <Checkbox.Control />
              <Checkbox.Label>{i18n.t(`settings.${action}`)}</Checkbox.Label>
            </Checkbox.Root>
          ))}
          {!actions.some(action => values[action]) && <Text role="status" color="fg.muted">{i18n.t('settings.empty')}</Text>}
        </Stack>
      )}
      <Flex borderTopWidth="1px" pt="3" align="center" gap="2" wrap="wrap" justify="space-between">
        {confirm ? (
          <>
            <Text w="full">{i18n.t('settings.confirmReset')}</Text>
            <Button size="xs" variant="outline" onClick={() => setConfirm(false)}>{i18n.t('common.cancel')}</Button>
            <Button size="xs" colorPalette="red" onClick={() => { update(defaults); setConfirm(false) }}>{i18n.t('settings.confirm')}</Button>
          </>
        ) : (
          <Button size="xs" variant="plain" px="0" onClick={() => setConfirm(true)}>{i18n.t('settings.reset')}</Button>
        )}
        {status === 'error' ? (
          <Flex gap="2" align="center" role="alert" color="fg.error">
            {i18n.t('settings.error')}
            <Button size="xs" onClick={retry}>{i18n.t('settings.retry')}</Button>
          </Flex>
        ) : <Text role="status" color="fg.muted" fontSize="xs">{i18n.t(`settings.${status}`)}</Text>}
      </Flex>
    </Stack>
  )
}
