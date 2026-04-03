import React, { useEffect, useMemo, useRef, useState } from 'react'
import { mockStore } from '../../mock/store'
import {
  buildPositionFlowStageConfigs,
  syncPositionDefaultStageAssignees,
} from '../../mock/positionFlowConfig'
import { createStageInTemplate, toStageType } from '../../mock/templateStage'
import { useStageStore } from '../../store/useStageStore'
import { useTemplateStore } from '../../store/useTemplateStore'
import type { Position, PositionFlowStageConfig, PositionStageDefaultAssignee } from '../../typings/position'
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
  ownerIds: string[]
  notificationsEnabled: boolean
  defaultStageAssignees: PositionStageDefaultAssignee[]
  stageConfigs: PositionFlowStageConfig[]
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

type TemplateDrawerMode = 'create' | 'edit' | null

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

const normalizeStageTypeKey = (value: Stage['type'] | StageInTemplate['stageType']) => String(toStageType(value as Parameters<typeof toStageType>[0]))
const isLeadStage = (stage: Pick<Stage, 'type'> | Pick<StageInTemplate, 'stageType'>) => normalizeStageTypeKey('type' in stage ? stage.type : stage.stageType) === 'lead'

const isAssignableStage = (
  stage: StageInTemplate,
): stage is StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] } => {
  const stageType = normalizeStageTypeKey(stage.stageType)
  return stageType === 'screening' || stageType === 'interview'
}

const validateTemplateDraft = (draft: TemplateDraft): string | null => {
  if (!draft.name.trim()) return '请输入模板名称'
  if (draft.name.trim().length < 2 || draft.name.trim().length > 50) return '模板名称需为 2-50 个字符'
  if (!draft.description.trim()) return '请输入模板描述'
  if (draft.description.trim().length > 500) return '模板描述最多 500 个字符'
  if (draft.stages.length === 0) return '请至少保留 1 个环节'
  if (draft.stages.some(stage => !stage.stageName.trim())) return '请填写所有环节名称'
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
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [defaultStageAssignees, setDefaultStageAssignees] = useState<PositionStageDefaultAssignee[]>([])
  const [newDraft, setNewDraft] = useState<TemplateDraft>({ name: '', description: '', stages: [] })
  const [editDraft, setEditDraft] = useState<TemplateDraft>({ name: '', description: '', stages: [] })
  const [templateDrawerMode, setTemplateDrawerMode] = useState<TemplateDrawerMode>(null)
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
    setTemplateDrawerMode(null)
  }, [open])

  const leadStage = useMemo(
    () => stages.find(stage => isLeadStage(stage)),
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

  const selectableUsers = useMemo(
    () => mockStore.getUsers().filter(user => user.status === 'active'),
    [],
  )

  const userLabelMap = useMemo(
    () => Object.fromEntries(mockStore.getUsers().map(user => [user.id, user.name])),
    [],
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

  useEffect(() => {
    if (!open || !leadStage) return

    const initKey = `${mode}:${initialPosition?.id ?? 'new'}`
    if (initializedKeyRef.current === initKey) return

    const initialTemplateId = initialPosition?.processTemplateId ?? selectableTemplates[0]?.id ?? ''
    const initialTemplate = templates.find(template => template.id === initialTemplateId) ?? null

    setName(initialPosition?.name ?? '')
    setDepartment(initialPosition?.department ?? '')
    setHeadcount(initialPosition?.headcount ?? 1)
    setSelectedTemplateId(initialTemplateId)
    setDefaultStageAssignees(syncPositionDefaultStageAssignees(initialTemplate?.stages ?? [], initialPosition?.defaultStageAssignees ?? []))
    setNewDraft(createDefaultDraft(leadStage))
    setEditDraft(cloneTemplateDraft(initialTemplate))
    setTemplateDrawerMode(null)
    initializedKeyRef.current = initKey
  }, [initialPosition, leadStage, mode, open, selectableTemplates, templates])

  useEffect(() => {
    if (!open || selectedTemplateId || !selectableTemplates[0]) return
    setSelectedTemplateId(selectableTemplates[0].id)
  }, [open, selectableTemplates, selectedTemplateId])

  useEffect(() => {
    if (!open || !currentTemplate || templateDrawerMode === 'edit') return
    setDefaultStageAssignees(current => syncPositionDefaultStageAssignees(currentTemplate.stages, current))
  }, [currentTemplate, open, templateDrawerMode])

  const handleSelectTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId)
    const nextTemplate = templates.find(template => template.id === templateId) ?? null
    setDefaultStageAssignees(current => syncPositionDefaultStageAssignees(nextTemplate?.stages ?? [], current))
  }

  const defaultAssigneeStages = useMemo(
    () => (currentTemplate?.stages ?? []).slice().sort((left, right) => left.order - right.order).filter(isAssignableStage),
    [currentTemplate],
  )

  const updateStageAssignees = (
    stage: StageInTemplate & { stageType: PositionStageDefaultAssignee['stageType'] },
    assigneeIds: string[],
  ) => {
    const nextConfigs = defaultStageAssignees.filter(item => item.templateStageId !== stage.templateStageId)

    setDefaultStageAssignees([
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

  const openCreateDrawer = () => {
    setTemplateDrawerMode('create')
  }

  const openEditDrawer = () => {
    if (!currentTemplate) {
      onError('请选择流程模板')
      return
    }

    setEditDraft(cloneTemplateDraft(currentTemplate))
    setTemplateDrawerMode('edit')
  }

  const closeTemplateDrawer = () => {
    setTemplateDrawerMode(null)
  }

  const handleSaveNewTemplate = async () => {
    const validationMessage = validateTemplateDraft(newDraft)
    if (validationMessage) {
      onError(validationMessage)
      return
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
    setDefaultStageAssignees(current => syncPositionDefaultStageAssignees(createdTemplate.stages, current))
    setNewDraft(createDefaultDraft(leadStage))
    setTemplateDrawerMode(null)
    onSuccess('流程模板创建成功')
  }

  const handleSaveEditTemplate = async () => {
    if (!currentTemplate) {
      onError('请选择流程模板')
      return
    }

    const validationMessage = validateTemplateDraft(editDraft)
    if (validationMessage) {
      onError(validationMessage)
      return
    }

    await updateTemplate(currentTemplate.id, {
      name: editDraft.name.trim(),
      description: editDraft.description.trim(),
      stages: editDraft.stages,
      enabled: currentTemplate.enabled,
    })

    const updatedTemplate = {
      ...currentTemplate,
      name: editDraft.name.trim(),
      description: editDraft.description.trim(),
      stages: editDraft.stages,
    }

    setDefaultStageAssignees(current => syncPositionDefaultStageAssignees(updatedTemplate.stages, current))
    setTemplateDrawerMode(null)
    onSuccess('模板修改成功')
  }

  const validatePositionFields = () => {
    if (!name.trim()) throw new Error('请输入岗位名称')
    if (!department) throw new Error('请选择所属部门')
    if (headcount < 1) throw new Error('招聘人数至少为 1')
  }

  const handleSubmit = async () => {
    if (!open) return

    setSubmitting(true)
    try {
      validatePositionFields()

      if (templateDrawerMode) {
        throw new Error('请先保存或关闭流程抽屉')
      }

      const finalTemplate = currentTemplate

      if (!finalTemplate) {
        throw new Error('请选择流程模板')
      }

      const syncedAssignees = syncPositionDefaultStageAssignees(finalTemplate.stages, defaultStageAssignees)

      await onSubmit({
        name: name.trim(),
        department,
        headcount,
        processTemplateId: finalTemplate.id,
        processTemplateName: finalTemplate.name,
        defaultStageAssignees: syncedAssignees,
        ownerIds: initialPosition?.ownerIds ?? [],
        notificationsEnabled: Boolean(
          initialPosition?.flowConfig.notifyConfig?.enableStageReminder
          ?? initialPosition?.flowConfig.notifyConfig?.enableTaskNotification
          ?? initialPosition?.flowConfig.notifyConfig?.enableSystemMessage
          ?? true,
        ),
        stageConfigs: buildPositionFlowStageConfigs(finalTemplate.stages, syncedAssignees),
      })
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '保存失败'
      onError(errorMessage)
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const drawerDraft = templateDrawerMode === 'create' ? newDraft : editDraft
  const drawerTemplate = currentTemplate

  return (
    <>
      <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
        <div className="modal position-flow-config-modal" style={{ width: 960, maxWidth: 'calc(100vw - 48px)', maxHeight: '88vh', overflow: 'hidden', background: '#fff', borderRadius: 'var(--radius-lg)', boxShadow: '0 12px 40px rgba(0,0,0,0.16)', display: 'flex', flexDirection: 'column' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{mode === 'create' ? '创建岗位' : '编辑岗位流程配置'}</div>
            <button className="btn btn-link" style={{ fontSize: 18 }} onClick={onClose} disabled={submitting}>×</button>
          </div>

          <div className="position-flow-config-modal__body" style={{ padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <section className="position-flow-config-section">
              <div className="position-flow-config-section__title">基础信息</div>
              <div className="position-flow-config-grid position-flow-config-grid--basic">
                <div className="form-item" style={{ marginBottom: 0 }}>
                  <label className="form-label required">岗位名称</label>
                  <input
                    className="input"
                    value={name}
                    maxLength={50}
                    onChange={event => setName(event.target.value)}
                    disabled={mode === 'edit'}
                  />
                </div>

                <div className="form-item" style={{ marginBottom: 0 }}>
                  <label className="form-label required">所属部门</label>
                  <select
                    className="select"
                    value={department}
                    onChange={event => setDepartment(event.target.value)}
                    disabled={mode === 'edit'}
                  >
                    <option value="">请选择</option>
                    {POSITION_DEPARTMENTS.map(item => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </div>

                <div className="form-item" style={{ marginBottom: 0 }}>
                  <label className="form-label required">招聘人数</label>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={headcount}
                    onChange={event => setHeadcount(Number(event.target.value) || 1)}
                    disabled={mode === 'edit'}
                  />
                </div>
              </div>
            </section>

            <section className="position-flow-config-section">
              <div className="position-flow-config-section__title">流程模板</div>
              <div className="position-flow-config-template-row">
                <div className="form-item" style={{ marginBottom: 0, flex: 1 }}>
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

                <div className="position-flow-config-template-actions">
                  <button className="btn btn-default" onClick={openCreateDrawer}>新建流程</button>
                  <button className="btn btn-default" onClick={openEditDrawer} disabled={!selectedTemplateId}>编辑当前模板</button>
                </div>
              </div>
            </section>

            <section className="position-flow-config-section">
              <div className="position-flow-config-section__title">按当前流程顺序展示环节列表</div>
              {!currentTemplate ? (
                <div className="empty" style={{ padding: 24 }}>
                  <span>请选择流程模板后查看环节列表</span>
                </div>
              ) : (
                <PositionFlowPreview
                  template={currentTemplate}
                  defaultStageAssignees={defaultStageAssignees}
                  userLabelMap={userLabelMap}
                  selectableUsers={selectableUsers.map(user => ({ value: user.id, label: user.name }))}
                  onChangeStageAssignees={(templateStageId, assigneeIds) => {
                    const stage = defaultAssigneeStages.find(item => item.templateStageId === templateStageId)
                    if (!stage) return
                    updateStageAssignees(stage, assigneeIds)
                  }}
                />
              )}
            </section>
          </div>

          <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border-color-soft)', display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button className="btn btn-default" onClick={onClose} disabled={submitting}>取消</button>
            <button
              className="btn btn-primary"
              onClick={() => void handleSubmit()}
              disabled={submitting || !currentTemplate || templateDrawerMode !== null}
            >
              {submitting ? '保存中...' : mode === 'create' ? '确定创建岗位' : '保存'}
            </button>
          </div>
        </div>
      </div>

      {templateDrawerMode && (
        <>
          <div className="drawer-overlay" onClick={closeTemplateDrawer} />
          <div className="drawer" style={{ width: '72vw', maxWidth: 1080, minWidth: 760, display: 'flex', flexDirection: 'column', padding: 0 }}>
            <div className="drawer-header">
              <span className="drawer-title">{templateDrawerMode === 'create' ? '新建流程' : '编辑当前模板'}</span>
              <button className="btn btn-link" style={{ fontSize: 18 }} onClick={closeTemplateDrawer}>×</button>
            </div>

            <div className="drawer-body">
              <PositionFlowLiteEditor
                mode={templateDrawerMode === 'create' ? 'new' : 'existing'}
                templateName={drawerDraft.name}
                templateDescription={drawerDraft.description}
                stages={drawerDraft.stages}
                isTemplateInUse={templateDrawerMode === 'edit' ? ((drawerTemplate?.linkedJobCount ?? 0) > 0 && activeStageCounts.size > 0) : false}
                linkedJobCount={templateDrawerMode === 'edit' ? (drawerTemplate?.linkedJobCount ?? 0) : 0}
                activeStageCounts={templateDrawerMode === 'edit' ? activeStageCounts : new Map<string, number>()}
                onChangeName={value => {
                  if (templateDrawerMode === 'create') {
                    setNewDraft(current => ({ ...current, name: value }))
                    return
                  }
                  setEditDraft(current => ({ ...current, name: value }))
                }}
                onChangeDescription={value => {
                  if (templateDrawerMode === 'create') {
                    setNewDraft(current => ({ ...current, description: value }))
                    return
                  }
                  setEditDraft(current => ({ ...current, description: value }))
                }}
                onChangeStages={nextStages => {
                  if (templateDrawerMode === 'create') {
                    setNewDraft(current => ({ ...current, stages: nextStages }))
                    setDefaultStageAssignees(current => syncPositionDefaultStageAssignees(nextStages, current))
                    return
                  }
                  setEditDraft(current => ({ ...current, stages: nextStages }))
                  setDefaultStageAssignees(current => syncPositionDefaultStageAssignees(nextStages, current))
                }}
                onError={onError}
              />
            </div>

            <div className="drawer-footer">
              <button className="btn btn-default" onClick={closeTemplateDrawer}>取消</button>
              <button
                className="btn btn-primary"
                onClick={() => void (templateDrawerMode === 'create' ? handleSaveNewTemplate() : handleSaveEditTemplate())}
              >
                {templateDrawerMode === 'create' ? '保存并使用该流程' : '保存模板修改'}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  )
}

export default PositionFlowConfigModal
