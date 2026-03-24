import React, { useEffect, useMemo, useState } from 'react'
import { applicationApi } from '../../mock/api/applicationApi'
import { useAuthStore } from '../../store/useAuthStore'
import { CandidateInfoView, CandidateOverview, ResumePreview } from '../Applications/CandidatePanels'
import type { Application } from '../../typings/application'
import type { Task } from '../../typings/task'

interface Props {
  task: Task
  idx: number
  total: number
  onPrev: () => void
  onNext: () => void
  onClose: () => void
  onTransfer: () => void
  onSubmit: (taskId: string, payload: { conclusion: '通过' | '不通过' | '待定'; comment: string }) => Promise<void>
  onRefresh: () => Promise<void>
}

type Conclusion = '通过' | '不通过' | '待定' | ''

const QUICK_PHRASES = ['简历匹配度高，建议推进', '业务经验不足', '背景合适，建议约面', '信息还需补充确认']

const STORAGE_KEYS = new Set(['mock_applications', 'mock_tasks'])

const ScreeningTaskDetail: React.FC<Props> = ({ task, idx, total, onPrev, onNext, onClose, onTransfer, onSubmit, onRefresh }) => {
  const currentUser = useAuthStore(state => state.currentUser)
  const [application, setApplication] = useState<Application | null>(null)
  const [activeTab, setActiveTab] = useState<'info' | 'resume'>('resume')
  const [conclusion, setConclusion] = useState<Conclusion>('')
  const [comment, setComment] = useState('')
  const [commentError, setCommentError] = useState('')
  const [conclusionError, setConclusionError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [hasExternalUpdate, setHasExternalUpdate] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const canProcess = Boolean(currentUser && (currentUser.role === 'admin' || currentUser.role === 'hr' || currentUser.id === task.assigneeId))
  const readOnly = task.status === 'completed' || task.status === 'cancelled'

  useEffect(() => {
    applicationApi.getById(task.applicationId).then(setApplication)
  }, [task.applicationId])

  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key && STORAGE_KEYS.has(event.key)) {
        setHasExternalUpdate(true)
      }
    }

    window.addEventListener('keydown', handleKeydown)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener('keydown', handleKeydown)
      window.removeEventListener('storage', handleStorage)
    }
  }, [onClose])

  const feedback = useMemo(() => {
    if (!application) return null
    return application.screeningRecords
      .find(record => record.id === task.screeningRecordId)
      ?.feedbacks.find(item => item.taskId === task.id) ?? null
  }, [application, task.id, task.screeningRecordId])

  useEffect(() => {
    if (!feedback) {
      setConclusion('')
      setComment('')
      return
    }

    if (feedback.result === 'pass') setConclusion('通过')
    if (feedback.result === 'fail') setConclusion('不通过')
    if (feedback.result === 'pending') setConclusion('待定')
    setComment(feedback.comment ?? '')
  }, [feedback])

  const requiresComment = conclusion === '不通过' || conclusion === '待定'

  const validateComment = () => {
    if (requiresComment && !comment.trim()) {
      setCommentError('选择"不通过"或"待定"时评价内容必填')
      return false
    }
    setCommentError('')
    return true
  }

  const handleRefreshLatest = async () => {
    setRefreshing(true)
    try {
      await onRefresh()
      const nextApplication = await applicationApi.getById(task.applicationId)
      setApplication(nextApplication)
      setHasExternalUpdate(false)
    } finally {
      setRefreshing(false)
    }
  }

  const handleSubmit = async () => {
    if (!conclusion) {
      setConclusionError('请选择筛选结论')
      return
    }
    if (!validateComment()) return
    setSubmitting(true)
    try {
      await onSubmit(task.id, { conclusion, comment: comment.trim() })
    } finally {
      setSubmitting(false)
    }
  }

  if (!canProcess) {
    return (
      <>
        <div className="drawer-overlay" onClick={onClose} />
        <div className="drawer" style={{ width: 420, display: 'flex', flexDirection: 'column', padding: 0 }}>
          <div className="drawer-header">
            <span className="drawer-title">无权限</span>
            <button className="btn btn-link" style={{ fontSize: 20 }} onClick={onClose}>×</button>
          </div>
          <div className="drawer-body">当前用户无权处理该筛选任务。</div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="drawer" style={{ width: '72vw', maxWidth: 1080, display: 'flex', flexDirection: 'column', padding: 0 }}>
        <div style={{
          padding: '12px 20px',
          borderBottom: '1px solid var(--border-color-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <span style={{ fontWeight: 500, fontSize: 15 }}>筛选任务 - {task.candidateName}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={onPrev} disabled={idx === 0}>上一个</button>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{idx + 1}/{total}</span>
            <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={onNext} disabled={idx === total - 1}>下一个</button>
            {!readOnly && (
              <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={onTransfer}>转交</button>
            )}
            <button className="btn btn-link" style={{ fontSize: 20 }} onClick={onClose}>×</button>
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          <div style={{ flex: '0 0 55%', borderRight: '1px solid var(--border-color-soft)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {application && <CandidateOverview application={application} />}
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color-soft)', flexShrink: 0 }}>
              {([
                ['info', '候选人信息'],
                ['resume', '附件简历'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  style={{
                    padding: '10px 16px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: activeTab === key ? 500 : 400,
                    color: activeTab === key ? 'var(--primary-color)' : 'var(--text-secondary)',
                    borderBottom: activeTab === key ? '2px solid var(--primary-color)' : '2px solid transparent',
                    marginBottom: -1,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              {!application ? (
                <div className="loading">加载中...</div>
              ) : activeTab === 'info' ? (
                <CandidateInfoView application={application} />
              ) : (
                <ResumePreview application={application} />
              )}
            </div>
          </div>

          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {hasExternalUpdate && (
              <div style={{
                padding: '10px 20px',
                borderBottom: '1px solid var(--border-color-soft)',
                background: 'var(--primary-bg-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                fontSize: 13,
              }}
              >
                <span>候选人数据已变更，可刷新查看最新信息。</span>
                <button className="btn btn-default" style={{ height: 28, fontSize: 12 }} onClick={() => void handleRefreshLatest()} disabled={refreshing}>
                  {refreshing ? '刷新中...' : '刷新'}
                </button>
              </div>
            )}
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div className="form-item">
                <label className="form-label required" style={{ marginBottom: 10 }}>筛选结论</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['通过', '不通过', '待定'] as Conclusion[]).map(value => (
                    <button
                      key={value}
                      onClick={() => {
                        if (readOnly) return
                        setConclusion(value)
                        setConclusionError('')
                      }}
                      disabled={readOnly}
                      style={{
                        padding: '8px 20px',
                        borderRadius: 6,
                        cursor: readOnly ? 'not-allowed' : 'pointer',
                        fontSize: 14,
                        opacity: readOnly ? 0.7 : 1,
                        border: `1px solid ${conclusion === value ? 'var(--primary-color)' : 'var(--border-color)'}`,
                        background: conclusion === value ? 'var(--primary-bg-light)' : '#fff',
                        color: conclusion === value ? 'var(--primary-color)' : 'var(--text-primary)',
                      }}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                {conclusionError && <div className="form-error">{conclusionError}</div>}
              </div>

              <div className="form-item">
                <label className="form-label" style={{ marginBottom: 6 }}>
                  评价内容{requiresComment && !readOnly && <span style={{ color: 'var(--color-error)', marginLeft: 2 }}>*</span>}
                </label>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {QUICK_PHRASES.map(phrase => (
                    <span
                      key={phrase}
                      className="tag tag-default"
                      style={{ cursor: readOnly ? 'default' : 'pointer', fontSize: 12, opacity: readOnly ? 0.7 : 1 }}
                      onClick={() => {
                        if (readOnly) return
                        setComment(current => current ? `${current}；${phrase}` : phrase)
                      }}
                    >
                      {phrase}
                    </span>
                  ))}
                </div>
                <textarea
                  className="input"
                  style={{ width: '100%', height: 120, resize: 'vertical', paddingTop: 8 }}
                  placeholder={requiresComment ? '请输入评价内容（必填）' : '请输入评价内容（可选）'}
                  value={comment}
                  maxLength={500}
                  disabled={readOnly}
                  onChange={event => { setComment(event.target.value); if (commentError) setCommentError('') }}
                  onBlur={validateComment}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                  {commentError ? <div className="form-error">{commentError}</div> : <span />}
                  <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{comment.length}/500</span>
                </div>
              </div>
            </div>

            <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border-color-soft)', display: 'flex', justifyContent: 'flex-end', gap: 8, flexShrink: 0 }}>
              <button className="btn btn-default" onClick={onClose}>{readOnly ? '关闭' : '取消'}</button>
              {!readOnly && (
                <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? '提交中...' : '提交'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default ScreeningTaskDetail
