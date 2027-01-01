import { describe, expect, it } from 'vitest'
import { isAuthFormReturnTarget, repairedAuthSearch } from '@/lib/auth-return'

const ORIGIN = 'https://stratman.dev'

describe('isAuthFormReturnTarget', () => {
  it.each([
    '/handler/sign-up',
    '/handler/sign-in',
    '/handler/sign-in/',
    `${ORIGIN}/handler/sign-up?x=1`,
  ])('flags %s', (target) => {
    expect(isAuthFormReturnTarget(target, ORIGIN)).toBe(true)
  })

  it.each([
    '/play',
    '/play/members/abc',
    '/handler/account-settings',
    '/handler/oauth-callback',
    'https://example.com/handler/sign-up',
  ])('allows %s', (target) => {
    expect(isAuthFormReturnTarget(target, ORIGIN)).toBe(false)
  })
})

describe('repairedAuthSearch', () => {
  it('sends a return to the sign-up page to the Play hub instead', () => {
    const repaired = repairedAuthSearch(
      '?after_auth_return_to=%2Fhandler%2Fsign-up',
      ORIGIN,
    )

    expect(repaired).toBe('?after_auth_return_to=%2Fplay')
  })

  it('keeps the other query parameters', () => {
    const repaired = repairedAuthSearch(
      '?after_auth_return_to=%2Fhandler%2Fsign-in&hexclave_state=abc',
      ORIGIN,
    )

    expect(new URLSearchParams(repaired ?? '').get('hexclave_state')).toBe(
      'abc',
    )
  })

  it('leaves a Play return target alone', () => {
    expect(
      repairedAuthSearch(
        '?after_auth_return_to=%2Fplay%2Fmembers%2Fabc',
        ORIGIN,
      ),
    ).toBeNull()
  })

  it('leaves a page without a return target alone', () => {
    expect(repairedAuthSearch('', ORIGIN)).toBeNull()
  })
})
