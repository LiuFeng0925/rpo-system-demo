import { nowIso } from '../domain'
import { mockStore } from '../store'
import type { Stage } from '../../typings/stage'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const stageApi = {
  list: async (): Promise<Stage[]> => {
    await delay()
    return mockStore.getStages()
  },

  create: async (data: Omit<Stage, 'id' | 'createdAt' | 'updatedAt'>): Promise<Stage> => {
    await delay()
    const stages = mockStore.getStages()
    const now = nowIso()
    const newStage: Stage = {
      ...data,
      id: `stage-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
    }
    mockStore.saveStages([...stages, newStage])
    return newStage
  },

  update: async (id: string, data: Partial<Stage>): Promise<Stage> => {
    await delay()
    const stages = mockStore.getStages()
    const idx = stages.findIndex(s => s.id === id)
    if (idx === -1) throw new Error('环节不存在')
    const updated = { ...stages[idx], ...data, updatedAt: nowIso() }
    stages[idx] = updated
    mockStore.saveStages(stages)
    return updated
  },

  delete: async (id: string): Promise<void> => {
    await delay()
    const stages = mockStore.getStages()
    const stage = stages.find(s => s.id === id)
    if (stage?.isSystem) throw new Error('系统预置环节不可删除')
    const templateUsed = mockStore.getTemplates().some(template => template.stages.some(item => item.stageId === id))
    if (templateUsed) throw new Error('该环节已被流程模板引用，无法删除')
    const applicationUsed = mockStore.getApplications().some(application => application.stageRecords.some(record => record.stageId === id))
    if (applicationUsed) throw new Error('该环节已被申请使用，无法删除')
    mockStore.saveStages(stages.filter(s => s.id !== id))
  },

  toggleEnabled: async (id: string): Promise<Stage> => {
    await delay()
    const stages = mockStore.getStages()
    const idx = stages.findIndex(s => s.id === id)
    if (idx === -1) throw new Error('环节不存在')
    stages[idx] = { ...stages[idx], enabled: !stages[idx].enabled, updatedAt: nowIso() }
    mockStore.saveStages(stages)
    return stages[idx]
  },
}
