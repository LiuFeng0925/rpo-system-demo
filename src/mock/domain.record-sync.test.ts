import { beforeEach, describe, expect, it } from 'vitest'

import type { ScreeningRecord } from '@/typings/application'
import { mockStore } from './store'
import { deriveScreeningRecordAfterTaskSubmit } from './domain'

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

describe('mockStore flow config migration', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('migrates legacy template stages to template-defined nodes with fixed stage meta', () => {
    localStorage.setItem('mock_templates', JSON.stringify([
      {
        id: 'tpl-legacy',
        name: '旧模板',
        description: '旧结构模板',
        stages: [
          {
            templateStageId: 'legacy-stage-1',
            stageId: 'stage-1',
            stageName: '线索',
            stageType: 'lead',
            order: 1,
            displayFields: ['candidateName'],
            operations: ['archive'],
          },
          {
            templateStageId: 'legacy-stage-2',
            stageId: 'stage-4',
            stageName: '技术一面',
            stageType: 'interview',
            order: 2,
            displayFields: ['candidateName'],
            operations: ['archive'],
          },
        ],
        linkedJobCount: 0,
        enabled: true,
        isSystem: false,
        createdBy: 'user-1',
        createdAt: '2026-03-01T10:00:00+08:00',
        updatedAt: '2026-03-01T10:00:00+08:00',
      },
    ]))

    const template = mockStore.getTemplates().find(item => item.id === 'tpl-legacy')

    expect(template).toBeTruthy()
    expect(template?.stages).toHaveLength(2)
    expect(template?.stages[0]).toMatchObject({
      templateId: 'tpl-legacy',
      templateStageId: 'legacy-stage-1',
      stageType: 'lead',
      stageName: '线索',
      order: 1,
      isSystemStart: true,
    })
    expect(template?.stages[0].displayFields.length).toBeGreaterThan(1)
    expect(template?.stages[0].operations).toContain('move_to_next_stage')
    expect(template?.stages[1]).toMatchObject({
      templateId: 'tpl-legacy',
      templateStageId: 'legacy-stage-2',
      stageType: 'interview',
      stageName: '技术一面',
      order: 2,
      isSystemStart: false,
    })
    expect(template?.stages[1].operations).toContain('schedule_interview')
  })

  it('migrates legacy position default assignees into position flow config stage configs', () => {
    localStorage.setItem('mock_positions', JSON.stringify([
      {
        id: 'pos-legacy',
        name: '旧岗位',
        department: '技术部',
        businessLine: '技术线',
        headcount: 1,
        processTemplateId: 'tpl-1',
        processTemplateName: '系统预置模板',
        defaultStageAssignees: [
          {
            templateStageId: 'tpl-1-stage-2',
            stageId: 'stage-2',
            stageName: '筛选',
            stageType: 'screening',
            assigneeIds: ['user-2', 'user-2', 'user-3'],
          },
          {
            templateStageId: 'tpl-1-stage-4',
            stageId: 'stage-4',
            stageName: '面试',
            stageType: 'interview',
            assigneeIds: ['user-4'],
          },
        ],
        ownerIds: ['user-1'],
        collaboratorIds: [],
        status: 'open',
        createdBy: 'user-1',
        createdAt: '2026-03-01T10:00:00+08:00',
        updatedAt: '2026-03-01T10:00:00+08:00',
      },
    ]))

    const position = mockStore.getPositions().find(item => item.id === 'pos-legacy')

    expect(position).toBeTruthy()
    expect(position?.flowConfig.templateId).toBe('tpl-1')
    expect(position?.flowConfig.stageConfigs).toEqual([
      {
        templateStageId: 'tpl-1-stage-2',
        defaultScreenerIds: ['user-2', 'user-3'],
      },
      {
        templateStageId: 'tpl-1-stage-4',
        defaultInterviewerIds: ['user-4'],
      },
    ])
  })
})

