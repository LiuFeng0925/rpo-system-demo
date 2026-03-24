import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDate } from '../../mock/domain'
import { usePositionStore } from '../../store/usePositionStore'
import { useTemplateStore } from '../../store/useTemplateStore'
import { useToast } from '../../hooks/useToast'
import { ToastList } from '../../components/Toast'

const departments = ['技术部', '售后部', '人力资源部', '财务部', '市场部']
const businessLineByDepartment: Record<string, string> = {
  技术部: '技术线',
  售后部: '售后线',
  人力资源部: '人力线',
  财务部: '财务线',
  市场部: '市场线',
}

const statusMap: Record<string, { label: string; className: string }> = {
  open: { label: '招聘中', className: 'tag tag-success' },
  paused: { label: '已暂停', className: 'tag tag-warning' },
  closed: { label: '已关闭', className: 'tag tag-default' },
}

const PositionListPage: React.FC = () => {
  const navigate = useNavigate()
  const positions = usePositionStore(s => s.positions)
  const loading = usePositionStore(s => s.loading)
  const fetchPositions = usePositionStore(s => s.fetch)
  const createPosition = usePositionStore(s => s.create)
  const templates = useTemplateStore(s => s.templates)
  const fetchTemplates = useTemplateStore(s => s.fetch)
  const { toasts, success } = useToast()

  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', department: '', headcount: 1, processTemplateId: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    fetchPositions()
    fetchTemplates()
  }, [fetchPositions, fetchTemplates])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!form.name.trim()) errs.name = '请输入岗位名称'
    if (!form.department) errs.department = '请选择所属部门'
    if (form.headcount < 1) errs.headcount = '招聘人数至少为 1'
    if (!form.processTemplateId) errs.processTemplateId = '请选择流程模板'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleCreate = async () => {
    if (!validate()) return
    const tpl = templates.find(t => t.id === form.processTemplateId)
    await createPosition({
      name: form.name.trim(),
      department: form.department,
      businessLine: businessLineByDepartment[form.department] ?? `${form.department}业务线`,
      headcount: form.headcount,
      processTemplateId: form.processTemplateId,
      processTemplateName: tpl?.name ?? '',
      status: 'open',
    })
    success('岗位创建成功')
    setShowModal(false)
    setForm({ name: '', department: '', headcount: 1, processTemplateId: '' })
    setErrors({})
  }

  const enabledTemplates = templates.filter(t => t.enabled)

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px' }}>
        <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>岗位管理</h2>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>创建岗位</button>
      </div>

      <div className="table-wrap" style={{ padding: '0 24px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color-soft)' }}>
              {['岗位名称', '所属部门', '招聘人数', '流程模板', '候选人数', '状态', '创建时间'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 500 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>加载中...</td></tr>
            ) : positions.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>暂无岗位</td></tr>
            ) : positions.map(p => (
              <tr key={p.id} style={{ borderBottom: '1px solid var(--border-color-soft)', cursor: 'pointer' }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--fill-hover)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                onClick={() => navigate(`/positions/${p.id}`)}
              >
                <td style={{ padding: '12px 16px', color: 'var(--primary-color)', fontWeight: 500 }}>{p.name}</td>
                <td style={{ padding: '12px 16px' }}>{p.department}</td>
                <td style={{ padding: '12px 16px' }}>{p.headcount}</td>
                <td style={{ padding: '12px 16px' }}>{p.processTemplateName}</td>
                <td style={{ padding: '12px 16px' }}>{p.candidateCount}</td>
                <td style={{ padding: '12px 16px' }}><span className={statusMap[p.status]?.className}>{statusMap[p.status]?.label}</span></td>
                <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{formatDate(p.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 创建岗位弹窗 */}
      {showModal && (
        <div className="modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="modal" style={{ width: 480, background: '#fff', borderRadius: 'var(--radius-lg)', padding: '24px', boxShadow: '0 8px 32px rgba(0,0,0,0.12)' }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 24 }}>创建岗位</div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 14, marginBottom: 6, color: 'var(--text-secondary)' }}>岗位名称 <span style={{ color: 'var(--color-error)' }}>*</span></label>
              <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} maxLength={50}
                style={{ width: '100%', height: 36, padding: '0 12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-base)', fontSize: 14 }} />
              {errors.name && <div className="form-error" style={{ color: 'var(--color-error)', fontSize: 12, marginTop: 4 }}>{errors.name}</div>}
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 14, marginBottom: 6, color: 'var(--text-secondary)' }}>所属部门 <span style={{ color: 'var(--color-error)' }}>*</span></label>
              <select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}
                style={{ width: '100%', height: 36, padding: '0 12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-base)', fontSize: 14 }}>
                <option value="">请选择</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              {errors.department && <div className="form-error" style={{ color: 'var(--color-error)', fontSize: 12, marginTop: 4 }}>{errors.department}</div>}
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 14, marginBottom: 6, color: 'var(--text-secondary)' }}>招聘人数 <span style={{ color: 'var(--color-error)' }}>*</span></label>
              <input type="number" min={1} value={form.headcount} onChange={e => setForm({ ...form, headcount: Number(e.target.value) })}
                style={{ width: '100%', height: 36, padding: '0 12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-base)', fontSize: 14 }} />
              {errors.headcount && <div className="form-error" style={{ color: 'var(--color-error)', fontSize: 12, marginTop: 4 }}>{errors.headcount}</div>}
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={{ display: 'block', fontSize: 14, marginBottom: 6, color: 'var(--text-secondary)' }}>流程模板 <span style={{ color: 'var(--color-error)' }}>*</span></label>
              <select value={form.processTemplateId} onChange={e => setForm({ ...form, processTemplateId: e.target.value })}
                style={{ width: '100%', height: 36, padding: '0 12px', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-base)', fontSize: 14 }}>
                <option value="">请选择</option>
                {enabledTemplates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {errors.processTemplateId && <div className="form-error" style={{ color: 'var(--color-error)', fontSize: 12, marginTop: 4 }}>{errors.processTemplateId}</div>}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button className="btn btn-default" onClick={() => { setShowModal(false); setErrors({}) }}>取消</button>
              <button className="btn btn-primary" onClick={handleCreate}>确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default PositionListPage
