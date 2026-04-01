import { afterEach, describe, expect, it } from 'vitest'

import type { InterviewRecordStatus, ScreeningRecordStatus } from '@/typings/application'
import { taskApi } from './api/taskApi'
import { mockStore } from './store'

afterEach(() => {
  mockStore.reset()
  mockStore.setCurrentUser(null)
})

describe('taskApi submitScreening', () => {
  it('syncs task result into screening record final result when not manually overridden', async () => {
    mockStore.setCurrentUser(mockStore.getUsers().find(user => user.id === 'user-2') ?? null)

    const task = mockStore.getTasks().find(item => item.type === 'screening' && item.status === 'pending')
    expect(task).toBeTruthy()

    const submitted = await taskApi.submitScreening(task!.id, {
      conclusion: '通过',
      comment: '通过',
    })

    expect(submitted.status).toBe('completed')
    expect(submitted.result).toBe('pass')

    const application = mockStore.getApplications().find(item => item.id === task!.applicationId)
    const record = application?.screeningRecords.find(item => item.id === task!.screeningRecordId)

    expect(record?.finalResult).toBe('pass')
    expect(record?.resultSource).toBe('task_auto')
    expect(record?.resultAt).toBeTruthy()
  })

  it('keeps manual screening final result when task submits later', async () => {
    mockStore.setCurrentUser(mockStore.getUsers().find(user => user.id === 'user-2') ?? null)

    const task = mockStore.getTasks().find(item => item.type === 'screening' && item.status === 'pending')
    expect(task).toBeTruthy()

    const applications = mockStore.getApplications().map(application => {
      if (application.id !== task!.applicationId) return application
      return {
        ...application,
        screeningRecords: application.screeningRecords.map(record => (
          record.id !== task!.screeningRecordId
            ? record
            : {
                ...record,
                finalResult: 'fail' as const,
                resultSource: 'manual' as const,
                resultAt: '2026-03-29T18:00:00+08:00',
                status: 'completed' as ScreeningRecordStatus,
              }
        )),
      }
    })
    mockStore.saveApplications(applications)

    await taskApi.submitScreening(task!.id, {
      conclusion: '通过',
      comment: '通过',
    })

    const application = mockStore.getApplications().find(item => item.id === task!.applicationId)
    const record = application?.screeningRecords.find(item => item.id === task!.screeningRecordId)

    expect(record?.finalResult).toBe('fail')
    expect(record?.resultSource).toBe('manual')
    expect(record?.resultAt).toBe('2026-03-29T18:00:00+08:00')
    expect(record?.feedbacks.find(item => item.taskId === task!.id)?.result).toBe('pass')
  })
})

describe('taskApi submitInterview', () => {
  it('auto-fills interview final result when all evaluations are satisfied', async () => {
    const interviewTasks = mockStore.getTasks().filter(item => item.type === 'interview')
    expect(interviewTasks.length).toBeGreaterThanOrEqual(2)

    mockStore.setCurrentUser(mockStore.getUsers().find(user => user.id === interviewTasks[0].assigneeId) ?? null)
    await taskApi.submitInterview(interviewTasks[0].id, {
      conclusion: '满意',
      summary: '通过',
      dimensions: {},
    })

    mockStore.setCurrentUser(mockStore.getUsers().find(user => user.id === interviewTasks[1].assigneeId) ?? null)
    await taskApi.submitInterview(interviewTasks[1].id, {
      conclusion: '满意',
      summary: '通过',
      dimensions: {},
    })

    const application = mockStore.getApplications().find(item => item.id === interviewTasks[0].applicationId)
    const record = application?.interviewRecords.find(item => item.id === interviewTasks[0].interviewRecordId)

    expect(record?.status).toBe('completed')
    expect(record?.finalResult).toBe('pass')
    expect(record?.resultSource).toBe('task_auto')
    expect(record?.resultAt).toBeTruthy()
  })

  it('does not overwrite manual interview final result after later task submissions', async () => {
    const interviewTasks = mockStore.getTasks().filter(item => item.type === 'interview')
    expect(interviewTasks.length).toBeGreaterThanOrEqual(2)

    const applications = mockStore.getApplications().map(application => {
      if (application.id !== interviewTasks[0].applicationId) return application
      return {
        ...application,
        interviewRecords: application.interviewRecords.map(record => (
          record.id !== interviewTasks[0].interviewRecordId
            ? record
            : {
                ...record,
                finalResult: 'no_show' as const,
                resultSource: 'manual' as const,
                resultAt: '2026-03-29T20:00:00+08:00',
                status: 'completed' as InterviewRecordStatus,
              }
        )),
      }
    })
    mockStore.saveApplications(applications)

    mockStore.setCurrentUser(mockStore.getUsers().find(user => user.id === interviewTasks[0].assigneeId) ?? null)
    await taskApi.submitInterview(interviewTasks[0].id, {
      conclusion: '满意',
      summary: '通过',
      dimensions: {},
    })

    mockStore.setCurrentUser(mockStore.getUsers().find(user => user.id === interviewTasks[1].assigneeId) ?? null)
    await taskApi.submitInterview(interviewTasks[1].id, {
      conclusion: '满意',
      summary: '通过',
      dimensions: {},
    })

    const application = mockStore.getApplications().find(item => item.id === interviewTasks[0].applicationId)
    const record = application?.interviewRecords.find(item => item.id === interviewTasks[0].interviewRecordId)

    expect(record?.finalResult).toBe('no_show')
    expect(record?.resultSource).toBe('manual')
    expect(record?.resultAt).toBe('2026-03-29T20:00:00+08:00')
  })
})
