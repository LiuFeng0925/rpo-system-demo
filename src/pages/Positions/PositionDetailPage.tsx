import React, { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import PositionFlowConfigModal, { type PositionFlowConfigSubmitValue } from '../../components/Positions/PositionFlowConfigModal'
import { positionApi } from '../../mock/api/positionApi'
import { applicationApi } from '../../mock/api/applicationApi'
import { formatDate, getTemplateStageDisplayName } from '../../mock/domain'
import { mockStore } from '../../mock/store'
import { useToast } from '../../hooks/useToast'
import { ToastList } from '../../components/Toast'
import CreateApplicationModal from '../../components/Applications/CreateApplicationModal'
import { usePositionStore } from '../../store/usePositionStore'
import type { Position } from '../../typings/position'
import type { Application } from '../../typings/application'

const statusMap: Record<string, { label: string; className: string }> = {
  open: { label: '招聘中', className: 'tag tag-success' },
  paused: { label: '已暂停', className: 'tag tag-warning' },
  closed: { label: '已关闭', className: 'tag tag-default' },
}

const PositionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { toasts, success, error: showError } = useToast()
  const updateFlowConfig = usePositionStore(state => state.updateFlowConfig)

  const [position, setPosition] = useState<(Position & { candidateCount: number }) | null>(null)
  const [allApplications, setAllApplications] = useState<Application[]>([])
  const [candidates, setCandidates] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [showFlowConfigModal, setShowFlowConfigModal] = useState(false)

  const fetchData = useCallback(async () => {
    if (!id) return
    setLoading(true)
    const pos = await positionApi.getById(id)
    setPosition(pos)
    const apps = await applicationApi.list({ jobId: id })
    setAllApplications(apps)
    setCandidates(apps.filter(a => a.status === 'active'))
    setLoading(false)
  }, [id])

  useEffect(() => { fetchData() }, [fetchData]) // eslint-disable-line react-hooks/set-state-in-effect

  const getStageName = (application: Application): string => {
    if (!position) return '-'
    const tpl = mockStore.getTemplates().find(t => t.id === position.processTemplateId)
    const displayName = getTemplateStageDisplayName(tpl, application.currentTemplateStageId)
    if (displayName !== '-') return displayName
    return application.stageRecords.find(record => record.endTime === null)?.stageName ?? '-'
  }

  const handleAdd = async (payload: {
    candidateName: string
    gender: '男' | '女'
    age: number
    phone: string
    email?: string
    education: string
    school?: string
    major?: string
    isFullTime: boolean
  }) => {
    if (!position) return
    await applicationApi.create({
      jobId: position.id,
      ...payload,
    })
    success('候选人添加成功')
    await fetchData()
  }

  const handleUpdateFlow = async (payload: PositionFlowConfigSubmitValue) => {
    if (!position) return

    try {
      await updateFlowConfig(position.id, {
        processTemplateId: payload.processTemplateId,
        processTemplateName: payload.processTemplateName,
        defaultStageAssignees: payload.defaultStageAssignees,
        ownerIds: payload.ownerIds,
        flowConfig: {
          ...position.flowConfig,
          baseConfig: {
            ...position.flowConfig.baseConfig,
            ownerId: payload.ownerIds[0],
          },
          notifyConfig: {
            enableStageReminder: payload.notificationsEnabled,
            enableTaskNotification: payload.notificationsEnabled,
            enableSystemMessage: payload.notificationsEnabled,
          },
          stageConfigs: payload.stageConfigs,
        },
      })
      success('保存成功')
      setShowFlowConfigModal(false)
      await fetchData()
    } catch (error) {
      showError(error instanceof Error ? `保存失败：${error.message}` : '保存失败')
      throw error
    }
  }

  if (loading) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>加载中...</div>
  if (!position) return <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>岗位不存在</div>

  return (
    <div className="page" style={{ padding: '20px 24px' }}>
      <ToastList toasts={toasts} />

      <div style={{ marginBottom: 20 }}>
        <span onClick={() => navigate('/positions')} style={{ color: 'var(--primary-color)', cursor: 'pointer', fontSize: 14 }}>← 返回岗位列表</span>
      </div>

      {/* 基本信息卡片 */}
      <div style={{ background: '#fff', border: '1px solid var(--border-color-soft)', borderRadius: 'var(--radius-base)', padding: '20px 24px', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>{position.name}</h2>
            <span className={statusMap[position.status]?.className}>{statusMap[position.status]?.label}</span>
          </div>
          <button className="btn btn-default" onClick={() => setShowFlowConfigModal(true)}>编辑流程与默认面试官</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px 24px', fontSize: 14 }}>
          <div><span style={{ color: 'var(--text-tertiary)' }}>所属部门：</span>{position.department}</div>
          <div><span style={{ color: 'var(--text-tertiary)' }}>招聘人数：</span>{position.headcount}</div>
          <div><span style={{ color: 'var(--text-tertiary)' }}>流程模板：</span>{position.processTemplateName}</div>
          <div><span style={{ color: 'var(--text-tertiary)' }}>创建时间：</span>{formatDate(position.createdAt)}</div>
        </div>
      </div>

      {/* 候选人列表 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h3 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>候选人列表</h3>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>添加候选人</button>
      </div>

      <div className="table-wrap">
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color-soft)' }}>
              {['姓名', '性别', '年龄', '手机号', '学历', '当前环节', '创建时间'].map(h => (
                <th key={h} style={{ padding: '12px 16px', textAlign: 'left', fontSize: 13, color: 'var(--text-tertiary)', fontWeight: 500 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {candidates.length === 0 ? (
              <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: 'var(--text-tertiary)' }}>暂无候选人，点击"添加候选人"开始招聘</td></tr>
            ) : candidates.map(c => (
              <tr key={c.id} style={{ borderBottom: '1px solid var(--border-color-soft)' }}>
                <td style={{ padding: '12px 16px', fontWeight: 500 }}>{c.candidateName}</td>
                <td style={{ padding: '12px 16px' }}>{c.gender}</td>
                <td style={{ padding: '12px 16px' }}>{c.age || '-'}</td>
                <td style={{ padding: '12px 16px' }}>{c.phone}</td>
                <td style={{ padding: '12px 16px' }}>{c.education || '-'}</td>
                <td style={{ padding: '12px 16px' }}><span className="tag tag-primary">{getStageName(c)}</span></td>
                <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <CreateApplicationModal
        open={showModal}
        jobName={position.name}
        existingApplications={allApplications}
        onClose={() => setShowModal(false)}
        onSubmit={handleAdd}
        onError={showError}
      />

      <PositionFlowConfigModal
        open={showFlowConfigModal}
        mode="edit"
        initialPosition={position}
        onClose={() => setShowFlowConfigModal(false)}
        onSubmit={handleUpdateFlow}
        onSuccess={success}
        onError={showError}
      />
    </div>
  )
}

export default PositionDetailPage
