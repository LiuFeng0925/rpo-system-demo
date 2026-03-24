import { create } from 'zustand'
import { taskApi } from '../mock/api/taskApi'
import type { Task, TaskType, TaskStatus } from '../typings/task'

interface TaskStore {
  tasks: Task[]
  loading: boolean
  activeType: TaskType
  pendingCounts: { screening: number; interview: number }
  fetch: (filters?: {
    scope?: 'task-center' | 'application-detail'
    type?: TaskType
    status?: TaskStatus
    positionId?: string
    candidateName?: string
    assigneeId?: string
    search?: string
  }) => Promise<void>
  fetchCounts: () => Promise<void>
  setActiveType: (type: TaskType) => void
  transfer: (id: string, payload: { assigneeId: string; reason: string }) => Promise<Task>
  cancel: (id: string, reason: string) => Promise<Task>
  submitScreening: (id: string, payload: { conclusion: '通过' | '不通过' | '待定'; comment: string }) => Promise<Task>
  saveInterviewDraft: (id: string, payload: { conclusion: string; summary: string; dimensions: Record<string, string> }) => Promise<Task>
  submitInterview: (id: string, payload: { conclusion: string; summary: string; dimensions: Record<string, string> }) => Promise<Task>
  complete: (id: string) => Promise<void>
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: [],
  loading: false,
  activeType: 'screening',
  pendingCounts: { screening: 0, interview: 0 },

  fetch: async (filters) => {
    set({ loading: true })
    const tasks = await taskApi.list(filters)
    set({ tasks, loading: false })
  },

  fetchCounts: async () => {
    const counts = await taskApi.countByType()
    set({ pendingCounts: counts })
  },

  setActiveType: (type) => set({ activeType: type }),

  transfer: async (id, payload) => {
    const task = await taskApi.transfer(id, payload)
    set({ tasks: get().tasks.map(item => item.id === id ? task : item) })
    return task
  },

  cancel: async (id, reason) => {
    const task = await taskApi.cancel(id, reason)
    set({ tasks: get().tasks.map(item => item.id === id ? task : item) })
    return task
  },

  submitScreening: async (id, payload) => {
    const task = await taskApi.submitScreening(id, payload)
    const counts = await taskApi.countByType()
    set({
      tasks: get().tasks.map(item => item.id === id ? task : item),
      pendingCounts: counts,
    })
    return task
  },

  saveInterviewDraft: async (id, payload) => {
    const task = await taskApi.saveInterviewDraft(id, payload)
    set({ tasks: get().tasks.map(item => item.id === id ? task : item) })
    return task
  },

  submitInterview: async (id, payload) => {
    const task = await taskApi.submitInterview(id, payload)
    const counts = await taskApi.countByType()
    set({
      tasks: get().tasks.map(item => item.id === id ? task : item),
      pendingCounts: counts,
    })
    return task
  },

  complete: async (id) => {
    await taskApi.complete(id)
    set({ tasks: get().tasks.map(t => t.id === id ? { ...t, status: 'completed' as TaskStatus } : t) })
    // 刷新计数
    const counts = await taskApi.countByType()
    set({ pendingCounts: counts })
  },
}))
