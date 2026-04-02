import { create } from 'zustand'
import { accountApi } from '../mock/api/accountApi'
import type { User } from '../typings/user'

interface AccountStore {
  accounts: User[]
  loading: boolean
  fetchAccounts: () => Promise<void>
  createAccount: (data: Omit<User, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  updateAccount: (id: string, data: Partial<Omit<User, 'id' | 'createdAt' | 'updatedAt'>>) => Promise<void>
  toggleAccountStatus: (id: string) => Promise<void>
}

export const useAccountStore = create<AccountStore>((set, get) => ({
  accounts: [],
  loading: false,

  fetchAccounts: async () => {
    set({ loading: true })
    try {
      const accounts = await accountApi.list()
      set({ accounts })
    } finally {
      set({ loading: false })
    }
  },

  createAccount: async (data) => {
    const created = await accountApi.create(data)
    set({ accounts: [created, ...get().accounts] })
  },

  updateAccount: async (id, data) => {
    const updated = await accountApi.update(id, data)
    set({ accounts: get().accounts.map(account => account.id === id ? updated : account) })
  },

  toggleAccountStatus: async (id) => {
    const updated = await accountApi.toggleStatus(id)
    set({ accounts: get().accounts.map(account => account.id === id ? updated : account) })
  },
}))
