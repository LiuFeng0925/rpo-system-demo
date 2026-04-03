import { nowIso } from '../domain'
import { mockStore } from '../store'
import { cloneTemplateStagesWithNewIds, normalizeTemplateStages } from '../templateStage'
import type { ProcessTemplate } from '../../typings/template'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const templateApi = {
  list: async (): Promise<ProcessTemplate[]> => {
    await delay()
    const positions = mockStore.getPositions()
    return mockStore.getTemplates().map(template => ({
      ...template,
      linkedJobCount: positions.filter(position => position.processTemplateId === template.id).length,
    }))
  },

  getById: async (id: string): Promise<ProcessTemplate> => {
    await delay()
    const tpl = mockStore.getTemplates().find(t => t.id === id)
    if (!tpl) throw new Error('模板不存在')
    return tpl
  },

  create: async (data: Omit<ProcessTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<ProcessTemplate> => {
    await delay()
    const normalizedName = data.name.trim()
    if (mockStore.getTemplates().some(template => template.name === normalizedName)) {
      throw new Error('模板名称已存在')
    }
    const now = nowIso()
    const nextId = `tpl-${Date.now()}`
    const newTpl: ProcessTemplate = {
      ...data,
      name: normalizedName,
      description: data.description.trim(),
      stages: normalizeTemplateStages(data.stages, nextId),
      id: nextId,
      createdAt: now,
      updatedAt: now,
    }
    mockStore.saveTemplates([...mockStore.getTemplates(), newTpl])
    return newTpl
  },

  update: async (id: string, data: Partial<ProcessTemplate>): Promise<ProcessTemplate> => {
    await delay()
    const templates = mockStore.getTemplates()
    const idx = templates.findIndex(t => t.id === id)
    if (idx === -1) throw new Error('模板不存在')
    const nextName = data.name?.trim()
    if (nextName && templates.some(template => template.id !== id && template.name === nextName)) {
      throw new Error('模板名称已存在')
    }
    templates[idx] = {
      ...templates[idx],
      ...data,
      name: nextName ?? templates[idx].name,
      description: data.description?.trim() ?? templates[idx].description,
      stages: data.stages ? normalizeTemplateStages(data.stages, id) : templates[idx].stages,
      updatedAt: nowIso(),
    }
    mockStore.saveTemplates(templates)
    return templates[idx]
  },

  delete: async (id: string): Promise<void> => {
    await delay()
    const templates = mockStore.getTemplates()
    const tpl = templates.find(t => t.id === id)
    if (tpl?.isSystem) throw new Error('系统预置模板不可删除')
    const linkedCount = mockStore.getPositions().filter(position => position.processTemplateId === id).length
    if (linkedCount > 0) throw new Error(`该模板已被 ${linkedCount} 个职位使用，无法删除`)
    mockStore.saveTemplates(templates.filter(t => t.id !== id))
  },

  copy: async (id: string): Promise<ProcessTemplate> => {
    await delay()
    const tpl = mockStore.getTemplates().find(t => t.id === id)
    if (!tpl) throw new Error('模板不存在')
    const now = nowIso()
    const copy: ProcessTemplate = {
      ...tpl,
      id: `tpl-${Date.now()}`,
      name: `${tpl.name} 副本`,
      stages: cloneTemplateStagesWithNewIds(tpl.stages, `tpl-${Date.now()}`),
      isSystem: false,
      enabled: tpl.enabled,
      createdAt: now,
      updatedAt: now,
    }
    mockStore.saveTemplates([...mockStore.getTemplates(), copy])
    return copy
  },

  toggleEnabled: async (id: string): Promise<ProcessTemplate> => {
    await delay()
    const templates = mockStore.getTemplates()
    const idx = templates.findIndex(t => t.id === id)
    if (idx === -1) throw new Error('模板不存在')
    templates[idx] = { ...templates[idx], enabled: !templates[idx].enabled, updatedAt: nowIso() }
    mockStore.saveTemplates(templates)
    return templates[idx]
  },
}
