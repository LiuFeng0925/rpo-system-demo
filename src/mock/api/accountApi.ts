import { nowIso } from '../domain'
import { mockStore } from '../store'
import type { User } from '../../typings/user'

const delay = (ms = 200) => new Promise(resolve => setTimeout(resolve, ms))

type AccountPayload = Omit<User, 'id' | 'createdAt' | 'updatedAt'>

export const accountApi = {
  list: async (): Promise<User[]> => {
    await delay()
    return mockStore.getUsers().slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  },

  create: async (data: AccountPayload): Promise<User> => {
    await delay()
    const users = mockStore.getUsers()
    if (users.some(user => user.loginName === data.loginName)) {
      throw new Error('登录名已存在，请重新填写')
    }

    const now = nowIso()
    const nextUser: User = {
      ...data,
      id: `user-${Date.now()}`,
      createdAt: now,
      updatedAt: now,
      managedPositionIds: data.managedPositionIds ?? [],
      avatar: data.avatar ?? undefined,
    }

    mockStore.saveUsers([...users, nextUser])
    return nextUser
  },

  update: async (id: string, data: Partial<AccountPayload>): Promise<User> => {
    await delay()
    const users = mockStore.getUsers()
    const index = users.findIndex(user => user.id === id)
    if (index === -1) throw new Error('账号不存在')

    const nextLoginName = data.loginName ?? users[index].loginName
    if (users.some(user => user.id !== id && user.loginName === nextLoginName)) {
      throw new Error('登录名已存在，请重新填写')
    }

    const updated: User = {
      ...users[index],
      ...data,
      updatedAt: nowIso(),
      managedPositionIds: data.managedPositionIds ?? users[index].managedPositionIds ?? [],
    }

    users[index] = updated
    mockStore.saveUsers(users)

    const currentUser = mockStore.getCurrentUser()
    if (currentUser?.id === id) {
      mockStore.setCurrentUser(updated)
    }

    return updated
  },

  toggleStatus: async (id: string): Promise<User> => {
    await delay()
    const users = mockStore.getUsers()
    const index = users.findIndex(user => user.id === id)
    if (index === -1) throw new Error('账号不存在')

    const updated: User = {
      ...users[index],
      status: users[index].status === 'active' ? 'inactive' : 'active',
      updatedAt: nowIso(),
    }

    users[index] = updated
    mockStore.saveUsers(users)

    const currentUser = mockStore.getCurrentUser()
    if (currentUser?.id === id) {
      mockStore.setCurrentUser(updated.status === 'active' ? updated : null)
    }

    return updated
  },
}
