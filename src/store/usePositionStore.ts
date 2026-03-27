import { create } from 'zustand'
import { positionApi } from '../mock/api/positionApi'
import type { Position } from '../typings/position'

interface PositionStore {
  positions: (Position & { candidateCount: number })[]
  loading: boolean
  fetch: () => Promise<void>
  create: (data: Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'ownerIds' | 'collaboratorIds'> & Partial<Pick<Position, 'ownerIds' | 'collaboratorIds'>>) => Promise<void>
  updateFlowConfig: (id: string, data: Pick<Position, 'processTemplateId' | 'processTemplateName' | 'defaultStageAssignees'>) => Promise<void>
}

export const usePositionStore = create<PositionStore>((set) => ({
  positions: [],
  loading: false,

  fetch: async () => {
    set({ loading: true })
    const positions = await positionApi.list()
    set({ positions, loading: false })
  },

  create: async (data) => {
    await positionApi.create(data)
    const positions = await positionApi.list()
    set({ positions })
  },

  updateFlowConfig: async (id, data) => {
    await positionApi.updateFlowConfig(id, data)
    const positions = await positionApi.list()
    set({ positions })
  },
}))
