import { nowIso } from '../domain'
import { mockStore } from '../store'
import type { EvaluationForm } from '../../typings/evaluationForm'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const evaluationFormApi = {
  list: async (): Promise<EvaluationForm[]> => {
    await delay()
    return mockStore.getForms().map(form => ({
      ...form,
      usageCount: mockStore.getApplications().reduce((count, application) => (
        count + (application.interviewRecords ?? []).filter(record => record.evaluationFormId === form.id).length
      ), 0),
    }))
  },

  getById: async (id: string): Promise<EvaluationForm> => {
    await delay()
    const form = mockStore.getForms().find(f => f.id === id)
    if (!form) throw new Error('评价表不存在')
    return form
  },

  create: async (data: Omit<EvaluationForm, 'id' | 'createdAt' | 'updatedAt'>): Promise<EvaluationForm> => {
    await delay()
    const now = nowIso()
    const item: EvaluationForm = { ...data, id: `form-${Date.now()}`, createdAt: now, updatedAt: now }
    mockStore.saveForms([...mockStore.getForms(), item])
    return item
  },

  update: async (id: string, data: Partial<EvaluationForm>): Promise<EvaluationForm> => {
    await delay()
    const forms = mockStore.getForms()
    const idx = forms.findIndex(f => f.id === id)
    if (idx === -1) throw new Error('评价表不存在')
    forms[idx] = { ...forms[idx], ...data, updatedAt: nowIso() }
    mockStore.saveForms(forms)
    return forms[idx]
  },

  delete: async (id: string): Promise<void> => {
    await delay()
    const usedCount = mockStore.getApplications().reduce((count, application) => (
      count + (application.interviewRecords ?? []).filter(record => record.evaluationFormId === id).length
    ), 0)
    if (usedCount > 0) throw new Error(`该评价表已被使用 ${usedCount} 次，无法删除`)
    mockStore.saveForms(mockStore.getForms().filter(f => f.id !== id))
  },

  copy: async (id: string): Promise<EvaluationForm> => {
    await delay()
    const form = mockStore.getForms().find(f => f.id === id)
    if (!form) throw new Error('评价表不存在')
    const now = nowIso()
    const copy: EvaluationForm = { ...form, id: `form-${Date.now()}`, name: `${form.name} 副本`, createdAt: now, updatedAt: now }
    copy.enabled = false
    mockStore.saveForms([...mockStore.getForms(), copy])
    return copy
  },

  toggleEnabled: async (id: string): Promise<EvaluationForm> => {
    await delay()
    const forms = mockStore.getForms()
    const idx = forms.findIndex(f => f.id === id)
    if (idx === -1) throw new Error('评价表不存在')
    forms[idx] = { ...forms[idx], enabled: !forms[idx].enabled, updatedAt: nowIso() }
    mockStore.saveForms(forms)
    return forms[idx]
  },
}
