import { describe, expect, it } from 'vitest'

import { isActiveOffer } from './domain'

describe('isActiveOffer', () => {
  it('treats pending sendStatus as active', () => {
    expect(isActiveOffer({ sendStatus: 'pending', responseResult: 'pending' })).toBe(true)
  })

  it('treats sent + pending response as active', () => {
    expect(isActiveOffer({ sendStatus: 'sent', responseResult: 'pending' })).toBe(true)
  })

  it('treats sent + accepted response as inactive', () => {
    expect(isActiveOffer({ sendStatus: 'sent', responseResult: 'accepted' })).toBe(false)
  })

  it('treats cancelled as inactive', () => {
    expect(isActiveOffer({ sendStatus: 'cancelled', responseResult: 'pending' })).toBe(false)
  })
})
