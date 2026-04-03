import { nowIso } from '../domain'
import { buildPositionFlowStageConfigs } from '../positionFlowConfig'
import { mockStore } from '../store'
import type { Position, PositionFlowConfigUpdatePayload } from '../../typings/position'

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
    const nextId = `pos-${Date.now()}`
    const ownerIds = data.ownerIds ?? (currentUser ? [currentUser.id] : [])
    const collaboratorIds = data.collaboratorIds ?? []
    const newPos: Position = {
      ...data,
      id: nextId,
      createdBy: currentUser?.id ?? 'unknown',
      ownerIds,
      collaboratorIds,
      flowConfig: data.flowConfig ?? {
        id: `${nextId}-flow-config`,
        positionId: nextId,
        templateId: data.processTemplateId,
        baseConfig: {
          ownerId: ownerIds[0],
          coordinatorIds: collaboratorIds,
          remark: '',
        },
        notifyConfig: {},
        integrationConfig: {},
        stageConfigs: buildPositionFlowStageConfigs(
          mockStore.getTemplates().find(template => template.id === data.processTemplateId)?.stages ?? [],
          data.defaultStageAssignees ?? [],
        ),
      },
      defaultStageAssignees: data.defaultStageAssignees ?? [],
      createdAt: now,
      updatedAt: now,
    }
    positions.push(newPos)
    mockStore.savePositions(positions)
    return newPos
  },

  updateFlowConfig: async (id: string, data: PositionFlowConfigUpdatePayload): Promise<Position> => {
    await delay()
    const positions = mockStore.getPositions()
    const index = positions.findIndex(position => position.id === id)
    if (index === -1) throw new Error('岗位不存在')

    const currentTemplate = mockStore.getTemplates().find(template => template.id === data.processTemplateId)
    const nextStageConfigs = data.flowConfig?.stageConfigs
      ?? buildPositionFlowStageConfigs(
        currentTemplate?.stages ?? [],
        data.defaultStageAssignees ?? positions[index].defaultStageAssignees ?? [],
      )

    positions[index] = {
      ...positions[index],
      processTemplateId: data.processTemplateId,
      processTemplateName: data.processTemplateName,
      ownerIds: data.ownerIds ?? positions[index].ownerIds,
      flowConfig: {
        ...positions[index].flowConfig,
        ...data.flowConfig,
        positionId: id,
        templateId: data.processTemplateId,
        stageConfigs: nextStageConfigs,
      },
      defaultStageAssignees: data.defaultStageAssignees ?? positions[index].defaultStageAssignees,
      updatedAt: nowIso(),
    }

    mockStore.savePositions(positions)
    return positions[index]
  },
}
