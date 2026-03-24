import type { Position } from '../../typings/position'

export const positions: Position[] = [
  {
    id: 'pos-1',
    name: 'JAVA工程师',
    department: '技术部',
    businessLine: '技术线',
    headcount: 3,
    processTemplateId: 'tpl-1',
    processTemplateName: '系统预置模板',
    ownerIds: ['user-2'],
    collaboratorIds: [],
    status: 'open',
    createdBy: 'user-1',
    createdAt: '2026-03-01T09:00:00.000Z',
    updatedAt: '2026-03-18T09:00:00.000Z',
  },
  {
    id: 'pos-2',
    name: '售后经理',
    department: '售后部',
    businessLine: '售后线',
    headcount: 2,
    processTemplateId: 'tpl-1',
    processTemplateName: '系统预置模板',
    ownerIds: ['user-2'],
    collaboratorIds: [],
    status: 'open',
    createdBy: 'user-1',
    createdAt: '2026-03-02T09:00:00.000Z',
    updatedAt: '2026-03-18T09:00:00.000Z',
  },
]
