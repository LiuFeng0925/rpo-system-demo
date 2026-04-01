import type { EvaluationForm } from './evaluationForm'

export type TaskType = 'screening' | 'interview'
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled'
export type TaskResult = 'pass' | 'fail' | 'pending' | 'satisfied' | 'unsatisfied' | null

export interface TaskTransferRecord {
  transferredAt: string
  transferredById: string
  transferredByName: string
  reason: string
  fromAssigneeId: string
  fromAssigneeName: string
  toAssigneeId: string
  toAssigneeName: string
}

export interface Task {
  id: string
  applicationId: string
  stageRecordId: string
  templateStageId: string
  type: TaskType
  title: string
  description: string | null
  candidateId: string
  candidateName: string
  positionId: string
  positionName: string
  department: string
  stageId: string
  stageName: string
  assigneeId: string
  assigneeName: string
  assigneeDepartment: string
  status: TaskStatus
  result: TaskResult
  cancelReason?: string | null
  dueDate?: string | null
  completedAt?: string | null
  createdById: string
  createdByName: string
  createdAt: string
  updatedAt: string
  screeningRecordId?: string
  interviewRecordId?: string
  evaluationFormId?: string
  evaluationFormSnapshot?: EvaluationForm
  interviewRoundId?: string
  interviewRoundName?: string
  interviewMethod?: 'Video' | 'Phone' | 'Onsite'
  interviewTime?: string
  interviewEndTime?: string
  meetingLink?: string | null
  meetingLocation?: string | null
  draftData?: {
    conclusion: string
    summary: string
    dimensions: Record<string, string>
  } | null
  transfers?: TaskTransferRecord[]
}
