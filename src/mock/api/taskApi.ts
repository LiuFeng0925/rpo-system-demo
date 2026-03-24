import { canViewTask, clone, findUser, isTodoTask, mapConclusionToTaskResult, nowIso } from '../domain'
import { mockStore } from '../store'
import type { Application, ScreeningResult } from '../../typings/application'
import type { Task, TaskStatus, TaskType } from '../../typings/task'
import type { User } from '../../typings/user'

const delay = (ms = 120) => new Promise(resolve => setTimeout(resolve, ms))

const saveState = (applications: Application[], tasks: Task[]) => {
  mockStore.saveApplications(applications)
  mockStore.saveTasks(tasks)
}

const getOperator = () => mockStore.getCurrentUser() ?? mockStore.getUsers()[0]

const visibleTasksForCurrentUser = (
  tasks: Task[],
  scope: 'task-center' | 'application-detail' = 'task-center',
) => {
  const currentUser = mockStore.getCurrentUser()

  if (scope === 'application-detail') {
    return tasks.filter(task => canViewTask(currentUser, task))
  }

  if (!currentUser) return []
  if (currentUser.role === 'admin') return tasks
  return tasks.filter(task => task.assigneeId === currentUser.id)
}

const canOperateTaskInCenter = (user: User | null, task: Task) => {
  if (!user) return false
  if (task.type === 'screening') {
    return user.role === 'admin' || user.role === 'hr' || user.id === task.assigneeId
  }
  return user.id === task.assigneeId
}

const updateTaskInCollection = (tasks: Task[], next: Task): Task[] =>
  tasks.map(task => (task.id === next.id ? next : task))

export const taskApi = {
  list: async (filters?: {
    scope?: 'task-center' | 'application-detail'
    type?: TaskType
    status?: TaskStatus
    positionId?: string
    candidateName?: string
    assigneeId?: string
    search?: string
  }): Promise<Task[]> => {
    await delay()
    let tasks = visibleTasksForCurrentUser(clone(mockStore.getTasks()), filters?.scope)
    const type = filters?.type
    const status = filters?.status
    const positionId = filters?.positionId
    const candidateName = filters?.candidateName
    const assigneeId = filters?.assigneeId
    const search = filters?.search

    if (type) tasks = tasks.filter(task => task.type === type)
    if (status) tasks = tasks.filter(task => task.status === status)
    if (positionId) tasks = tasks.filter(task => task.positionId === positionId)
    if (candidateName) tasks = tasks.filter(task => task.candidateName.includes(candidateName))
    if (assigneeId) tasks = tasks.filter(task => task.assigneeId === assigneeId)
    if (search) {
      const keyword = search.toLowerCase()
      tasks = tasks.filter(task => (
        task.candidateName.toLowerCase().includes(keyword) ||
        task.positionName.toLowerCase().includes(keyword) ||
        task.assigneeName.toLowerCase().includes(keyword)
      ))
    }
    return tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },

  getById: async (id: string): Promise<Task> => {
    await delay()
    const task = mockStore.getTasks().find(item => item.id === id)
    if (!task) throw new Error('任务不存在')
    return clone(task)
  },

  transfer: async (id: string, payload: { assigneeId: string; reason: string }): Promise<Task> => {
    await delay()
    const tasks = mockStore.getTasks()
    const task = tasks.find(item => item.id === id)
    if (!task) throw new Error('任务不存在')
    if (!isTodoTask(task)) throw new Error('仅待处理任务可转交')
    if (!canOperateTaskInCenter(mockStore.getCurrentUser(), task)) throw new Error('无权限转交该任务')

    const targetUser = findUser(mockStore.getUsers(), payload.assigneeId)
    if (!targetUser) throw new Error('目标成员不存在')
    if (!targetUser.loginPreset) throw new Error('目标成员未开通账号，无法转交')
    if (targetUser.department !== task.assigneeDepartment) throw new Error('仅可转交给同部门成员')

    const operator = getOperator()
    const timestamp = nowIso()
    const nextTask: Task = {
      ...task,
      assigneeId: targetUser.id,
      assigneeName: targetUser.name,
      assigneeDepartment: targetUser.department,
      updatedAt: timestamp,
      transfers: [
        ...(task.transfers ?? []),
        {
          transferredAt: timestamp,
          transferredById: operator.id,
          transferredByName: operator.name,
          reason: payload.reason,
          fromAssigneeId: task.assigneeId,
          fromAssigneeName: task.assigneeName,
          toAssigneeId: targetUser.id,
          toAssigneeName: targetUser.name,
        },
      ],
    }

    const applications = mockStore.getApplications().map(application => {
      if (application.id !== task.applicationId) return application
      if (task.type === 'screening' && task.screeningRecordId) {
        return {
          ...application,
          screeningRecords: application.screeningRecords.map(record => (
            record.id !== task.screeningRecordId
              ? record
              : {
                  ...record,
                  participants: record.participants.map(item => (
                    item.assigneeId === task.assigneeId
                      ? { assigneeId: targetUser.id, assigneeName: targetUser.name, department: targetUser.department }
                      : item
                  )),
                  feedbacks: record.feedbacks.map(item => (
                    item.taskId === task.id
                      ? { ...item, assigneeId: targetUser.id, assigneeName: targetUser.name }
                      : item
                  )),
                  updatedAt: timestamp,
                }
          )),
          updatedAt: timestamp,
        }
      }
      if (task.type === 'interview' && task.interviewRecordId) {
        return {
          ...application,
          interviewRecords: application.interviewRecords.map(record => (
            record.id !== task.interviewRecordId
              ? record
              : {
                  ...record,
                  interviewers: record.interviewers.map(item => (
                    item.interviewerId === task.assigneeId
                      ? { interviewerId: targetUser.id, interviewerName: targetUser.name }
                      : item
                  )),
                  evaluations: record.evaluations.map(item => (
                    item.taskId === task.id
                      ? { ...item, interviewerId: targetUser.id, interviewerName: targetUser.name }
                      : item
                  )),
                  updatedAt: timestamp,
                }
          )),
          updatedAt: timestamp,
        }
      }
      return application
    })

    const nextTasks = updateTaskInCollection(tasks, nextTask)
    saveState(applications, nextTasks)
    return clone(nextTask)
  },

  cancel: async (id: string, reason: string): Promise<Task> => {
    await delay()
    const tasks = mockStore.getTasks()
    const task = tasks.find(item => item.id === id)
    if (!task) throw new Error('任务不存在')
    if (!isTodoTask(task)) throw new Error('仅待处理任务可取消')

    const timestamp = nowIso()
    const nextTask: Task = {
      ...task,
      status: 'cancelled',
      cancelReason: reason,
      updatedAt: timestamp,
    }

    const applications = mockStore.getApplications().map(application => {
      if (application.id !== task.applicationId) return application
      if (task.type === 'interview' && task.interviewRecordId) {
        return {
          ...application,
          interviewRecords: application.interviewRecords.map(record => {
            if (record.id !== task.interviewRecordId) return record
            const remainingOpen = tasks.some(item => item.interviewRecordId === record.id && item.id !== task.id && isTodoTask(item))
            return {
              ...record,
              status: remainingOpen ? record.status : 'cancelled',
              updatedAt: timestamp,
            }
          }),
          updatedAt: timestamp,
        }
      }
      return application
    })

    const nextTasks = updateTaskInCollection(tasks, nextTask)
    saveState(applications, nextTasks)
    return clone(nextTask)
  },

  submitScreening: async (id: string, payload: { conclusion: '通过' | '不通过' | '待定'; comment: string }): Promise<Task> => {
    await delay()
    const tasks = mockStore.getTasks()
    const task = tasks.find(item => item.id === id)
    if (!task || task.type !== 'screening') throw new Error('筛选任务不存在')
    if (!isTodoTask(task)) throw new Error('任务已处理')
    if (!canOperateTaskInCenter(mockStore.getCurrentUser(), task)) throw new Error('无权限处理该任务')

    const timestamp = nowIso()
    const result = mapConclusionToTaskResult(payload.conclusion)
    const screeningResult: ScreeningResult = result === 'pass' ? 'pass' : result === 'fail' ? 'fail' : 'pending'
    const nextTask: Task = {
      ...task,
      status: 'completed',
      result,
      completedAt: timestamp,
      updatedAt: timestamp,
    }

    let applications = mockStore.getApplications().map(application => {
      if (application.id !== task.applicationId) return application
      return {
        ...application,
        screeningRecords: application.screeningRecords.map(record => (
          record.id !== task.screeningRecordId
            ? record
            : {
                ...record,
                feedbacks: record.feedbacks.map(item => (
                  item.taskId === task.id
                    ? {
                        ...item,
                        result: screeningResult,
                        comment: payload.comment,
                        submittedAt: timestamp,
                      }
                    : item
                )),
                updatedAt: timestamp,
              }
        )),
        updatedAt: timestamp,
      }
    })

    let nextTasks: Task[] = tasks.map(item => {
      if (item.id === task.id) {
        return nextTask
      }

      if (
        item.type === 'screening' &&
        item.applicationId === task.applicationId &&
        item.screeningRecordId === task.screeningRecordId &&
        isTodoTask(item)
      ) {
        return {
          ...item,
          status: 'cancelled' as const,
          cancelReason: '同批次已有筛选结果，任务自动取消',
          updatedAt: timestamp,
        }
      }

      return item
    })

    if (payload.conclusion === '通过') {
      const winner = applications.find(application => application.id === task.applicationId)
      if (winner) {
        applications = applications.map(application => {
          if (application.candidateId !== winner.candidateId || application.id === winner.id) return application
          return {
            ...application,
            lockStatus: 'locked',
            lockedByApplicationId: winner.id,
            lockedByJobId: winner.jobId,
            lockedByJobName: winner.jobName,
            updatedAt: timestamp,
            interactions: [
              ...application.interactions,
              {
                id: `${application.id}-lock-${Date.now()}`,
                type: 'internal_note',
                channel: '内部备注',
                content: `已被 ${winner.jobName} 抢先筛选，当前申请已锁定。`,
                createdAt: timestamp,
                createdBy: '系统',
              },
            ],
          }
        })

        nextTasks = nextTasks.map(item => (
          item.candidateId === winner.candidateId &&
          item.applicationId !== winner.id &&
          item.type === 'screening' &&
          isTodoTask(item)
            ? {
                ...item,
                status: 'cancelled',
                cancelReason: `已被 ${winner.jobName} 抢先筛选`,
                updatedAt: timestamp,
              }
            : item
        ))
      }
    }

    saveState(applications, nextTasks)
    return clone(nextTask)
  },

  saveInterviewDraft: async (
    id: string,
    payload: { conclusion: string; summary: string; dimensions: Record<string, string> },
  ): Promise<Task> => {
    await delay()
    const tasks = mockStore.getTasks()
    const task = tasks.find(item => item.id === id)
    if (!task || task.type !== 'interview') throw new Error('面试任务不存在')
    if (task.status === 'completed' || task.status === 'cancelled') throw new Error('当前任务不可保存草稿')
    if (!canOperateTaskInCenter(mockStore.getCurrentUser(), task)) throw new Error('无权限处理该任务')

    const timestamp = nowIso()
    const nextTask: Task = {
      ...task,
      status: 'in_progress',
      draftData: payload,
      updatedAt: timestamp,
    }

    const applications = mockStore.getApplications().map(application => {
      if (application.id !== task.applicationId) return application
      return {
        ...application,
        interviewRecords: application.interviewRecords.map(record => (
          record.id !== task.interviewRecordId
            ? record
            : {
                ...record,
                updatedAt: timestamp,
              }
        )),
        updatedAt: timestamp,
      }
    })

    const nextTasks = updateTaskInCollection(tasks, nextTask)
    saveState(applications, nextTasks)
    return clone(nextTask)
  },

  submitInterview: async (
    id: string,
    payload: { conclusion: string; summary: string; dimensions: Record<string, string> },
  ): Promise<Task> => {
    await delay()
    const tasks = mockStore.getTasks()
    const task = tasks.find(item => item.id === id)
    if (!task || task.type !== 'interview') throw new Error('面试任务不存在')
    if (!isTodoTask(task)) throw new Error('任务已处理')
    if (!canOperateTaskInCenter(mockStore.getCurrentUser(), task)) throw new Error('无权限处理该任务')

    const timestamp = nowIso()
    const nextTask: Task = {
      ...task,
      status: 'completed',
      result: mapConclusionToTaskResult(payload.conclusion),
      completedAt: timestamp,
      draftData: null,
      updatedAt: timestamp,
    }

    const nextTasks = updateTaskInCollection(tasks, nextTask)
    const interviewTasks = nextTasks.filter(item => item.interviewRecordId === task.interviewRecordId)
    const allCompleted = interviewTasks.length > 0 && interviewTasks.every(item => item.status === 'completed')

    const applications = mockStore.getApplications().map(application => {
      if (application.id !== task.applicationId) return application
      return {
        ...application,
        interviewRecords: application.interviewRecords.map(record => (
          record.id !== task.interviewRecordId
            ? record
            : {
                ...record,
                status: allCompleted ? 'completed' : record.status,
                evaluations: record.evaluations.map(item => (
                  item.taskId === task.id
                    ? {
                        ...item,
                        conclusion: payload.conclusion,
                        summary: payload.summary,
                        dimensionScores: payload.dimensions,
                        submittedAt: timestamp,
                      }
                    : item
                )),
                updatedAt: timestamp,
              }
        )),
        updatedAt: timestamp,
      }
    })

    saveState(applications, nextTasks)
    return clone(nextTask)
  },

  complete: async (id: string): Promise<Task> => {
    await delay()
    const tasks = mockStore.getTasks()
    const task = tasks.find(item => item.id === id)
    if (!task) throw new Error('任务不存在')
    const nextTask: Task = {
      ...task,
      status: 'completed',
      completedAt: nowIso(),
      updatedAt: nowIso(),
    }
    mockStore.saveTasks(updateTaskInCollection(tasks, nextTask))
    return clone(nextTask)
  },

  countByType: async (): Promise<{ screening: number; interview: number }> => {
    await delay()
    const tasks = visibleTasksForCurrentUser(mockStore.getTasks()).filter(isTodoTask)
    return {
      screening: tasks.filter(task => task.type === 'screening').length,
      interview: tasks.filter(task => task.type === 'interview').length,
    }
  },
}
