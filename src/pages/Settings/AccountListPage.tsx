import React, { useEffect, useMemo, useState } from 'react'
import { ToastList } from '../../components/Toast'
import { useToast } from '../../hooks/useToast'
import { formatDateTime } from '../../mock/domain'
import { useAccountStore } from '../../store/useAccountStore'
import type { User, UserRole, UserStatus } from '../../typings/user'

type RoleOption = UserRole | 'all'
type StatusOption = UserStatus | 'all'

interface FormState {
  name: string
  loginName: string
  password: string
  department: string
  role: UserRole
  status: UserStatus
}

interface FormErrors {
  name?: string
  loginName?: string
  password?: string
  department?: string
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: '系统管理员',
  hr: 'HR / RPO 专员',
  recruitment_lead: '招聘负责人',
  interviewer: '面试官',
}

const STATUS_LABELS: Record<UserStatus, string> = {
  active: '启用',
  inactive: '停用',
}

const defaultForm: FormState = {
  name: '',
  loginName: '',
  password: '',
  department: '招聘中心',
  role: 'interviewer',
  status: 'active',
}

const AccountListPage: React.FC = () => {
  const { accounts, loading, fetchAccounts, createAccount, updateAccount, toggleAccountStatus } = useAccountStore()
  const { toasts, success, error: showError } = useToast()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleOption>('all')
  const [statusFilter, setStatusFilter] = useState<StatusOption>('all')
  const [showDrawer, setShowDrawer] = useState(false)
  const [editTarget, setEditTarget] = useState<User | null>(null)
  const [form, setForm] = useState<FormState>(defaultForm)
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    void fetchAccounts()
  }, [fetchAccounts])

  const filtered = useMemo(() => accounts.filter(account => {
    const keyword = search.trim().toLowerCase()
    const matchesSearch = !keyword || account.name.toLowerCase().includes(keyword) || account.loginName.toLowerCase().includes(keyword)
    const matchesRole = roleFilter === 'all' || account.role === roleFilter
    const matchesStatus = statusFilter === 'all' || account.status === statusFilter
    return matchesSearch && matchesRole && matchesStatus
  }), [accounts, roleFilter, search, statusFilter])

  const resetForm = () => {
    setForm(defaultForm)
    setFormErrors({})
    setEditTarget(null)
    setShowPassword(false)
  }

  const openCreate = () => {
    resetForm()
    setShowDrawer(true)
  }

  const openEdit = (account: User) => {
    setEditTarget(account)
    setForm({
      name: account.name,
      loginName: account.loginName,
      password: account.password,
      department: account.department,
      role: account.role,
      status: account.status,
    })
    setFormErrors({})
    setShowDrawer(true)
  }

  const validate = () => {
    const errors: FormErrors = {}
    if (!form.name.trim()) errors.name = '请输入姓名'
    if (!form.loginName.trim()) errors.loginName = '请输入登录名'
    if (!form.password.trim()) errors.password = '请输入密码'
    else if (form.password.trim().length < 6) errors.password = '密码至少 6 位'
    if (!form.department.trim()) errors.department = '请输入所属部门'
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)
    try {
      const payload = {
        name: form.name.trim(),
        loginName: form.loginName.trim(),
        password: form.password,
        department: form.department.trim(),
        role: form.role,
        status: form.status,
        managedPositionIds: editTarget?.managedPositionIds ?? [],
        avatar: editTarget?.avatar,
      }
      if (editTarget) {
        await updateAccount(editTarget.id, payload)
        success('账号更新成功')
      } else {
        await createAccount(payload)
        success('账号创建成功')
      }
      setShowDrawer(false)
      resetForm()
    } catch (error) {
      showError(error instanceof Error ? error.message : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleStatus = async (account: User) => {
    try {
      await toggleAccountStatus(account.id)
      success(account.status === 'active' ? '账号已停用' : '账号已启用')
    } catch (error) {
      showError(error instanceof Error ? error.message : '操作失败')
    }
  }

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header">
        <h1 className="page-title">账号管理</h1>
        <button className="btn btn-primary" onClick={openCreate}>+ 新增账号</button>
      </div>

      <div className="filter-bar">
        <input className="input" style={{ width: 240 }} placeholder="搜索姓名或登录名" value={search} onChange={e => setSearch(e.target.value)} />
        <select className="select" value={roleFilter} onChange={e => setRoleFilter(e.target.value as RoleOption)}>
          <option value="all">全部角色</option>
          <option value="admin">系统管理员</option>
          <option value="hr">HR / RPO 专员</option>
          <option value="recruitment_lead">招聘负责人</option>
          <option value="interviewer">面试官</option>
        </select>
        <select className="select" value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusOption)}>
          <option value="all">全部状态</option>
          <option value="active">启用</option>
          <option value="inactive">停用</option>
        </select>
      </div>

      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>共 {filtered.length} 条</div>

      {loading ? <div className="loading">加载中...</div> : (
        filtered.length === 0 ? (
          <div className="empty">
            <span>暂无账号，点击“新增账号”开始创建</span>
            <button className="btn btn-primary" onClick={openCreate}>+ 新增账号</button>
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>姓名</th>
                  <th>登录名</th>
                  <th>所属部门</th>
                  <th>角色</th>
                  <th>状态</th>
                  <th>创建时间</th>
                  <th>更新时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(account => (
                  <tr key={account.id}>
                    <td style={{ fontWeight: 500 }}>{account.name}</td>
                    <td>{account.loginName}</td>
                    <td>{account.department}</td>
                    <td><span className="tag tag-info">{ROLE_LABELS[account.role]}</span></td>
                    <td><span className={`tag ${account.status === 'active' ? 'tag-success' : 'tag-default'}`}>{STATUS_LABELS[account.status]}</span></td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(account.createdAt)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(account.updatedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn btn-link" onClick={() => openEdit(account)}>编辑</button>
                        <button className="btn btn-link" onClick={() => handleToggleStatus(account)}>
                          {account.status === 'active' ? '停用' : '启用'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {showDrawer && (
        <>
          <div className="drawer-overlay" onClick={() => setShowDrawer(false)} />
          <div className="drawer" style={{ width: 520 }}>
            <div className="drawer-header">
              <span className="drawer-title">{editTarget ? '编辑账号' : '新增账号'}</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setShowDrawer(false)}>×</button>
            </div>
            <div className="drawer-body">
              <div className="form-item">
                <label className="form-label required">姓名</label>
                <input className="input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="请输入姓名" />
                {formErrors.name && <div className="form-error">{formErrors.name}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">登录名</label>
                <input className="input" value={form.loginName} onChange={e => setForm({ ...form, loginName: e.target.value })} placeholder="请输入登录名" />
                {formErrors.loginName && <div className="form-error">{formErrors.loginName}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">密码</label>
                <div style={{ position: 'relative' }}>
                  <input
                    className="input"
                    type={showPassword ? 'text' : 'password'}
                    value={form.password}
                    onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder="请输入密码"
                    style={{ paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    className="btn btn-link"
                    onClick={() => setShowPassword(value => !value)}
                    style={{
                      position: 'absolute',
                      right: 8,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      padding: 0,
                      minWidth: 'auto',
                      color: 'var(--text-tertiary)',
                      textDecoration: 'none',
                    }}
                  >
                    {showPassword ? '🙈' : '👁'}
                  </button>
                </div>
                {formErrors.password && <div className="form-error">{formErrors.password}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">所属部门</label>
                <input className="input" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} placeholder="请输入所属部门" />
                {formErrors.department && <div className="form-error">{formErrors.department}</div>}
              </div>
              <div className="form-item">
                <label className="form-label required">角色</label>
                <select className="select" style={{ width: '100%' }} value={form.role} onChange={e => setForm({ ...form, role: e.target.value as UserRole })}>
                  <option value="admin">系统管理员</option>
                  <option value="hr">HR / RPO 专员</option>
                  <option value="recruitment_lead">招聘负责人</option>
                  <option value="interviewer">面试官</option>
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">状态</label>
                <select className="select" style={{ width: '100%' }} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as UserStatus })}>
                  <option value="active">启用</option>
                  <option value="inactive">停用</option>
                </select>
              </div>
            </div>
            <div className="drawer-footer">
              <button className="btn btn-default" onClick={() => setShowDrawer(false)}>取消</button>
              <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>{submitting ? '保存中...' : '保存'}</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default AccountListPage
