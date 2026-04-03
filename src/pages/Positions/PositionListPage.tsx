import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PositionFlowConfigModal, { type PositionFlowConfigSubmitValue } from '../../components/Positions/PositionFlowConfigModal'
import { formatDate } from '../../mock/domain'
import { usePositionStore } from '../../store/usePositionStore'
import { useToast } from '../../hooks/useToast'
import { ToastList } from '../../components/Toast'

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
  const { toasts, success, error: showError } = useToast()

  const [showModal, setShowModal] = useState(false)

  useEffect(() => {
    fetchPositions()
  }, [fetchPositions])

  const handleCreate = async (payload: PositionFlowConfigSubmitValue) => {
    try {
      await createPosition({
        name: payload.name.trim(),
        department: payload.department,
        businessLine: businessLineByDepartment[payload.department] ?? `${payload.department}业务线`,
        headcount: payload.headcount,
        processTemplateId: payload.processTemplateId,
        processTemplateName: payload.processTemplateName,
        ownerIds: payload.ownerIds,
        flowConfig: {
          id: `draft-${Date.now()}-flow-config`,
          positionId: 'draft-position',
          templateId: payload.processTemplateId,
          baseConfig: {
            ownerId: payload.ownerIds[0],
            coordinatorIds: [],
            remark: '',
          },
          notifyConfig: {
            enableStageReminder: payload.notificationsEnabled,
            enableTaskNotification: payload.notificationsEnabled,
            enableSystemMessage: payload.notificationsEnabled,
          },
          integrationConfig: {},
          stageConfigs: payload.stageConfigs,
        },
        defaultStageAssignees: payload.defaultStageAssignees,
        status: 'open',
      })
      success('岗位创建成功')
      setShowModal(false)
    } catch (error) {
      showError(error instanceof Error ? `创建失败：${error.message}` : '创建失败')
      throw error
    }
  }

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

      <PositionFlowConfigModal
        open={showModal}
        mode="create"
        onClose={() => setShowModal(false)}
        onSubmit={handleCreate}
        onSuccess={success}
        onError={showError}
      />
    </div>
  )
}

export default PositionListPage
