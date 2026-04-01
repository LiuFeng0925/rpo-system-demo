import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ToastList } from '../../components/Toast'
import {
  ALL_DISPLAY_FIELDS,
  DISPLAY_FIELD_LABELS,
  OPERATION_LABELS,
  STAGE_TYPE_LABELS,
  TYPE_ALLOWED_OPERATIONS,
  TYPE_DEFAULTS,
} from '../../components/Settings/stageMeta'
import { useToast } from '../../hooks/useToast'
import { mockStore } from '../../mock/store'
import { createStageInTemplate, getTemplateStageOccurrenceLabel } from '../../mock/templateStage'
import { useStageStore } from '../../store/useStageStore'
import { useTemplateStore } from '../../store/useTemplateStore'
import type { Stage, StageType } from '../../typings/stage'
import type { StageInTemplate } from '../../typings/template'

interface FormErrors {
  name?: string
  description?: string
  stages?: string
}

interface StageFormState {
  name: string
  type: StageType
  description: string
  isRequired: boolean
  enabled: boolean
  displayFields: string[]
  operations: string[]
}

interface StageFormErrors {
  name?: string
  type?: string
  displayFields?: string
  operations?: string
}

const defaultStageForm: StageFormState = {
  name: '',
  type: 'Custom',
  description: '',
  isRequired: true,
  enabled: true,
  displayFields: [],
  operations: [],
}

const mapStageToTemplate = (stage: Stage, order: number): StageInTemplate => createStageInTemplate(stage, order)

const summarize = (values: string[], labels: Record<string, string>) => {
  if (values.length === 0) return '-'
  return values.map(value => labels[value] ?? value).join('、')
}

const buildTemplateUsage = (templateId: string | null) => {
  if (!templateId) {
    return {
      activeApplicationCount: 0,
      activeStageCounts: new Map<string, number>(),
    }
  }

  const activeApplications = mockStore.getApplications().filter(application => (
    application.processTemplateId === templateId &&
    application.status === 'active'
  ))

  return {
    activeApplicationCount: activeApplications.length,
    activeStageCounts: activeApplications.reduce((map, application) => {
      map.set(application.currentTemplateStageId, (map.get(application.currentTemplateStageId) ?? 0) + 1)
      return map
    }, new Map<string, number>()),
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
  const stages = useStageStore(state => state.stages)
  const fetchStages = useStageStore(state => state.fetch)
  const updateStage = useStageStore(state => state.update)
  const { toasts, success, error: showError } = useToast()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [enabled, setEnabled] = useState(true)
  const [selectedStages, setSelectedStages] = useState<StageInTemplate[]>([])
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)
  const [usedCount, setUsedCount] = useState(0)

  const [draggedFlowIndex, setDraggedFlowIndex] = useState<number | null>(null)
  const [draggedLibraryStageId, setDraggedLibraryStageId] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)

  const [editingStage, setEditingStage] = useState<Stage | null>(null)
  const [stageDrawerOpen, setStageDrawerOpen] = useState(false)
  const [stageForm, setStageForm] = useState<StageFormState>(defaultStageForm)
  const [stageFormErrors, setStageFormErrors] = useState<StageFormErrors>({})
  const [savingStage, setSavingStage] = useState(false)
  const initializedSourceRef = useRef<string | null>(null)

  useEffect(() => {
    void fetchStages()
    void fetchTemplates()
  }, [fetchStages, fetchTemplates])

  const templateUsage = useMemo(
    () => buildTemplateUsage(id),
    [id],
  )
  const isTemplateInUse = !isNew && templateUsage.activeApplicationCount > 0

  useEffect(() => {
    if (!stages.length || !templates.length) return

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

    const leadStage = stages.find(stage => stage.type === 'Lead')
    if (leadStage) {
      setSelectedStages([mapStageToTemplate(leadStage, 1)])
      initializedSourceRef.current = sourceKey
    }
  }, [copyFrom, id, stages, templates])

  useEffect(() => {
    setSelectedStages(current => {
      let changed = false
      const next = current.map(item => {
        const latest = stages.find(stage => stage.id === item.stageId)
        if (!latest) return item
        if (
          latest.name === item.stageName &&
          latest.type === item.stageType &&
          JSON.stringify(latest.displayFields) === JSON.stringify(item.displayFields) &&
          JSON.stringify(latest.operations) === JSON.stringify(item.operations)
        ) {
          return item
        }
        changed = true
        return {
          ...mapStageToTemplate(latest, item.order),
          templateStageId: item.templateStageId,
        }
      })
      return changed ? next : current
    })
  }, [stages])

  const availableStages = stages.filter(stage => stage.enabled && stage.type !== 'Lead')

  const normalizeSequence = (items: StageInTemplate[]) => (
    items.map((item, index) => ({ ...item, order: index + 1 }))
  )

  const addStage = (stage: Stage) => {
    setSelectedStages(current => normalizeSequence([...current, mapStageToTemplate(stage, current.length + 1)]))
    setFormErrors(current => ({ ...current, stages: undefined }))
  }

  const removeStage = (index: number) => {
    if (index === 0) return
    const targetStage = selectedStages[index]
    if (!targetStage) return
    if (isTemplateInUse && (templateUsage.activeStageCounts.get(targetStage.templateStageId) ?? 0) > 0) {
      showError('当前环节仍有在途申请，无法删除')
      return
    }
    setSelectedStages(current => normalizeSequence(current.filter((_, itemIndex) => itemIndex !== index)))
  }

  const resetDragState = () => {
    setDraggedFlowIndex(null)
    setDraggedLibraryStageId(null)
    setDropIndex(null)
  }

  const handleDropToIndex = (rawTargetIndex: number) => {
    const targetIndex = Math.max(1, rawTargetIndex)
    const next = [...selectedStages]

    if (draggedLibraryStageId) {
      const stage = stages.find(item => item.id === draggedLibraryStageId)
      if (!stage) return
      next.splice(targetIndex, 0, mapStageToTemplate(stage, 0))
      setSelectedStages(normalizeSequence(next))
      setFormErrors(current => ({ ...current, stages: undefined }))
      resetDragState()
      return
    }

    if (isTemplateInUse) {
      showError('当前模板存在在途申请，不支持调整已有环节顺序')
      resetDragState()
      return
    }

    if (draggedFlowIndex === null || draggedFlowIndex === 0) return
    const [moved] = next.splice(draggedFlowIndex, 1)
    const insertIndex = targetIndex > draggedFlowIndex ? targetIndex - 1 : targetIndex
    next.splice(Math.max(1, insertIndex), 0, moved)
    setSelectedStages(normalizeSequence(next))
    resetDragState()
  }

  const openStageEditor = (stageId: string) => {
    const target = stages.find(stage => stage.id === stageId)
    if (!target) {
      showError('操作失败：环节不存在')
      return
    }
    setEditingStage(target)
    setStageForm({
      name: target.name,
      type: target.type,
      description: target.description ?? '',
      isRequired: target.isRequired,
      enabled: target.enabled,
      displayFields: target.displayFields,
      operations: target.operations,
    })
    setStageFormErrors({})
    setStageDrawerOpen(true)
  }

  const handleStageTypeChange = (type: StageType) => {
    const defaults = TYPE_DEFAULTS[type]
    setStageForm(current => ({
      ...current,
      type,
      displayFields: defaults.displayFields,
      operations: defaults.operations,
    }))
    setStageFormErrors(current => ({ ...current, type: undefined, displayFields: undefined, operations: undefined }))
  }

  const validateStageForm = () => {
    const errors: StageFormErrors = {}
    if (!stageForm.name.trim()) errors.name = '请输入环节名称'
    else if (stageForm.name.trim().length < 2 || stageForm.name.trim().length > 20) errors.name = '2-20个字符'
    else {
      const duplicated = stages.find(stage => stage.name === stageForm.name.trim() && stage.id !== editingStage?.id)
      if (duplicated) errors.name = '环节名称已存在'
    }
    if (isTemplateInUse && editingStage && stageForm.type !== editingStage.type) {
      errors.type = '当前模板存在在途申请，不支持修改已有环节类型'
    }
    if (stageForm.type === 'Custom') errors.type = '请选择环节类型'
    if (stageForm.displayFields.length === 0) errors.displayFields = '请至少选择1个字段'
    if (stageForm.operations.length === 0) errors.operations = '请至少选择1个操作'
    setStageFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSaveStage = async () => {
    if (!editingStage || !validateStageForm()) return
    if (isTemplateInUse && stageForm.type !== editingStage.type) {
      showError('当前模板存在在途申请，不支持修改已有环节类型')
      return
    }
    setSavingStage(true)
    try {
      await updateStage(editingStage.id, {
        name: stageForm.name.trim(),
        type: stageForm.type,
        description: stageForm.description,
        isRequired: stageForm.isRequired,
        enabled: stageForm.enabled,
        displayFields: stageForm.displayFields,
        operations: stageForm.operations,
      })
      const latest = useStageStore.getState().stages.find(stage => stage.id === editingStage.id)
      if (latest) {
        setSelectedStages(current => current.map(item => (
          item.stageId === latest.id
            ? {
                ...mapStageToTemplate(latest, item.order),
                templateStageId: item.templateStageId,
              }
            : item
        )))
      }
      success('编辑成功')
      setStageDrawerOpen(false)
      setEditingStage(null)
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    } finally {
      setSavingStage(false)
    }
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
    if (selectedStages.length === 0) errors.stages = '请至少选择1个环节'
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
        stages: normalizeSequence(selectedStages),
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
          ⚠️ 该模板已被 {usedCount} 个职位使用，修改后将对这些职位下申请的未走过环节立即生效，请谨慎操作
        </div>
      )}

      {isTemplateInUse && (
        <div style={{ background: '#fff7ed', border: '1px solid #fb923c', borderRadius: 8, padding: '10px 16px', marginBottom: 20, fontSize: 13, color: '#c2410c' }}>
          当前模板存在 {templateUsage.activeApplicationCount} 条在途申请：允许在任意位置新增环节；仅可删除没有在途申请的环节；不支持调整已有环节顺序或修改已有环节类型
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
        <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 16 }}>流程环节配置</div>
        <div style={{ display: 'flex', gap: 24 }}>
          <div style={{ flex: '0 0 30%' }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>环节库（拖拽或点击添加）</div>
            <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-base)', minHeight: 200, padding: 8, background: '#fff' }}>
              {availableStages.length === 0 ? (
                <div className="empty" style={{ padding: 24 }}>暂无可用环节</div>
              ) : availableStages.map(stage => (
                <div
                  key={stage.id}
                  draggable
                  onDragStart={() => {
                    setDraggedLibraryStageId(stage.id)
                    setDraggedFlowIndex(null)
                  }}
                  onDragEnd={resetDragState}
                  onClick={() => addStage(stage)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    marginBottom: 4,
                    background: '#fff',
                    border: '1px solid var(--border-color)',
                    fontSize: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    userSelect: 'none',
                  }}
                >
                  <span>{stage.name}</span>
                  <span style={{ color: 'var(--primary-color)', fontSize: 18 }}>+</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>流程区（右侧可拖拽排序）</div>
            <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-base)', minHeight: 200, padding: 8, background: '#fff' }}>
              {selectedStages.length === 0 ? (
                <div className="empty" style={{ padding: 24 }}>请从左侧添加环节</div>
              ) : selectedStages.map((stage, index) => (
                <React.Fragment key={stage.templateStageId}>
                  <div
                    draggable={index !== 0}
                    onDragStart={(event) => {
                      if (index === 0) return
                      if (isTemplateInUse) {
                        event.preventDefault()
                        showError('当前模板存在在途申请，不支持调整已有环节顺序')
                        return
                      }
                      setDraggedFlowIndex(index)
                      setDraggedLibraryStageId(null)
                    }}
                    onDragEnd={resetDragState}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 8,
                      marginBottom: 8,
                      background: '#fff',
                      border: '1px solid var(--border-color)',
                      cursor: index === 0 ? 'default' : isTemplateInUse ? 'not-allowed' : 'grab',
                      opacity: draggedFlowIndex === index ? 0.5 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>{index + 1}.</span>
                        <span style={{ fontWeight: 600 }}>{getTemplateStageOccurrenceLabel(selectedStages, stage.templateStageId)}</span>
                        <span className="tag tag-default" style={{ fontSize: 11 }}>{STAGE_TYPE_LABELS[stage.stageType]}</span>
                        {index === 0 && <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>系统固定，不可删除</span>}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-link" onClick={() => openStageEditor(stage.stageId)}>编辑环节</button>
                        {index !== 0 && (
                          <button className="btn btn-link" style={{ color: 'var(--color-error)' }} onClick={() => removeStage(index)}>删除</button>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '120px 1fr', gap: '8px 12px', fontSize: 13 }}>
                      <span style={{ color: 'var(--text-tertiary)' }}>展示字段</span>
                      <span title={summarize(stage.displayFields, DISPLAY_FIELD_LABELS)}>{summarize(stage.displayFields, DISPLAY_FIELD_LABELS)}</span>
                      <span style={{ color: 'var(--text-tertiary)' }}>操作项</span>
                      <span title={summarize(stage.operations, OPERATION_LABELS)}>{summarize(stage.operations, OPERATION_LABELS)}</span>
                    </div>
                  </div>
                  <div
                    onDragOver={event => {
                      event.preventDefault()
                      setDropIndex(index + 1)
                    }}
                    onDragLeave={() => {
                      if (dropIndex === index + 1) setDropIndex(null)
                    }}
                    onDrop={() => handleDropToIndex(index + 1)}
                    style={{
                      height: 28,
                      borderRadius: 6,
                      marginBottom: index === selectedStages.length - 1 ? 0 : 8,
                      border: `1px dashed ${dropIndex === index + 1 ? 'var(--primary-color)' : 'var(--border-color)'}`,
                      background: dropIndex === index + 1 ? 'var(--primary-bg-light)' : 'transparent',
                      color: 'var(--text-tertiary)',
                      fontSize: 12,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    ＋ 从左侧拖拽添加环节
                  </div>
                </React.Fragment>
              ))}
            </div>
            {formErrors.stages && <div className="form-error" style={{ marginTop: 6 }}>{formErrors.stages}</div>}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button className="btn btn-default" onClick={() => navigate('/settings/process-templates')}>取消</button>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? '保存中...' : '保存'}
        </button>
      </div>

      {stageDrawerOpen && editingStage && (
        <>
          <div className="drawer-overlay" onClick={() => setStageDrawerOpen(false)} />
          <div className="drawer" style={{ width: 520 }}>
            <div className="drawer-header">
              <span className="drawer-title">编辑环节</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setStageDrawerOpen(false)}>×</button>
            </div>
            <div className="drawer-body">
              <div className="form-item">
                <label className="form-label required">环节名称</label>
                <input
                  className="input"
                  value={stageForm.name}
                  onChange={event => {
                    setStageForm(current => ({ ...current, name: event.target.value }))
                    setStageFormErrors(current => ({ ...current, name: undefined }))
                  }}
                  placeholder="请输入环节名称（2-20个字符）"
                />
                {stageFormErrors.name && <div className="form-error">{stageFormErrors.name}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">环节类型</label>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={stageForm.type}
                  onChange={event => handleStageTypeChange(event.target.value as StageType)}
                  disabled={editingStage.isSystem || isTemplateInUse}
                >
                  <option value="Custom" disabled>请选择环节类型</option>
                  {(Object.entries(STAGE_TYPE_LABELS) as [StageType, string][])
                    .filter(([type]) => type !== 'Custom')
                    .map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                </select>
                {isTemplateInUse && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 6 }}>当前模板存在在途申请，不支持修改已有环节类型</div>}
                {stageFormErrors.type && <div className="form-error">{stageFormErrors.type}</div>}
              </div>
              <div className="form-item">
                <label className="form-label">环节描述</label>
                <textarea
                  className="input"
                  style={{ height: 72, resize: 'vertical', paddingTop: 8 }}
                  value={stageForm.description}
                  onChange={event => setStageForm(current => ({ ...current, description: event.target.value }))}
                  placeholder="请输入描述（可选，最多500字符）"
                  maxLength={500}
                />
              </div>
              <div className="form-item" style={{ display: 'flex', gap: 24 }}>
                <div>
                  <label className="form-label">是否启用</label>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={stageForm.enabled}
                      onChange={event => setStageForm(current => ({ ...current, enabled: event.target.checked }))}
                    />
                    <span className="switch-track" /><span className="switch-thumb" />
                  </label>
                </div>
                <div>
                  <label className="form-label">是否必经</label>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={stageForm.isRequired}
                      onChange={event => setStageForm(current => ({ ...current, isRequired: event.target.checked }))}
                    />
                    <span className="switch-track" /><span className="switch-thumb" />
                  </label>
                </div>
              </div>
              <div className="form-item">
                <label className="form-label required">配置展示字段</label>
                {stageForm.type === 'Custom' && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8 }}>请先选择环节类型</div>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, opacity: stageForm.type === 'Custom' ? 0.4 : 1 }}>
                  {ALL_DISPLAY_FIELDS.map(field => (
                    <label key={field} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={stageForm.displayFields.includes(field)}
                        disabled={stageForm.type === 'Custom'}
                        onChange={() => {
                          if (stageForm.type === 'Custom') return
                          setStageForm(current => ({
                            ...current,
                            displayFields: current.displayFields.includes(field)
                              ? current.displayFields.filter(item => item !== field)
                              : [...current.displayFields, field],
                          }))
                          setStageFormErrors(current => ({ ...current, displayFields: undefined }))
                        }}
                      />
                      {DISPLAY_FIELD_LABELS[field]}
                    </label>
                  ))}
                </div>
                {stageFormErrors.displayFields && <div className="form-error">{stageFormErrors.displayFields}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">配置操作项</label>
                {stageForm.type === 'Custom' && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8 }}>请先选择环节类型</div>}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, opacity: stageForm.type === 'Custom' ? 0.4 : 1 }}>
                  {TYPE_ALLOWED_OPERATIONS[stageForm.type].map(operation => (
                    <label key={operation} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
                      <input
                        type="checkbox"
                        checked={stageForm.operations.includes(operation)}
                        disabled={stageForm.type === 'Custom'}
                        onChange={() => {
                          if (stageForm.type === 'Custom') return
                          setStageForm(current => ({
                            ...current,
                            operations: current.operations.includes(operation)
                              ? current.operations.filter(item => item !== operation)
                              : [...current.operations, operation],
                          }))
                          setStageFormErrors(current => ({ ...current, operations: undefined }))
                        }}
                      />
                      {OPERATION_LABELS[operation]}
                    </label>
                  ))}
                </div>
                {stageFormErrors.operations && <div className="form-error">{stageFormErrors.operations}</div>}
              </div>
            </div>
            <div className="drawer-footer">
              <button className="btn btn-default" onClick={() => setStageDrawerOpen(false)}>取消</button>
              <button className="btn btn-primary" disabled={savingStage} onClick={handleSaveStage}>
                {savingStage ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default ProcessTemplateEditPage
