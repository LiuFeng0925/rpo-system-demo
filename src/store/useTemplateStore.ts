import { create } from 'zustand'
import { templateApi } from '../mock/api/templateApi'
import type { ProcessTemplate } from '../typings/template'

interface TemplateStore {
  templates: ProcessTemplate[]
  loading: boolean
  fetch: () => Promise<void>
  create: (data: Omit<ProcessTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<ProcessTemplate>
  update: (id: string, data: Partial<ProcessTemplate>) => Promise<void>
  delete: (id: string) => Promise<void>
  copy: (id: string) => Promise<void>
  toggleEnabled: (id: string) => Promise<void>
}

export const useTemplateStore = create<TemplateStore>((set, get) => ({
  templates: [],
  loading: false,

  fetch: async () => {
    set({ loading: true })
    const templates = await templateApi.list()
    set({ templates, loading: false })
  },

  create: async (data) => {
    const tpl = await templateApi.create(data)
    set({ templates: [...get().templates, tpl] })
    return tpl
  },

  update: async (id, data) => {
    const updated = await templateApi.update(id, data)
    set({ templates: get().templates.map(t => t.id === id ? updated : t) })
  },

  delete: async (id) => {
    await templateApi.delete(id)
    set({ templates: get().templates.filter(t => t.id !== id) })
  },

  copy: async (id) => {
    const copy = await templateApi.copy(id)
    set({ templates: [...get().templates, copy] })
  },

  toggleEnabled: async (id) => {
    const updated = await templateApi.toggleEnabled(id)
    set({ templates: get().templates.map(t => t.id === id ? updated : t) })
  },
}))
