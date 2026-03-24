import { nowIso } from '../domain'
import { mockStore } from '../store'
import type { Position } from '../../typings/position'

const delay = (ms = 200) => new Promise(r => setTimeout(r, ms))

export const positionApi = {
  list: async (): Promise<(Position & { candidateCount: number })[]> => {
    await delay()
    const positions = mockStore.getPositions()
    const apps = mockStore.getApplications()
    return positions.map(p => ({
      ...p,
      candidateCount: apps.filter(a => a.jobId === p.id && a.status === 'active').length,
    }))
  },

  getById: async (id: string): Promise<Position & { candidateCount: number }> => {
    await delay()
    const pos = mockStore.getPositions().find(p => p.id === id)
    if (!pos) throw new Error('岗位不存在')
    const apps = mockStore.getApplications()
    return { ...pos, candidateCount: apps.filter(a => a.jobId === id && a.status === 'active').length }
  },

  create: async (data: Omit<Position, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'ownerIds' | 'collaboratorIds'> & Partial<Pick<Position, 'ownerIds' | 'collaboratorIds'>>): Promise<Position> => {
    await delay()
    const positions = mockStore.getPositions()
    const now = nowIso()
    const currentUser = mockStore.getCurrentUser()
    const newPos: Position = {
      ...data,
      id: `pos-${Date.now()}`,
      createdBy: currentUser?.id ?? 'unknown',
      ownerIds: data.ownerIds ?? (currentUser ? [currentUser.id] : []),
      collaboratorIds: data.collaboratorIds ?? [],
      createdAt: now,
      updatedAt: now,
    }
    positions.push(newPos)
    mockStore.savePositions(positions)
    return newPos
  },
}
