import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ScreeningTaskDetail from '../../components/Tasks/ScreeningTaskDetail'
import InterviewTaskDetail from '../../components/Tasks/InterviewTaskDetail'
import { ToastList } from '../../components/Toast'
import { useToast } from '../../hooks/useToast'
import { mockStore } from '../../mock/store'
import { useAuthStore } from '../../store/useAuthStore'
import { useTaskStore } from '../../store/useTaskStore'
import type { Task, TaskType } from '../../typings/task'

const LS_TAB_KEY = 'task_center_active_tab'
const LS_FILTER_KEY = 'task_center_filters'

type TabType = 'all' | TaskType
type DisplayStatus = 'todo' | 'completed'
type SortDirection = 'asc' | 'desc'
type SortField = 'type' | 'candidateName' | 'positionName' | 'stageName' | 'assigneeName' | 'status' | 'createdAt'

interface SavedFilters {
  status: DisplayStatus
  positionIds: string[]
  assigneeIds: string[]
  search: string
  sortField: SortField
  sortDirection: SortDirection
}

const TAB_LABELS: Record<TabType, string> = {
  all: '全部任务',
  screening: '筛选任务',
  interview: '面试任务',
}

const TYPE_LABELS: Record<TaskType, string> = {
  screening: '筛选任务',
  interview: '面试任务',
}

const DISPLAY_STATUS_LABELS: Record<DisplayStatus, string> = {
  todo: '待处理',
  completed: '已完成',
}

const DEFAULT_FILTERS: SavedFilters = {
  status: 'todo',
  positionIds: [],
  assigneeIds: [],
  search: '',
  sortField: 'createdAt',
  sortDirection: 'desc',
}

const loadSavedFilters = (): SavedFilters => {
  try {
    const raw = localStorage.getItem(LS_FILTER_KEY)
    if (!raw) return DEFAULT_FILTERS
    const parsed = JSON.parse(raw) as Partial<SavedFilters>
    return {
      status: parsed.status ?? DEFAULT_FILTERS.status,
      positionIds: parsed.positionIds ?? DEFAULT_FILTERS.positionIds,
      assigneeIds: parsed.assigneeIds ?? DEFAULT_FILTERS.assigneeIds,
      search: parsed.search ?? DEFAULT_FILTERS.search,
      sortField: parsed.sortField ?? DEFAULT_FILTERS.sortField,
      sortDirection: parsed.sortDirection ?? DEFAULT_FILTERS.sortDirection,
    }
  } catch {
    return DEFAULT_FILTERS
  }
}

const isTodoStatus = (task: Task) => task.status === 'pending' || task.status === 'in_progress'

const taskMatchesStatus = (task: Task, status: DisplayStatus) => (
  status === 'todo' ? isTodoStatus(task) : task.status === 'completed'
)

const getDisplayStatus = (task: Task): DisplayStatus => (
  task.status === 'completed' ? 'completed' : 'todo'
)

const compareText = (left: string, right: string) => left.localeCompare(right, 'zh-CN')

const sortTasks = (tasks: Task[], sortField: SortField, sortDirection: SortDirection) => {
  const sorted = [...tasks].sort((left, right) => {
    if (sortField === 'createdAt') {
      return left.createdAt.localeCompare(right.createdAt)
    }
    if (sortField === 'type') {
      return compareText(TYPE_LABELS[left.type], TYPE_LABELS[right.type])
    }
    if (sortField === 'status') {
      return compareText(DISPLAY_STATUS_LABELS[getDisplayStatus(left)], DISPLAY_STATUS_LABELS[getDisplayStatus(right)])
    }
    return compareText(String(left[sortField]), String(right[sortField]))
  })

  return sortDirection === 'asc' ? sorted : sorted.reverse()
}

const buildTaskView = (
  tasks: Task[],
  options: {
    activeTab: TabType
    statusFilter: DisplayStatus
    positionIds: string[]
    assigneeIds: string[]
    searchText: string
    sortField: SortField
    sortDirection: SortDirection
  },
) => {
  const keyword = options.searchText.trim().toLowerCase()

  const base = tasks
    .filter(task => task.status !== 'cancelled')
    .filter(task => taskMatchesStatus(task, options.statusFilter))
    .filter(task => options.positionIds.length === 0 || options.positionIds.includes(task.positionId))
    .filter(task => options.assigneeIds.length === 0 || options.assigneeIds.includes(task.assigneeId))
    .filter(task => (
      !keyword ||
      task.candidateName.toLowerCase().includes(keyword) ||
      task.positionName.toLowerCase().includes(keyword) ||
      task.assigneeName.toLowerCase().includes(keyword)
    ))

  const tabCounts: Record<TabType, number> = {
    all: base.length,
    screening: base.filter(task => task.type === 'screening').length,
    interview: base.filter(task => task.type === 'interview').length,
  }

  const filtered = base.filter(task => options.activeTab === 'all' || task.type === options.activeTab)
  const sorted = sortTasks(filtered, options.sortField, options.sortDirection)

  return {
    base,
    filtered: sorted,
    tabCounts,
    todoCount: base.filter(isTodoStatus).length,
  }
}

const TaskListPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const currentUser = useAuthStore(state => state.currentUser)
  const { tasks, loading, fetch, transfer, submitScreening, saveInterviewDraft, submitInterview } = useTaskStore()
  const { toasts, success, error: showError } = useToast()
  const savedFilters = loadSavedFilters()

  const [activeTab, setActiveTab] = useState<TabType>((searchParams.get('type') as TabType) || (localStorage.getItem(LS_TAB_KEY) as TabType) || 'all')
  const [statusFilter, setStatusFilter] = useState<DisplayStatus>((searchParams.get('status') as DisplayStatus) || savedFilters.status)
  const [positionIds, setPositionIds] = useState<string[]>(savedFilters.positionIds)
  const [assigneeIds, setAssigneeIds] = useState<string[]>(savedFilters.assigneeIds)
  const [searchText, setSearchText] = useState(savedFilters.search)
  const [debouncedSearch, setDebouncedSearch] = useState(savedFilters.search)
  const [sortField, setSortField] = useState<SortField>(savedFilters.sortField)
  const [sortDirection, setSortDirection] = useState<SortDirection>(savedFilters.sortDirection)
  const [detailTaskId, setDetailTaskId] = useState<string | null>(null)
  const [showTransfer, setShowTransfer] = useState(false)
  const [transferTo, setTransferTo] = useState('')
  const [transferReason, setTransferReason] = useState('')

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchText.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [searchText])

  useEffect(() => {
    localStorage.setItem(LS_TAB_KEY, activeTab)
    localStorage.setItem(LS_FILTER_KEY, JSON.stringify({
      status: statusFilter,
      positionIds,
      assigneeIds,
      search: searchText,
      sortField,
      sortDirection,
    } satisfies SavedFilters))
  }, [activeTab, assigneeIds, positionIds, searchText, sortDirection, sortField, statusFilter])

  const loadTasks = useCallback(async () => {
    await fetch({ scope: 'task-center' })
  }, [fetch])

  useEffect(() => {
    void loadTasks()
  }, [loadTasks])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      void loadTasks()
    }, 30_000)
    return () => window.clearInterval(intervalId)
  }, [loadTasks])

  const view = useMemo(() => buildTaskView(tasks, {
    activeTab,
    statusFilter,
    positionIds,
    assigneeIds,
    searchText: debouncedSearch,
    sortField,
    sortDirection,
  }), [activeTab, assigneeIds, debouncedSearch, positionIds, sortDirection, sortField, statusFilter, tasks])

  const positions = useMemo(
    () => Array.from(new Map(tasks.filter(task => task.status !== 'cancelled').map(task => [task.positionId, task.positionName])).entries())
      .map(([id, name]) => ({ id, name })),
    [tasks],
  )

  const assignees = useMemo(
    () => Array.from(new Map(tasks.filter(task => task.status !== 'cancelled').map(task => [task.assigneeId, task.assigneeName])).entries())
      .map(([id, name]) => ({ id, name })),
    [tasks],
  )

  const detailTask = useMemo(
    () => detailTaskId ? view.filtered.find(task => task.id === detailTaskId) ?? null : null,
    [detailTaskId, view.filtered],
  )

  const detailIdx = detailTask ? view.filtered.findIndex(task => task.id === detailTask.id) : 0

  const transferCandidates = useMemo(() => {
    if (!detailTask) return []
    return mockStore.getUsers().filter(user => (
      user.status === 'active' &&
      user.department === detailTask.assigneeDepartment &&
      user.id !== detailTask.assigneeId
    ))
  }, [detailTask])

  const isDefaultView = activeTab === 'all' && statusFilter === 'todo' && positionIds.length === 0 && assigneeIds.length === 0 && !debouncedSearch
  const hasAnyTask = tasks.some(task => task.status !== 'cancelled')

  const openDetail = (task: Task) => {
    if (currentUser && currentUser.role !== 'admin' && task.assigneeId !== currentUser.id) {
      showError('操作失败：无权限处理他人任务')
      return
    }
    const index = view.filtered.findIndex(item => item.id === task.id)
    if (index === -1) return
    setDetailTaskId(task.id)
  }

  const goPrev = () => {
    const previous = detailIdx - 1
    if (previous >= 0) {
      setDetailTaskId(view.filtered[previous]?.id ?? null)
    }
  }

  const goNext = () => {
    const next = detailIdx + 1
    if (next < view.filtered.length) {
      setDetailTaskId(view.filtered[next]?.id ?? null)
    }
  }

  const refreshTasks = async () => {
    await loadTasks()
  }

  const refreshCurrentDetail = async (taskId: string) => {
    await loadTasks()
    const nextView = buildTaskView(useTaskStore.getState().tasks, {
      activeTab,
      statusFilter,
      positionIds,
      assigneeIds,
      searchText: debouncedSearch,
      sortField,
      sortDirection,
    })
    const index = nextView.filtered.findIndex(task => task.id === taskId)
    if (index >= 0) {
      setDetailTaskId(nextView.filtered[index].id)
    } else {
      setDetailTaskId(null)
      setShowTransfer(false)
    }
  }

  const toActionErrorMessage = (error: unknown) => {
    const raw = error instanceof Error ? error.message : '操作失败'
    return raw.startsWith('操作失败：') ? raw : `操作失败：${raw}`
  }

  const toTransferErrorMessage = (error: unknown) => {
    const raw = error instanceof Error ? error.message : '转交失败'
    return raw.startsWith('转交失败：') ? raw : `转交失败：${raw}`
  }

  const handleSort = (field: SortField) => {
    setSortField(currentField => {
      if (currentField === field) {
        setSortDirection(currentDirection => currentDirection === 'asc' ? 'desc' : 'asc')
        return currentField
      }
      setSortDirection(field === 'createdAt' ? 'desc' : 'asc')
      return field
    })
  }

  const handleTransferSubmit = async () => {
    if (!detailTask) return
    if (!transferTo) {
      showError('转交失败：请选择新负责人')
      return
    }
    if (!transferReason.trim()) {
      showError('转交失败：请输入转交原因')
      return
    }
    try {
      const task = await transfer(detailTask.id, { assigneeId: transferTo, reason: transferReason.trim() })
      success(`任务已转交给${task.assigneeName}`)
      setShowTransfer(false)
      setTransferTo('')
      setTransferReason('')
      await refreshCurrentDetail(task.id)
    } catch (error) {
      showError(toTransferErrorMessage(error))
    }
  }

  const handleScreeningSubmit = async (taskId: string, payload: { conclusion: '通过' | '不通过' | '待定'; comment: string }) => {
    const currentIndex = view.filtered.findIndex(task => task.id === taskId)
    try {
      await submitScreening(taskId, payload)
      success('任务已提交')
      setStatusFilter('todo')
      await loadTasks()

      const nextView = buildTaskView(useTaskStore.getState().tasks, {
        activeTab,
        statusFilter: 'todo',
        positionIds,
        assigneeIds,
        searchText: debouncedSearch,
        sortField,
        sortDirection,
      })
      const nextTask = nextView.filtered[currentIndex] ?? nextView.filtered[currentIndex - 1] ?? null
      setDetailTaskId(nextTask?.id ?? null)
    } catch (error) {
      showError(toActionErrorMessage(error))
    }
  }

  const handleInterviewSaveDraft = async (taskId: string, payload: { conclusion: string; summary: string; dimensions: Record<string, string> }) => {
    try {
      const task = await saveInterviewDraft(taskId, payload)
      success('草稿已保存')
      await refreshCurrentDetail(task.id)
    } catch (error) {
      showError(toActionErrorMessage(error))
    }
  }

  const handleInterviewSubmit = async (taskId: string, payload: { conclusion: string; summary: string; dimensions: Record<string, string> }) => {
    try {
      await submitInterview(taskId, payload)
      success('任务已提交')
      setStatusFilter('todo')
      setDetailTaskId(null)
      await loadTasks()
    } catch (error) {
      showError(toActionErrorMessage(error))
    }
  }

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) return null
    return <span style={{ fontSize: 11 }}>{sortDirection === 'asc' ? '▲' : '▼'}</span>
  }

  return (
    <div className="page">
      <ToastList toasts={toasts} />
      <div className="page-header">
        <h1 className="page-title">任务中心</h1>
        <button className="btn btn-default" onClick={() => void refreshTasks()} disabled={loading}>
          {loading ? '刷新中...' : '刷新'}
        </button>
      </div>

      <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color-soft)', marginBottom: 16 }}>
        {(['all', 'screening', 'interview'] as TabType[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: activeTab === tab ? 500 : 400,
              color: activeTab === tab ? 'var(--primary-color)' : 'var(--text-secondary)',
              borderBottom: activeTab === tab ? '2px solid var(--primary-color)' : '2px solid transparent',
              marginBottom: -1,
            }}
          >
            {TAB_LABELS[tab]} ({view.tabCounts[tab]})
          </button>
        ))}
      </div>

      <div className="filter-bar" style={{ marginBottom: 16, alignItems: 'center' }}>
        <select className="select" value={statusFilter} onChange={event => setStatusFilter(event.target.value as DisplayStatus)}>
          <option value="todo">{DISPLAY_STATUS_LABELS.todo}</option>
          <option value="completed">{DISPLAY_STATUS_LABELS.completed}</option>
        </select>
        <select className="select" value={positionIds[0] ?? ''} onChange={event => setPositionIds(event.target.value ? [event.target.value] : [])}>
          <option value="">全部职位</option>
          {positions.map(position => <option key={position.id} value={position.id}>{position.name}</option>)}
        </select>
        <select className="select" value={assigneeIds[0] ?? ''} onChange={event => setAssigneeIds(event.target.value ? [event.target.value] : [])}>
          <option value="">全部负责人</option>
          {assignees.map(assignee => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}
        </select>
        <input
          className="input"
          style={{ width: 220 }}
          placeholder="搜索候选人 / 职位 / 负责人"
          value={searchText}
          onChange={event => setSearchText(event.target.value)}
        />
      </div>

      {loading ? (
        <div style={{ padding: 8 }}>
          {[1, 2, 3, 4, 5].map(index => (
            <div key={index} style={{ height: 56, background: '#f5f5f5', borderRadius: 6, marginBottom: 8 }} />
          ))}
        </div>
      ) : view.filtered.length === 0 ? (
        hasAnyTask && !isDefaultView ? (
          <div className="empty">
            <span>无符合条件的任务</span>
            <button className="btn btn-default" onClick={() => {
              setActiveTab('all')
              setStatusFilter('todo')
              setPositionIds([])
              setAssigneeIds([])
              setSearchText('')
              setSortField('createdAt')
              setSortDirection('desc')
            }}
            >
              清除筛选
            </button>
          </div>
        ) : (
          <div className="empty" style={{ padding: '48px 16px' }}>
            <div style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: 'var(--bg-body)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-tertiary)',
              fontSize: 20,
              margin: '0 auto 12px',
            }}
            >
              任务
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-primary)', marginBottom: 4 }}>暂无待处理任务</div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>可从申请侧发起筛选或面试后，再回到这里处理任务。</div>
          </div>
        )
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th onClick={() => handleSort('type')} style={{ cursor: 'pointer' }}>任务类型 {renderSortIndicator('type')}</th>
                  <th onClick={() => handleSort('candidateName')} style={{ cursor: 'pointer' }}>候选人 {renderSortIndicator('candidateName')}</th>
                  <th onClick={() => handleSort('positionName')} style={{ cursor: 'pointer' }}>职位 {renderSortIndicator('positionName')}</th>
                  <th onClick={() => handleSort('stageName')} style={{ cursor: 'pointer' }}>环节 {renderSortIndicator('stageName')}</th>
                  <th onClick={() => handleSort('assigneeName')} style={{ cursor: 'pointer' }}>负责人 {renderSortIndicator('assigneeName')}</th>
                  <th onClick={() => handleSort('status')} style={{ cursor: 'pointer' }}>状态 {renderSortIndicator('status')}</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {view.filtered.map(task => (
                  <tr key={task.id} style={{ cursor: 'pointer' }} onClick={() => openDetail(task)}>
                    <td><span className={`tag ${task.type === 'screening' ? 'tag-info' : 'tag-primary'}`}>{TYPE_LABELS[task.type]}</span></td>
                    <td style={{ fontWeight: 500 }}>{task.candidateName}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{task.positionName}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{task.stageName}</td>
                    <td style={{ color: 'var(--text-secondary)' }}>{task.assigneeName}</td>
                    <td>
                      <span className={`tag ${task.status === 'completed' ? 'tag-success' : 'tag-warning'}`}>
                        {task.status === 'completed' ? '已完成' : '待处理'}
                      </span>
                    </td>
                    <td onClick={event => event.stopPropagation()}>
                      <button className="btn btn-link" onClick={() => openDetail(task)}>
                        {task.status === 'completed' ? '查看' : '处理'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ padding: '12px 0', fontSize: 13, color: 'var(--text-tertiary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>共 {view.filtered.length} 条，待处理 {view.todoCount} 条</span>
            {loading && <span>Loading...</span>}
          </div>
        </>
      )}

      {detailTask?.type === 'screening' && (
        <ScreeningTaskDetail
          task={detailTask}
          idx={detailIdx}
          total={view.filtered.length}
          onPrev={goPrev}
          onNext={goNext}
          onClose={() => setDetailTaskId(null)}
          onTransfer={() => setShowTransfer(true)}
          onSubmit={handleScreeningSubmit}
          onRefresh={() => refreshCurrentDetail(detailTask.id)}
        />
      )}

      {detailTask?.type === 'interview' && (
        <InterviewTaskDetail
          task={detailTask}
          idx={detailIdx}
          total={view.filtered.length}
          onPrev={goPrev}
          onNext={goNext}
          onClose={() => setDetailTaskId(null)}
          onTransfer={() => setShowTransfer(true)}
          onSaveDraft={handleInterviewSaveDraft}
          onSubmit={handleInterviewSubmit}
          onRefresh={() => refreshCurrentDetail(detailTask.id)}
        />
      )}

      {showTransfer && detailTask && (
        <div className="modal-overlay" onClick={() => setShowTransfer(false)}>
          <div className="modal" onClick={event => event.stopPropagation()}>
            <div className="modal-title">转交任务</div>
            <div className="form-item">
              <label className="form-label required">转交给</label>
              <select className="select" style={{ width: '100%' }} value={transferTo} onChange={event => setTransferTo(event.target.value)}>
                <option value="">请选择成员</option>
                {transferCandidates.map(user => (
                  <option key={user.id} value={user.id}>{user.name}</option>
                ))}
              </select>
            </div>
            <div className="form-item">
              <label className="form-label required">转交原因</label>
              <textarea
                className="input"
                style={{ height: 80, resize: 'vertical', paddingTop: 8 }}
                value={transferReason}
                onChange={event => setTransferReason(event.target.value)}
                placeholder="请输入转交原因"
              />
            </div>
            <div className="modal-footer">
              <button className="btn btn-default" onClick={() => setShowTransfer(false)}>取消</button>
              <button className="btn btn-primary" disabled={!transferTo || !transferReason.trim()} onClick={handleTransferSubmit}>确认转交</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default TaskListPage
