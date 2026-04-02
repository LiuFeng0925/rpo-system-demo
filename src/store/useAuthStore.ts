import { create } from 'zustand'
import { userApi } from '../mock/api/userApi'
import type { User } from '../typings/user'

interface AuthStore {
  currentUser: User | null
  users: User[]
  loading: boolean
  init: () => void
  fetchUsers: () => Promise<void>
  login: (loginName: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthStore>((set) => ({
  currentUser: userApi.getCurrentUser(),
  users: [],
  loading: false,

  init: () => {
    set({ currentUser: userApi.getCurrentUser() })
  },

  fetchUsers: async () => {
    const users = await userApi.getUsers()
    set({ users })
  },

  login: async (loginName: string, password: string) => {
    set({ loading: true })
    try {
      const user = await userApi.login(loginName, password)
      set({ currentUser: user, loading: false })
    } catch (error) {
      set({ loading: false })
      throw error
    }
  },

  logout: async () => {
    await userApi.logout()
    set({ currentUser: null })
  },
}))
