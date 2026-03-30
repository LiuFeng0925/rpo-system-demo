import { describe, expect, it } from 'vitest'

import type { OfferRecord } from '@/typings/application'
import { normalizeLegacyOfferRecord } from './store'

const createLegacyOfferRecord = (status: OfferRecord['status']): OfferRecord => ({
  id: `offer-${status}`,
  applicationId: 'app-1',
  status,
  markedAt: '2026-03-29T10:00:00+08:00',
  sentAt: status === 'sent' || status === 'accepted' || status === 'rejected' ? '2026-03-29T11:00:00+08:00' : null,
  note: '',
  operatorId: 'user-1',
  operatorName: 'HR',
})

describe('normalizeLegacyOfferRecord', () => {
  it('maps pending status to pending sendStatus and pending responseResult', () => {
    const normalized = normalizeLegacyOfferRecord(createLegacyOfferRecord('pending'))

    expect(normalized.sendStatus).toBe('pending')
    expect(normalized.responseResult).toBe('pending')
    expect(normalized.responseAt).toBeNull()
  })

  it('maps sent status to sent sendStatus and pending responseResult', () => {
    const normalized = normalizeLegacyOfferRecord(createLegacyOfferRecord('sent'))

    expect(normalized.sendStatus).toBe('sent')
    expect(normalized.responseResult).toBe('pending')
    expect(normalized.sentAt).toBe('2026-03-29T11:00:00+08:00')
    expect(normalized.responseAt).toBeNull()
  })

  it('maps accepted status to sent sendStatus and accepted responseResult', () => {
    const normalized = normalizeLegacyOfferRecord(createLegacyOfferRecord('accepted'))

    expect(normalized.sendStatus).toBe('sent')
    expect(normalized.responseResult).toBe('accepted')
    expect(normalized.responseAt).toBe('2026-03-29T10:00:00+08:00')
  })

  it('maps rejected status to sent sendStatus and rejected responseResult', () => {
    const normalized = normalizeLegacyOfferRecord(createLegacyOfferRecord('rejected'))

    expect(normalized.sendStatus).toBe('sent')
    expect(normalized.responseResult).toBe('rejected')
    expect(normalized.responseAt).toBe('2026-03-29T10:00:00+08:00')
  })

  it('maps cancelled status to cancelled sendStatus and pending responseResult', () => {
    const normalized = normalizeLegacyOfferRecord(createLegacyOfferRecord('cancelled'))

    expect(normalized.sendStatus).toBe('cancelled')
    expect(normalized.responseResult).toBe('pending')
    expect(normalized.responseAt).toBeNull()
  })

  it('keeps explicit split fields if record is already normalized', () => {
    const normalized = normalizeLegacyOfferRecord({
      ...createLegacyOfferRecord('pending'),
      sendStatus: 'sent',
      responseResult: 'accepted',
      responseAt: '2026-03-30T09:30:00+08:00',
    })

    expect(normalized.sendStatus).toBe('sent')
    expect(normalized.responseResult).toBe('accepted')
    expect(normalized.responseAt).toBe('2026-03-30T09:30:00+08:00')
  })
})
