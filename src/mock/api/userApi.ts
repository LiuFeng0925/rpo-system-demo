import { mockStore } from '../store'
import type { User } from '../../typings/user'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const userApi = {
  getUsers: async (): Promise<User[]> => {
    await delay()
    return mockStore.getUsers()
  },

  login: async (loginName: string, password: string): Promise<User> => {
    await delay()
    const user = mockStore.getUsers().find(u => u.loginName === loginName)
    if (!user) throw new Error('账号不存在')
    if (user.status !== 'active') throw new Error('账号已停用')
    if (user.password !== password) throw new Error('密码错误')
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
