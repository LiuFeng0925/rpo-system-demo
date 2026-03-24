import React, { useEffect, useState } from 'react'
import { useInterviewRoundStore } from '../../store/useInterviewRoundStore'
import { useToast } from '../../hooks/useToast'
import { ToastList } from '../../components/Toast'
import { formatDateTime } from '../../mock/domain'
import type { InterviewRound, InterviewMethod } from '../../typings/interviewRound'

const METHOD_LABELS: Record<InterviewMethod, string> = {
  Video: '视频', Phone: '电话', Onsite: '现场',
}

interface FormState {
  name: string
  description: string
  defaultInterviewMethod: InterviewMethod
  defaultDuration: number | ''
  enabled: boolean
}

interface FormErrors {
  name?: string
  description?: string
  defaultInterviewMethod?: string
  defaultDuration?: string
}

const defaultForm: FormState = {
  name: '', description: '', defaultInterviewMethod: 'Video', defaultDuration: '', enabled: true,
}

const InterviewRoundListPage: React.FC = () => {
  const { rounds, loading, fetch, create, update, delete: del, toggleEnabled } = useInterviewRoundStore()
  const { toasts, success, error: showError } = useToast()
  const [showDrawer, setShowDrawer] = useState(false)
  const [editTarget, setEditTarget] = useState<InterviewRound | null>(null)
  const [form, setForm] = useState<FormState>(defaultForm)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [deleteTarget, setDeleteTarget] = useState<InterviewRound | null>(null)
  const [deleteBlocked, setDeleteBlocked] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all')

  useEffect(() => { void fetch() }, [fetch])

  const toErrorMessage = (error: unknown) => {
    const raw = error instanceof Error ? error.message : '操作失败'
    return raw.startsWith('操作失败：') ? raw : `操作失败：${raw}`
  }

  const filtered = rounds.filter(r => {
    const matchSearch = r.name.includes(search)
    const matchStatus = statusFilter === 'all' ? true : statusFilter === 'enabled' ? r.enabled : !r.enabled
    return matchSearch && matchStatus
  })

  const openCreate = () => {
    setEditTarget(null); setForm(defaultForm); setFormErrors({}); setShowDrawer(true)
  }

  const openEdit = (r: InterviewRound) => {
    setEditTarget(r)
    setForm({ name: r.name, description: r.description, defaultInterviewMethod: r.defaultInterviewMethod, defaultDuration: r.defaultDuration, enabled: r.enabled })
    setFormErrors({})
    setShowDrawer(true)
  }

  const validate = (): boolean => {
    const errors: FormErrors = {}
    if (!form.name.trim()) errors.name = '请输入轮次名称'
    else if (form.name.trim().length < 2 || form.name.trim().length > 20) errors.name = '2-20个字符'
    if (!form.description.trim()) errors.description = '请输入轮次说明'
    else if (form.description.trim().length > 100) errors.description = '最多100个字符'
    if (!form.defaultInterviewMethod) errors.defaultInterviewMethod = '请选择面试方式'
    if (form.defaultDuration === '' || form.defaultDuration === undefined) errors.defaultDuration = '请输入默认时长'
    else if (Number(form.defaultDuration) < 15 || Number(form.defaultDuration) > 180) errors.defaultDuration = '请输入15-180之间的整数'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)
    try {
      if (editTarget) {
        await update(editTarget.id, { name: form.name.trim(), description: form.description.trim(), defaultInterviewMethod: form.defaultInterviewMethod, defaultDuration: Number(form.defaultDuration) })
        success('编辑成功')
      } else {
        await create({ name: form.name.trim(), description: form.description.trim(), defaultInterviewMethod: form.defaultInterviewMethod, defaultDuration: Number(form.defaultDuration), enabled: form.enabled, createdBy: '当前用户' })
        success('创建成功')
      }
      setShowDrawer(false)
    } catch (e) {
      showError(toErrorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleEnabled = async (r: InterviewRound) => {
    try {
      await toggleEnabled(r.id)
      success(r.enabled ? '已停用' : '已启用')
    } catch (error) {
      showError(toErrorMessage(error))
    }
  }

  const handleDeleteClick = (r: InterviewRound) => {
    setDeleteBlocked(r.usageCount && r.usageCount > 0 ? `该轮次已被使用 ${r.usageCount} 次，无法删除` : '')
    setDeleteTarget(r)
  }

  const handleDelete = async () => {
    if (!deleteTarget || deleteBlocked) return
    try {
      await del(deleteTarget.id)
      success('删除成功')
    } catch (error) {
      showError(toErrorMessage(error))
    }
    setDeleteTarget(null)
  }

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header">
        <h1 className="page-title">面试轮次设置</h1>
        <button className="btn btn-primary" onClick={openCreate}>+ 新建轮次</button>
      </div>

      <div className="filter-bar">
        <input className="input" style={{ width: 220 }} placeholder="搜索轮次名称" value={search}
          onChange={e => setSearch(e.target.value)} />
        <select className="select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as 'all' | 'enabled' | 'disabled')}>
          <option value="all">全部状态</option>
          <option value="enabled">已启用</option>
          <option value="disabled">已停用</option>
        </select>
      </div>

      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>共 {filtered.length} 条</div>

      {loading ? <div className="loading">加载中...</div> : (
        filtered.length === 0 ? (
          <div className="empty">
            <span>暂无面试轮次，点击新建</span>
            <button className="btn btn-primary" onClick={openCreate}>+ 新建轮次</button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>轮次名称</th><th>说明</th><th>默认面试方式</th>
                  <th>默认时长</th><th>启用</th><th>创建人</th>
                  <th>创建时间</th><th>更新时间</th><th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 500 }}>{r.name}</td>
                    <td style={{ color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.description || '-'}</td>
                    <td><span className="tag tag-info">{METHOD_LABELS[r.defaultInterviewMethod]}</span></td>
                    <td>{r.defaultDuration} 分钟</td>
                    <td>
                      <label className="switch">
                        <input type="checkbox" checked={r.enabled} onChange={() => handleToggleEnabled(r)} />
                        <span className="switch-track" /><span className="switch-thumb" />
                      </label>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{r.createdBy}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(r.createdAt)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(r.updatedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-link" onClick={() => openEdit(r)}>编辑</button>
                        <button className="btn btn-link" style={{ color: 'var(--color-error)' }} onClick={() => handleDeleteClick(r)}>删除</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* 新建/编辑 Drawer */}
      {showDrawer && (
        <>
          <div className="drawer-overlay" onClick={() => setShowDrawer(false)} />
          <div className="drawer" style={{ width: 480 }}>
            <div className="drawer-header">
              <span className="drawer-title">{editTarget ? '编辑轮次' : '新建轮次'}</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setShowDrawer(false)}>×</button>
            </div>
            <div className="drawer-body">
              <div className="form-item">
                <label className="form-label required">轮次名称</label>
                <input className="input" value={form.name}
                  onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setFormErrors(er => ({ ...er, name: undefined })) }}
                  placeholder="如：初试、复试（2-20个字符）" />
                {formErrors.name && <div className="form-error">{formErrors.name}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">轮次说明</label>
                <textarea className="input" style={{ height: 72, resize: 'vertical', paddingTop: 8 }}
                  value={form.description}
                  onChange={e => { setForm(f => ({ ...f, description: e.target.value })); setFormErrors(er => ({ ...er, description: undefined })) }}
                  placeholder="请输入说明（最多100个字符）" maxLength={100} />
                {formErrors.description && <div className="form-error">{formErrors.description}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">默认面试方式</label>
                <select className="select" style={{ width: '100%' }} value={form.defaultInterviewMethod}
                  onChange={e => { setForm(f => ({ ...f, defaultInterviewMethod: e.target.value as InterviewMethod })); setFormErrors(er => ({ ...er, defaultInterviewMethod: undefined })) }}>
                  <option value="Video">视频</option>
                  <option value="Phone">电话</option>
                  <option value="Onsite">现场</option>
                </select>
                {formErrors.defaultInterviewMethod && <div className="form-error">{formErrors.defaultInterviewMethod}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">默认时长（分钟）</label>
                <input className="input" type="number" min={15} max={180}
                  value={form.defaultDuration}
                  onChange={e => { setForm(f => ({ ...f, defaultDuration: e.target.value === '' ? '' : Number(e.target.value) })); setFormErrors(er => ({ ...er, defaultDuration: undefined })) }}
                  placeholder="15-180" />
                {formErrors.defaultDuration && <div className="form-error">{formErrors.defaultDuration}</div>}
              </div>
              <div className="form-item">
                <label className="form-label">是否启用</label>
                <label className="switch">
                  <input type="checkbox" checked={form.enabled} onChange={e => setForm(f => ({ ...f, enabled: e.target.checked }))} />
                  <span className="switch-track" /><span className="switch-thumb" />
                </label>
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

      {/* 删除确认 */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-title">确定删除该轮次吗？</div>
            <p style={{ color: deleteBlocked ? 'var(--color-error)' : 'var(--text-secondary)' }}>
              该轮次已被使用 {deleteTarget.usageCount ?? 0} 次，删除后无法恢复
            </p>
            {deleteBlocked && <p style={{ color: 'var(--color-error)', marginTop: 8 }}>{deleteBlocked}</p>}
            <div className="modal-footer">
              <button className="btn btn-default" onClick={() => setDeleteTarget(null)}>取消</button>
              <button className="btn btn-danger" onClick={handleDelete} disabled={Boolean(deleteBlocked)}>确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default InterviewRoundListPage
