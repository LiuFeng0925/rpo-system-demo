import type {
  Application,
  ArchiveReason,
  ExamRecord,
  InterviewRecord,
  IntentResult,
  OfferRecord,
  OnboardingRecord,
  OutreachStatus,
  ProbationRecord,
  ScreeningRecord,
  ScreeningResult,
  StageRecord,
} from '../typings/application'
import type { ProcessTemplate, StageInTemplate } from '../typings/template'
import type { Position } from '../typings/position'
import type { Stage } from '../typings/stage'
import type { Task, TaskResult, TaskStatus } from '../typings/task'
import type { User } from '../typings/user'
import { findTemplateStageById, getTemplateStageOccurrenceLabel, sortTemplateStages } from './templateStage'

export const TODO_TASK_STATUSES: TaskStatus[] = ['pending', 'in_progress']
export const ASSESSMENT_DISPLAY_FIELDS = [
  'assessmentType',
  'assessmentInitiatedAt',
  'assessmentDeadline',
  'assessmentCompletedAt',
  'assessmentScore',
  'assessmentReport',
] as const

const LEGACY_EXAM_DISPLAY_FIELDS = ['examTime', 'examScore', 'examStatus'] as const

const CHINA_TIME_ZONE = 'Asia/Shanghai'
const CHINA_OFFSET_SUFFIX = '+08:00'

const chinaPartFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CHINA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  hourCycle: 'h23',
})

const ISO_TEXT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/

interface ChinaDateParts {
  year: string
  month: string
  day: string
  hour: string
  minute: string
  second: string
}

const getChinaDatePartsFromDate = (value: Date): ChinaDateParts => {
  const parts = chinaPartFormatter.formatToParts(value)
  const lookup = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '00'

  return {
    year: lookup('year'),
    month: lookup('month'),
    day: lookup('day'),
    hour: lookup('hour'),
    minute: lookup('minute'),
    second: lookup('second'),
  }
}

const normalizeChinaIso = (parts: ChinaDateParts): string => (
  `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${CHINA_OFFSET_SUFFIX}`
)

const readIsoTextParts = (value?: string | null): ChinaDateParts | null => {
  if (!value) return null
  const matched = value.match(ISO_TEXT_PATTERN)
  if (matched) {
    const [, year, month, day, hour = '00', minute = '00', second = '00'] = matched
    return { year, month, day, hour, minute, second }
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return getChinaDatePartsFromDate(parsed)
}

const parseChinaInput = (value: string, fallbackHour = '00', fallbackMinute = '00'): ChinaDateParts | null => {
  const [datePart, timePart] = value.trim().split('T')
  if (!datePart) return null

  const [year, month, day] = datePart.split('-')
  if (!year || !month || !day) return null

  const [hour = fallbackHour, minute = fallbackMinute] = timePart?.split(':') ?? []
  return {
    year,
    month,
    day,
    hour,
    minute,
    second: '00',
  }
}

const toChinaDate = (parts: ChinaDateParts): Date => new Date(Date.UTC(
  Number(parts.year),
  Number(parts.month) - 1,
  Number(parts.day),
  Number(parts.hour) - 8,
  Number(parts.minute),
  Number(parts.second),
))

export const nowIso = (): string => normalizeChinaIso(getChinaDatePartsFromDate(new Date()))

export const formatDate = (value?: string | null): string => {
  const parts = readIsoTextParts(value)
  return parts ? `${parts.year}-${parts.month}-${parts.day}` : '-'
}

export const formatTime = (value?: string | null): string => {
  const parts = readIsoTextParts(value)
  return parts ? `${parts.hour}:${parts.minute}` : '-'
}

export const formatDateTime = (value?: string | null): string => {
  const parts = readIsoTextParts(value)
  return parts ? `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}` : '-'
}

export const formatDateTimeRange = (start?: string | null, end?: string | null): string => {
  if (!start) return '-'
  const startText = formatDateTime(start)
  if (!end) return startText

  const startParts = readIsoTextParts(start)
  const endParts = readIsoTextParts(end)
  if (!startParts || !endParts) return startText

  const isSameDay = startParts.year === endParts.year && startParts.month === endParts.month && startParts.day === endParts.day
  return isSameDay
    ? `${startText} - ${endParts.hour}:${endParts.minute}`
    : `${startText} - ${formatDateTime(end)}`
}

export const toChinaDateTimeIso = (value: string): string => {
  const parts = parseChinaInput(value)
  return parts ? normalizeChinaIso(parts) : ''
}

export const toChinaDateIso = (value: string, hour = 9, minute = 0): string => {
  const parts = parseChinaInput(value, String(hour).padStart(2, '0'), String(minute).padStart(2, '0'))
  return parts ? normalizeChinaIso(parts) : ''
}

export const toDateTimeLocalValue = (value?: string | null): string => {
  const parts = readIsoTextParts(value)
  return parts ? `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` : ''
}

export const addMinutesToIso = (value: string, minutes: number): string => {
  const parts = readIsoTextParts(value)
  if (!parts) return value
  const next = new Date(toChinaDate(parts).getTime() + minutes * 60 * 1000)
  return normalizeChinaIso(getChinaDatePartsFromDate(next))
}

export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T

export const isTodoTask = (task: Task): boolean => TODO_TASK_STATUSES.includes(task.status)

export const maskPhone = (phone?: string): string => {
  if (!phone) return '-'
  if (phone.length < 7) return phone
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`
}

export const maskEmail = (email?: string): string => {
  if (!email) return '-'
  const [name, domain] = email.split('@')
  if (!domain) return email
  const visible = name.slice(0, 2)
  return `${visible}${'*'.repeat(Math.max(name.length - 2, 1))}@${domain}`
}

export const getCurrentStageRecord = (application: Application): StageRecord | undefined =>
  (application.stageRecords ?? []).find(record => record.endTime === null)

export const getLatestScreeningRecord = (application: Application): ScreeningRecord | undefined =>
  [...(application.screeningRecords ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)

export const getLatestExamRecord = (application: Application): ExamRecord | undefined =>
  [...(application.examRecords ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)

export const getLatestInterviewRecord = (application: Application): InterviewRecord | undefined =>
  [...(application.interviewRecords ?? [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1)

export const getLatestOfferRecord = (application: Application): OfferRecord | undefined =>
  [...(application.offerRecords ?? [])].sort((a, b) => a.markedAt.localeCompare(b.markedAt)).at(-1)

export const getLatestOnboardingRecord = (application: Application): OnboardingRecord | undefined =>
  [...(application.onboardingRecords ?? [])].sort((a, b) => a.markedAt.localeCompare(b.markedAt)).at(-1)

export const getLatestProbationRecord = (application: Application): ProbationRecord | undefined =>
  [...(application.probationRecords ?? [])].sort((a, b) => a.markedAt.localeCompare(b.markedAt)).at(-1)

const getOfferDisplayTime = (record?: OfferRecord): string | null => {
  if (!record || record.status === 'pending') return null
  return record.sentAt ?? record.markedAt
}

const getOnboardingDisplayTime = (record?: OnboardingRecord): string | null => {
  if (!record || record.status !== 'completed') return null
  return record.onboardedAt ?? record.markedAt
}

const getProbationDisplayTime = (record?: ProbationRecord): string | null => {
  if (!record || record.status !== 'completed') return null
  return record.completedAt ?? record.markedAt
}

export const assessmentTypeLabel = (type?: ExamRecord['examType'] | null): string => {
  if (type === 'written') return '笔试'
  if (type === 'ai') return 'AI面试'
  return '-'
}

export const assessmentStatusLabel = (status?: ExamRecord['status'] | null): string => {
  if (status === 'completed') return '已完成'
  if (status === 'pending') return '待处理'
  return '-'
}

export const outreachStatusLabel = (status?: OutreachStatus): string => {
  if (status === 'connected') return '已建联'
  if (status === 'pending') return '待建联'
  if (status === 'request_sent') return '好友请求已发送'
  if (status === 'failed') return '建联失败'
  return '-'
}

export const intentResultLabel = (result?: IntentResult): string => {
  if (result === 'accepted') return '接受'
  if (result === 'rejected') return '拒绝'
  if (result === 'unknown') return '未获取'
  return '-'
}

export const buildAssessmentReportUrl = (
  record: Pick<ExamRecord, 'id' | 'applicationId' | 'examType'>,
): string => {
  const typeSegment = record.examType === 'ai' ? 'ai-interview' : 'written-test'
  return `https://reports.example.com/${typeSegment}/${record.applicationId}/${record.id}`
}

export const normalizeAssessmentDisplayFields = (fields: string[]): string[] => {
  const source = Array.from(new Set(fields.filter(Boolean)))
  const next: string[] = []
  let insertedAssessmentFields = false

  source.forEach(field => {
    if (LEGACY_EXAM_DISPLAY_FIELDS.includes(field as typeof LEGACY_EXAM_DISPLAY_FIELDS[number])) {
      if (!insertedAssessmentFields) {
        next.push(...ASSESSMENT_DISPLAY_FIELDS)
        insertedAssessmentFields = true
      }
      return
    }

    next.push(field)
  })

  if (!insertedAssessmentFields && source.some(field => ASSESSMENT_DISPLAY_FIELDS.includes(field as typeof ASSESSMENT_DISPLAY_FIELDS[number]))) {
    ASSESSMENT_DISPLAY_FIELDS.forEach(field => {
      if (!next.includes(field)) {
        next.push(field)
      }
    })
  }

  return Array.from(new Set(next))
}

export const getVisibleTemplateStages = (
  template: ProcessTemplate | undefined,
  application?: Application,
): StageInTemplate[] => {
  if (!template) return []
  if (!application) return sortTemplateStages(template.stages)

  const walkedTemplateStageIds: string[] = []
  application.stageRecords
    .slice()
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    .forEach(record => {
      if (!walkedTemplateStageIds.includes(record.templateStageId)) {
        walkedTemplateStageIds.push(record.templateStageId)
      }
    })

  const historicalStages = walkedTemplateStageIds
    .map(templateStageId => findTemplateStageById(template, templateStageId))
    .filter(Boolean) as StageInTemplate[]

  const futureStages = sortTemplateStages(template.stages)
    .filter(stage => !walkedTemplateStageIds.includes(stage.templateStageId))

  return [...historicalStages, ...futureStages]
}

export const getApplicationFieldValue = (application: Application, field: string): string => {
  switch (field) {
    case 'candidateName':
      return application.candidateName
    case 'phone':
      return application.phone
    case 'applyTime':
      return formatDate(application.createdAt)
    case 'education':
      return application.education || '-'
    case 'gender':
      return application.gender
    case 'age':
      return String(application.age)
    case 'school':
      return application.school || '-'
    case 'major':
      return application.major || '-'
    case 'tags':
      return [...application.attributes, ...application.risks].join('、')
    case 'outreachStatus':
      return outreachStatusLabel(application.outreachStatus)
    case 'outreachInitiatedAt':
      return formatDateTime(application.outreachInitiatedAt)
    case 'intentResult':
      return intentResultLabel(application.intentResult)
    case 'department':
      return application.department
    case 'position':
      return application.jobName
    case 'screener': {
      const record = getLatestScreeningRecord(application)
      if (!record) return '-'
      if (record.participants.length > 0) return record.participants.map(item => item.assigneeName).join('、')
      const feedback = record.feedbacks.find(item => item.submittedAt)
      return feedback?.assigneeName ?? '-'
    }
    case 'screeningTime': {
      const record = getLatestScreeningRecord(application)
      if (!record) return '-'
      if (record.resultAt) return formatDateTime(record.resultAt)
      const feedback = record.feedbacks.find(item => item.submittedAt)
      return formatDateTime(feedback?.submittedAt)
    }
    case 'screeningResult': {
      const record = getLatestScreeningRecord(application)
      if (!record) return '-'
      if (record.finalResult) return screeningResultLabel(record.finalResult)
      const feedback = record.feedbacks.find(item => item.submittedAt)
      return screeningResultLabel(feedback?.result ?? null)
    }
    case 'assessmentType': {
      const record = getLatestExamRecord(application)
      return assessmentTypeLabel(record?.examType)
    }
    case 'assessmentInitiatedAt': {
      const record = getLatestExamRecord(application)
      return formatDateTime(record?.createdAt)
    }
    case 'assessmentDeadline': {
      const record = getLatestExamRecord(application)
      return formatDateTime(record?.deadline)
    }
    case 'assessmentCompletedAt': {
      const record = getLatestExamRecord(application)
      return formatDateTime(record?.completedAt)
    }
    case 'assessmentScore': {
      const record = getLatestExamRecord(application)
      return record?.score === null || record?.score === undefined ? '-' : String(record.score)
    }
    case 'assessmentReport': {
      const record = getLatestExamRecord(application)
      return record?.reportUrl ? '查看报告' : '-'
    }
    case 'examTime': {
      return getApplicationFieldValue(application, 'assessmentDeadline')
    }
    case 'examScore': {
      return getApplicationFieldValue(application, 'assessmentScore')
    }
    case 'examStatus': {
      const record = getLatestExamRecord(application)
      return assessmentStatusLabel(record?.status ?? null)
    }
    case 'interviewRound': {
      const record = getLatestInterviewRecord(application)
      return record?.roundName ?? '-'
    }
    case 'interviewer': {
      const record = getLatestInterviewRecord(application)
      return record?.interviewers.map(item => item.interviewerName).join('、') ?? '-'
    }
    case 'interviewTime': {
      const record = getLatestInterviewRecord(application)
      return formatDateTime(record?.scheduledStart)
    }
    case 'interviewResult': {
      const record = getLatestInterviewRecord(application)
      if (!record) return '-'
      if (record.finalResult) return interviewFinalResultLabel(record.finalResult)
      const completed = record.evaluations.filter(item => item.conclusion)
      return completed.map(item => `${item.interviewerName}:${item.conclusion}`).join('；') || '-'
    }
    case 'offerSentTime':
      return formatDate(getOfferDisplayTime(getLatestOfferRecord(application)))
    case 'offerSentStatus': {
      const record = getLatestOfferRecord(application)
      return offerSendStatusLabel(record?.sendStatus ?? null)
    }
    case 'offerAcceptStatus': {
      const record = getLatestOfferRecord(application)
      return offerResponseResultLabel(record?.responseResult ?? null)
    }
    case 'offerSender':
      return getLatestOfferRecord(application)?.operatorName ?? '-'
    case 'onboardingTime':
      return formatDate(getOnboardingDisplayTime(getLatestOnboardingRecord(application)))
    case 'onboardingStatus':
      return onboardingStatusLabel(application.onboardingStatus)
    case 'probationEndTime':
      return formatDate(getProbationDisplayTime(getLatestProbationRecord(application)))
    case 'probationStatus':
      return probationStatusLabel(application.probationStatus)
    default:
      return '-'
  }
}

export const screeningResultLabel = (result: ScreeningResult | null): string => {
  if (result === 'pass') return '通过'
  if (result === 'fail') return '不通过'
  if (result === 'pending') return '待定'
  return '-'
}

export const interviewFinalResultLabel = (result?: InterviewRecord['finalResult']): string => {
  if (result === 'pass') return '通过'
  if (result === 'fail') return '不通过'
  if (result === 'pending') return '待定'
  if (result === 'no_show') return '未到面'
  return '-'
}

export const deriveScreeningRecordAfterTaskSubmit = (
  record: ScreeningRecord,
  payload: {
    taskId: string
    result: ScreeningResult
    comment: string
    submittedAt: string
  },
): ScreeningRecord => {
  const feedbacks = record.feedbacks.map(item => (
    item.taskId === payload.taskId
      ? {
          ...item,
          result: payload.result,
          comment: payload.comment,
          submittedAt: payload.submittedAt,
        }
      : item
  ))

  const completedFeedbacks = feedbacks.filter(item => item.submittedAt)
  const nextStatus = completedFeedbacks.length === 0
    ? 'pending'
    : completedFeedbacks.length === feedbacks.length
      ? 'completed'
      : 'partial'

  if (record.resultSource === 'manual') {
    return {
      ...record,
      feedbacks,
      status: nextStatus,
      updatedAt: payload.submittedAt,
    }
  }

  return {
    ...record,
    feedbacks,
    status: nextStatus,
    finalResult: payload.result,
    resultSource: 'task_auto',
    resultAt: payload.submittedAt,
    updatedAt: payload.submittedAt,
  }
}

export const deriveInterviewRecordAfterEvaluationSubmit = (
  record: InterviewRecord,
  payload: {
    taskId: string
    conclusion: string
    summary: string
    dimensions: Record<string, string>
    submittedAt: string
  },
): InterviewRecord => {
  const evaluations = record.evaluations.map(item => (
    item.taskId === payload.taskId
      ? {
          ...item,
          conclusion: payload.conclusion,
          summary: payload.summary,
          dimensionScores: payload.dimensions,
          submittedAt: payload.submittedAt,
        }
      : item
  ))

  const allCompleted = evaluations.length > 0 && evaluations.every(item => Boolean(item.submittedAt))
  const allSatisfied = allCompleted && evaluations.every(item => item.conclusion === '满意')

  if (record.resultSource === 'manual') {
    return {
      ...record,
      evaluations,
      status: allCompleted ? 'completed' : record.status,
      updatedAt: payload.submittedAt,
    }
  }

  return {
    ...record,
    evaluations,
    status: allCompleted ? 'completed' : record.status,
    finalResult: allSatisfied ? 'pass' : record.finalResult ?? null,
    resultSource: allSatisfied ? 'task_auto' : record.resultSource ?? null,
    resultAt: allSatisfied ? payload.submittedAt : record.resultAt ?? null,
    updatedAt: payload.submittedAt,
  }
}

export const offerSendStatusLabel = (status?: OfferRecord['sendStatus'] | null): string => {
  if (status === 'pending') return '待发送'
  if (status === 'sent') return '已发送'
  if (status === 'cancelled') return '已取消'
  return '-'
}

export const offerResponseResultLabel = (result?: OfferRecord['responseResult'] | null): string => {
  if (result === 'pending') return '未答复'
  if (result === 'accepted') return '接受'
  if (result === 'rejected') return '拒绝'
  return '-'
}

export const offerStatusLabel = (status: OfferRecord['status'] | null): string => {
  if (status === 'pending') return '待发 Offer'
  if (status === 'sent') return '已发'
  if (status === 'accepted') return '已接受'
  if (status === 'rejected') return '已拒绝'
  if (status === 'cancelled') return '已作废'
  return '-'
}

export const onboardingStatusLabel = (status: Application['onboardingStatus']): string => {
  if (status === 'pending') return '待入职'
  if (status === 'completed') return '已入职'
  if (status === 'no_show') return '未报到'
  return '-'
}

export const probationStatusLabel = (status: Application['probationStatus']): string => {
  if (status === 'pending') return '待转正/过保'
  if (status === 'completed') return '已转正'
  if (status === 'left') return '已离职'
  return '-'
}

export const mapConclusionToTaskResult = (value: string): TaskResult => {
  if (value === '通过' || value === '满意') return 'pass'
  if (value === '不通过' || value === '不满意') return 'fail'
  if (value === '待定') return 'pending'
  return null
}

export const canViewApplication = (user: User | null, application: Application, position?: Position): boolean => {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'recruitment_lead') return true
  if (user.role === 'interviewer') return false
  if (user.role === 'hr') {
    const managed = user.managedPositionIds ?? []
    if (managed.includes(application.jobId)) return true
    if (position && (position.ownerIds.includes(user.id) || position.collaboratorIds.includes(user.id))) return true
  }
  return false
}

export const canViewTask = (user: User | null, task: Task): boolean => {
  if (!user) return false
  if (user.role === 'admin' || user.role === 'hr' || user.role === 'recruitment_lead') return true
  return task.assigneeId === user.id
}

export const syncCandidateAcrossApplications = (
  applications: Application[],
  candidateId: string,
  updater: (application: Application) => Application,
): Application[] => applications.map(application => (
  application.candidateId === candidateId ? updater(application) : application
))

export const findUser = (users: User[], userId: string): User | undefined =>
  users.find(user => user.id === userId)

export const findPosition = (positions: Position[], positionId: string): Position | undefined =>
  positions.find(position => position.id === positionId)

export const findStage = (stages: Stage[], stageId: string): Stage | undefined =>
  stages.find(stage => stage.id === stageId)

export const findTemplate = (templates: ProcessTemplate[], templateId: string): ProcessTemplate | undefined =>
  templates.find(template => template.id === templateId)

export const getTemplateStageFromTemplate = (
  templates: ProcessTemplate[],
  templateId: string,
  templateStageId: string,
): StageInTemplate | undefined => findTemplateStageById(findTemplate(templates, templateId), templateStageId)

export const getStageFromTemplate = (
  templates: ProcessTemplate[],
  templateId: string,
  stageId: string,
): StageInTemplate | undefined => findTemplate(templates, templateId)?.stages.find(stage => stage.stageId === stageId)

export const getTemplateStageDisplayName = (
  template: ProcessTemplate | undefined,
  templateStageId: string,
): string => getTemplateStageOccurrenceLabel(template?.stages ?? [], templateStageId)

export const getPositionDefaultAssigneeIds = (
  position: Position | undefined | null,
  templateStageId: string | null | undefined,
): string[] => {
  if (!position || !templateStageId) return []
  const stageConfig = position.flowConfig?.stageConfigs.find(item => item.templateStageId === templateStageId)
  if (stageConfig) {
    return stageConfig.defaultScreenerIds ?? stageConfig.defaultInterviewerIds ?? []
  }
  return position.defaultStageAssignees?.find(item => item.templateStageId === templateStageId)?.assigneeIds ?? []
}

export const getValidPositionDefaultAssigneeIds = (
  position: Position | undefined | null,
  templateStageId: string | null | undefined,
  users: User[],
): string[] => {
  const validUserIds = new Set(
    users
      .filter(user => user.status === 'active')
      .map(user => user.id),
  )

  return getPositionDefaultAssigneeIds(position, templateStageId)
    .filter(userId => validUserIds.has(userId))
}

export const isActiveOffer = (
  offer: Pick<OfferRecord, 'sendStatus' | 'responseResult'>,
): boolean => offer.sendStatus === 'pending' || (offer.sendStatus === 'sent' && offer.responseResult === 'pending')

export const isActiveOfferStatus = (status: OfferRecord['status']): boolean => status === 'pending' || status === 'sent'

export const shouldUnlockCandidate = (
  applications: Application[],
  winnerApplicationId: string,
  reason: ArchiveReason | 'offer_rejected',
): Application[] => applications.map(application => {
  if (application.lockedByApplicationId !== winnerApplicationId) return application
  return {
    ...application,
    lockStatus: 'unlocked',
    lockedByApplicationId: null,
    lockedByJobId: null,
    lockedByJobName: null,
    updatedAt: nowIso(),
    interactions: [
      ...application.interactions,
      {
        id: `${application.id}-unlock-${Date.now()}`,
        type: 'internal_note',
        channel: '内部备注',
        content: reason === 'offer_rejected' ? '原锁定申请 Offer 被拒，候选人已解锁。' : '原锁定申请已归档，候选人已解锁。',
        createdAt: nowIso(),
        createdBy: '系统',
      },
    ],
  }
})
