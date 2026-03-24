import { create } from 'zustand'
import { stageApi } from '../mock/api/stageApi'
import type { Stage } from '../typings/stage'

interface StageStore {
  stages: Stage[]
  loading: boolean
  fetch: () => Promise<void>
  create: (data: Omit<Stage, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  update: (id: string, data: Partial<Stage>) => Promise<void>
  delete: (id: string) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
}

export const useStageStore = create<StageStore>((set, get) => ({
  stages: [],
  loading: false,

  fetch: async () => {
    set({ loading: true })
    const stages = await stageApi.list()
    set({ stages, loading: false })
  },

  create: async (data) => {
    const stage = await stageApi.create(data)
    set({ stages: [...get().stages, stage] })
  },

  update: async (id, data) => {
    const updated = await stageApi.update(id, data)
    set({ stages: get().stages.map(s => s.id === id ? updated : s) })
  },

  delete: async (id) => {
    await stageApi.delete(id)
    set({ stages: get().stages.filter(s => s.id !== id) })
  },

  toggleEnabled: async (id) => {
    const updated = await stageApi.toggleEnabled(id)
    set({ stages: get().stages.map(s => s.id === id ? updated : s) })
  },
}))
