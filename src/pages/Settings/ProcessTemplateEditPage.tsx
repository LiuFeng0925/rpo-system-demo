import React, { useEffect, useMemo, useRef, useState } from 'react'
import { GripVertical } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ToastList } from '../../components/Toast'
import {
  DISPLAY_FIELD_LABELS,
  OPERATION_LABELS,
  STAGE_TYPE_LABELS,
  TYPE_DEFAULTS,
} from '../../components/Settings/stageMeta'
import { useToast } from '../../hooks/useToast'
import { mockStore } from '../../mock/store'
import {
  buildTemplateStageDraft,
  changeTemplateStageType,
  getTemplateStageOccurrenceLabel,
} from '../../mock/templateStage'
import { useTemplateStore } from '../../store/useTemplateStore'
import type { StageType } from '../../typings/stage'
import type { StageInTemplate } from '../../typings/template'

interface FormErrors {
  name?: string
  description?: string
  stages?: string
}

const summarize = (values: string[], labels: Record<string, string>) => {
  if (values.length === 0) return '-'
  return values.map(value => labels[value] ?? value).join('、')
}

const buildTemplateUsage = (templateId: string | null) => {
  if (!templateId) {
    return {
      activeApplicationCount: 0,
    }
  }

  const activeApplications = mockStore.getApplications().filter(application => (
    application.processTemplateId === templateId &&
    application.status === 'active'
  ))

  return {
    activeApplicationCount: activeApplications.length,
  }
}

const ProcessTemplateEditPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const id = searchParams.get('id')
  const copyFrom = searchParams.get('copyFrom')
  const isNew = !id

  const templates = useTemplateStore(state => state.templates)
  const fetchTemplates = useTemplateStore(state => state.fetch)
  const createTemplate = useTemplateStore(state => state.create)
  const updateTemplate = useTemplateStore(state => state.update)
  const { toasts, success, error: showError } = useToast()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [selectedStages, setSelectedStages] = useState<StageInTemplate[]>([])
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)
  const [usedCount, setUsedCount] = useState(0)

  const [draggedFlowIndex, setDraggedFlowIndex] = useState<number | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const initializedSourceRef = useRef<string | null>(null)
  const stageInputRefs = useRef<Record<string, HTMLInputElement | null>>({})
  const [pendingFocusStageId, setPendingFocusStageId] = useState<string | null>(null)

  useEffect(() => {
    void fetchTemplates()
  }, [fetchTemplates])

  const templateUsage = useMemo(
    () => buildTemplateUsage(id),
    [id],
  )
  const isTemplateInUse = !isNew && templateUsage.activeApplicationCount > 0

  useEffect(() => {
    if (!templates.length && !isNew && !copyFrom) return

    const sourceKey = id
      ? `edit:${id}`
      : copyFrom
        ? `copy:${copyFrom}`
        : 'new'

    if (initializedSourceRef.current === sourceKey) return

    if (id) {
      const template = templates.find(item => item.id === id)
      if (!template) return
      setName(template.name)
      setDescription(template.description)
      setEnabled(template.enabled)
      setSelectedStages(template.stages.slice().sort((left, right) => left.order - right.order))
      setUsedCount(template.linkedJobCount)
      initializedSourceRef.current = sourceKey
      return
    }

    if (copyFrom) {
      const sourceTemplate = templates.find(item => item.id === copyFrom)
      if (!sourceTemplate) return
      setName(`${sourceTemplate.name} 副本`)
      setDescription(sourceTemplate.description)
      setEnabled(sourceTemplate.enabled)
      setSelectedStages(sourceTemplate.stages.slice().sort((left, right) => left.order - right.order))
      setUsedCount(0)
      initializedSourceRef.current = sourceKey
      return
    }

    setSelectedStages([buildTemplateStageDraft(0)])
    initializedSourceRef.current = sourceKey
  }, [copyFrom, id, isNew, templates])

  useEffect(() => {
    if (!pendingFocusStageId) return
    const frame = window.requestAnimationFrame(() => {
      stageInputRefs.current[pendingFocusStageId]?.focus()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pendingFocusStageId, selectedStages])

  const normalizeSequence = (items: StageInTemplate[]) => (
    items.map((item, index) => ({
      ...item,
      order: index + 1,
      isSystemStart: index === 0,
      stageType: index === 0 ? 'lead' : item.stageType,
      stageName: index === 0 ? '线索' : item.stageName,
    }))
  )

  const addStage = () => {
    const nextStage = buildTemplateStageDraft(selectedStages.length, id ?? '')
    setSelectedStages(current => normalizeSequence([...current, nextStage]))
    setPendingFocusStageId(nextStage.templateStageId)
    setFormErrors(current => ({ ...current, stages: undefined }))
  }

  const removeStage = (index: number) => {
    if (index === 0) return
    setSelectedStages(current => normalizeSequence(current.filter((_, itemIndex) => itemIndex !== index)))
  }

  const updateStageName = (templateStageId: string, stageName: string) => {
    setSelectedStages(current => current.map(stage => (
      stage.templateStageId === templateStageId
        ? { ...stage, stageName }
        : stage
    )))
    setFormErrors(current => ({ ...current, stages: undefined }))
  }

  const updateStageType = (templateStageId: string, stageType: StageType) => {
    setSelectedStages(current => current.map(stage => {
      if (stage.templateStageId !== templateStageId || stage.isSystemStart) return stage
      return changeTemplateStageType(stage, stageType)
    }))
  }

  const resetDragState = () => {
    setDraggedFlowIndex(null)
    setDropIndex(null)
  }

  const handleDropToIndex = (rawTargetIndex: number) => {
    const targetIndex = Math.max(1, rawTargetIndex)
    if (draggedFlowIndex === null || draggedFlowIndex === 0) return

    const next = [...selectedStages]
    const [moved] = next.splice(draggedFlowIndex, 1)
    const insertIndex = targetIndex > draggedFlowIndex ? targetIndex - 1 : targetIndex
    next.splice(Math.max(1, insertIndex), 0, moved)
    setSelectedStages(normalizeSequence(next))
    resetDragState()
  }

  const validate = () => {
    const errors: FormErrors = {}
    if (!name.trim()) errors.name = '请输入模板名称'
    else if (name.trim().length < 2 || name.trim().length > 50) errors.name = '2-50个字符'
    else {
      const duplicated = templates.find(template => template.name === name.trim() && template.id !== id)
      if (duplicated) errors.name = '模板名称已存在'
    }
    if (!description.trim()) errors.description = '请输入模板描述'
    else if (description.trim().length > 500) errors.description = '最多500个字符'
    if (selectedStages.length === 0) errors.stages = '请至少配置1个环节'
    else if (selectedStages.some(stage => !stage.stageName.trim())) errors.stages = '请填写所有环节名称'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSave = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        stages: normalizeSequence(selectedStages.map(stage => ({
          ...stage,
          stageName: stage.isSystemStart ? '线索' : stage.stageName.trim(),
        }))),
        linkedJobCount: 0,
        enabled,
        isSystem: false,
        createdBy: mockStore.getCurrentUser()?.name ?? '当前用户',
      }

      if (isNew) {
        await createTemplate(payload)
        success('创建成功')
      } else {
        await updateTemplate(id!, {
          name: payload.name,
          description: payload.description,
          stages: payload.stages,
          enabled,
        })
        success('编辑成功')
      }

      setTimeout(() => navigate('/settings/process-templates'), 300)
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    } finally {
      setSaving(false)
    }
  }

  const breadcrumbTitle = isNew ? '新建模板' : '编辑模板'

  return (
    <div className="page">
      <ToastList toasts={toasts} />

      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span>系统设置</span>
        <span>/</span>
        <span style={{ cursor: 'pointer', color: 'var(--primary-color)' }} onClick={() => navigate('/settings/process-templates')}>流程模板管理</span>
        <span>/</span>
        <span>{breadcrumbTitle}</span>
      </div>

      <div className="page-header">
        <h1 className="page-title">{breadcrumbTitle}</h1>
      </div>

      {usedCount > 0 && (
        <div style={{ background: '#fef9e7', border: '1px solid #f6c90e', borderRadius: 8, padding: '10px 16px', marginBottom: 20, fontSize: 13, color: '#b45309' }}>
          该模板已被 {usedCount} 个职位使用，修改后将对这些职位下申请的未走过环节立即生效，请谨慎操作。
        </div>
      )}

      {isTemplateInUse && (
        <div style={{ background: '#fff7ed', border: '1px solid #fb923c', borderRadius: 8, padding: '10px 16px', marginBottom: 20, fontSize: 13, color: '#c2410c' }}>
          当前模板存在 {templateUsage.activeApplicationCount} 条在途申请，模板调整会影响后续未走过环节，请确认后保存。
        </div>
      )}

      <div style={{ background: '#fafafa', borderRadius: 'var(--radius-base)', padding: 24, marginBottom: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 16 }}>基本信息</div>
        <div className="form-item">
          <label className="form-label required">模板名称</label>
          <input
            className="input"
            value={name}
            onChange={event => {
              setName(event.target.value)
              setFormErrors(current => ({ ...current, name: undefined }))
            }}
            placeholder="请输入模板名称（2-50个字符）"
            style={{ maxWidth: 400 }}
            maxLength={50}
          />
          {formErrors.name && <div className="form-error">{formErrors.name}</div>}
        </div>
        <div className="form-item">
          <label className="form-label required">模板描述</label>
          <textarea
            className="input"
            value={description}
            onChange={event => {
              setDescription(event.target.value)
              setFormErrors(current => ({ ...current, description: undefined }))
            }}
            placeholder="请输入模板描述（最多500个字符）"
            style={{ maxWidth: 560, height: 96, paddingTop: 8, resize: 'vertical' }}
            maxLength={500}
          />
          {formErrors.description && <div className="form-error">{formErrors.description}</div>}
        </div>
        <div className="form-item" style={{ marginBottom: 0 }}>
          <label className="form-label">是否启用</label>
          <label className="switch">
            <input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} />
            <span className="switch-track" /><span className="switch-thumb" />
          </label>
        </div>
      </div>

      <div style={{ background: '#fafafa', borderRadius: 'var(--radius-base)', padding: 24, marginBottom: 24 }}>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 4 }}>流程环节配置</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>只展示各环节类型默认字段口径和默认操作口径，模板页不支持编辑这些口径。</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {selectedStages.length === 0 ? (
            <div className="empty" style={{ padding: 32, background: '#fff', border: '1px solid var(--border-color)', borderRadius: 12 }}>
              请点击“+ 添加环节”开始配置流程
            </div>
          ) : selectedStages.map((stage, index) => {
            const defaultFieldText = summarize(TYPE_DEFAULTS[stage.stageType]?.displayFields ?? [], DISPLAY_FIELD_LABELS)
            const defaultOperationText = summarize(TYPE_DEFAULTS[stage.stageType]?.operations ?? [], OPERATION_LABELS)

            return (
              <React.Fragment key={stage.templateStageId}>
                {index > 0 && (
                  <div
                    onDragOver={event => {
                      event.preventDefault()
                      setDropIndex(index)
                    }}
                    onDragLeave={() => {
                      if (dropIndex === index) setDropIndex(null)
                    }}
                    onDrop={() => handleDropToIndex(index)}
                    className="template-stage-drop-zone"
                    style={{
                      borderColor: dropIndex === index ? 'var(--primary-color)' : 'transparent',
                      background: dropIndex === index ? 'var(--primary-bg-light)' : 'transparent',
                    }}
                  />
                )}

                <div
                  className="template-stage-card"
                  style={{
                    border: dropIndex === index ? '1px solid var(--primary-color)' : undefined,
                    opacity: draggedFlowIndex === index ? 0.55 : 1,
                  }}
                >
                  <div
                    className={`template-stage-card__handle${index === 0 ? ' is-fixed' : ''}`}
                    draggable={index !== 0}
                    onDragStart={event => {
                      if (index === 0) return
                      setDraggedFlowIndex(index)
                      event.dataTransfer.effectAllowed = 'move'
                    }}
                    onDragEnd={resetDragState}
                  >
                    <div className="template-stage-card__handle-icon">
                      {index === 0 ? <span style={{ fontSize: 12, fontWeight: 600 }}>1</span> : <GripVertical size={18} />}
                    </div>
                    <div className="template-stage-card__handle-text">
                      <span className="template-stage-card__title">{getTemplateStageOccurrenceLabel(selectedStages, stage.templateStageId)}</span>
                      <span className="template-stage-card__status">{stage.isSystemStart ? '固定起始环节' : '拖拽排序'}</span>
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
                            disabled={stage.isSystemStart}
                            maxLength={20}
                          />
                        </div>

                        <div className="template-stage-card__field template-stage-card__field--type">
                          <select
                            className="select"
                            value={stage.stageType}
                            onChange={event => updateStageType(stage.templateStageId, event.target.value as StageType)}
                            disabled={stage.isSystemStart}
                          >
                            {(Object.entries(STAGE_TYPE_LABELS) as [StageType, string][]).map(([type, label]) => (
                              <option key={type} value={type}>{label}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {!stage.isSystemStart && (
                        <button className="btn btn-link template-stage-card__delete" style={{ color: 'var(--color-error)' }} onClick={() => removeStage(index)}>
                          删除
                        </button>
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

          <button
            className="btn btn-default"
            onClick={addStage}
            style={{
              alignSelf: 'stretch',
              justifyContent: 'center',
              borderStyle: 'dashed',
              borderColor: 'var(--border-color)',
              color: 'var(--text-secondary)',
              background: '#fff',
              height: 44,
            }}
          >
            + 添加环节
          </button>
        </div>

        {formErrors.stages && <div className="form-error" style={{ marginTop: 6 }}>{formErrors.stages}</div>}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button className="btn btn-default" onClick={() => navigate('/settings/process-templates')}>取消</button>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? '保存中...' : '保存'}
        </button>
      </div>
    </div>
  )
}

export default ProcessTemplateEditPage
