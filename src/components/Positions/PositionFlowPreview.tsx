import React from 'react'
import MultiSelectDropdown from '../MultiSelectDropdown'
import { STAGE_TYPE_LABELS } from '../Settings/stageMeta'
import { getTemplateStageOccurrenceLabel, toStageType } from '../../mock/templateStage'
import type { PositionStageDefaultAssignee } from '../../typings/position'
import type { ProcessTemplate } from '../../typings/template'

interface Props {
  template: ProcessTemplate | null
  defaultStageAssignees?: PositionStageDefaultAssignee[]
  userLabelMap?: Record<string, string>
  selectableUsers?: Array<{ value: string; label: string }>
  onChangeStageAssignees?: (templateStageId: string, assigneeIds: string[]) => void
}

const PositionFlowPreview: React.FC<Props> = ({
  template,
  defaultStageAssignees = [],
  userLabelMap = {},
  selectableUsers = [],
  onChangeStageAssignees,
}) => {
  if (!template) {
    return (
      <div className="empty" style={{ padding: 24 }}>
        <span>请选择或新建流程后查看预览</span>
      </div>
    )
  }

  return (
    <div className="position-flow-preview-list">
      {template.stages
        .slice()
        .sort((left, right) => left.order - right.order)
        .map((stage, index) => {
          const stageType = toStageType(stage.stageType)
          const stageTypeLabel = STAGE_TYPE_LABELS[stageType]
          const assigneeConfig = defaultStageAssignees.find(item => item.templateStageId === stage.templateStageId)
          const assigneeLabel = stageType === 'screening'
            ? '默认筛选人'
            : stageType === 'interview'
              ? '默认面试官'
              : null
          const assigneeNames = (assigneeConfig?.assigneeIds ?? []).map(id => userLabelMap[id] ?? id)

          return (
            <div
              key={stage.templateStageId}
              className="position-flow-preview-card"
            >
              <div className="position-flow-preview-card__header">
                <div className="position-flow-preview-card__name">
                  {index + 1}. {getTemplateStageOccurrenceLabel(template.stages, stage.templateStageId)}
                </div>
                <span className="position-flow-preview-card__type">{stageTypeLabel}</span>
              </div>

              {assigneeLabel && (
                <div className="position-flow-preview-card__assignees">
                  <span className="position-flow-preview-card__assignee-label">{assigneeLabel}</span>
                  {onChangeStageAssignees ? (
                    <MultiSelectDropdown
                      options={selectableUsers}
                      selectedValues={assigneeConfig?.assigneeIds ?? []}
                      onChange={assigneeIds => onChangeStageAssignees(stage.templateStageId, assigneeIds)}
                      placeholder={`请选择${assigneeLabel}`}
                    />
                  ) : (
                    <span className="position-flow-preview-card__assignee-value">
                      {assigneeNames.length > 0 ? assigneeNames.join('、') : '未设置'}
                    </span>
                  )}
                </div>
              )}
            </div>
          )
        })}
    </div>
  )
}

export default PositionFlowPreview
