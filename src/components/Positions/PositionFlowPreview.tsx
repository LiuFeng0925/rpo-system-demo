import React from 'react'
import { mockStore } from '../../mock/store'
import { getTemplateStageOccurrenceLabel } from '../../mock/templateStage'
import type { PositionStageDefaultAssignee } from '../../typings/position'
import type { ProcessTemplate, StageInTemplate } from '../../typings/template'

interface Props {
  template: ProcessTemplate | null
  defaultStageAssignees: PositionStageDefaultAssignee[]
  onChange: (next: PositionStageDefaultAssignee[]) => void
}

const isAssignableStage = (
  stage: StageInTemplate,
): stage is StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] } => (
  stage.stageType === 'Screening' || stage.stageType === 'Interview'
)

const buildStageConfig = (
  stage: StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] },
  configs: PositionStageDefaultAssignee[],
): PositionStageDefaultAssignee => (
  configs.find(item => item.templateStageId === stage.templateStageId) ?? {
    templateStageId: stage.templateStageId,
    stageId: stage.stageId,
    stageName: stage.stageName,
    stageType: stage.stageType,
    assigneeIds: [],
  }
)

const PositionFlowPreview: React.FC<Props> = ({
  template,
  defaultStageAssignees,
  onChange,
}) => {
  const interviewerUsers = mockStore.getUsers().filter(user => user.role === 'interviewer')
  const selectableUsers = interviewerUsers.filter(user => user.loginPreset)
  const selectableUserIds = new Set(selectableUsers.map(user => user.id))

  const updateStageAssignees = (
    stage: StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] },
    assigneeIds: string[],
  ) => {
    const nextConfigs = defaultStageAssignees.filter(item => item.templateStageId !== stage.templateStageId)

    onChange([
      ...nextConfigs,
      {
        templateStageId: stage.templateStageId,
        stageId: stage.stageId,
        stageName: stage.stageName,
        stageType: stage.stageType,
        assigneeIds,
      },
    ])
  }

  if (!template) {
    return (
      <div className="empty" style={{ padding: 24 }}>
        <span>请选择或新建流程后查看预览</span>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
        仅在筛选/面试环节配置默认人员；这里的选择只作为申请侧弹窗的默认预选值，HR 后续仍可修改。
      </div>

      {template.stages
        .slice()
        .sort((left, right) => left.order - right.order)
        .map((stage, index) => {
          if (!isAssignableStage(stage)) {
            return (
              <div
                key={stage.templateStageId}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: 8,
                  background: '#fff',
                  padding: '14px 16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>
                    {index + 1}. {getTemplateStageOccurrenceLabel(template.stages, stage.templateStageId)}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{stage.stageType}</div>
                </div>
              </div>
            )
          }

          const config = buildStageConfig(stage, defaultStageAssignees)
          const invalidAssigneeIds = config.assigneeIds.filter(assigneeId => !selectableUserIds.has(assigneeId))

          return (
            <div
              key={stage.templateStageId}
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                background: '#fff',
                padding: '14px 16px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 500 }}>
                  {index + 1}. {getTemplateStageOccurrenceLabel(template.stages, stage.templateStageId)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{stage.stageType}</div>
              </div>
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  {stage.stageType === 'Screening' ? '默认筛选人' : '默认面试官'}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                  {selectableUsers.map(user => (
                    <label key={user.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={config.assigneeIds.includes(user.id)}
                        onChange={() => {
                          const nextAssigneeIds = config.assigneeIds.includes(user.id)
                            ? config.assigneeIds.filter(item => item !== user.id)
                            : [...config.assigneeIds, user.id]
                          updateStageAssignees(stage, nextAssigneeIds)
                        }}
                      />
                      {user.name}
                    </label>
                  ))}
                </div>

                {invalidAssigneeIds.length > 0 && (
                  <div style={{ marginTop: 8, fontSize: 12, color: 'var(--color-error)' }}>
                    已失效默认人员：
                    {invalidAssigneeIds.map(assigneeId => {
                      const invalidUser = interviewerUsers.find(user => user.id === assigneeId)
                      return (
                        <span key={assigneeId} style={{ marginLeft: 6 }}>
                          {invalidUser?.name ?? assigneeId}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )
        })}
    </div>
  )
}

export default PositionFlowPreview
