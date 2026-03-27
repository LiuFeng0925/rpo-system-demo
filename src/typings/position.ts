import type { StageType } from './stage'

export interface PositionStageDefaultAssignee {
  templateStageId: string
  stageId: string
  stageName: string
  stageType: Extract<StageType, 'Screening' | 'Interview'>
  assigneeIds: string[]
}

export interface Position {
  id: string
  name: string
  department: string
  businessLine: string
  headcount: number
  processTemplateId: string
  processTemplateName: string
  defaultStageAssignees: PositionStageDefaultAssignee[]
  ownerIds: string[]
  collaboratorIds: string[]
  status: 'open' | 'paused' | 'closed'
  createdBy: string
  createdAt: string
  updatedAt: string
}
