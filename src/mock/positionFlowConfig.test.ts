import { describe, expect, it } from 'vitest'

import { buildPositionFlowStageConfigs, syncPositionDefaultStageAssignees } from './positionFlowConfig'
import type { PositionStageDefaultAssignee } from '@/typings/position'
import type { TemplateStage } from '@/typings/template'

const templateStages: TemplateStage[] = [
  {
    templateStageId: 'tpl-stage-1',
    templateId: 'tpl-1',
    stageType: 'lead',
    stageName: '线索',
    order: 1,
    isSystemStart: true,
    displayFields: [],
    operations: [],
  },
  {
    templateStageId: 'tpl-stage-2',
    templateId: 'tpl-1',
    stageType: 'screening',
    stageName: '简历筛选',
    order: 2,
    isSystemStart: false,
    displayFields: [],
    operations: [],
  },
  {
    templateStageId: 'tpl-stage-3',
    templateId: 'tpl-1',
    stageType: 'assessment',
    stageName: '笔试',
    order: 3,
    isSystemStart: false,
    displayFields: [],
    operations: [],
  },
  {
    templateStageId: 'tpl-stage-4',
    templateId: 'tpl-1',
    stageType: 'interview',
    stageName: '技术一面',
    order: 4,
    isSystemStart: false,
    displayFields: [],
    operations: [],
  },
]

describe('syncPositionDefaultStageAssignees', () => {
  it('keeps only assignable stages and fills missing stages with empty assignees', () => {
    const assignees: PositionStageDefaultAssignee[] = [
      {
        templateStageId: 'tpl-stage-2',
        stageType: 'screening',
        assigneeIds: ['user-2', 'user-3'],
      },
      {
        templateStageId: 'tpl-stage-3',
        assigneeIds: ['user-x'],
      },
    ]

    expect(syncPositionDefaultStageAssignees(templateStages, assignees)).toEqual([
      {
        templateStageId: 'tpl-stage-2',
        stageName: '简历筛选',
        stageType: 'screening',
        stageId: undefined,
        assigneeIds: ['user-2', 'user-3'],
      },
      {
        templateStageId: 'tpl-stage-4',
        stageName: '技术一面',
        stageType: 'interview',
        stageId: undefined,
        assigneeIds: [],
      },
    ])
  })

  it('reuses matched templateStageId after template edit and drops removed stages', () => {
    const editedStages: TemplateStage[] = [
      templateStages[0],
      {
        ...templateStages[1],
        stageName: '业务初筛',
      },
      {
        ...templateStages[3],
        stageName: '技术终面',
      },
    ]

    const assignees: PositionStageDefaultAssignee[] = [
      {
        templateStageId: 'tpl-stage-2',
        stageType: 'screening',
        assigneeIds: ['user-2'],
      },
      {
        templateStageId: 'tpl-stage-4',
        stageType: 'interview',
        assigneeIds: ['user-4'],
      },
      {
        templateStageId: 'tpl-stage-old-removed',
        stageType: 'interview',
        assigneeIds: ['user-x'],
      },
    ]

    expect(syncPositionDefaultStageAssignees(editedStages, assignees)).toEqual([
      {
        templateStageId: 'tpl-stage-2',
        stageName: '业务初筛',
        stageType: 'screening',
        stageId: undefined,
        assigneeIds: ['user-2'],
      },
      {
        templateStageId: 'tpl-stage-4',
        stageName: '技术终面',
        stageType: 'interview',
        stageId: undefined,
        assigneeIds: ['user-4'],
      },
    ])
  })
})

describe('buildPositionFlowStageConfigs', () => {
  it('only keeps screening and interview assignees and maps them into stageConfigs', () => {
    const assignees: PositionStageDefaultAssignee[] = [
      {
        templateStageId: 'tpl-stage-2',
        stageType: 'screening',
        assigneeIds: ['user-2', 'user-3'],
      },
      {
        templateStageId: 'tpl-stage-4',
        stageType: 'interview',
        assigneeIds: ['user-4'],
      },
      {
        templateStageId: 'tpl-stage-3',
        assigneeIds: ['user-x'],
      },
    ]

    expect(buildPositionFlowStageConfigs(templateStages, assignees)).toEqual([
      {
        templateStageId: 'tpl-stage-2',
        defaultScreenerIds: ['user-2', 'user-3'],
      },
      {
        templateStageId: 'tpl-stage-4',
        defaultInterviewerIds: ['user-4'],
      },
    ])
  })

  it('recomputes stageConfigs by current template stages when template switches', () => {
    const assignees: PositionStageDefaultAssignee[] = [
      {
        templateStageId: 'tpl-stage-old-screening',
        stageType: 'screening',
        assigneeIds: ['user-2'],
      },
      {
        templateStageId: 'tpl-stage-4',
        stageType: 'interview',
        assigneeIds: ['user-4'],
      },
    ]

    expect(buildPositionFlowStageConfigs(templateStages, assignees)).toEqual([
      {
        templateStageId: 'tpl-stage-4',
        defaultInterviewerIds: ['user-4'],
      },
    ])
  })
})
