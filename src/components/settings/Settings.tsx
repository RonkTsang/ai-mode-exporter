import { useState, type ReactElement } from 'react'
import { Button, Checkbox, Flex, Grid, Heading, IconButton, Stack, Switch, Text, Textarea } from '@chakra-ui/react'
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

export function SettingsBackButton({ onClick }: { onClick: () => void }): ReactElement {
  return (
    <IconButton variant="ghost" size="sm" css={{ '& svg': { boxSize: '5' } }} ms="-2" autoFocus aria-label={i18n.t('settings.back')} onClick={onClick}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 12H4m7-7-7 7 7 7" />
      </svg>
    </IconButton>
  )
}

function TextPosition({ position, values, update }: Pick<SettingsState, 'values' | 'update'> & { position: 'before' | 'after' }) {
  const key = `${position}Enabled` as const
  const label = i18n.t(`settings.${position}`)

  return (
    <Stack gap="2">
      <Switch.Root checked={values[key]} onCheckedChange={({ checked }) => update({ [key]: checked })} justifyContent="space-between" cursor="pointer">
        <Switch.HiddenInput />
        <Switch.Label>{label}</Switch.Label>
        <Switch.Control />
      </Switch.Root>
      {values[key] && (
        <Textarea
          aria-label={label}
          placeholder={i18n.t(`settings.${position}Placeholder`)}
          variant="subtle"
          bg="bg.muted"
          focusVisibleRing="inside"
          rounded="lg"
          rows={3}
          resize="vertical"
          value={values[position]}
          onChange={event => update({ [position]: event.target.value })}
        />
      )}
    </Stack>
  )
}

export function Settings({ values, status, update, retry }: SettingsState): ReactElement {
  const [confirm, setConfirm] = useState(false)
  const enabled = values.beforeEnabled || values.afterEnabled

  if (status === 'loading') return <Stack flex="1" minH="24" px="var(--settings-gutter, 0px)" py="4" aria-busy />
  if (status === 'loadError') return (
    <Stack flex="1" minH="24" fontSize="sm" px="var(--settings-gutter, 0px)" py="4">
      <Flex align="center" gap="3" wrap="wrap" role="alert">
        {i18n.t('settings.loadError')}
        <Button size="sm" onClick={retry}>{i18n.t('settings.retry')}</Button>
      </Flex>
    </Stack>
  )

  return (
    <Stack gap="0" fontSize="sm" minH="0" flex="1">
      <Stack flex="1" minH="0" overflowY="auto" overscrollBehavior="contain" gap="6" px="var(--settings-gutter, 0px)" py="4">
        <Stack as="section" gap="3">
          <Stack gap="1">
            <Heading size="md">{i18n.t('settings.section')}</Heading>
            <Text color="fg.muted">{i18n.t('settings.description')}</Text>
          </Stack>
          <Stack gap="4">
            <TextPosition position="before" values={values} update={update} />
            <TextPosition position="after" values={values} update={update} />
          </Stack>
        </Stack>
        <Stack as="section" gap="3">
          <Stack gap="1">
            <Heading size="md">{i18n.t('settings.applyTo')}</Heading>
            <Text color="fg.muted">{i18n.t('settings.scope')}</Text>
          </Stack>
          <Grid role="group" aria-label={i18n.t('settings.applyTo')} templateColumns="repeat(auto-fit, minmax(min(100%, 16rem), 1fr))" gap="3">
            {actions.map(action => (
              <Checkbox.Root key={action} checked={values[action]} cursor="pointer" onCheckedChange={({ checked }) => update({ [action]: checked === true })}>
                <Checkbox.HiddenInput />
                <Checkbox.Control flexShrink="0" />
                <Checkbox.Label>{i18n.t(`settings.${action}`)}</Checkbox.Label>
              </Checkbox.Root>
            ))}
          </Grid>
          {enabled && !actions.some(action => values[action]) && <Text role="status" color="fg.muted">{i18n.t('settings.empty')}</Text>}
        </Stack>
      </Stack>
      <Flex borderTopWidth="1px" px="var(--settings-gutter, 0px)" py="2" fontSize="xs" align="center" gap="2" wrap="wrap" justify="space-between">
        {confirm ? (
          <>
            <Text w="full">{i18n.t('settings.confirmReset')}</Text>
            <Flex gap="2">
              <Button size="xs" variant="outline" onClick={() => setConfirm(false)}>{i18n.t('common.cancel')}</Button>
              <Button size="xs" colorPalette="red" onClick={() => { update(defaults); setConfirm(false) }}>{i18n.t('settings.confirm')}</Button>
            </Flex>
          </>
        ) : (
          <Button size="xs" variant="plain" px="0" onClick={() => setConfirm(true)}>{i18n.t('settings.reset')}</Button>
        )}
        {status === 'error' && (
          <Flex gap="2" align="center" role="alert" color="fg.error">
            {i18n.t('settings.error')}
            <Button size="xs" onClick={retry}>{i18n.t('settings.retry')}</Button>
          </Flex>
        )}
      </Flex>
    </Stack>
  )
}
