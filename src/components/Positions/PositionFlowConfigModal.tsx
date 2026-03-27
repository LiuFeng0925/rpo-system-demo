import React, { useEffect, useMemo, useRef, useState } from 'react'
import { mockStore } from '../../mock/store'
import { createStageInTemplate } from '../../mock/templateStage'
import { useStageStore } from '../../store/useStageStore'
import { useTemplateStore } from '../../store/useTemplateStore'
import type { Position, PositionStageDefaultAssignee } from '../../typings/position'
import type { Stage } from '../../typings/stage'
import type { ProcessTemplate, StageInTemplate } from '../../typings/template'
import PositionFlowLiteEditor from './PositionFlowLiteEditor'
import PositionFlowPreview from './PositionFlowPreview'

const POSITION_DEPARTMENTS = ['技术部', '售后部', '人力资源部', '财务部', '市场部']

export interface PositionFlowConfigSubmitValue {
  name: string
  department: string
  headcount: number
  processTemplateId: string
  processTemplateName: string
  defaultStageAssignees: PositionStageDefaultAssignee[]
}

interface Props {
  open: boolean
  mode: 'create' | 'edit'
  initialPosition?: Position | null
  onClose: () => void
  onSubmit: (value: PositionFlowConfigSubmitValue) => Promise<void>
  onSuccess: (message: string) => void
  onError: (message: string) => void
}

interface TemplateDraft {
  name: string
  description: string
  stages: StageInTemplate[]
}

const createTemplatePreview = (draft: TemplateDraft): ProcessTemplate => ({
  id: 'draft-template',
  name: draft.name || '未命名流程',
  description: draft.description,
  stages: draft.stages,
  linkedJobCount: 0,
  enabled: true,
  isSystem: false,
  createdBy: mockStore.getCurrentUser()?.name ?? '当前用户',
  createdAt: '',
  updatedAt: '',
})

const createDefaultDraft = (leadStage: Stage | undefined): TemplateDraft => ({
  name: '',
  description: '',
  stages: leadStage ? [createStageInTemplate(leadStage, 1)] : [],
})

const cloneTemplateDraft = (template: ProcessTemplate | null | undefined): TemplateDraft => ({
  name: template?.name ?? '',
  description: template?.description ?? '',
  stages: template?.stages.map(stage => ({
    ...stage,
    displayFields: [...stage.displayFields],
    operations: [...stage.operations],
  })) ?? [],
})

const syncDefaultStageAssignees = (
  stages: StageInTemplate[],
  currentConfigs: PositionStageDefaultAssignee[],
): PositionStageDefaultAssignee[] => (
  stages
    .filter((stage): stage is StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] } => (
      stage.stageType === 'Screening' || stage.stageType === 'Interview'
    ))
    .map(stage => {
      const existing = currentConfigs.find(item => item.templateStageId === stage.templateStageId)
      return {
        templateStageId: stage.templateStageId,
        stageId: stage.stageId,
        stageName: stage.stageName,
        stageType: stage.stageType,
        assigneeIds: existing?.assigneeIds ?? [],
      }
    })
)

const validateTemplateDraft = (draft: TemplateDraft): string | null => {
  if (!draft.name.trim()) return '请输入模板名称'
  if (draft.name.trim().length < 2 || draft.name.trim().length > 50) return '模板名称需为 2-50 个字符'
  if (!draft.description.trim()) return '请输入模板描述'
  if (draft.description.trim().length > 500) return '模板描述最多 500 个字符'
  if (draft.stages.length === 0) return '请至少保留 1 个环节'
  return null
}

const PositionFlowConfigModal: React.FC<Props> = ({
  open,
  mode,
  initialPosition = null,
  onClose,
  onSubmit,
  onSuccess,
  onError,
}) => {
  const templates = useTemplateStore(state => state.templates)
  const fetchTemplates = useTemplateStore(state => state.fetch)
  const createTemplate = useTemplateStore(state => state.create)
  const updateTemplate = useTemplateStore(state => state.update)
  const stages = useStageStore(state => state.stages)
  const fetchStages = useStageStore(state => state.fetch)

  const [name, setName] = useState('')
  const [department, setDepartment] = useState('')
  const [headcount, setHeadcount] = useState(1)
  const [flowMode, setFlowMode] = useState<'existing' | 'new'>('existing')
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [defaultStageAssignees, setDefaultStageAssignees] = useState<PositionStageDefaultAssignee[]>([])
  const [existingDraft, setExistingDraft] = useState<TemplateDraft>({ name: '', description: '', stages: [] })
  const [newDraft, setNewDraft] = useState<TemplateDraft>({ name: '', description: '', stages: [] })
  const [isEditingExistingTemplate, setIsEditingExistingTemplate] = useState(false)
  const [sessionCreatedTemplateId, setSessionCreatedTemplateId] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const initializedKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (!open) return
    void fetchTemplates()
    void fetchStages()
  }, [fetchStages, fetchTemplates, open])

  useEffect(() => {
    if (open) return
    initializedKeyRef.current = null
    setSessionCreatedTemplateId(null)
  }, [open])

  const leadStage = useMemo(
    () => stages.find(stage => stage.type === 'Lead'),
    [stages],
  )

  const selectableTemplates = useMemo(() => {
    if (mode === 'edit' && initialPosition?.processTemplateId) {
      return templates.filter(template => template.enabled || template.id === initialPosition.processTemplateId)
    }
    return templates.filter(template => template.enabled)
  }, [initialPosition?.processTemplateId, mode, templates])

  const currentTemplate = useMemo(
    () => templates.find(template => template.id === selectedTemplateId) ?? null,
    [selectedTemplateId, templates],
  )

  const activeStageCounts = useMemo(() => {
    if (!currentTemplate) return new Map<string, number>()
    return mockStore.getApplications()
      .filter(application => application.processTemplateId === currentTemplate.id && application.status === 'active')
      .reduce((map, application) => {
        map.set(application.currentTemplateStageId, (map.get(application.currentTemplateStageId) ?? 0) + 1)
        return map
      }, new Map<string, number>())
  }, [currentTemplate])

  const previewTemplate = useMemo(() => {
    if (flowMode === 'new') return createTemplatePreview(newDraft)
    if (isEditingExistingTemplate) return createTemplatePreview(existingDraft)
    return currentTemplate
  }, [currentTemplate, existingDraft, flowMode, isEditingExistingTemplate, newDraft])

  const showReadOnlyPreview = flowMode === 'existing' && !isEditingExistingTemplate

  useEffect(() => {
    if (!open || !leadStage) return

    const initKey = `${mode}:${initialPosition?.id ?? 'new'}`
    if (initializedKeyRef.current === initKey) return

    const initialTemplateId = initialPosition?.processTemplateId ?? selectableTemplates[0]?.id ?? ''
    const initialTemplate = templates.find(template => template.id === initialTemplateId) ?? null

    setName(initialPosition?.name ?? '')
    setDepartment(initialPosition?.department ?? '')
    setHeadcount(initialPosition?.headcount ?? 1)
    setFlowMode(initialTemplateId ? 'existing' : 'new')
    setSelectedTemplateId(initialTemplateId)
    setExistingDraft(cloneTemplateDraft(initialTemplate))
    setNewDraft(createDefaultDraft(leadStage))
    setIsEditingExistingTemplate(false)
    setDefaultStageAssignees(syncDefaultStageAssignees(initialTemplate?.stages ?? [], initialPosition?.defaultStageAssignees ?? []))
    setSessionCreatedTemplateId(null)
    initializedKeyRef.current = initKey
  }, [initialPosition, leadStage, mode, open, selectableTemplates, templates])

  useEffect(() => {
    if (!open || flowMode !== 'existing' || selectedTemplateId || !selectableTemplates[0]) return
    setSelectedTemplateId(selectableTemplates[0].id)
    setExistingDraft(cloneTemplateDraft(selectableTemplates[0]))
    setIsEditingExistingTemplate(false)
  }, [flowMode, open, selectableTemplates, selectedTemplateId])

  useEffect(() => {
    if (!open) return
    if (!previewTemplate) {
      setDefaultStageAssignees([])
      return
    }
    setDefaultStageAssignees(current => syncDefaultStageAssignees(previewTemplate.stages, current))
  }, [open, previewTemplate])

  useEffect(() => {
    if (!open || flowMode !== 'existing' || !currentTemplate || isEditingExistingTemplate) return
    setExistingDraft(cloneTemplateDraft(currentTemplate))
  }, [currentTemplate, flowMode, isEditingExistingTemplate, open])

  const hasUnsavedNewFlowDraft = useMemo(
    () => newDraft.name.trim().length > 0 || newDraft.description.trim().length > 0 || newDraft.stages.length > 1,
    [newDraft],
  )

  const handleSwitchFlowMode = (nextMode: 'existing' | 'new') => {
    if (nextMode === flowMode) return

    if (flowMode === 'new' && nextMode === 'existing' && hasUnsavedNewFlowDraft) {
      const confirmed = window.confirm('未保存的新流程将丢弃，是否继续？')
      if (!confirmed) return
      setNewDraft(createDefaultDraft(leadStage))
    }

    if (nextMode === 'existing' && !selectedTemplateId && selectableTemplates[0]) {
      setSelectedTemplateId(selectableTemplates[0].id)
    }

    setIsEditingExistingTemplate(false)
    setFlowMode(nextMode)
  }

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId)
    const nextTemplate = templates.find(template => template.id === templateId) ?? null
    setExistingDraft(cloneTemplateDraft(nextTemplate))
    setIsEditingExistingTemplate(false)
  }

  const persistNewTemplate = async () => {
    const validationMessage = validateTemplateDraft(newDraft)
    if (validationMessage) {
      throw new Error(validationMessage)
    }

    const createdTemplate = await createTemplate({
      name: newDraft.name.trim(),
      description: newDraft.description.trim(),
      stages: newDraft.stages,
      linkedJobCount: 0,
      enabled: true,
      isSystem: false,
      createdBy: mockStore.getCurrentUser()?.name ?? '当前用户',
    })

    setSelectedTemplateId(createdTemplate.id)
    setExistingDraft(cloneTemplateDraft(createdTemplate))
    setFlowMode('existing')
    setIsEditingExistingTemplate(false)
    setSessionCreatedTemplateId(createdTemplate.id)
    setNewDraft(createDefaultDraft(leadStage))
    onSuccess('流程模板创建成功')
    return createdTemplate
  }

  const handleSaveExistingTemplate = async () => {
    if (!currentTemplate) {
      onError('请选择流程模板')
      return
    }

    const validationMessage = validateTemplateDraft(existingDraft)
    if (validationMessage) {
      onError(validationMessage)
      return
    }

    await updateTemplate(currentTemplate.id, {
      name: existingDraft.name.trim(),
      description: existingDraft.description.trim(),
      stages: existingDraft.stages,
      enabled: currentTemplate.enabled,
    })

    setIsEditingExistingTemplate(false)
    onSuccess('模板修改成功')
  }

  const validatePositionFields = () => {
    if (mode !== 'create') return
    if (!name.trim()) throw new Error('请输入岗位名称')
    if (!department) throw new Error('请选择所属部门')
    if (headcount < 1) throw new Error('招聘人数至少为 1')
  }

  const handleSubmit = async () => {
    if (!open) return

    setSubmitting(true)
    try {
      validatePositionFields()

      if (flowMode === 'existing' && isEditingExistingTemplate) {
        throw new Error('请先保存或取消模板编辑')
      }

      if (flowMode === 'new') {
        throw new Error('请先保存并使用该流程')
      }

      const finalTemplate = currentTemplate

      if (!finalTemplate) {
        throw new Error('请选择流程模板')
      }

      await onSubmit({
        name: name.trim(),
        department,
        headcount,
        processTemplateId: finalTemplate.id,
        processTemplateName: finalTemplate.name,
        defaultStageAssignees: syncDefaultStageAssignees(finalTemplate.stages, defaultStageAssignees),
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '保存失败'
      if (sessionCreatedTemplateId && currentTemplate?.id === sessionCreatedTemplateId && errorMessage !== '请先保存并使用该流程') {
        onError(`流程模板已保存，但岗位创建失败：${errorMessage}`)
      } else {
        onError(errorMessage)
      }
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div className="modal" style={{ width: 1120, maxWidth: 'calc(100vw - 48px)', maxHeight: '88vh', overflow: 'hidden', background: '#fff', borderRadius: 'var(--radius-lg)', boxShadow: '0 12px 40px rgba(0,0,0,0.16)', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-color-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{mode === 'create' ? '创建岗位' : '编辑流程与默认面试官'}</div>
          <button className="btn btn-link" style={{ fontSize: 18 }} onClick={onClose} disabled={submitting}>×</button>
        </div>

        <div style={{ padding: 24, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
          {mode === 'create' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
              <div className="form-item" style={{ marginBottom: 0 }}>
                <label className="form-label required">岗位名称</label>
                <input className="input" value={name} maxLength={50} onChange={event => setName(event.target.value)} />
              </div>

              <div className="form-item" style={{ marginBottom: 0 }}>
                <label className="form-label required">所属部门</label>
                <select className="select" value={department} onChange={event => setDepartment(event.target.value)}>
                  <option value="">请选择</option>
                  {POSITION_DEPARTMENTS.map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="form-item" style={{ marginBottom: 0 }}>
                <label className="form-label required">招聘人数</label>
                <input className="input" type="number" min={1} value={headcount} onChange={event => setHeadcount(Number(event.target.value) || 1)} />
              </div>
            </div>
          )}

          <div>
            <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 12 }}>流程配置</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button
                className="btn btn-default"
                style={{ borderColor: flowMode === 'existing' ? 'var(--primary-color)' : undefined, color: flowMode === 'existing' ? 'var(--primary-color)' : undefined }}
                onClick={() => handleSwitchFlowMode('existing')}
              >
                选择已有模板
              </button>
              <button
                className="btn btn-default"
                style={{ borderColor: flowMode === 'new' ? 'var(--primary-color)' : undefined, color: flowMode === 'new' ? 'var(--primary-color)' : undefined }}
                onClick={() => handleSwitchFlowMode('new')}
              >
                新建流程
              </button>
            </div>

            {flowMode === 'existing' && (
              <>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
                  <div className="form-item" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label required">流程模板</label>
                    <select className="select" value={selectedTemplateId} onChange={event => handleSelectTemplate(event.target.value)}>
                      <option value="">请选择</option>
                      {selectableTemplates.map(template => (
                        <option key={template.id} value={template.id}>
                          {template.name}
                          {!template.enabled ? '（已停用）' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedTemplateId && (
                    <button className="btn btn-default" style={{ marginTop: 24 }} onClick={() => setIsEditingExistingTemplate(current => !current)}>
                      {isEditingExistingTemplate ? '收起编辑' : '编辑模板'}
                    </button>
                  )}
                </div>

                {isEditingExistingTemplate && (
                  <div style={{ marginBottom: 16 }}>
                    <PositionFlowLiteEditor
                      mode="existing"
                      templateName={existingDraft.name}
                      templateDescription={existingDraft.description}
                      stages={existingDraft.stages}
                      defaultStageAssignees={defaultStageAssignees}
                      availableStages={stages}
                      isTemplateInUse={(currentTemplate?.linkedJobCount ?? 0) > 0 && activeStageCounts.size > 0}
                      linkedJobCount={currentTemplate?.linkedJobCount ?? 0}
                      activeStageCounts={activeStageCounts}
                      onChangeName={value => setExistingDraft(current => ({ ...current, name: value }))}
                      onChangeDescription={value => setExistingDraft(current => ({ ...current, description: value }))}
                      onChangeStages={nextStages => setExistingDraft(current => ({ ...current, stages: nextStages }))}
                      onChangeDefaultStageAssignees={setDefaultStageAssignees}
                      onError={onError}
                    />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                      <button className="btn btn-default" onClick={() => { setExistingDraft(cloneTemplateDraft(currentTemplate)); setIsEditingExistingTemplate(false) }}>
                        取消编辑
                      </button>
                      <button className="btn btn-primary" onClick={() => void handleSaveExistingTemplate()}>
                        保存模板修改
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {flowMode === 'new' && (
              <div style={{ marginBottom: 16 }}>
                <PositionFlowLiteEditor
                  mode="new"
                  templateName={newDraft.name}
                  templateDescription={newDraft.description}
                  stages={newDraft.stages}
                  defaultStageAssignees={defaultStageAssignees}
                  availableStages={stages}
                  isTemplateInUse={false}
                  onChangeName={value => setNewDraft(current => ({ ...current, name: value }))}
                  onChangeDescription={value => setNewDraft(current => ({ ...current, description: value }))}
                  onChangeStages={nextStages => setNewDraft(current => ({ ...current, stages: nextStages }))}
                  onChangeDefaultStageAssignees={setDefaultStageAssignees}
                  onError={onError}
                />

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                  <button className="btn btn-primary" onClick={() => void persistNewTemplate()}>
                    保存并使用该流程
                  </button>
                </div>
              </div>
            )}
          </div>

          {showReadOnlyPreview && (
            <div>
              <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 12 }}>流程预览 / 默认面试官配置</div>
              <PositionFlowPreview
                template={previewTemplate ?? null}
                defaultStageAssignees={defaultStageAssignees}
                onChange={setDefaultStageAssignees}
              />
            </div>
          )}
        </div>

        <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border-color-soft)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button className="btn btn-default" onClick={onClose} disabled={submitting}>取消</button>
          <button
            className="btn btn-primary"
            onClick={() => void handleSubmit()}
            disabled={submitting || flowMode === 'new' || !currentTemplate || isEditingExistingTemplate}
          >
            {submitting ? '保存中...' : mode === 'create' ? '确定创建岗位' : '保存'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PositionFlowConfigModal
