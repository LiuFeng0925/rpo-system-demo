import React, { useEffect, useMemo, useState } from 'react'
import { applicationApi } from '../../mock/api/applicationApi'
import { formatDateTimeRange } from '../../mock/domain'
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
  onSaveDraft: (taskId: string, payload: { conclusion: string; summary: string; dimensions: Record<string, string> }) => Promise<void>
  onSubmit: (taskId: string, payload: { conclusion: string; summary: string; dimensions: Record<string, string> }) => Promise<void>
  onRefresh: () => Promise<void>
}

const STORAGE_KEYS = new Set(['mock_applications', 'mock_tasks'])

const InterviewTaskDetail: React.FC<Props> = ({
  task,
  idx,
  total,
  onPrev,
  onNext,
  onClose,
  onTransfer,
  onSaveDraft,
  onSubmit,
  onRefresh,
}) => {
  const currentUser = useAuthStore(state => state.currentUser)
  const [application, setApplication] = useState<Application | null>(null)
  const [activeTab, setActiveTab] = useState<'info' | 'resume'>('resume')
  const [conclusion, setConclusion] = useState(task.draftData?.conclusion ?? '')
  const [summary, setSummary] = useState(task.draftData?.summary ?? '')
  const [dimensions, setDimensions] = useState<Record<string, string>>(task.draftData?.dimensions ?? {})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [conclusionError, setConclusionError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [draftSaving, setDraftSaving] = useState(false)
  const [hasExternalUpdate, setHasExternalUpdate] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const canView = Boolean(currentUser && (currentUser.role === 'admin' || currentUser.id === task.assigneeId))
  const canProcess = currentUser?.id === task.assigneeId
  const readOnly = !canProcess || task.status === 'completed' || task.status === 'cancelled'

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

  const evaluationForm = task.evaluationFormSnapshot
  const evaluation = useMemo(() => {
    if (!application) return null
    return application.interviewRecords
      .find(record => record.id === task.interviewRecordId)
      ?.evaluations.find(item => item.taskId === task.id) ?? null
  }, [application, task.id, task.interviewRecordId])

  useEffect(() => {
    if (task.draftData) {
      setConclusion(task.draftData.conclusion ?? '')
      setSummary(task.draftData.summary ?? '')
      setDimensions(task.draftData.dimensions ?? {})
      return
    }

    if (evaluation) {
      setConclusion(evaluation.conclusion ?? '')
      setSummary(evaluation.summary ?? '')
      setDimensions(evaluation.dimensionScores ?? {})
      return
    }

    setConclusion('')
    setSummary('')
    setDimensions({})
  }, [evaluation, task.draftData, task.id])

  const interviewInfo = useMemo(() => ({
    round: task.interviewRoundName || '-',
    time: formatDateTimeRange(task.interviewTime, task.interviewEndTime),
    method: task.interviewMethod === 'Video' ? '视频面试' : task.interviewMethod === 'Phone' ? '电话面试' : '现场面试',
    interviewers: application?.interviewRecords
      .find(record => record.id === task.interviewRecordId)
      ?.interviewers
      .map(item => item.interviewerName)
      .join('、') ?? task.assigneeName,
    meetingLink: task.meetingLink || '',
    meetingLocation: task.meetingLocation || '',
  }), [application?.interviewRecords, task.assigneeName, task.interviewEndTime, task.interviewMethod, task.interviewRecordId, task.interviewRoundName, task.interviewTime, task.meetingLink, task.meetingLocation])

  const setDimension = (id: string, value: string) => {
    if (readOnly) return
    setDimensions(current => ({ ...current, [id]: value }))
    if (errors[id]) {
      setErrors(current => {
        const next = { ...current }
        delete next[id]
        return next
      })
    }
  }

  const validate = () => {
    const nextErrors: Record<string, string> = {}
    if (!conclusion) {
      setConclusionError('请选择面试结论')
      return false
    }
    setConclusionError('')
    evaluationForm?.dimensions.forEach(dimension => {
      if (dimension.isRequired && !dimensions[dimension.id]?.trim()) {
        nextErrors[dimension.id] = `${dimension.name}为必填项`
      }
    })
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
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

  const handleSaveDraft = async () => {
    if (readOnly) return
    setDraftSaving(true)
    try {
      await onSaveDraft(task.id, { conclusion, summary: summary.trim(), dimensions })
    } finally {
      setDraftSaving(false)
    }
  }

  const handleSubmit = async () => {
    if (readOnly) return
    if (!validate()) return
    setSubmitting(true)
    try {
      await onSubmit(task.id, { conclusion, summary: summary.trim(), dimensions })
    } finally {
      setSubmitting(false)
    }
  }

  if (!canView) {
    return (
      <>
        <div className="drawer-overlay" onClick={onClose} />
        <div className="drawer" style={{ width: 420, display: 'flex', flexDirection: 'column', padding: 0 }}>
          <div className="drawer-header">
            <span className="drawer-title">无权限</span>
            <button className="btn btn-link" style={{ fontSize: 20 }} onClick={onClose}>×</button>
          </div>
          <div className="drawer-body">当前用户无权查看该面试任务。</div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="drawer" style={{ width: '78vw', maxWidth: 1160, display: 'flex', flexDirection: 'column', padding: 0 }}>
        <div style={{
          padding: '12px 20px',
          borderBottom: '1px solid var(--border-color-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}>
          <span style={{ fontWeight: 500, fontSize: 15 }}>面试任务 - {task.candidateName}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={onPrev} disabled={idx === 0}>上一个</button>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{idx + 1}/{total}</span>
            <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={onNext} disabled={idx === total - 1}>下一个</button>
            {canProcess && !readOnly && (
              <button className="btn btn-default" style={{ height: 28, fontSize: 13 }} onClick={onTransfer}>转交</button>
            )}
            <button className="btn btn-link" style={{ fontSize: 20 }} onClick={onClose}>×</button>
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          <div style={{ flex: '0 0 45%', borderRight: '1px solid var(--border-color-soft)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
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
                <span>面试信息已变更，可刷新查看最新时间、方式和会议信息。</span>
                <button className="btn btn-default" style={{ height: 28, fontSize: 12 }} onClick={() => void handleRefreshLatest()} disabled={refreshing}>
                  {refreshing ? '刷新中...' : '刷新'}
                </button>
              </div>
            )}
            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div style={{ background: '#fafafa', borderRadius: 8, padding: 16, marginBottom: 20 }}>
                <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 12 }}>面试信息</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 16px', fontSize: 13 }}>
                  <div><span style={{ color: 'var(--text-tertiary)' }}>面试记录：</span>{interviewInfo.round}</div>
                  <div><span style={{ color: 'var(--text-tertiary)' }}>面试时间：</span>{interviewInfo.time}</div>
                  <div><span style={{ color: 'var(--text-tertiary)' }}>面试方式：</span>{interviewInfo.method}</div>
                  <div><span style={{ color: 'var(--text-tertiary)' }}>面试官：</span>{interviewInfo.interviewers}</div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span style={{ color: 'var(--text-tertiary)' }}>会议链接/地点：</span>
                    {interviewInfo.meetingLink ? (
                      <>
                        <a href={interviewInfo.meetingLink} target="_blank" rel="noreferrer">{interviewInfo.meetingLink}</a>
                        <button className="btn btn-link" style={{ fontSize: 12, marginLeft: 8 }} onClick={() => navigator.clipboard?.writeText(interviewInfo.meetingLink)}>复制</button>
                      </>
                    ) : interviewInfo.meetingLocation || '-'}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 12 }}>{evaluationForm?.name}</div>
              {evaluationForm?.dimensions
                .slice()
                .sort((a, b) => a.order - b.order)
                .map(dimension => (
                  <div key={dimension.id} className="form-item">
                    <label className="form-label">
                      {dimension.name}
                      {dimension.isRequired && <span style={{ color: 'var(--color-error)', marginLeft: 2 }}>*</span>}
                    </label>
                    {dimension.description && (
                      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 6 }}>{dimension.description}</div>
                    )}
                    {dimension.ratingType === 'Text' ? (
                      <textarea
                        className="input"
                        style={{ width: '100%', height: 100, resize: 'vertical', paddingTop: 8 }}
                        value={dimensions[dimension.id] ?? ''}
                        disabled={readOnly}
                        onChange={event => setDimension(dimension.id, event.target.value)}
                        onBlur={validate}
                        placeholder={`请输入${dimension.name}`}
                      />
                    ) : dimension.ratingType === 'FivePoint' ? (
                      <div style={{ display: 'flex', gap: 8 }}>
                        {[1, 2, 3, 4, 5].map(score => (
                          <button
                            key={score}
                            onClick={() => setDimension(dimension.id, String(score))}
                            disabled={readOnly}
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 6,
                              cursor: readOnly ? 'not-allowed' : 'pointer',
                              opacity: readOnly ? 0.7 : 1,
                              border: `1px solid ${dimensions[dimension.id] === String(score) ? 'var(--primary-color)' : 'var(--border-color)'}`,
                              background: dimensions[dimension.id] === String(score) ? 'var(--primary-bg-light)' : '#fff',
                            }}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                    ) : dimension.ratingType === 'TenPoint' ? (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(score => (
                          <button
                            key={score}
                            onClick={() => setDimension(dimension.id, String(score))}
                            disabled={readOnly}
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 6,
                              cursor: readOnly ? 'not-allowed' : 'pointer',
                              opacity: readOnly ? 0.7 : 1,
                              border: `1px solid ${dimensions[dimension.id] === String(score) ? 'var(--primary-color)' : 'var(--border-color)'}`,
                              background: dimensions[dimension.id] === String(score) ? 'var(--primary-bg-light)' : '#fff',
                            }}
                          >
                            {score}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {(dimension.levels ?? []).map(level => (
                          <button
                            key={level}
                            onClick={() => setDimension(dimension.id, level)}
                            disabled={readOnly}
                            style={{
                              padding: '6px 16px',
                              borderRadius: 6,
                              cursor: readOnly ? 'not-allowed' : 'pointer',
                              opacity: readOnly ? 0.7 : 1,
                              border: `1px solid ${dimensions[dimension.id] === level ? 'var(--primary-color)' : 'var(--border-color)'}`,
                              background: dimensions[dimension.id] === level ? 'var(--primary-bg-light)' : '#fff',
                            }}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    )}
                    {errors[dimension.id] && <div className="form-error">{errors[dimension.id]}</div>}
                  </div>
                ))}

              <div className="form-item">
                <label className="form-label">综合评价</label>
                <textarea
                  className="input"
                  style={{ width: '100%', height: 100, resize: 'vertical', paddingTop: 8 }}
                  value={summary}
                  disabled={readOnly}
                  onChange={event => setSummary(event.target.value)}
                  placeholder="请输入综合评价"
                />
              </div>

              <div className="form-item">
                <label className="form-label required">面试结论</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(evaluationForm?.conclusion ?? []).map(item => (
                    <button
                      key={item}
                      onClick={() => {
                        if (readOnly) return
                        setConclusion(item)
                        setConclusionError('')
                      }}
                      disabled={readOnly}
                      style={{
                        padding: '8px 20px',
                        borderRadius: 6,
                        cursor: readOnly ? 'not-allowed' : 'pointer',
                        fontSize: 14,
                        opacity: readOnly ? 0.7 : 1,
                        border: `1px solid ${conclusion === item ? 'var(--primary-color)' : 'var(--border-color)'}`,
                        background: conclusion === item ? 'var(--primary-bg-light)' : '#fff',
                        color: conclusion === item ? 'var(--primary-color)' : 'var(--text-primary)',
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {conclusionError && <div className="form-error">{conclusionError}</div>}
              </div>
            </div>

            <div style={{
              padding: '12px 20px',
              borderTop: '1px solid var(--border-color-soft)',
              display: 'flex',
              justifyContent: readOnly ? 'flex-end' : 'space-between',
              alignItems: 'center',
              flexShrink: 0,
            }}>
              {!readOnly && (
                <button className="btn btn-default" onClick={handleSaveDraft} disabled={draftSaving}>
                  {draftSaving ? '保存中...' : '保存草稿'}
                </button>
              )}
              <div style={{ display: 'flex', gap: 8 }}>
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
      </div>
    </>
  )
}

export default InterviewTaskDetail
