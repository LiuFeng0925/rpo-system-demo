import { mockStore } from '../store'
import type { User } from '../../typings/user'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const userApi = {
  getUsers: async (): Promise<User[]> => {
    await delay()
    return mockStore.getUsers()
  },

  login: async (userId: string): Promise<User> => {
    await delay()
    const user = mockStore.getUsers().find(u => u.id === userId)
    if (!user) throw new Error('用户不存在')
    mockStore.setCurrentUser(user)
    return user
  },

  logout: async (): Promise<void> => {
    await delay()
    mockStore.setCurrentUser(null)
  },

  getCurrentUser: (): User | null => {
    return mockStore.getCurrentUser()
  },
}
