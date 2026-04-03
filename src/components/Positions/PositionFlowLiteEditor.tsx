import React, { useEffect, useRef, useState } from 'react'
import { GripVertical, Plus } from 'lucide-react'
import {
  DISPLAY_FIELD_LABELS,
  OPERATION_LABELS,
  STAGE_TYPE_LABELS,
  TYPE_DEFAULTS,
} from '../Settings/stageMeta'
import {
  buildTemplateStageDraft,
  changeTemplateStageType,
  getTemplateStageOccurrenceLabel,
} from '../../mock/templateStage'
import type { StageType } from '../../typings/stage'
import type { StageInTemplate } from '../../typings/template'

interface Props {
  mode: 'new' | 'existing'
  templateName: string
  templateDescription: string
  stages: StageInTemplate[]
  isTemplateInUse: boolean
  linkedJobCount?: number
  activeStageCounts?: Map<string, number>
  onChangeName: (value: string) => void
  onChangeDescription: (value: string) => void
  onChangeStages: (stages: StageInTemplate[]) => void
  onError: (message: string) => void
}

const normalizeSequence = (stages: StageInTemplate[]) => stages.map((stage, index) => ({ ...stage, order: index + 1 }))
const AVAILABLE_STAGE_TYPES = (Object.keys(STAGE_TYPE_LABELS) as StageType[]).filter(type => type !== 'lead')

const summarize = (values: string[], labels: Record<string, string>) => {
  if (values.length === 0) return '-'
  return values.map(value => labels[value] ?? value).join('、')
}

const PositionFlowLiteEditor: React.FC<Props> = ({
  mode,
  templateName,
  templateDescription,
  stages,
  isTemplateInUse,
  linkedJobCount = 0,
  activeStageCounts = new Map<string, number>(),
  onChangeName,
  onChangeDescription,
  onChangeStages,
  onError,
}) => {
  const [draggedTemplateStageId, setDraggedTemplateStageId] = useState<string | null>(null)
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null)
  const stageInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [pendingFocusStageId, setPendingFocusStageId] = useState<string | null>(null)

  useEffect(() => {
    if (!pendingFocusStageId) return
    const frame = window.requestAnimationFrame(() => {
      stageInputRefs.current[pendingFocusStageId]?.focus()
      setPendingFocusStageId(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pendingFocusStageId, stages])

  useEffect(() => {
    if (dropTargetIndex === null) return
    setDropTargetIndex(current => {
      if (current === null) return null
      return Math.min(current, stages.length)
    })
  }, [dropTargetIndex, stages.length])

  const addStage = () => {
    const nextStage = buildTemplateStageDraft(stages.length)
    onChangeStages(normalizeSequence([...stages, nextStage]))
    setPendingFocusStageId(nextStage.templateStageId)
  }

  const updateStageName = (templateStageId: string, stageName: string) => {
    onChangeStages(stages.map(stage => (
      stage.templateStageId === templateStageId
        ? { ...stage, stageName }
        : stage
    )))
  }

  const updateStageType = (templateStageId: string, stageType: StageType) => {
    onChangeStages(stages.map(stage => {
      if (stage.templateStageId !== templateStageId || stage.isSystemStart) return stage
      return changeTemplateStageType(stage, stageType)
    }))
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {linkedJobCount > 0 && (
        <div style={{ background: '#fef9e7', border: '1px solid #f6c90e', borderRadius: 8, padding: '10px 16px', fontSize: 13, color: '#b45309' }}>
          该模板已被 {linkedJobCount} 个职位使用，修改后会影响这些职位后续未走过的环节，请谨慎操作。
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

      <div>
        <div style={{ marginBottom: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
          直接按卡片维护流程结构。
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {stages.map((stage, index) => {
            const defaultFieldText = summarize(TYPE_DEFAULTS[stage.stageType]?.displayFields ?? [], DISPLAY_FIELD_LABELS)
            const defaultOperationText = summarize(TYPE_DEFAULTS[stage.stageType]?.operations ?? [], OPERATION_LABELS)

            return (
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
                    className="template-stage-drop-zone"
                    style={{
                      borderColor: dropTargetIndex === index ? 'var(--primary-color)' : 'transparent',
                      background: dropTargetIndex === index ? 'var(--primary-bg-light)' : 'transparent',
                    }}
                  />
                )}

                <div
                  className="template-stage-card"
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
                    opacity: draggedTemplateStageId === stage.templateStageId ? 0.6 : 1,
                  }}
                >
                  <div className={`template-stage-card__handle${index === 0 ? ' is-fixed' : ''}`}>
                    <div className="template-stage-card__handle-icon">
                      {index === 0 ? <span style={{ fontSize: 12, fontWeight: 600 }}>1</span> : <GripVertical size={18} />}
                    </div>
                    <div className="template-stage-card__handle-text">
                      <span className="template-stage-card__title">{getTemplateStageOccurrenceLabel(stages, stage.templateStageId)}</span>
                      <span className="template-stage-card__status">{index === 0 ? '固定起始环节' : isTemplateInUse ? '当前不可拖拽' : '拖拽排序'}</span>
                    </div>
                  </div>

                  <div className="template-stage-card__content">
                    <div className="template-stage-card__top-row">
                      <div className="template-stage-card__body">
                        <div className="template-stage-card__field">
                          <input
                            ref={element => {
                              stageInputRefs.current[stage.templateStageId] = element
                            }}
                            className="input"
                            value={stage.stageName}
                            onChange={event => updateStageName(stage.templateStageId, event.target.value)}
                            placeholder="请输入环节名称"
                            disabled={index === 0}
                            maxLength={20}
                          />
                        </div>

                        <div className="template-stage-card__field template-stage-card__field--type">
                          <select
                            className="select"
                            value={stage.stageType}
                            onChange={event => updateStageType(stage.templateStageId, event.target.value as StageType)}
                            disabled={index === 0}
                          >
                            {AVAILABLE_STAGE_TYPES.map(type => (
                              <option key={type} value={type}>{STAGE_TYPE_LABELS[type]}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {!stage.isSystemStart && (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          {(activeStageCounts.get(stage.templateStageId) ?? 0) > 0 && (
                            <span className="tag tag-warning">在途申请 {activeStageCounts.get(stage.templateStageId)}</span>
                          )}
                          <button className="btn btn-link template-stage-card__delete" style={{ color: 'var(--color-error)' }} onClick={() => removeStage(index)}>
                            删除
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="template-stage-card__meta">
                      <div className="template-stage-card__meta-row">
                        <span className="template-stage-card__meta-label">字段</span>
                        <span title={defaultFieldText}>{defaultFieldText}</span>
                      </div>
                      <div className="template-stage-card__meta-row">
                        <span className="template-stage-card__meta-label">操作口径</span>
                        <span title={defaultOperationText}>{defaultOperationText}</span>
                      </div>
                      {stage.isSystemStart && (
                        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>
                          固定第一张“线索”卡片不可删、不可移、不可改类型。
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            )
          })}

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
              className="template-stage-drop-zone"
              style={{
                borderColor: dropTargetIndex === stages.length ? 'var(--primary-color)' : 'transparent',
                background: dropTargetIndex === stages.length ? 'var(--primary-bg-light)' : 'transparent',
              }}
            />
          )}

          <button
            className="btn btn-primary"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => addStage()}
          >
            <Plus size={16} />
            + 添加环节
          </button>
        </div>
      </div>
    </div>
  )
}

export default PositionFlowLiteEditor
