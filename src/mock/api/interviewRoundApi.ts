import { nowIso } from '../domain'
import { mockStore } from '../store'
import type { InterviewRound } from '../../typings/interviewRound'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const interviewRoundApi = {
  list: async (): Promise<InterviewRound[]> => {
    await delay()
    return mockStore.getRounds().map(round => ({
      ...round,
      usageCount: mockStore.getApplications().reduce((count, application) => (
        count + (application.interviewRecords ?? []).filter(record => record.roundId === round.id).length
      ), 0),
    }))
  },

  create: async (data: Omit<InterviewRound, 'id' | 'createdAt' | 'updatedAt'>): Promise<InterviewRound> => {
    await delay()
    const now = nowIso()
    const item: InterviewRound = { ...data, id: `round-${Date.now()}`, createdAt: now, updatedAt: now }
    mockStore.saveRounds([...mockStore.getRounds(), item])
    return item
  },

  update: async (id: string, data: Partial<InterviewRound>): Promise<InterviewRound> => {
    await delay()
    const rounds = mockStore.getRounds()
    const idx = rounds.findIndex(r => r.id === id)
    if (idx === -1) throw new Error('面试记录不存在')
    rounds[idx] = { ...rounds[idx], ...data, updatedAt: nowIso() }
    mockStore.saveRounds(rounds)
    return rounds[idx]
  },

  delete: async (id: string): Promise<void> => {
    await delay()
    const usedCount = mockStore.getApplications().reduce((count, application) => (
      count + (application.interviewRecords ?? []).filter(record => record.roundId === id).length
    ), 0)
    if (usedCount > 0) throw new Error(`该轮次已被使用 ${usedCount} 次，无法删除`)
    mockStore.saveRounds(mockStore.getRounds().filter(r => r.id !== id))
  },

  toggleEnabled: async (id: string): Promise<InterviewRound> => {
    await delay()
    const rounds = mockStore.getRounds()
    const idx = rounds.findIndex(r => r.id === id)
    if (idx === -1) throw new Error('面试记录不存在')
    rounds[idx] = { ...rounds[idx], enabled: !rounds[idx].enabled, updatedAt: nowIso() }
    mockStore.saveRounds(rounds)
    return rounds[idx]
  },
}
