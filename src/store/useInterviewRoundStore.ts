import { create } from 'zustand'
import { interviewRoundApi } from '../mock/api/interviewRoundApi'
import type { InterviewRound } from '../typings/interviewRound'

interface RoundStore {
  rounds: InterviewRound[]
  loading: boolean
  fetch: () => Promise<void>
  create: (data: Omit<InterviewRound, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  update: (id: string, data: Partial<InterviewRound>) => Promise<void>
  delete: (id: string) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
}

export const useInterviewRoundStore = create<RoundStore>((set, get) => ({
  rounds: [],
  loading: false,

  fetch: async () => {
    set({ loading: true })
    try {
      const rounds = await interviewRoundApi.list()
      set({ rounds })
    } finally {
      set({ loading: false })
    }
  },

  create: async (data) => {
    const item = await interviewRoundApi.create(data)
    set({ rounds: [...get().rounds, item] })
  },

  update: async (id, data) => {
    const updated = await interviewRoundApi.update(id, data)
    set({ rounds: get().rounds.map(r => r.id === id ? updated : r) })
  },

  delete: async (id) => {
    await interviewRoundApi.delete(id)
    set({ rounds: get().rounds.filter(r => r.id !== id) })
  },

  toggleEnabled: async (id) => {
    const updated = await interviewRoundApi.toggleEnabled(id)
    set({ rounds: get().rounds.map(r => r.id === id ? updated : r) })
  },
}))
