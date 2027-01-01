import { useId, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { PlayerAvatar } from '@/components/player-avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  NAMELESS_PLAYER_NAME,
  PLAYER_NAME_MAX_LENGTH,
  parsePlayerName,
} from '@/lib/player-identity'
import type { PlayerIdentity, PlayerNameError } from '@/lib/player-identity'
import type { SaveNameOutcome } from '@/lib/hexclave-client'

export interface HubIdentityProps {
  identity: PlayerIdentity
  onOpenAccountSettings: () => void
  onSignIn: () => void
  onSaveName: (name: string) => Promise<SaveNameOutcome>
}

export function HubIdentity(props: HubIdentityProps) {
  if (props.identity.isNameless) {
    return (
      <PlayerNamePrompt
        identity={props.identity}
        onSignIn={props.onSignIn}
        onSaveName={props.onSaveName}
      />
    )
  }
  return (
    <PlayingAsBadge
      identity={props.identity}
      onOpenAccountSettings={props.onOpenAccountSettings}
    />
  )
}

function PlayingAsBadge({
  identity,
  onOpenAccountSettings,
}: Pick<HubIdentityProps, 'identity' | 'onOpenAccountSettings'>) {
  const label = `Playing as ${identity.name}`
  return (
    <div
      role="group"
      aria-label={label}
      title={label}
      className="inline-flex max-w-full items-center gap-3 rounded-full border border-border/60 bg-card/60 py-1 pl-1 pr-4 backdrop-blur"
    >
      <PlayerAvatar identity={identity} size="sm" />
      <span className="min-w-0 truncate text-sm text-muted-foreground">
        Playing as <span className="font-medium text-foreground">{identity.name}</span>
      </span>
      <button
        type="button"
        onClick={onOpenAccountSettings}
        className="shrink-0 text-sm text-primary underline-offset-4 hover:underline"
      >
        Change
      </button>
    </div>
  )
}

type PromptStatus = 'idle' | 'saving' | PlayerNameError | Exclude<SaveNameOutcome, 'saved'>

const NAME_ERROR_MESSAGES: Record<PlayerNameError, string> = {
  empty: 'Enter a name',
  'too-long': `Names can be up to ${PLAYER_NAME_MAX_LENGTH} characters.`,
}

function PlayerNamePrompt({
  identity,
  onSignIn,
  onSaveName,
}: Pick<HubIdentityProps, 'identity' | 'onSignIn' | 'onSaveName'>) {
  const inputId = useId()
  const [name, setName] = useState('')
  const [status, setStatus] = useState<PromptStatus>('idle')

  async function save() {
    const parsed = parsePlayerName(name)
    if (!parsed.ok) {
      setStatus(parsed.error)
      return
    }
    setStatus('saving')
    const outcome = await onSaveName(parsed.name)
    if (outcome !== 'saved') setStatus(outcome)
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void save()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-xl rounded-xl border border-border/60 bg-card/60 p-4 backdrop-blur"
    >
      <div className="mb-3 flex items-center gap-3">
        <PlayerAvatar identity={identity} size="sm" />
        <p className="text-sm text-muted-foreground">
          Other players will see you as &ldquo;{NAMELESS_PLAYER_NAME}&rdquo;. Pick a
          name they&rsquo;ll recognize.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="sr-only">
          Player name
        </label>
        <Input
          id={inputId}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your player name"
          autoComplete="nickname"
          aria-invalid={status === 'empty' || status === 'too-long'}
          className="min-w-0 flex-1"
        />
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving…' : 'Save'}
        </Button>
      </div>
      <PromptMessage
        status={status}
        onSignIn={onSignIn}
        onRetry={() => void save()}
      />
    </form>
  )
}

function PromptMessage({
  status,
  onSignIn,
  onRetry,
}: {
  status: PromptStatus
  onSignIn: () => void
  onRetry: () => void
}) {
  if (status === 'empty' || status === 'too-long') {
    return <AlertText>{NAME_ERROR_MESSAGES[status]}</AlertText>
  }
  if (status === 'failed') {
    return (
      <AlertText>
        Your name wasn&rsquo;t saved.{' '}
        <Button type="button" variant="link" className="h-auto p-0" onClick={onRetry}>
          Retry
        </Button>
      </AlertText>
    )
  }
  if (status === 'signed-out') {
    return (
      <AlertText>
        Your session has expired.{' '}
        <Button type="button" variant="link" className="h-auto p-0" onClick={onSignIn}>
          Sign in again
        </Button>{' '}
        to save your name.
      </AlertText>
    )
  }
  return null
}

function AlertText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="mt-3 text-sm text-destructive">
      {children}
    </p>
  )
}
