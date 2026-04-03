import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

import PositionFlowLiteEditor from './PositionFlowLiteEditor'
import type { StageInTemplate } from '@/typings/template'

const stages: StageInTemplate[] = [
  {
    templateId: 'tpl-1',
    templateStageId: 'tpl-stage-1',
    stageId: 'stage-1',
    stageName: '线索',
    stageType: 'lead',
    order: 1,
    displayFields: [],
    operations: [],
    isSystemStart: true,
  },
  {
    templateId: 'tpl-1',
    templateStageId: 'tpl-stage-2',
    stageId: 'stage-2',
    stageName: '部门筛选',
    stageType: 'screening',
    order: 2,
    displayFields: [],
    operations: [],
    isSystemStart: false,
  },
  {
    templateId: 'tpl-1',
    templateStageId: 'tpl-stage-3',
    stageId: 'stage-3',
    stageName: '技术一面',
    stageType: 'interview',
    order: 3,
    displayFields: [],
    operations: [],
    isSystemStart: false,
  },
]

describe('PositionFlowLiteEditor', () => {
  it('抽屉中只显示流程结构编辑，不显示默认人员配置', () => {
    const markup = renderToStaticMarkup(
      <PositionFlowLiteEditor
        mode="existing"
        templateName="技术岗流程"
        templateDescription="用于测试"
        stages={stages}
        isTemplateInUse={false}
        linkedJobCount={0}
        activeStageCounts={new Map()}
        onChangeName={() => undefined}
        onChangeDescription={() => undefined}
        onChangeStages={() => undefined}
        onError={() => undefined}
      />,
    )

    expect(markup).toContain('模板名称')
    expect(markup).toContain('模板描述')
    expect(markup).toContain('部门筛选')
    expect(markup).toContain('技术一面')
    expect(markup).not.toContain('默认筛选人')
    expect(markup).not.toContain('默认面试官')
    expect(markup).not.toContain('筛选/面试类型会在卡片内显示默认人员选择')
  })
})
