import React, { useEffect, useMemo, useRef, useState } from 'react'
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
import { formatDateTime } from '../../mock/domain'
import { mockStore } from '../../mock/store'
import { useStageStore } from '../../store/useStageStore'
import { useTemplateStore } from '../../store/useTemplateStore'
import type { Stage, StageType } from '../../typings/stage'

const PAGE_SIZE = 10

interface FormState {
  name: string
  type: StageType
  description: string
  isRequired: boolean
  enabled: boolean
  displayFields: string[]
  operations: string[]
}

interface FormErrors {
  name?: string
  type?: string
  displayFields?: string
  operations?: string
}

const defaultForm: FormState = {
  name: '',
  type: 'Custom',
  description: '',
  isRequired: true,
  enabled: true,
  displayFields: [],
  operations: [],
}

const StageListPage: React.FC = () => {
  const { stages, loading, fetch, create, update, delete: del, toggleEnabled } = useStageStore()
  const { fetch: fetchTemplates, templates } = useTemplateStore()
  const { toasts, success, error: showError } = useToast()

  const [showDrawer, setShowDrawer] = useState(false)
  const [editTarget, setEditTarget] = useState<Stage | null>(null)
  const [form, setForm] = useState<FormState>(defaultForm)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [deleteTarget, setDeleteTarget] = useState<Stage | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [page, setPage] = useState(1)
  const [fieldSearch, setFieldSearch] = useState('')
  const [operationSearch, setOperationSearch] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void fetch()
    void fetchTemplates()
  }, [fetch, fetchTemplates])

  const sortedStages = useMemo(
    () => stages.slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    [stages],
  )

  const visibleStages = sortedStages.slice(0, page * PAGE_SIZE)

  useEffect(() => {
    const target = bottomRef.current
    if (!target) return

    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting && visibleStages.length < sortedStages.length) {
        setPage(current => current + 1)
      }
    }, { rootMargin: '200px' })

    observer.observe(target)
    return () => observer.disconnect()
  }, [sortedStages.length, visibleStages.length])

  const openCreate = () => {
    setEditTarget(null)
    setForm(defaultForm)
    setFormErrors({})
    setFieldSearch('')
    setOperationSearch('')
    setShowDrawer(true)
  }

  const openEdit = (stage: Stage) => {
    setEditTarget(stage)
    setForm({
      name: stage.name,
      type: stage.type,
      description: stage.description ?? '',
      isRequired: stage.isRequired,
      enabled: stage.enabled,
      displayFields: stage.displayFields,
      operations: stage.operations,
    })
    setFormErrors({})
    setFieldSearch('')
    setOperationSearch('')
    setShowDrawer(true)
  }

  const handleTypeChange = (type: StageType) => {
    if (form.type !== 'Custom') {
      const confirmed = window.confirm('切换环节类型将重置展示字段和操作项，是否继续？')
      if (!confirmed) return
    }

    const defaults = TYPE_DEFAULTS[type]
    setForm(current => ({ ...current, type, displayFields: defaults.displayFields, operations: defaults.operations }))
    setFormErrors(current => ({ ...current, type: undefined, displayFields: undefined, operations: undefined }))
  }

  const validate = (): boolean => {
    const errors: FormErrors = {}
    if (!form.name.trim()) errors.name = '请输入环节名称'
    else if (form.name.trim().length < 2 || form.name.trim().length > 20) errors.name = '2-20个字符'
    else {
      const duplicated = stages.find(stage => stage.name === form.name.trim() && stage.id !== editTarget?.id)
      if (duplicated) errors.name = '环节名称已存在'
    }
    if (form.type === 'Custom') errors.type = '请选择环节类型'
    if (form.displayFields.length === 0) errors.displayFields = '请至少选择1个字段'
    if (form.operations.length === 0) errors.operations = '请至少选择1个操作'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)
    try {
      if (editTarget) {
        await update(editTarget.id, {
          name: form.name.trim(),
          type: form.type,
          description: form.description,
          isRequired: form.isRequired,
          enabled: form.enabled,
          displayFields: form.displayFields,
          operations: form.operations,
        })
        success('编辑成功')
      } else {
        await create({
          name: form.name.trim(),
          type: form.type,
          description: form.description,
          isRequired: form.isRequired,
          enabled: form.enabled,
          displayFields: form.displayFields,
          operations: form.operations,
          isSystem: false,
          createdBy: '当前用户',
        })
        success('创建成功')
      }
      setShowDrawer(false)
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleEnabled = async (stage: Stage) => {
    try {
      await toggleEnabled(stage.id)
      success(stage.enabled ? '已停用' : '已启用')
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    }
  }

  const handleDeleteClick = (stage: Stage) => {
    const usedInTemplates = templates.some(template => template.stages.some(item => item.stageId === stage.id))
    const usedInApplications = mockStore.getApplications().some(application => application.stageRecords.some(record => record.stageId === stage.id))
    if (usedInApplications) {
      showError('该环节已被申请使用，无法删除')
      return
    }
    if (usedInTemplates) {
      showError('该环节已被流程模板引用，无法删除')
      return
    }
    setDeleteTarget(stage)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await del(deleteTarget.id)
      success('删除成功')
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    }
    setDeleteTarget(null)
  }

  const toggleField = (field: string, key: 'displayFields' | 'operations') => {
    setForm(current => ({
      ...current,
      [key]: current[key].includes(field)
        ? current[key].filter(item => item !== field)
        : [...current[key], field],
    }))
    setFormErrors(current => ({ ...current, [key]: undefined }))
  }

  const filteredDisplayFields = ALL_DISPLAY_FIELDS.filter(field => DISPLAY_FIELD_LABELS[field].includes(fieldSearch))
  const allowedOperations = TYPE_ALLOWED_OPERATIONS[form.type]
  const filteredOperations = allowedOperations.filter(operation => OPERATION_LABELS[operation].includes(operationSearch))
  const typeDisabled = form.type === 'Custom'

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header">
        <h1 className="page-title">招聘环节设置</h1>
        <button className="btn btn-primary" onClick={openCreate}>+ 新建环节</button>
      </div>

      {loading ? (
        <div className="loading">加载中...</div>
      ) : stages.length === 0 ? (
        <div className="empty">
          <span>暂无环节，点击新建</span>
          <button className="btn btn-primary" onClick={openCreate}>+ 新建环节</button>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>环节名称</th>
                <th>环节类型</th>
                <th>描述</th>
                <th>启用</th>
                <th>必经</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleStages.map(stage => (
                <tr key={stage.id}>
                  <td style={{ fontWeight: 500 }}>{stage.name}</td>
                  <td><span className="tag tag-info">{STAGE_TYPE_LABELS[stage.type]}</span></td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stage.description || '-'}</td>
                  <td>
                    <label className="switch">
                      <input type="checkbox" checked={stage.enabled} onChange={() => handleToggleEnabled(stage)} />
                      <span className="switch-track" /><span className="switch-thumb" />
                    </label>
                  </td>
                  <td><span className={`tag ${stage.isRequired ? 'tag-primary' : 'tag-default'}`}>{stage.isRequired ? '是' : '否'}</span></td>
                  <td style={{ color: 'var(--text-secondary)' }}>{stage.createdBy}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(stage.createdAt)}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(stage.updatedAt)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className="btn btn-link" onClick={() => openEdit(stage)}>编辑</button>
                      {!stage.isSystem && (
                        <button className="btn btn-link" style={{ color: 'var(--color-error)' }} onClick={() => handleDeleteClick(stage)}>删除</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div ref={bottomRef} style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
            {visibleStages.length < sortedStages.length ? 'Loading...' : ''}
          </div>
        </div>
      )}

      {showDrawer && (
        <>
          <div className="drawer-overlay" onClick={() => setShowDrawer(false)} />
          <div className="drawer" style={{ width: 560 }}>
            <div className="drawer-header">
              <span className="drawer-title">{editTarget ? '编辑环节' : '新建环节'}</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setShowDrawer(false)}>×</button>
            </div>
            <div className="drawer-body">
              <div className="form-item">
                <label className="form-label required">环节名称</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={event => {
                    setForm(current => ({ ...current, name: event.target.value }))
                    setFormErrors(current => ({ ...current, name: undefined }))
                  }}
                  placeholder="请输入环节名称（2-20个字符）"
                />
                {formErrors.name && <div className="form-error">{formErrors.name}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">环节类型</label>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={form.type}
                  onChange={event => handleTypeChange(event.target.value as StageType)}
                  disabled={!!editTarget?.isSystem}
                >
                  <option value="Custom" disabled>请选择环节类型</option>
                  {(Object.entries(STAGE_TYPE_LABELS) as [StageType, string][])
                    .filter(([type]) => type !== 'Custom')
                    .map(([type, label]) => (
                      <option key={type} value={type}>{label}</option>
                    ))}
                </select>
                {formErrors.type && <div className="form-error">{formErrors.type}</div>}
              </div>
              <div className="form-item">
                <label className="form-label">环节描述</label>
                <textarea
                  className="input"
                  style={{ height: 72, resize: 'vertical', paddingTop: 8 }}
                  value={form.description}
                  onChange={event => setForm(current => ({ ...current, description: event.target.value }))}
                  placeholder="请输入描述（可选，最多500字符）"
                  maxLength={500}
                />
              </div>
              <div className="form-item" style={{ display: 'flex', gap: 24 }}>
                <div>
                  <label className="form-label">是否启用</label>
                  <label className="switch">
                    <input type="checkbox" checked={form.enabled} onChange={event => setForm(current => ({ ...current, enabled: event.target.checked }))} />
                    <span className="switch-track" /><span className="switch-thumb" />
                  </label>
                </div>
                <div>
                  <label className="form-label">是否必经</label>
                  <label className="switch">
                    <input type="checkbox" checked={form.isRequired} onChange={event => setForm(current => ({ ...current, isRequired: event.target.checked }))} />
                    <span className="switch-track" /><span className="switch-thumb" />
                  </label>
                </div>
              </div>

              <div className="form-item">
                <label className="form-label required">配置展示字段</label>
                {typeDisabled && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8 }}>请先选择环节类型</div>}
                {!typeDisabled && (
                  <>
                    <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                      <input className="input" value={fieldSearch} onChange={event => setFieldSearch(event.target.value)} placeholder="搜索字段" />
                      <button className="btn btn-default" onClick={() => setForm(current => ({ ...current, displayFields: [...ALL_DISPLAY_FIELDS] }))}>全选</button>
                      <button className="btn btn-default" onClick={() => setForm(current => ({ ...current, displayFields: ALL_DISPLAY_FIELDS.filter(field => !current.displayFields.includes(field)) }))}>反选</button>
                    </div>
                  </>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, opacity: typeDisabled ? 0.4 : 1 }}>
                  {filteredDisplayFields.map(field => (
                    <label key={field} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: typeDisabled ? 'not-allowed' : 'pointer' }}>
                      <input type="checkbox" checked={form.displayFields.includes(field)} onChange={() => !typeDisabled && toggleField(field, 'displayFields')} disabled={typeDisabled} />
                      {DISPLAY_FIELD_LABELS[field]}
                    </label>
                  ))}
                </div>
                {formErrors.displayFields && <div className="form-error">{formErrors.displayFields}</div>}
              </div>

              <div className="form-item">
                <label className="form-label required">配置操作项</label>
                {typeDisabled && <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 8 }}>请先选择环节类型</div>}
                {!typeDisabled && (
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                    <input className="input" value={operationSearch} onChange={event => setOperationSearch(event.target.value)} placeholder="搜索操作项" />
                    <button className="btn btn-default" onClick={() => setForm(current => ({ ...current, operations: [...allowedOperations] }))}>全选</button>
                    <button className="btn btn-default" onClick={() => setForm(current => ({ ...current, operations: allowedOperations.filter(operation => !current.operations.includes(operation)) }))}>反选</button>
                  </div>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, opacity: typeDisabled ? 0.4 : 1 }}>
                  {filteredOperations.map(operation => (
                    <label key={operation} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: typeDisabled ? 'not-allowed' : 'pointer' }}>
                      <input type="checkbox" checked={form.operations.includes(operation)} onChange={() => !typeDisabled && toggleField(operation, 'operations')} disabled={typeDisabled} />
                      {OPERATION_LABELS[operation]}
                    </label>
                  ))}
                </div>
                {formErrors.operations && <div className="form-error">{formErrors.operations}</div>}
              </div>
            </div>
            <div className="drawer-footer">
              <button className="btn btn-default" onClick={() => setShowDrawer(false)}>取消</button>
              <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
                {submitting ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        </>
      )}

      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={event => event.stopPropagation()}>
            <div className="modal-title">确定删除该环节吗？</div>
            <p style={{ color: 'var(--text-secondary)' }}>删除后无法恢复</p>
            <div className="modal-footer">
              <button className="btn btn-default" onClick={() => setDeleteTarget(null)}>取消</button>
              <button className="btn btn-danger" onClick={handleDelete}>确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default StageListPage
