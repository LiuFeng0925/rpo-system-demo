import { create } from 'zustand'
import { userApi } from '../mock/api/userApi'
import type { User } from '../typings/user'

interface AuthStore {
  currentUser: User | null
  users: User[]
  loading: boolean
  init: () => void
  fetchUsers: () => Promise<void>
  login: (userId: string) => Promise<void>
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

  login: async (userId: string) => {
    set({ loading: true })
    const user = await userApi.login(userId)
    set({ currentUser: user, loading: false })
  },

  logout: async () => {
    await userApi.logout()
    set({ currentUser: null })
  },
}))
