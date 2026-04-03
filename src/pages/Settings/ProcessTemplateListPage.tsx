import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTemplateStore } from '../../store/useTemplateStore'
import { useStageStore } from '../../store/useStageStore'
import { useToast } from '../../hooks/useToast'
import { ToastList } from '../../components/Toast'
import { formatDateTime } from '../../mock/domain'
import { getTemplateStageOccurrenceLabel } from '../../mock/templateStage'
import type { ProcessTemplate } from '../../typings/template'

const PAGE_SIZE = 10

const buildStageFlowText = (template: ProcessTemplate) => template.stages
  .slice()
  .sort((left, right) => left.order - right.order)
  .map(stage => getTemplateStageOccurrenceLabel(template.stages, stage.templateStageId))
  .join(' → ')

const ProcessTemplateListPage: React.FC = () => {
  const navigate = useNavigate()
  const { templates, loading, fetch, delete: del, toggleEnabled } = useTemplateStore()
  const { fetch: fetchStages } = useStageStore()
  const { toasts, success, error: showError } = useToast()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled' | 'disabled'>('all')
  const [deleteTarget, setDeleteTarget] = useState<ProcessTemplate | null>(null)
  const [previewTarget, setPreviewTarget] = useState<ProcessTemplate | null>(null)
  const [page, setPage] = useState(1)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void fetch()
    void fetchStages()
  }, [fetch, fetchStages])

  const filteredTemplates = useMemo(
    () => templates
      .filter(template => {
        const matchSearch = template.name.includes(search)
        const matchStatus = statusFilter === 'all'
          ? true
          : statusFilter === 'enabled'
            ? template.enabled
            : !template.enabled
        return matchSearch && matchStatus
      })
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    [search, statusFilter, templates],
  )

  const visibleTemplates = filteredTemplates.slice(0, page * PAGE_SIZE)

  useEffect(() => {
    const target = bottomRef.current
    if (!target) return

    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting && visibleTemplates.length < filteredTemplates.length) {
        setPage(current => current + 1)
      }
    }, { rootMargin: '200px' })

    observer.observe(target)
    return () => observer.disconnect()
  }, [filteredTemplates.length, visibleTemplates.length])

  const handleCopy = (template: ProcessTemplate) => {
    navigate(`/settings/process-templates/edit?copyFrom=${template.id}`)
  }

  const handleToggleEnabled = async (template: ProcessTemplate) => {
    try {
      await toggleEnabled(template.id)
      success(template.enabled ? '已停用' : '已启用')
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    }
  }

  const handleDeleteClick = (template: ProcessTemplate) => {
    if (template.linkedJobCount > 0) {
      showError(`该模板已被 ${template.linkedJobCount} 个职位使用，无法删除`)
      return
    }
    if (template.isSystem) {
      showError('系统预置模板不可删除')
      return
    }
    setDeleteTarget(template)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await del(deleteTarget.id)
      success('删除成功')
    } catch (error) {
      showError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    }
    setDeleteTarget(null)
  }

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header">
        <h1 className="page-title">流程模板管理</h1>
        <button className="btn btn-primary" onClick={() => navigate('/settings/process-templates/edit')}>+ 新建模板</button>
      </div>

      <div className="filter-bar">
        <input
          className="input"
          style={{ width: 220 }}
          placeholder="搜索模板名称"
          value={search}
          onChange={event => {
            setSearch(event.target.value)
            setPage(1)
          }}
        />
        <select
          className="select"
          value={statusFilter}
          onChange={event => {
            setStatusFilter(event.target.value as 'all' | 'enabled' | 'disabled')
            setPage(1)
          }}
        >
          <option value="all">全部状态</option>
          <option value="enabled">已启用</option>
          <option value="disabled">已停用</option>
        </select>
      </div>

      {loading ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>模板名称</th>
                <th>包含环节</th>
                <th>环节数量</th>
                <th>启用</th>
                <th>绑定职位</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 5 }).map((_, index) => (
                <tr key={index}>
                  <td colSpan={9}>
                    <div style={{ height: 20, borderRadius: 6, background: '#f5f5f5', margin: '6px 0' }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : filteredTemplates.length === 0 ? (
        <div className="empty">
          <span>暂无流程模板，点击新建</span>
          <button className="btn btn-primary" onClick={() => navigate('/settings/process-templates/edit')}>新建模板</button>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>模板名称</th>
                <th>包含环节</th>
                <th>环节数量</th>
                <th>启用</th>
                <th>绑定职位</th>
                <th>创建人</th>
                <th>创建时间</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleTemplates.map(template => {
                const flowText = buildStageFlowText(template)
                return (
                  <tr key={template.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 600 }}>{template.name}</span>
                        {template.isSystem && <span className="tag tag-info">系统</span>}
                      </div>
                    </td>
                    <td title={flowText}>
                      <div style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {flowText}
                      </div>
                      <div style={{ marginTop: 4, fontSize: 12, color: 'var(--text-tertiary)' }}>
                        结构由模板环节直接定义
                      </div>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{template.stages.length}</td>
                    <td>
                      <label className="switch">
                        <input type="checkbox" checked={template.enabled} onChange={() => handleToggleEnabled(template)} />
                        <span className="switch-track" /><span className="switch-thumb" />
                      </label>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{template.linkedJobCount}</td>
                    <td>{template.createdBy}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(template.createdAt)}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{formatDateTime(template.updatedAt)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button className="btn btn-link" onClick={() => navigate(`/settings/process-templates/edit?id=${template.id}`)}>编辑</button>
                        <button className="btn btn-link" style={{ color: 'var(--color-error)' }} onClick={() => handleDeleteClick(template)}>删除</button>
                        <button className="btn btn-link" onClick={() => handleCopy(template)}>复制</button>
                        <button className="btn btn-link" onClick={() => setPreviewTarget(template)}>预览流程图</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <div ref={bottomRef} style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
            {visibleTemplates.length < filteredTemplates.length ? 'Loading...' : `共 ${filteredTemplates.length} 条`}
          </div>
        </div>
      )}

      {previewTarget && (
        <div className="modal-overlay" onClick={() => setPreviewTarget(null)}>
          <div className="modal" style={{ maxWidth: 700, width: '90%' }} onClick={event => event.stopPropagation()}>
            <div className="modal-title">流程预览 - {previewTarget.name}</div>
            <div style={{ overflowX: 'auto', paddingBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0 24px', minWidth: 'max-content' }}>
                {previewTarget.stages.slice().sort((left, right) => left.order - right.order).map((stage, index) => (
                  <React.Fragment key={stage.templateStageId}>
                    <div style={{
                      background: 'var(--primary-bg-light)',
                      border: '1px solid var(--primary-selected-bg)',
                      borderRadius: 8,
                      padding: '10px 16px',
                      textAlign: 'center',
                      minWidth: 96,
                    }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--primary-color)' }}>
                        {getTemplateStageOccurrenceLabel(previewTarget.stages, stage.templateStageId)}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{stage.stageType}</div>
                    </div>
                    {index < previewTarget.stages.length - 1 && (
                      <span style={{ color: 'var(--text-tertiary)', fontSize: 18 }}>→</span>
                    )}
                  </React.Fragment>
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
            <div className="modal-title">确定删除该模板吗？</div>
            <p style={{ color: 'var(--text-secondary)' }}>删除后无法恢复</p>
            <div className="modal-footer">
              <button className="btn btn-default" onClick={() => setDeleteTarget(null)}>取消</button>
              <button className="btn btn-danger" onClick={handleDelete}>确定</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ProcessTemplateListPage
