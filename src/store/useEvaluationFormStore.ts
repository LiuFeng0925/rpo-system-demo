import { create } from 'zustand'
import { evaluationFormApi } from '../mock/api/evaluationFormApi'
import type { EvaluationForm } from '../typings/evaluationForm'

interface FormStore {
  forms: EvaluationForm[]
  loading: boolean
  fetch: () => Promise<void>
  create: (data: Omit<EvaluationForm, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  update: (id: string, data: Partial<EvaluationForm>) => Promise<void>
  delete: (id: string) => Promise<void>
  copy: (id: string) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
}

export const useEvaluationFormStore = create<FormStore>((set, get) => ({
  forms: [],
  loading: false,

  fetch: async () => {
    set({ loading: true })
    try {
      const forms = await evaluationFormApi.list()
      set({ forms })
    } finally {
      set({ loading: false })
    }
  },

  create: async (data) => {
    const item = await evaluationFormApi.create(data)
    set({ forms: [...get().forms, item] })
  },

  update: async (id, data) => {
    const updated = await evaluationFormApi.update(id, data)
    set({ forms: get().forms.map(f => f.id === id ? updated : f) })
  },

  delete: async (id) => {
    await evaluationFormApi.delete(id)
    set({ forms: get().forms.filter(f => f.id !== id) })
  },

  copy: async (id) => {
    const copy = await evaluationFormApi.copy(id)
    set({ forms: [...get().forms, copy] })
  },

  toggleEnabled: async (id) => {
    const updated = await evaluationFormApi.toggleEnabled(id)
    set({ forms: get().forms.map(f => f.id === id ? updated : f) })
  },
}))
