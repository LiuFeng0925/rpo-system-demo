import { describe, expect, it } from 'vitest'

import type { InterviewRecord, ScreeningRecord } from '@/typings/application'
import { deriveInterviewRecordAfterEvaluationSubmit, deriveScreeningRecordAfterTaskSubmit } from './domain'

const createScreeningRecord = (overrides: Partial<ScreeningRecord> = {}): ScreeningRecord => ({
  id: 'screen-1',
  applicationId: 'app-1',
  stageRecordId: 'stage-record-1',
  templateStageId: 'tpl-stage-1',
  stageId: 'stage-1',
  stageName: '筛选',
  mode: 'task',
  status: 'pending',
  finalResult: null,
  resultSource: null,
  resultAt: null,
  note: '',
  participants: [],
  feedbacks: [
    {
      taskId: 'task-1',
      assigneeId: 'user-1',
      assigneeName: '筛选人A',
      result: null,
      comment: '',
      submittedAt: null,
    },
    {
      taskId: 'task-2',
      assigneeId: 'user-2',
      assigneeName: '筛选人B',
      result: null,
      comment: '',
      submittedAt: null,
    },
  ],
  createdById: 'hr-1',
  createdByName: 'HR',
  createdAt: '2026-03-29T10:00:00+08:00',
  updatedAt: '2026-03-29T10:00:00+08:00',
  ...overrides,
})

const createInterviewRecord = (overrides: Partial<InterviewRecord> = {}): InterviewRecord => ({
  id: 'interview-1',
  applicationId: 'app-1',
  stageRecordId: 'stage-record-1',
  templateStageId: 'tpl-stage-1',
  stageId: 'stage-1',
  stageName: '面试',
  roundId: 'round-1',
  roundName: '一面',
  interviewers: [],
  interviewMethod: 'Video',
  scheduledStart: '2026-03-29T14:00:00+08:00',
  scheduledEnd: '2026-03-29T15:00:00+08:00',
  duration: 60,
  evaluationFormId: 'form-1',
  evaluationFormSnapshot: {
    id: 'form-1',
    name: '默认评价表',
    description: '',
    dimensions: [],
    conclusion: ['满意', '不满意'],
    enabled: true,
    createdBy: 'HR',
    createdAt: '2026-03-29T10:00:00+08:00',
    updatedAt: '2026-03-29T10:00:00+08:00',
  },
  status: 'scheduled',
  finalResult: null,
  resultSource: null,
  resultAt: null,
  evaluations: [
    {
      taskId: 'interview-task-1',
      interviewerId: 'user-1',
      interviewerName: '面试官A',
      conclusion: null,
      summary: '',
      dimensionScores: {},
      submittedAt: null,
    },
    {
      taskId: 'interview-task-2',
      interviewerId: 'user-2',
      interviewerName: '面试官B',
      conclusion: null,
      summary: '',
      dimensionScores: {},
      submittedAt: null,
    },
  ],
  createdById: 'hr-1',
  createdByName: 'HR',
  createdAt: '2026-03-29T10:00:00+08:00',
  updatedAt: '2026-03-29T10:00:00+08:00',
  ...overrides,
})

describe('deriveScreeningRecordAfterTaskSubmit', () => {
  it('auto-updates final result when record is not manually overridden', () => {
    const next = deriveScreeningRecordAfterTaskSubmit(createScreeningRecord(), {
      taskId: 'task-1',
      result: 'pass',
      comment: '通过',
      submittedAt: '2026-03-30T09:00:00+08:00',
    })

    expect(next.feedbacks[0].result).toBe('pass')
    expect(next.status).toBe('partial')
    expect(next.finalResult).toBe('pass')
    expect(next.resultSource).toBe('task_auto')
    expect(next.resultAt).toBe('2026-03-30T09:00:00+08:00')
  })

  it('does not override final result after manual override', () => {
    const next = deriveScreeningRecordAfterTaskSubmit(createScreeningRecord({
      status: 'completed',
      finalResult: 'fail',
      resultSource: 'manual',
      resultAt: '2026-03-29T18:00:00+08:00',
    }), {
      taskId: 'task-1',
      result: 'pass',
      comment: '通过',
      submittedAt: '2026-03-30T09:00:00+08:00',
    })

    expect(next.feedbacks[0].result).toBe('pass')
    expect(next.finalResult).toBe('fail')
    expect(next.resultSource).toBe('manual')
    expect(next.resultAt).toBe('2026-03-29T18:00:00+08:00')
  })
})

describe('deriveInterviewRecordAfterEvaluationSubmit', () => {
  it('auto-fills final result to pass when all evaluations are satisfied', () => {
    const partial = deriveInterviewRecordAfterEvaluationSubmit(createInterviewRecord(), {
      taskId: 'interview-task-1',
      conclusion: '满意',
      summary: '很好',
      dimensions: {},
      submittedAt: '2026-03-30T10:00:00+08:00',
    })

    const completed = deriveInterviewRecordAfterEvaluationSubmit(partial, {
      taskId: 'interview-task-2',
      conclusion: '满意',
      summary: '通过',
      dimensions: {},
      submittedAt: '2026-03-30T10:10:00+08:00',
    })

    expect(completed.status).toBe('completed')
    expect(completed.finalResult).toBe('pass')
    expect(completed.resultSource).toBe('task_auto')
    expect(completed.resultAt).toBe('2026-03-30T10:10:00+08:00')
  })

  it('does not auto-fill fail when not all conclusions are satisfied', () => {
    const partial = deriveInterviewRecordAfterEvaluationSubmit(createInterviewRecord(), {
      taskId: 'interview-task-1',
      conclusion: '满意',
      summary: '很好',
      dimensions: {},
      submittedAt: '2026-03-30T10:00:00+08:00',
    })

    const completed = deriveInterviewRecordAfterEvaluationSubmit(partial, {
      taskId: 'interview-task-2',
      conclusion: '不满意',
      summary: '不通过',
      dimensions: {},
      submittedAt: '2026-03-30T10:10:00+08:00',
    })

    expect(completed.status).toBe('completed')
    expect(completed.finalResult).toBeNull()
    expect(completed.resultSource).toBeNull()
    expect(completed.resultAt).toBeNull()
  })

  it('does not override manual result even when all evaluations are satisfied', () => {
    const partial = deriveInterviewRecordAfterEvaluationSubmit(createInterviewRecord({
      status: 'completed',
      finalResult: 'no_show',
      resultSource: 'manual',
      resultAt: '2026-03-29T18:00:00+08:00',
    }), {
      taskId: 'interview-task-1',
      conclusion: '满意',
      summary: '很好',
      dimensions: {},
      submittedAt: '2026-03-30T10:00:00+08:00',
    })

    const completed = deriveInterviewRecordAfterEvaluationSubmit(partial, {
      taskId: 'interview-task-2',
      conclusion: '满意',
      summary: '通过',
      dimensions: {},
      submittedAt: '2026-03-30T10:10:00+08:00',
    })

    expect(completed.finalResult).toBe('no_show')
    expect(completed.resultSource).toBe('manual')
    expect(completed.resultAt).toBe('2026-03-29T18:00:00+08:00')
  })
})
