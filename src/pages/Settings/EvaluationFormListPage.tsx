import React, { useEffect, useMemo, useState } from 'react'
import { ToastList } from '../../components/Toast'
import { useToast } from '../../hooks/useToast'
import { formatDateTime } from '../../mock/domain'
import { useEvaluationFormStore } from '../../store/useEvaluationFormStore'
import type { DimensionRatingType, EvaluationDimension, EvaluationForm } from '../../typings/evaluationForm'

const RATING_LABELS: Record<DimensionRatingType, string> = {
  FivePoint: '五分制',
  TenPoint: '十分制',
  Level: '等级制',
  Text: '文本',
}

interface DimForm {
  id: string
  name: string
  description: string
  ratingType: DimensionRatingType
  levels: string
  isRequired: boolean
  order: number
}

interface FormState {
  name: string
  description: string
  enabled: boolean
  dimensions: DimForm[]
}

interface FormErrors {
  name?: string
  description?: string
  dimensions?: string
}

const newDim = (order: number): DimForm => ({
  id: `dim-${Date.now()}-${order}`,
  name: '',
  description: '',
  ratingType: 'Text',
  levels: '',
  isRequired: false,
  order,
})

const createDefaultForm = (): FormState => ({
  name: '',
  description: '',
  enabled: true,
  dimensions: [newDim(1)],
})

const EvaluationFormListPage: React.FC = () => {
  const { forms, loading, fetch, create, update, delete: del, toggleEnabled } = useEvaluationFormStore()
  const { toasts, success, error: showError } = useToast()

  const [showDrawer, setShowDrawer] = useState(false)
  const [editTarget, setEditTarget] = useState<EvaluationForm | null>(null)
  const [form, setForm] = useState<FormState>(createDefaultForm())
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [deleteTarget, setDeleteTarget] = useState<EvaluationForm | null>(null)
  const [previewTarget, setPreviewTarget] = useState<EvaluationForm | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [draggingDimIndex, setDraggingDimIndex] = useState<number | null>(null)
  const [dimensionDropIndex, setDimensionDropIndex] = useState<number | null>(null)

  useEffect(() => {
    void fetch()
  }, [fetch])

  const filteredForms = useMemo(
    () => forms
      .filter(item => {
        const matchSearch = item.name.includes(search)
        const matchStatus = statusFilter === 'all' ? true : statusFilter === 'enabled' ? item.enabled : !item.enabled
        return matchSearch && matchStatus
      })
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    [forms, search, statusFilter],
  )

  const toFormState = (evaluationForm: EvaluationForm): FormState => ({
    name: evaluationForm.name,
    description: evaluationForm.description,
    enabled: evaluationForm.enabled,
    dimensions: evaluationForm.dimensions
      .slice()
      .sort((left, right) => left.order - right.order)
      .map(dimension => ({
        id: dimension.id,
        name: dimension.name,
        description: dimension.description ?? '',
        ratingType: dimension.ratingType,
        levels: dimension.levels?.join('、') ?? '',
        isRequired: dimension.isRequired,
        order: dimension.order,
      })),
  })

  const openCreate = () => {
    setEditTarget(null)
    setForm(createDefaultForm())
    setFormErrors({})
    setShowDrawer(true)
  }

  const openEdit = (evaluationForm: EvaluationForm) => {
    setEditTarget(evaluationForm)
    setForm(toFormState(evaluationForm))
    setFormErrors({})
    setShowDrawer(true)
  }

  const openCopy = (evaluationForm: EvaluationForm) => {
    setEditTarget(null)
    setForm({
      ...toFormState(evaluationForm),
      name: `${evaluationForm.name}-副本`,
      enabled: false,
    })
    setFormErrors({})
    setShowDrawer(true)
  }

  const toDimensions = (dimensions: DimForm[]): EvaluationDimension[] => (
    dimensions.map((dimension, index) => ({
      id: dimension.id,
      name: dimension.name.trim(),
      description: dimension.description.trim() || undefined,
      ratingType: dimension.ratingType,
      levels: dimension.ratingType === 'Level'
        ? dimension.levels.split(/[、,\n]/).map(item => item.trim()).filter(Boolean)
        : undefined,
      isRequired: dimension.isRequired,
      order: index + 1,
    }))
  )

  const validate = (): boolean => {
    const errors: FormErrors = {}
    if (!form.name.trim()) errors.name = '请输入评价表名称'
    else if (form.name.trim().length < 2 || form.name.trim().length > 50) errors.name = '2-50个字符'
    if (!form.description.trim()) errors.description = '请输入评价表说明'
    else if (form.description.trim().length > 500) errors.description = '最多500个字符'

    if (form.dimensions.length === 0) {
      errors.dimensions = '请至少添加1个评价维度'
    } else {
      const invalidDimension = form.dimensions.find(dimension => !dimension.name.trim() || dimension.name.trim().length < 2 || dimension.name.trim().length > 20)
      if (invalidDimension) errors.dimensions = '维度名称需为2-20个字符'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)
    const dimensions = toDimensions(form.dimensions)
    try {
      if (editTarget) {
        await update(editTarget.id, {
          name: form.name.trim(),
          description: form.description.trim(),
          enabled: form.enabled,
          dimensions,
        })
        success('编辑成功')
      } else {
        await create({
          name: form.name.trim(),
          description: form.description.trim(),
          enabled: form.enabled,
          dimensions,
          conclusion: ['满意', '不满意', '待定'],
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

  const handleToggleEnabled = async (evaluationForm: EvaluationForm) => {
    try {
      await toggleEnabled(evaluationForm.id)
      success(evaluationForm.enabled ? '已停用' : '已启用')
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget || (deleteTarget.usageCount ?? 0) > 0) return
    try {
      await del(deleteTarget.id)
      success('删除成功')
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    }
    setDeleteTarget(null)
  }

  const addDim = () => setForm(current => ({
    ...current,
    dimensions: [...current.dimensions, newDim(current.dimensions.length + 1)],
  }))

  const removeDim = (index: number) => setForm(current => ({
    ...current,
    dimensions: current.dimensions.filter((_, itemIndex) => itemIndex !== index).map((item, itemIndex) => ({ ...item, order: itemIndex + 1 })),
  }))

  const updateDim = (index: number, patch: Partial<DimForm>) => setForm(current => ({
    ...current,
    dimensions: current.dimensions.map((dimension, itemIndex) => itemIndex === index ? { ...dimension, ...patch } : dimension),
  }))

  const handleDropDimension = (targetIndex: number) => {
    if (draggingDimIndex === null) return
    const next = [...form.dimensions]
    const [moved] = next.splice(draggingDimIndex, 1)
    const insertIndex = targetIndex > draggingDimIndex ? targetIndex - 1 : targetIndex
    next.splice(insertIndex, 0, moved)
    setForm(current => ({
      ...current,
      dimensions: next.map((item, index) => ({ ...item, order: index + 1 })),
    }))
    setDraggingDimIndex(null)
    setDimensionDropIndex(null)
  }

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header">
        <h1 className="page-title">面试评价表配置</h1>
        <button className="btn btn-primary" onClick={openCreate}>+ 新建评价表</button>
      </div>

      <div className="filter-bar">
        <input className="input" style={{ width: 220 }} placeholder="搜索评价表名称" value={search} onChange={event => setSearch(event.target.value)} />
        <select className="select" value={statusFilter} onChange={event => setStatusFilter(event.target.value as 'all' | 'enabled' | 'disabled')}>
          <option value="all">全部状态</option>
          <option value="enabled">已启用</option>
          <option value="disabled">已停用</option>
        </select>
      </div>

      {loading ? (
        <div className="loading">加载中...</div>
      ) : filteredForms.length === 0 ? (
        <div className="empty">
          <span>暂无面试评价表，点击新建</span>
          <button className="btn btn-primary" onClick={openCreate}>+ 新建评价表</button>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>评价表名称</th>
                <th>说明</th>
                <th>评价维度</th>
                <th>启用</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredForms.map(evaluationForm => (
                <tr key={evaluationForm.id}>
                  <td style={{ fontWeight: 500 }}>{evaluationForm.name}</td>
                  <td style={{ color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{evaluationForm.description || '-'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {evaluationForm.dimensions.slice(0, 3).map(dimension => (
                        <span key={dimension.id} className="tag tag-default">{dimension.name}</span>
                      ))}
                      {evaluationForm.dimensions.length > 3 && <span className="tag tag-default">+{evaluationForm.dimensions.length - 3}</span>}
                    </div>
                  </td>
                  <td>
                    <label className="switch">
                      <input type="checkbox" checked={evaluationForm.enabled} onChange={() => handleToggleEnabled(evaluationForm)} />
                      <span className="switch-track" /><span className="switch-thumb" />
                    </label>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{evaluationForm.createdBy}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(evaluationForm.createdAt)}</td>
                  <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(evaluationForm.updatedAt)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button className="btn btn-link" onClick={() => openEdit(evaluationForm)}>编辑</button>
                      <button className="btn btn-link" style={{ color: 'var(--color-error)' }} onClick={() => setDeleteTarget(evaluationForm)}>删除</button>
                      <button className="btn btn-link" onClick={() => openCopy(evaluationForm)}>复制</button>
                      <button className="btn btn-link" onClick={() => setPreviewTarget(evaluationForm)}>预览</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showDrawer && (
        <>
          <div className="drawer-overlay" onClick={() => setShowDrawer(false)} />
          <div className="drawer" style={{ width: 680 }}>
            <div className="drawer-header">
              <span className="drawer-title">{editTarget ? '编辑评价表' : '新建评价表'}</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setShowDrawer(false)}>×</button>
            </div>
            <div className="drawer-body">
              <div className="form-item">
                <label className="form-label required">评价表名称</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={event => {
                    setForm(current => ({ ...current, name: event.target.value }))
                    setFormErrors(current => ({ ...current, name: undefined }))
                  }}
                  placeholder="请输入评价表名称（2-50个字符）"
                  maxLength={50}
                />
                {formErrors.name && <div className="form-error">{formErrors.name}</div>}
              </div>

              <div className="form-item">
                <label className="form-label required">评价表说明</label>
                <textarea
                  className="input"
                  style={{ height: 72, resize: 'vertical', paddingTop: 8 }}
                  value={form.description}
                  onChange={event => {
                    setForm(current => ({ ...current, description: event.target.value }))
                    setFormErrors(current => ({ ...current, description: undefined }))
                  }}
                  placeholder="请输入评价表说明（最多500个字符）"
                  maxLength={500}
                />
                {formErrors.description && <div className="form-error">{formErrors.description}</div>}
              </div>

              <div className="form-item">
                <label className="form-label">是否启用</label>
                <label className="switch">
                  <input type="checkbox" checked={form.enabled} onChange={event => setForm(current => ({ ...current, enabled: event.target.checked }))} />
                  <span className="switch-track" /><span className="switch-thumb" />
                </label>
              </div>

              <div className="form-item">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <label className="form-label required" style={{ marginBottom: 0 }}>评价维度配置</label>
                  <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={addDim}>+ 添加维度</button>
                </div>

                {form.dimensions.map((dimension, index) => (
                  <div key={dimension.id}>
                    <div
                      style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: 8,
                        padding: 12,
                        marginBottom: 8,
                        background: '#fff',
                        opacity: draggingDimIndex === index ? 0.5 : 1,
                      }}
                    >
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                        <button
                          className="btn btn-link"
                          draggable
                          onDragStart={() => setDraggingDimIndex(index)}
                          onDragEnd={() => { setDraggingDimIndex(null); setDimensionDropIndex(null) }}
                          style={{ padding: '0 4px', cursor: 'grab' }}
                        >
                          ⋮⋮
                        </button>
                        <span style={{ color: 'var(--text-tertiary)', fontSize: 12, minWidth: 20 }}>{index + 1}.</span>
                        <input
                          className="input"
                          style={{ flex: 1 }}
                          value={dimension.name}
                          onChange={event => {
                            updateDim(index, { name: event.target.value })
                            setFormErrors(current => ({ ...current, dimensions: undefined }))
                          }}
                          placeholder="维度名称"
                        />
                        <select
                          className="select"
                          style={{ width: 110 }}
                          value={dimension.ratingType}
                          onChange={event => updateDim(index, { ratingType: event.target.value as DimensionRatingType })}
                        >
                          {Object.entries(RATING_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, whiteSpace: 'nowrap' }}>
                          <input type="checkbox" checked={dimension.isRequired} onChange={event => updateDim(index, { isRequired: event.target.checked })} />
                          必填
                        </label>
                        <button className="btn btn-link" style={{ color: 'var(--color-error)', padding: '0 4px' }} onClick={() => removeDim(index)} disabled={form.dimensions.length === 1}>×</button>
                      </div>
                      <input
                        className="input"
                        style={{ marginBottom: dimension.ratingType === 'Level' ? 8 : 0 }}
                        value={dimension.description}
                        onChange={event => updateDim(index, { description: event.target.value })}
                        placeholder="维度说明（可选，最多200个字符）"
                        maxLength={200}
                      />
                      {dimension.ratingType === 'Level' && (
                        <input
                          className="input"
                          value={dimension.levels}
                          onChange={event => updateDim(index, { levels: event.target.value })}
                          placeholder="自定义选项，用顿号、逗号或换行分隔"
                        />
                      )}
                    </div>
                    <div
                      onDragOver={event => {
                        event.preventDefault()
                        setDimensionDropIndex(index + 1)
                      }}
                      onDrop={() => handleDropDimension(index + 1)}
                      style={{
                        height: 24,
                        marginBottom: index === form.dimensions.length - 1 ? 0 : 8,
                        borderRadius: 6,
                        border: `1px dashed ${dimensionDropIndex === index + 1 ? 'var(--primary-color)' : 'var(--border-color)'}`,
                        background: dimensionDropIndex === index + 1 ? 'var(--primary-bg-light)' : 'transparent',
                        fontSize: 12,
                        color: 'var(--text-tertiary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      拖拽到此处调整顺序
                    </div>
                  </div>
                ))}
                {formErrors.dimensions && <div className="form-error">{formErrors.dimensions}</div>}
              </div>

              <div className="form-item">
                <label className="form-label">结论选项</label>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {['满意', '不满意', '待定'].map(conclusion => (
                    <span key={conclusion} className="tag tag-default">{conclusion}</span>
                  ))}
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>(固定，不可修改)</span>
                </div>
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

      {previewTarget && (
        <div className="modal-overlay" onClick={() => setPreviewTarget(null)}>
          <div className="modal" style={{ maxWidth: 560, width: '90%' }} onClick={event => event.stopPropagation()}>
            <div className="modal-title">预览：{previewTarget.name}</div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16 }}>{previewTarget.description}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {previewTarget.dimensions.slice().sort((left, right) => left.order - right.order).map((dimension, index) => (
                <div key={dimension.id} style={{ border: '1px solid var(--border-color-soft)', borderRadius: 8, padding: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontWeight: 500 }}>{index + 1}. {dimension.name}</span>
                    {dimension.isRequired && <span className="tag tag-error" style={{ fontSize: 11 }}>必填</span>}
                    <span className="tag tag-info" style={{ fontSize: 11 }}>{RATING_LABELS[dimension.ratingType]}</span>
                  </div>
                  {dimension.description && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8 }}>{dimension.description}</div>}
                  {dimension.ratingType === 'FivePoint' && (
                    <div style={{ display: 'flex', gap: 8 }}>{[1, 2, 3, 4, 5].map(value => <button key={value} className="btn btn-default" style={{ minWidth: 36, height: 28 }}>{value}</button>)}</div>
                  )}
                  {dimension.ratingType === 'TenPoint' && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(value => <button key={value} className="btn btn-default" style={{ minWidth: 32, height: 28 }}>{value}</button>)}</div>
                  )}
                  {dimension.ratingType === 'Level' && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{(dimension.levels ?? []).map(level => <button key={level} className="btn btn-default" style={{ height: 28 }}>{level}</button>)}</div>
                  )}
                  {dimension.ratingType === 'Text' && (
                    <textarea className="input" style={{ height: 60, resize: 'none', paddingTop: 8 }} placeholder="请输入评价..." disabled />
                  )}
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>综合结论</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {(previewTarget.conclusion ?? ['满意', '不满意', '待定']).map(conclusion => (
                  <button key={conclusion} className="btn btn-default" style={{ height: 32 }}>{conclusion}</button>
                ))}
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setPreviewTarget(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={event => event.stopPropagation()}>
            <div className="modal-title">确定删除该评价表吗？</div>
            <p style={{ color: (deleteTarget.usageCount ?? 0) > 0 ? 'var(--color-error)' : 'var(--text-secondary)' }}>
              {(deleteTarget.usageCount ?? 0) > 0
                ? `该评价表已被使用 ${deleteTarget.usageCount} 次，无法删除`
                : '删除后无法恢复'}
            </p>
            <div className="modal-footer">
              <button className="btn btn-default" onClick={() => setDeleteTarget(null)}>取消</button>
              <button className="btn btn-danger" onClick={handleDelete} disabled={(deleteTarget.usageCount ?? 0) > 0}>确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default EvaluationFormListPage
