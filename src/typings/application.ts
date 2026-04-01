import type { EvaluationForm } from './evaluationForm'
import type { InterviewMethod } from './interviewRound'
import type { StageType } from './stage'

export type ApplicationStatus = 'active' | 'archived'
export type ArchiveReason = '淘汰' | '候选人拒绝 Offer' | '候选人放弃入职' | '其他'
export type ScreeningResult = 'pass' | 'fail' | 'pending'
// Legacy OfferStatus（旧口径，历史代码仍在使用）
export type OfferStatus = 'pending' | 'sent' | 'accepted' | 'rejected' | 'cancelled'

// 新口径：Offer 发送/答复拆分字段（见数据流转规则 & 申请操作库 SPEC）
export type OfferSendStatus = 'pending' | 'sent' | 'cancelled'
export type OfferResponseResult = 'pending' | 'accepted' | 'rejected'
export type OnboardingStatus = 'pending' | 'completed' | 'no_show' | null
export type ProbationStatus = 'pending' | 'completed' | 'left' | null
export type OutreachStatus = 'pending' | 'request_sent' | 'connected' | 'failed' | null
export type IntentResult = 'accepted' | 'rejected' | 'unknown' | null
export type LockStatus = 'unlocked' | 'locked'
export type InteractionType = 'communication' | 'internal_note'

export interface AttachmentResume {
  fileName: string
  fileType: 'pdf' | 'word' | 'image'
  fileSizeInMb: number
  updatedAt: string
  previewText: string
  downloadUrl?: string
}

export interface EducationExperience {
  id: string
  school: string
  degree: string
  major: string
  startDate: string
  endDate: string
}

export interface WorkExperience {
  id: string
  company: string
  title: string
  startDate: string
  endDate: string
  description: string
}

export interface ProjectExperience {
  id: string
  name: string
  role: string
  startDate: string
  endDate: string
  description: string
}

export interface CandidateProfile {
  candidateId: string
  candidateName: string
  gender: '男' | '女'
  age: number
  school?: string
  education: string
  major?: string
  phone: string
  email?: string
  workYears: number
  jobIntentStatus: string
  sourceChannel: string
  attributes: string[]
  risks: string[]
  isFullTime: boolean
  skills: string[]
  resume: AttachmentResume
  educations: EducationExperience[]
  workExperiences: WorkExperience[]
  projectExperiences: ProjectExperience[]
}

export interface InteractionRecord {
  id: string
  type: InteractionType
  channel: string
  content: string
  createdAt: string
  createdBy: string
}

export interface StageRecord {
  id: string
  applicationId: string
  templateStageId: string
  stageId: string
  stageName: string
  stageType: StageType
  startTime: string
  endTime: string | null
  remark?: string | null
  createdAt: string
  updatedAt: string
}

export interface ExamRecord {
  id: string
  applicationId: string
  stageRecordId: string
  templateStageId: string
  examType: 'written' | 'ai'
  deadline: string
  status: 'pending' | 'completed'
  score?: number | null
  completedAt?: string | null
  reportUrl?: string | null
  createdById: string
  createdByName: string
  remark?: string
  createdAt: string
  updatedAt: string
}

export type ScreeningRecordStatus = 'pending' | 'partial' | 'completed' | 'cancelled'
export type InterviewRecordStatus = 'scheduled' | 'completed' | 'cancelled'
export type InterviewFinalResult = 'pass' | 'fail' | 'pending' | 'no_show' | null
export type RecordResultSource = 'task_auto' | 'manual' | null

export interface ScreeningParticipant {
  assigneeId: string
  assigneeName: string
  department: string
}

export interface ScreeningFeedback {
  taskId: string
  assigneeId: string
  assigneeName: string
  result: ScreeningResult | null
  comment: string
  submittedAt?: string | null
}

export interface ScreeningRecord {
  id: string
  applicationId: string
  stageRecordId: string
  templateStageId: string
  stageId: string
  stageName: string
  mode?: 'task' | 'hr_direct'
  status?: ScreeningRecordStatus
  finalResult?: ScreeningResult | null
  resultSource?: RecordResultSource
  resultAt?: string | null
  note: string
  participants: ScreeningParticipant[]
  feedbacks: ScreeningFeedback[]
  createdById: string
  createdByName: string
  createdAt: string
  updatedAt: string
}

export interface InterviewParticipant {
  interviewerId: string
  interviewerName: string
}

export interface InterviewEvaluation {
  taskId: string
  interviewerId: string
  interviewerName: string
  conclusion: string | null
  summary: string
  dimensionScores: Record<string, string>
  submittedAt?: string | null
}

export interface InterviewRecord {
  id: string
  applicationId: string
  stageRecordId: string
  templateStageId: string
  stageId: string
  stageName: string
  roundId: string
  roundName: string
  interviewers: InterviewParticipant[]
  interviewMethod: InterviewMethod
  scheduledStart: string
  scheduledEnd: string
  duration: number
  evaluationFormId: string
  evaluationFormSnapshot: EvaluationForm
  meetingLink?: string | null
  meetingLocation?: string | null
  note?: string
  status: InterviewRecordStatus
  finalResult?: InterviewFinalResult
  resultSource?: RecordResultSource
  resultAt?: string | null
  evaluations: InterviewEvaluation[]
  createdById: string
  createdByName: string
  createdAt: string
  updatedAt: string
}

export interface OfferRecord {
  id: string
  applicationId: string
  status: OfferStatus
  sendStatus?: OfferSendStatus
  sentAt?: string | null
  responseResult?: OfferResponseResult
  responseAt?: string | null
  markedAt: string
  note: string
  operatorId: string
  operatorName: string
}

export interface OnboardingRecord {
  id: string
  applicationId: string
  status: Exclude<OnboardingStatus, null>
  markedAt: string
  onboardedAt?: string | null
  note: string
  operatorId: string
  operatorName: string
}

export interface ProbationRecord {
  id: string
  applicationId: string
  status: Exclude<ProbationStatus, null>
  markedAt: string
  completedAt?: string | null
  note: string
  operatorId: string
  operatorName: string
}

export interface Application {
  id: string
  candidateId: string
  candidateName: string
  gender: '男' | '女'
  age: number
  school?: string
  education: string
  major?: string
  phone: string
  email?: string
  attributes: string[]
  risks: string[]
  workYears: number
  sourceChannel: string
  isFullTime: boolean
  candidateProfile: CandidateProfile
  currentStageId: string
  currentTemplateStageId: string
  processTemplateId: string
  jobId: string
  jobName: string
  department: string
  status: ApplicationStatus
  archiveReason?: ArchiveReason
  outreachStatus: OutreachStatus
  outreachInitiatedAt?: string | null
  intentResult: IntentResult
  outreachRemark?: string | null
  onboardingStatus: OnboardingStatus
  probationStatus: ProbationStatus
  lockStatus: LockStatus
  lockedByApplicationId?: string | null
  lockedByJobId?: string | null
  lockedByJobName?: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
  stageRecords: StageRecord[]
  examRecords: ExamRecord[]
  screeningRecords: ScreeningRecord[]
  interviewRecords: InterviewRecord[]
  offerRecords: OfferRecord[]
  onboardingRecords: OnboardingRecord[]
  probationRecords: ProbationRecord[]
  interactions: InteractionRecord[]
}

export interface Job {
  id: string
  name: string
  department: string
  businessLine: string
  count: number
}
