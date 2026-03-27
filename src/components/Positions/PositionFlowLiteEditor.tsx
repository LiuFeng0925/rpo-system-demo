import React, { useEffect, useMemo, useState } from 'react'
import { mockStore } from '../../mock/store'
import { createStageInTemplate, getTemplateStageOccurrenceLabel } from '../../mock/templateStage'
import type { PositionStageDefaultAssignee } from '../../typings/position'
import type { Stage } from '../../typings/stage'
import type { StageInTemplate } from '../../typings/template'

interface Props {
  mode: 'new' | 'existing'
  templateName: string
  templateDescription: string
  stages: StageInTemplate[]
  defaultStageAssignees: PositionStageDefaultAssignee[]
  availableStages: Stage[]
  isTemplateInUse: boolean
  linkedJobCount?: number
  activeStageCounts?: Map<string, number>
  onChangeName: (value: string) => void
  onChangeDescription: (value: string) => void
  onChangeStages: (stages: StageInTemplate[]) => void
  onChangeDefaultStageAssignees: (configs: PositionStageDefaultAssignee[]) => void
  onError: (message: string) => void
}

const normalizeSequence = (stages: StageInTemplate[]) => stages.map((stage, index) => ({ ...stage, order: index + 1 }))

const isAssignableStage = (
  stage: StageInTemplate,
): stage is StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] } => (
  stage.stageType === 'Screening' || stage.stageType === 'Interview'
)

const buildStageAssigneeConfig = (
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

const PositionFlowLiteEditor: React.FC<Props> = ({
  mode,
  templateName,
  templateDescription,
  stages,
  defaultStageAssignees,
  availableStages,
  isTemplateInUse,
  linkedJobCount = 0,
  activeStageCounts = new Map<string, number>(),
  onChangeName,
  onChangeDescription,
  onChangeStages,
  onChangeDefaultStageAssignees,
  onError,
}) => {
  const [draggedTemplateStageId, setDraggedTemplateStageId] = useState<string | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)

  useEffect(() => {
    if (dropTargetIndex === null) return
    setDropTargetIndex(current => {
      if (current === null) return null
      return Math.min(current, stages.length)
    })
  }, [dropTargetIndex, stages.length])

  const stageLibrary = useMemo(
    () => availableStages.filter(stage => stage.enabled && stage.type !== 'Lead'),
    [availableStages],
  )

  const selectableUsers = useMemo(
    () => mockStore.getUsers().filter(user => user.role === 'interviewer' && user.loginPreset),
    [],
  )
  const interviewerUsers = useMemo(
    () => mockStore.getUsers().filter(user => user.role === 'interviewer'),
    [],
  )
  const selectableUserIds = useMemo(
    () => new Set(selectableUsers.map(user => user.id)),
    [selectableUsers],
  )

  const addStage = (stage: Stage) => {
    const next = [...stages, createStageInTemplate(stage, 0)]
    onChangeStages(normalizeSequence(next))
  }

  const reorderStage = (sourceIndex: number, targetIndex: number) => {
    if (isTemplateInUse) {
      onError('当前模板存在在途申请，不支持调整已有环节顺序')
      return
    }

    if (sourceIndex <= 0 || targetIndex <= 0 || sourceIndex === targetIndex) return

    const next = [...stages]
    const [moved] = next.splice(sourceIndex, 1)
    const insertIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex
    next.splice(Math.min(insertIndex, next.length), 0, moved)
    onChangeStages(normalizeSequence(next))
  }

  const removeStage = (index: number) => {
    const targetStage = stages[index]
    if (!targetStage || index === 0) return

    if ((activeStageCounts.get(targetStage.templateStageId) ?? 0) > 0) {
      onError('当前环节仍有在途申请，无法删除')
      return
    }

    onChangeStages(normalizeSequence(stages.filter((_, itemIndex) => itemIndex !== index)))
  }

  const updateStageAssignees = (
    stage: StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] },
    assigneeIds: string[],
  ) => {
    const nextConfigs = defaultStageAssignees.filter(item => item.templateStageId !== stage.templateStageId)
    onChangeDefaultStageAssignees([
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {linkedJobCount > 0 && (
        <div style={{ background: '#fef9e7', border: '1px solid #f6c90e', borderRadius: 8, padding: '10px 16px', fontSize: 13, color: '#b45309' }}>
          ⚠️ 该模板已被 {linkedJobCount} 个职位使用，修改后会影响这些职位后续未走过的环节，请谨慎操作。
        </div>
      )}

      {isTemplateInUse && (
        <div style={{ background: '#fff7ed', border: '1px solid #fb923c', borderRadius: 8, padding: '10px 16px', fontSize: 13, color: '#c2410c' }}>
          当前模板存在在途申请：允许插入新环节；仅可删除没有在途申请的环节；不支持调整已有环节顺序。
        </div>
      )}

      <div className="form-item" style={{ marginBottom: 0 }}>
        <label className="form-label required">模板名称</label>
        <input
          className="input"
          value={templateName}
          onChange={event => onChangeName(event.target.value)}
          maxLength={50}
          placeholder={mode === 'new' ? '请输入新流程名称' : '请输入模板名称'}
        />
      </div>

      <div className="form-item" style={{ marginBottom: 0 }}>
        <label className="form-label required">模板描述</label>
        <textarea
          className="input"
          value={templateDescription}
          onChange={event => onChangeDescription(event.target.value)}
          maxLength={500}
          placeholder="请输入模板描述"
          style={{ height: 96, paddingTop: 8, resize: 'vertical' }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '240px 1fr', gap: 16 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
            可添加环节
          </div>
          <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, background: '#fff', padding: 8 }}>
            {stageLibrary.map(stage => (
              <button
                key={stage.id}
                className="btn btn-default"
                style={{ width: '100%', justifyContent: 'space-between', marginBottom: 8 }}
                onClick={() => addStage(stage)}
              >
                <span>{stage.name}</span>
                <span>+</span>
              </button>
            ))}
            {stageLibrary.length === 0 && (
              <div className="empty" style={{ padding: 24 }}>
                <span>暂无可用环节</span>
              </div>
            )}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
            环节顺序（支持拖拽调整；筛选/面试环节可直接配置默认面试官）
          </div>

          <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, background: '#fff', padding: 12 }}>
            {stages.map((stage, index) => (
              <React.Fragment key={stage.templateStageId}>
                {index > 0 && (
                  <div
                    onDragOver={event => {
                      if (isTemplateInUse) return
                      event.preventDefault()
                      setDropTargetIndex(index)
                    }}
                    onDragLeave={() => {
                      if (dropTargetIndex === index) setDropTargetIndex(null)
                    }}
                    onDrop={() => {
                      const sourceIndex = stages.findIndex(item => item.templateStageId === draggedTemplateStageId)
                      if (sourceIndex >= 0) reorderStage(sourceIndex, index)
                      setDraggedTemplateStageId(null)
                      setDropTargetIndex(null)
                    }}
                    style={{
                      height: 18,
                      marginBottom: 8,
                      borderRadius: 6,
                      border: `1px dashed ${dropTargetIndex === index ? 'var(--primary-color)' : 'transparent'}`,
                      background: dropTargetIndex === index ? 'var(--primary-selected-bg)' : 'transparent',
                    }}
                  />
                )}

                <div
                  draggable={index !== 0 && !isTemplateInUse}
                  onDragStart={() => {
                    setDraggedTemplateStageId(stage.templateStageId)
                    setDropTargetIndex(index)
                  }}
                  onDragEnd={() => {
                    setDraggedTemplateStageId(null)
                    setDropTargetIndex(null)
                  }}
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    marginBottom: 8,
                    background: '#fff',
                    cursor: index === 0 ? 'default' : isTemplateInUse ? 'not-allowed' : 'grab',
                    opacity: draggedTemplateStageId === stage.templateStageId ? 0.6 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: 'var(--text-tertiary)' }}>{index === 0 ? '' : '≡'}</span>
                        <span>{index + 1}. {getTemplateStageOccurrenceLabel(stages, stage.templateStageId)}</span>
                        {index === 0 && <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>固定</span>}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>{stage.stageType}</div>
                    </div>

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      {(activeStageCounts.get(stage.templateStageId) ?? 0) > 0 && (
                        <span className="tag tag-warning">在途申请 {activeStageCounts.get(stage.templateStageId)}</span>
                      )}
                      <button className="btn btn-default" disabled={index === 0} onClick={() => removeStage(index)}>删</button>
                    </div>
                  </div>

                  {isAssignableStage(stage) && (
                    <div>
                      {(() => {
                        const config = buildStageAssigneeConfig(stage, defaultStageAssignees)
                        const invalidAssigneeIds = config.assigneeIds.filter(assigneeId => !selectableUserIds.has(assigneeId))

                        return (
                          <>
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
                                {invalidAssigneeIds.map(assigneeId => (
                                  <span key={assigneeId} style={{ marginLeft: 6 }}>
                                    {interviewerUsers.find(user => user.id === assigneeId)?.name ?? assigneeId}
                                  </span>
                                ))}
                              </div>
                            )}
                          </>
                        )
                      })()}
                    </div>
                  )}
                </div>
              </React.Fragment>
            ))}

            {stages.length > 1 && (
              <div
                onDragOver={event => {
                  if (isTemplateInUse) return
                  event.preventDefault()
                  setDropTargetIndex(stages.length)
                }}
                onDragLeave={() => {
                  if (dropTargetIndex === stages.length) setDropTargetIndex(null)
                }}
                onDrop={() => {
                  const sourceIndex = stages.findIndex(item => item.templateStageId === draggedTemplateStageId)
                  if (sourceIndex >= 0) reorderStage(sourceIndex, stages.length)
                  setDraggedTemplateStageId(null)
                  setDropTargetIndex(null)
                }}
                style={{
                  height: 18,
                  marginTop: 4,
                  borderRadius: 6,
                  border: `1px dashed ${dropTargetIndex === stages.length ? 'var(--primary-color)' : 'transparent'}`,
                  background: dropTargetIndex === stages.length ? 'var(--primary-selected-bg)' : 'transparent',
                }}
              />
            )}

            {stages.length === 0 && (
              <div className="empty" style={{ padding: 24 }}>
                <span>请先从左侧添加环节</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default PositionFlowLiteEditor
