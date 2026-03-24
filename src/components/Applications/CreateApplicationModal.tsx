import React, { useEffect, useState } from 'react'
import type { Application } from '../../typings/application'

const educationOptions = ['高中', '大专', '本科', '硕士', '博士']

export interface CreateApplicationFormValue {
  candidateName: string
  gender: '男' | '女'
  age: number
  phone: string
  email?: string
  education: string
  school?: string
  major?: string
  isFullTime: boolean
}

interface FormState {
  candidateName: string
  gender: '男' | '女'
  age: string
  phone: string
  email: string
  education: string
  school: string
  major: string
  isFullTime: boolean
}

interface Props {
  open: boolean
  jobName: string
  existingApplications: Application[]
  onClose: () => void
  onSubmit: (payload: CreateApplicationFormValue) => Promise<void>
  onError: (message: string) => void
}

const emptyForm: FormState = {
  candidateName: '',
  gender: '男',
  age: '',
  phone: '',
  email: '',
  education: '',
  school: '',
  major: '',
  isFullTime: true,
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: 36,
  padding: '0 12px',
  border: '1px solid var(--border-color)',
  borderRadius: 'var(--radius-base)',
  fontSize: 14,
}

const CreateApplicationModal: React.FC<Props> = ({
  open,
  jobName,
  existingApplications,
  onClose,
  onSubmit,
  onError,
}) => {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) {
      setForm(emptyForm)
      setErrors({})
      setSubmitting(false)
    }
  }, [open])

  if (!open) return null

  const validate = () => {
    const nextErrors: Record<string, string> = {}
    if (!form.candidateName.trim()) nextErrors.candidateName = '请输入姓名'
    if (!form.phone.trim()) nextErrors.phone = '请输入手机号'
    else if (!/^\d{11}$/.test(form.phone.trim())) nextErrors.phone = '手机号必须为 11 位数字'
    else {
      const duplicate = existingApplications.find(application => application.phone === form.phone.trim())
      if (duplicate) nextErrors.phone = '该候选人已在此岗位中'
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) nextErrors.email = '邮箱格式不正确'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validate()) return
    setSubmitting(true)
    try {
      await onSubmit({
        candidateName: form.candidateName.trim(),
        gender: form.gender,
        age: form.age ? Number(form.age) : 0,
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        education: form.education || '',
        school: form.school.trim() || undefined,
        major: form.major.trim() || undefined,
        isFullTime: form.isFullTime,
      })
      onClose()
    } catch (error) {
      onError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ width: 520, background: '#fff', borderRadius: 'var(--radius-lg)', padding: 24, boxShadow: '0 8px 32px rgba(0,0,0,0.12)' }}>
        <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>添加候选人</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 24 }}>将为“{jobName}”创建一条申请记录</div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 20px' }}>
          <FormField label="姓名" required error={errors.candidateName}>
            <input value={form.candidateName} onChange={event => setForm(current => ({ ...current, candidateName: event.target.value }))} maxLength={20} style={inputStyle} />
          </FormField>
          <FormField label="性别" required>
            <select value={form.gender} onChange={event => setForm(current => ({ ...current, gender: event.target.value as '男' | '女' }))} style={inputStyle}>
              <option value="男">男</option>
              <option value="女">女</option>
            </select>
          </FormField>
          <FormField label="手机号" required error={errors.phone}>
            <input value={form.phone} onChange={event => setForm(current => ({ ...current, phone: event.target.value }))} maxLength={11} style={inputStyle} />
          </FormField>
          <FormField label="年龄">
            <input type="number" min={18} max={65} value={form.age} onChange={event => setForm(current => ({ ...current, age: event.target.value }))} style={inputStyle} />
          </FormField>
          <FormField label="邮箱" error={errors.email}>
            <input value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} style={inputStyle} />
          </FormField>
          <FormField label="学历">
            <select value={form.education} onChange={event => setForm(current => ({ ...current, education: event.target.value }))} style={inputStyle}>
              <option value="">请选择</option>
              {educationOptions.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </FormField>
          <FormField label="学校">
            <input value={form.school} onChange={event => setForm(current => ({ ...current, school: event.target.value }))} style={inputStyle} />
          </FormField>
          <FormField label="专业">
            <input value={form.major} onChange={event => setForm(current => ({ ...current, major: event.target.value }))} style={inputStyle} />
          </FormField>
        </div>

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ fontSize: 14, color: 'var(--text-secondary)' }}>全职</label>
          <input type="checkbox" checked={form.isFullTime} onChange={event => setForm(current => ({ ...current, isFullTime: event.target.checked }))} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
          <button className="btn btn-default" onClick={onClose} disabled={submitting}>取消</button>
          <button className="btn btn-primary" onClick={() => void handleSubmit()} disabled={submitting}>
            {submitting ? '提交中...' : '确定'}
          </button>
        </div>
      </div>
    </div>
  )
}

const FormField: React.FC<{
  label: string
  required?: boolean
  error?: string
  children: React.ReactNode
}> = ({ label, required, error, children }) => (
  <div>
    <label style={{ display: 'block', fontSize: 14, marginBottom: 6, color: 'var(--text-secondary)' }}>
      {label} {required && <span style={{ color: 'var(--color-error)' }}>*</span>}
    </label>
    {children}
    {error && <div style={{ color: 'var(--color-error)', fontSize: 12, marginTop: 4 }}>{error}</div>}
  </div>
)

export default CreateApplicationModal
