import { afterEach, describe, expect, it } from 'vitest'

import { positionApi } from './api/positionApi'
import { mockStore } from './store'

afterEach(() => {
  mockStore.reset()
  mockStore.setCurrentUser(null)
})

describe('positionApi updateFlowConfig', () => {
  it('recomputes flowConfig.stageConfigs from current default assignees when switching template', async () => {
    const position = mockStore.getPositions()[0]

    await positionApi.updateFlowConfig(position.id, {
      processTemplateId: 'tpl-2',
      processTemplateName: '社招高阶岗位模板',
      defaultStageAssignees: [
        {
          templateStageId: 'tpl-2-stage-2',
          stageType: 'screening',
          assigneeIds: ['user-2', 'user-3'],
        },
        {
          templateStageId: 'tpl-2-stage-4',
          stageType: 'interview',
          assigneeIds: ['user-4'],
        },
      ],
    })

    const nextPosition = mockStore.getPositions().find(item => item.id === position.id)

    expect(nextPosition?.processTemplateId).toBe('tpl-2')
    expect(nextPosition?.flowConfig.templateId).toBe('tpl-2')
    expect(nextPosition?.flowConfig.stageConfigs).toEqual([
      {
        templateStageId: 'tpl-2-stage-2',
        defaultScreenerIds: ['user-2', 'user-3'],
      },
      {
        templateStageId: 'tpl-2-stage-4',
        defaultInterviewerIds: ['user-4'],
      },
    ])
  })
})
