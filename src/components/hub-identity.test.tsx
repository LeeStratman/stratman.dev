// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HubIdentity } from '@/components/hub-identity'
import { PLAYER_NAME_MAX_LENGTH, toPlayerIdentity } from '@/lib/player-identity'
import type { SaveNameOutcome } from '@/lib/hexclave-client'

const MEMBER_ID = '7d4c2b1a-9e8f-4a3b-8c2d-6e5f4a3b2c10'
const LONG_NAME = 'Bartholomew Maximilian Fitzgerald-Worthington III'

function renderHub(displayName: string | null) {
  const handlers = {
    onSaveName: vi.fn<(name: string) => Promise<SaveNameOutcome>>(),
    onOpenAccountSettings: vi.fn(),
    onSignIn: vi.fn(),
  }
  render(
    <HubIdentity
      identity={toPlayerIdentity({ id: MEMBER_ID, displayName, profileImageUrl: null })}
      {...handlers}
    />,
  )
  return handlers
}

function submitName(name: string) {
  fireEvent.change(screen.getByLabelText('Player name'), { target: { value: name } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
}

afterEach(cleanup)

describe('HubIdentity for a named member', () => {
  it('shows who they are playing as', () => {
    renderHub('Sam Rivera')

    expect(screen.getByRole('group', { name: 'Playing as Sam Rivera' })).toBeTruthy()
  })

  it('opens account settings when Change is chosen', () => {
    const { onOpenAccountSettings } = renderHub('Sam Rivera')

    fireEvent.click(screen.getByRole('button', { name: 'Change' }))

    expect(onOpenAccountSettings).toHaveBeenCalledOnce()
  })

  it('keeps a long name on one line while its accessible label has the full name', () => {
    renderHub(LONG_NAME)

    const badge = screen.getByRole('group', { name: `Playing as ${LONG_NAME}` })

    expect(badge.querySelector('.truncate')?.textContent).toContain(LONG_NAME)
  })

  it('does not show the name prompt', () => {
    renderHub('Sam Rivera')

    expect(screen.queryByLabelText('Player name')).toBeNull()
  })
})

describe('HubIdentity for a nameless member', () => {
  it('explains that other players see them as "New player"', () => {
    renderHub(null)

    expect(screen.getByText(/Other players will see you as .New player./)).toBeTruthy()
  })

  it('saves a valid name, trimmed', async () => {
    const { onSaveName } = renderHub(null)
    onSaveName.mockResolvedValue('saved')

    submitName('  Sam  ')

    await waitFor(() => expect(onSaveName).toHaveBeenCalledWith('Sam'))
  })

  it('asks for a name instead of saving an empty one', () => {
    const { onSaveName } = renderHub('   ')

    submitName('   ')

    expect(screen.getByRole('alert').textContent).toBe('Enter a name')
    expect(onSaveName).not.toHaveBeenCalled()
  })

  it('states the length limit instead of saving a name that is too long', () => {
    const { onSaveName } = renderHub(null)

    submitName('a'.repeat(PLAYER_NAME_MAX_LENGTH + 1))

    expect(screen.getByRole('alert').textContent).toContain(`${PLAYER_NAME_MAX_LENGTH} characters`)
    expect(onSaveName).not.toHaveBeenCalled()
  })

  it('keeps the typed name and offers Retry when the save fails', async () => {
    const { onSaveName } = renderHub(null)
    onSaveName.mockResolvedValueOnce('failed').mockResolvedValueOnce('saved')
    submitName('Sam')
    const retry = await screen.findByRole('button', { name: 'Retry' })

    fireEvent.click(retry)

    await waitFor(() => expect(onSaveName).toHaveBeenCalledTimes(2))
    expect(onSaveName).toHaveBeenLastCalledWith('Sam')
    expect(screen.getByLabelText<HTMLInputElement>('Player name').value).toBe('Sam')
  })

  it('offers sign-in when the session has expired', async () => {
    const { onSaveName, onSignIn } = renderHub(null)
    onSaveName.mockResolvedValue('signed-out')
    submitName('Sam')
    const signIn = await screen.findByRole('button', { name: 'Sign in again' })

    fireEvent.click(signIn)

    expect(onSignIn).toHaveBeenCalledOnce()
  })

  it('cannot be submitted twice while a save is in progress', async () => {
    const { onSaveName } = renderHub(null)
    onSaveName.mockReturnValue(new Promise<SaveNameOutcome>(() => {}))

    submitName('Sam')

    const saving = await screen.findByRole('button', { name: 'Saving…' })
    expect((saving as HTMLButtonElement).disabled).toBe(true)
  })
})
