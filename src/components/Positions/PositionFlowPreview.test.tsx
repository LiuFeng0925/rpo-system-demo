import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import PositionFlowPreview from './PositionFlowPreview'
import type { PositionStageDefaultAssignee } from '@/typings/position'
import type { ProcessTemplate } from '@/typings/template'

const createTemplate = (): ProcessTemplate => ({
  id: 'tpl-test',
  name: '测试模板',
  description: '用于测试',
  enabled: true,
  isSystem: false,
  linkedJobCount: 0,
  createdBy: 'user-1',
  createdAt: '2026-03-31T10:00:00+08:00',
  updatedAt: '2026-03-31T10:00:00+08:00',
  stages: [
    {
      templateId: 'tpl-test',
      templateStageId: 'tpl-test-stage-1',
      stageId: 'stage-1',
      stageName: '线索',
      stageType: 'lead',
      order: 1,
      displayFields: [],
      operations: [],
      isSystemStart: true,
    },
    {
      templateId: 'tpl-test',
      templateStageId: 'tpl-test-stage-2',
      stageId: 'stage-2',
      stageName: '部门筛选',
      stageType: 'screening',
      order: 2,
      displayFields: [],
      operations: [],
      isSystemStart: false,
    },
    {
      templateId: 'tpl-test',
      templateStageId: 'tpl-test-stage-3',
      stageId: 'stage-3',
      stageName: '技术一面',
      stageType: 'interview',
      order: 3,
      displayFields: [],
      operations: [],
      isSystemStart: false,
    },
    {
      templateId: 'tpl-test',
      templateStageId: 'tpl-test-stage-4',
      stageId: 'stage-4',
      stageName: 'Offer 审批',
      stageType: 'offer',
      order: 4,
      displayFields: [],
      operations: [],
      isSystemStart: false,
    },
  ],
})

const createAssignees = (): PositionStageDefaultAssignee[] => [
  {
    templateStageId: 'tpl-test-stage-2',
    stageId: 'stage-2',
    stageName: '部门筛选',
    stageType: 'screening',
    assigneeIds: ['u-1'],
  },
  {
    templateStageId: 'tpl-test-stage-3',
    stageId: 'stage-3',
    stageName: '技术一面',
    stageType: 'interview',
    assigneeIds: ['u-2'],
  },
]

describe('PositionFlowPreview', () => {
  it('流程预览展示全部环节名称', () => {
    const markup = renderToStaticMarkup(
      <PositionFlowPreview template={createTemplate()} />,
    )

    expect(markup).toContain('线索')
    expect(markup).toContain('部门筛选')
    expect(markup).toContain('技术一面')
    expect(markup).toContain('Offer 审批')
  })

  it('流程预览只显示中文类型标签，不显示英文 StageType 值', () => {
    const markup = renderToStaticMarkup(
      <PositionFlowPreview template={createTemplate()} />,
    )

    expect(markup).toContain('筛选')
    expect(markup).toContain('面试')
    expect(markup).toContain('Offer')
    expect(markup).not.toContain('screening')
    expect(markup).not.toContain('interview')
    expect(markup).not.toContain('offer')
    expect(markup).not.toContain('lead')
  })

  it('筛选和面试环节展示对应的默认人员字段', () => {
    const markup = renderToStaticMarkup(
      <PositionFlowPreview
        template={createTemplate()}
        defaultStageAssignees={createAssignees()}
        userLabelMap={{
          'u-1': '张主管',
          'u-2': '李面试官',
        }}
      />,
    )

    expect(markup).toContain('默认筛选人')
    expect(markup).toContain('张主管')
    expect(markup).toContain('默认面试官')
    expect(markup).toContain('李面试官')
  })

  it('非筛选和面试环节不展示默认人员字段', () => {
    const markup = renderToStaticMarkup(
      <PositionFlowPreview
        template={createTemplate()}
        defaultStageAssignees={createAssignees()}
        userLabelMap={{
          'u-1': '张主管',
          'u-2': '李面试官',
        }}
      />,
    )

    const offerSection = markup.slice(markup.indexOf('Offer 审批'))
    expect(offerSection).not.toContain('默认筛选人')
    expect(offerSection).not.toContain('默认面试官')
  })
})
