import React, { useRef } from 'react'
import type { Application } from '../../typings/application'
import { formatDate, maskEmail, maskPhone } from '../../mock/domain'

export const CandidateOverview: React.FC<{ application: Application }> = ({ application }) => (
  <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color-soft)', flexShrink: 0 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
      <div style={{
        width: 44,
        height: 44,
        borderRadius: '50%',
        background: 'var(--primary-bg-light)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 18,
        color: 'var(--primary-color)',
        fontWeight: 600,
        flexShrink: 0,
      }}>
        {application.candidateName[0]}
      </div>
      <div>
        <div style={{ fontWeight: 600, fontSize: 16 }}>{application.candidateName}</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
          {application.age}岁 · {application.education} · {application.candidateProfile.jobIntentStatus}
        </div>
      </div>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 16px', fontSize: 13 }}>
      <span style={{ color: 'var(--text-secondary)' }}>手机：{maskPhone(application.phone)}</span>
      <span style={{ color: 'var(--text-secondary)' }}>邮箱：{maskEmail(application.email)}</span>
      <span style={{ color: 'var(--text-secondary)' }}>工作年限：{application.workYears}年</span>
      <span style={{ color: 'var(--text-secondary)' }}>职位：{application.jobName}</span>
      <span style={{ color: 'var(--text-secondary)' }}>部门：{application.department}</span>
    </div>
  </div>
)

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div style={{ marginBottom: 20 }}>
    <div style={{
      fontSize: 13,
      fontWeight: 500,
      color: 'var(--text-primary)',
      marginBottom: 10,
      paddingBottom: 6,
      borderBottom: '1px solid var(--border-color-soft)',
    }}>
      {title}
    </div>
    {children}
  </div>
)

const ExperienceSections: React.FC<{ application: Application }> = ({ application }) => (
  <>
    <Section title="教育经历">
      {application.candidateProfile.educations.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>暂无教育经历</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {application.candidateProfile.educations.map(item => (
            <div key={item.id} style={{ fontSize: 13 }}>
              <div>{item.school} · {item.degree} · {item.major}</div>
              <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{item.startDate} - {item.endDate}</div>
            </div>
          ))}
        </div>
      )}
    </Section>

    <Section title="工作经历">
      {application.candidateProfile.workExperiences.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>暂无工作经历</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {application.candidateProfile.workExperiences.map(item => (
            <div key={item.id} style={{ fontSize: 13 }}>
              <div>{item.company} · {item.title}</div>
              <div style={{ color: 'var(--text-secondary)', margin: '2px 0 4px' }}>{item.startDate} - {item.endDate}</div>
              <div style={{ color: 'var(--text-secondary)' }}>{item.description}</div>
            </div>
          ))}
        </div>
      )}
    </Section>

    <Section title="项目经验">
      {application.candidateProfile.projectExperiences.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>暂无项目经验</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {application.candidateProfile.projectExperiences.map(item => (
            <div key={item.id} style={{ fontSize: 13 }}>
              <div>{item.name} · {item.role}</div>
              <div style={{ color: 'var(--text-secondary)', margin: '2px 0 4px' }}>{item.startDate} - {item.endDate}</div>
              <div style={{ color: 'var(--text-secondary)' }}>{item.description}</div>
            </div>
          ))}
        </div>
      )}
    </Section>

    <Section title="技能特长">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {application.candidateProfile.skills.map(skill => (
          <span key={skill} className="tag tag-primary">{skill}</span>
        ))}
        {application.attributes.map(tag => (
          <span key={tag} className="tag tag-info">{tag}</span>
        ))}
        {application.risks.map(risk => (
          <span key={risk} className="tag tag-error">{risk}</span>
        ))}
        {application.candidateProfile.skills.length === 0 && application.attributes.length === 0 && application.risks.length === 0 && (
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>暂无</span>
        )}
      </div>
    </Section>
  </>
)

interface CandidateInfoDraft {
  candidateName: string
  gender: Application['gender']
  age: number
  education: string
  phone: string
  email: string
  school: string
  major: string
  isFullTime: boolean
}

export const CandidateInfoView: React.FC<{
  application: Application
  editable?: boolean
  draft?: CandidateInfoDraft
  saving?: boolean
  onEdit?: () => void
  onCancel?: () => void
  onSave?: () => void
  onDraftChange?: (patch: Partial<CandidateInfoDraft>) => void
}> = ({ application, editable = false, draft, saving = false, onEdit, onCancel, onSave, onDraftChange }) => (
  <div>
    <Section title="基本信息">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>结构化简历信息</div>
        {editable ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-default" style={{ height: 30, fontSize: 13 }} onClick={onCancel}>取消</button>
            <button className="btn btn-primary" style={{ height: 30, fontSize: 13 }} onClick={onSave} disabled={saving}>
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        ) : (
          onEdit && <button className="btn btn-default" style={{ height: 30, fontSize: 13 }} onClick={onEdit}>编辑</button>
        )}
      </div>
      {editable && draft ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>姓名</div>
            <input className="input" value={draft.candidateName} onChange={event => onDraftChange?.({ candidateName: event.target.value })} />
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>性别</div>
            <select className="select" style={{ width: '100%' }} value={draft.gender} onChange={event => onDraftChange?.({ gender: event.target.value as Application['gender'] })}>
              <option value="男">男</option>
              <option value="女">女</option>
            </select>
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>年龄</div>
            <input className="input" type="number" min={1} value={draft.age} onChange={event => onDraftChange?.({ age: Number(event.target.value) || 0 })} />
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>学历</div>
            <input className="input" value={draft.education} onChange={event => onDraftChange?.({ education: event.target.value })} />
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>手机</div>
            <input className="input" value={draft.phone} onChange={event => onDraftChange?.({ phone: event.target.value })} />
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>邮箱</div>
            <input className="input" value={draft.email} onChange={event => onDraftChange?.({ email: event.target.value })} />
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>学校</div>
            <input className="input" value={draft.school} onChange={event => onDraftChange?.({ school: event.target.value })} />
          </label>
          <label>
            <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 4 }}>专业</div>
            <input className="input" value={draft.major} onChange={event => onDraftChange?.({ major: event.target.value })} />
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="checkbox" checked={draft.isFullTime} onChange={event => onDraftChange?.({ isFullTime: event.target.checked })} />
            是否全职
          </label>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 24px' }}>
          {[
            ['姓名', application.candidateName],
            ['性别', application.gender],
            ['年龄', String(application.age)],
            ['学历', application.education],
            ['手机', application.phone],
            ['邮箱', application.email || '-'],
            ['工作年限', `${application.workYears} 年`],
            ['求职意向', application.candidateProfile.jobIntentStatus],
            ['学校', application.school || '-'],
            ['专业', application.major || '-'],
            ['来源渠道', application.sourceChannel],
            ['是否全职', application.isFullTime ? '是' : '否'],
          ].map(([label, value]) => (
            <div key={label}>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 3 }}>{label}</div>
              <div style={{ fontSize: 13 }}>{value}</div>
            </div>
          ))}
        </div>
      )}
    </Section>

    <ExperienceSections application={application} />
  </div>
)

export const ResumePreview: React.FC<{
  application: Application
  uploading?: boolean
  onUpload?: (file: File) => void
}> = ({ application, uploading = false, onUpload }) => {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDownload = () => {
    const blob = new Blob([application.candidateProfile.resume.previewText], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = application.candidateProfile.resume.fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    onUpload?.(file)
    event.target.value = ''
  }

  return (
    <div>
    <div style={{
      border: '1px solid var(--border-color)',
      borderRadius: 8,
      padding: '16px 18px',
      marginBottom: 16,
      background: '#fff',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 500 }}>{application.candidateProfile.resume.fileName}</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
            {application.candidateProfile.resume.fileType.toUpperCase()} · {application.candidateProfile.resume.fileSizeInMb}MB · 更新于 {formatDate(application.candidateProfile.resume.updatedAt)}
          </div>
        </div>
        <button className="btn btn-default" style={{ height: 30, fontSize: 13 }} onClick={handleDownload}>下载</button>
      </div>
      <div style={{
        border: '1px dashed var(--border-color)',
        borderRadius: 8,
        padding: 16,
        fontSize: 13,
        lineHeight: 1.7,
        color: 'var(--text-secondary)',
        whiteSpace: 'pre-wrap',
        background: 'var(--bg-body)',
        minHeight: 240,
      }}>
        {application.candidateProfile.resume.previewText}
      </div>
    </div>
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,image/*"
        style={{ display: 'none' }}
        onChange={handleFileChange}
      />
      <button className="btn btn-default" style={{ height: 30, fontSize: 13 }} onClick={handleUploadClick} disabled={uploading}>
        {uploading ? '上传中...' : '上传更新'}
      </button>
    </div>
  </div>
  )
}
