/**
 * Mock 持久化存储 - 基于 localStorage
 * 所有 mock 数据通过此模块读写，实现跨页面数据互通
 */
import { stages as defaultStages } from './data/stages'
import { processTemplates as defaultTemplates } from './data/processTemplates'
import { interviewRounds as defaultRounds } from './data/interviewRounds'
import { evaluationForms as defaultForms } from './data/evaluationForms'
import { applications as defaultApplications } from './data/applications'
import { tasks as defaultTasks } from './data/tasks'
import { users as defaultUsers } from './data/users'
import { positions as defaultPositions } from './data/positions'
import { ASSESSMENT_DISPLAY_FIELDS, buildAssessmentReportUrl, getCurrentStageRecord, normalizeAssessmentDisplayFields } from './domain'
import { backfillTemplateStageIdsByStageSequence, normalizeTemplateStages } from './templateStage'
import type { Stage } from '../typings/stage'
import type { ProcessTemplate } from '../typings/template'
import type { InterviewRound } from '../typings/interviewRound'
import type { EvaluationForm } from '../typings/evaluationForm'
import type { Application, OfferRecord } from '../typings/application'
import type { Task } from '../typings/task'
import type { User } from '../typings/user'
import type { Position } from '../typings/position'

const KEYS = {
  stages: 'mock_stages',
  templates: 'mock_templates',
  rounds: 'mock_rounds',
  forms: 'mock_forms',
  applications: 'mock_applications',
  tasks: 'mock_tasks',
  users: 'mock_users',
  positions: 'mock_positions',
  currentUser: 'mock_current_user',
}

const EXAM_STAGE_DEFAULT_NAMES = new Set(['笔试', '笔试/测评'])
const EXAM_STAGE_DEFAULT_DESCRIPTION = '候选人参与笔试或 AI 面试的考评阶段'
const CURRENT_FIXED_DISPLAY_FIELDS = ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age']
const LEGACY_FIXED_DISPLAY_FIELDS = ['candidateName', 'gender', 'age', 'school', 'education', 'major']
const TYPE_SPECIFIC_DISPLAY_FIELDS: Record<Exclude<Stage['type'], 'Custom'>, string[]> = {
  Lead: [],
  IntentCommunication: ['outreachStatus', 'outreachInitiatedAt', 'intentResult'],
  Screening: ['screener', 'screeningTime', 'screeningResult'],
  Exam: [...ASSESSMENT_DISPLAY_FIELDS],
  Interview: ['interviewRound', 'interviewer', 'interviewTime', 'interviewResult'],
  Offer: ['offerSentTime', 'offerSentStatus', 'offerAcceptStatus', 'offerSender'],
  Onboarding: ['onboardingTime', 'onboardingStatus'],
  Probation: ['probationEndTime', 'probationStatus'],
}

const normalizeAssessmentCopy = (value?: string | null): string | null | undefined => {
  if (!value) return value

  return value
    .replace(/已发起\s*AI\s*面试\/测评/g, '已发起考评：AI面试')
    .replace(/AI\s*面试\/测评/g, 'AI面试')
    .replace(/发起笔试\/测评/g, '发起考评')
    .replace(/已发起笔试/g, '已发起考评')
    .replace(/笔试\/测评/g, '考评')
}

const dedupeFields = (fields: string[]): string[] => Array.from(new Set(fields.filter(Boolean)))

const hasSameMembers = (left: string[], right: string[]): boolean => (
  left.length === right.length && left.every(item => right.includes(item))
)

const normalizeStageDisplayFields = (
  stageType: Stage['type'],
  fields: string[],
  isSystem: boolean,
): string[] => {
  const normalized = stageType === 'Exam'
    ? normalizeAssessmentDisplayFields(fields)
    : dedupeFields(fields)

  if (!isSystem || stageType === 'Custom') return normalized

  const typeSpecificFields = TYPE_SPECIFIC_DISPLAY_FIELDS[stageType]
  const legacyDefaultFields = [...LEGACY_FIXED_DISPLAY_FIELDS, ...typeSpecificFields]
  if (!hasSameMembers(normalized, dedupeFields(legacyDefaultFields))) {
    return normalized
  }

  return dedupeFields([...CURRENT_FIXED_DISPLAY_FIELDS, ...typeSpecificFields])
}

const normalizeStage = (stage: Stage): Stage => {
  const nextDisplayFields = normalizeStageDisplayFields(stage.type, stage.displayFields, stage.isSystem)

  if (stage.type !== 'Exam') {
    return {
      ...stage,
      displayFields: nextDisplayFields,
    }
  }

  const nextName = EXAM_STAGE_DEFAULT_NAMES.has(stage.name) ? '考评' : stage.name
  const nextDescription = !stage.description || stage.description === '笔试或 AI 测评阶段'
    ? EXAM_STAGE_DEFAULT_DESCRIPTION
    : normalizeAssessmentCopy(stage.description) ?? stage.description

  return {
    ...stage,
    name: nextName,
    description: nextDescription,
    displayFields: nextDisplayFields,
  }
}

const normalizeTemplate = (template: ProcessTemplate): ProcessTemplate => ({
  ...template,
  description: template.description ?? '',
  enabled: template.enabled ?? true,
  isSystem: template.isSystem ?? false,
  createdBy: template.createdBy ?? '系统',
  linkedJobCount: template.linkedJobCount ?? 0,
  stages: normalizeTemplateStages(template.stages.map(stage => ({
    ...stage,
    stageName: stage.stageType === 'Exam' && EXAM_STAGE_DEFAULT_NAMES.has(stage.stageName) ? '考评' : stage.stageName,
    displayFields: normalizeStageDisplayFields(stage.stageType, stage.displayFields, template.isSystem ?? false),
  }))),
})

const normalizePosition = (position: Position): Position => ({
  ...position,
  businessLine: position.businessLine ?? `${position.department}业务线`,
  defaultStageAssignees: Array.isArray(position.defaultStageAssignees)
    ? position.defaultStageAssignees
      .filter(item => item && (item.stageType === 'Screening' || item.stageType === 'Interview'))
      .map(item => ({
        ...item,
        assigneeIds: Array.isArray(item.assigneeIds) ? Array.from(new Set(item.assigneeIds.filter(Boolean))) : [],
      }))
    : [],
  ownerIds: Array.isArray(position.ownerIds) ? position.ownerIds : [],
  collaboratorIds: Array.isArray(position.collaboratorIds) ? position.collaboratorIds : [],
  status: position.status ?? 'open',
})

const normalizeUser = (user: User): User => ({
  ...user,
  loginName: user.loginName || user.id,
  password: user.password || '123456',
  status: user.status ?? 'active',
  managedPositionIds: Array.isArray(user.managedPositionIds) ? user.managedPositionIds : [],
  createdAt: user.createdAt ?? '2026-04-02T09:00:00+08:00',
  updatedAt: user.updatedAt ?? user.createdAt ?? '2026-04-02T09:00:00+08:00',
})

const normalizeLegacyOfferRecord = (record: OfferRecord): OfferRecord => {
  if (record.sendStatus && record.responseResult) {
    return {
      ...record,
      responseAt: record.responseResult === 'accepted' || record.responseResult === 'rejected'
        ? (record.responseAt ?? record.markedAt)
        : null,
    }
  }

  if (record.status === 'accepted') {
    return {
      ...record,
      sendStatus: 'sent',
      responseResult: 'accepted',
      responseAt: record.responseAt ?? record.markedAt,
    }
  }

  if (record.status === 'rejected') {
    return {
      ...record,
      sendStatus: 'sent',
      responseResult: 'rejected',
      responseAt: record.responseAt ?? record.markedAt,
    }
  }

  if (record.status === 'sent') {
    return {
      ...record,
      sendStatus: 'sent',
      responseResult: 'pending',
      responseAt: null,
    }
  }

  if (record.status === 'cancelled') {
    return {
      ...record,
      sendStatus: 'cancelled',
      responseResult: 'pending',
      responseAt: null,
    }
  }

  return {
    ...record,
    sendStatus: 'pending',
    responseResult: 'pending',
    responseAt: null,
  }
}

const normalizeApplication = (application: Application, templates: ProcessTemplate[]): Application => {
  const stageRecords = Array.isArray(application.stageRecords) ? application.stageRecords : []
  const examRecords = Array.isArray(application.examRecords) ? application.examRecords : []
  const screeningRecords = Array.isArray(application.screeningRecords) ? application.screeningRecords : []
  const interviewRecords = Array.isArray(application.interviewRecords) ? application.interviewRecords : []
  const offerRecords = Array.isArray(application.offerRecords) ? application.offerRecords : []
  const onboardingRecords = Array.isArray(application.onboardingRecords) ? application.onboardingRecords : []
  const probationRecords = Array.isArray(application.probationRecords) ? application.probationRecords : []
  const interactions = Array.isArray(application.interactions) ? application.interactions : []
  const template = templates.find(item => item.id === application.processTemplateId)
  const backfilledStageRecordIds = backfillTemplateStageIdsByStageSequence(template, stageRecords)
  const normalizedStageRecords = stageRecords.map((record, index) => {
    const templateStageId = record.templateStageId || backfilledStageRecordIds[index]

    if (record.stageType !== 'Exam' || !EXAM_STAGE_DEFAULT_NAMES.has(record.stageName)) {
      return {
        ...record,
        templateStageId,
      }
    }

    return {
      ...record,
      templateStageId,
      stageName: '考评',
    }
  })
  const stageRecordMap = new Map(normalizedStageRecords.map(record => [record.id, record]))
  const currentStageRecord = getCurrentStageRecord({
    ...application,
    stageRecords: normalizedStageRecords,
  })
  const currentTemplateStageId = application.currentTemplateStageId
    || currentStageRecord?.templateStageId
    || backfillTemplateStageIdsByStageSequence(template, [{
      id: application.id,
      stageId: application.currentStageId,
      templateStageId: application.currentTemplateStageId,
    }])[0]
  const shouldHydrateIntentDefaults = currentStageRecord?.stageType === 'IntentCommunication'
    && (!application.outreachStatus || !application.outreachInitiatedAt || !application.intentResult)

  return {
    ...application,
    currentTemplateStageId,
    outreachStatus: application.outreachStatus ?? (shouldHydrateIntentDefaults ? 'connected' : null),
    outreachInitiatedAt: application.outreachInitiatedAt ?? (shouldHydrateIntentDefaults ? currentStageRecord?.startTime ?? application.updatedAt : null),
    intentResult: application.intentResult ?? (shouldHydrateIntentDefaults ? 'accepted' : null),
    outreachRemark: application.outreachRemark ?? null,
    stageRecords: normalizedStageRecords,
    examRecords: examRecords.map(record => ({
      ...record,
      templateStageId: record.templateStageId || stageRecordMap.get(record.stageRecordId)?.templateStageId || currentTemplateStageId,
      completedAt: record.completedAt ?? (record.status === 'completed' ? record.updatedAt : null),
      reportUrl: record.reportUrl ?? buildAssessmentReportUrl(record),
      remark: normalizeAssessmentCopy(record.remark) ?? record.remark,
    })),
    screeningRecords: screeningRecords.map(record => ({
      ...record,
      templateStageId: record.templateStageId || stageRecordMap.get(record.stageRecordId)?.templateStageId || currentTemplateStageId,
    })),
    interviewRecords: interviewRecords.map(record => ({
      ...record,
      templateStageId: record.templateStageId || stageRecordMap.get(record.stageRecordId)?.templateStageId || currentTemplateStageId,
    })),
    offerRecords: offerRecords.map(record => normalizeLegacyOfferRecord(record)),
    onboardingRecords,
    probationRecords,
    interactions: interactions.map(interaction => ({
      ...interaction,
      content: normalizeAssessmentCopy(interaction.content) ?? interaction.content,
    })),
  }
}

function load<T>(key: string, defaults: T[]): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : defaults
  } catch {
    return defaults
  }
}

function save<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data))
}

const mergeStagesWithDefaults = (stages: Stage[]): Stage[] => {
  const normalizedStages = stages.map(stage => normalizeStage(stage))
  const stageMap = new Map(normalizedStages.map(stage => [stage.id, stage]))

  const mergedStages = defaultStages.map(defaultStage => {
    const normalizedDefaultStage = normalizeStage(defaultStage)
    return stageMap.get(normalizedDefaultStage.id) ?? normalizedDefaultStage
  })

  normalizedStages.forEach(stage => {
    if (!stageMap.has(stage.id)) return
    if (defaultStages.some(defaultStage => defaultStage.id === stage.id)) return
    mergedStages.push(stage)
  })

  return mergedStages
}

const mergeTemplatesWithDefaults = (templates: ProcessTemplate[]): ProcessTemplate[] => {
  const normalizedTemplates = templates.map(template => normalizeTemplate(template))
  const templateMap = new Map(normalizedTemplates.map(template => [template.id, template]))

  const mergedTemplates = defaultTemplates.map(defaultTemplate => {
    const normalizedDefaultTemplate = normalizeTemplate(defaultTemplate)
    const existingTemplate = templateMap.get(normalizedDefaultTemplate.id)

    if (!existingTemplate) return normalizedDefaultTemplate

    if (normalizedDefaultTemplate.isSystem && existingTemplate.isSystem) {
      return {
        ...existingTemplate,
        description: normalizedDefaultTemplate.description,
        stages: normalizedDefaultTemplate.stages,
        linkedJobCount: existingTemplate.linkedJobCount,
        enabled: existingTemplate.enabled,
        isSystem: true,
        createdBy: normalizedDefaultTemplate.createdBy,
        createdAt: normalizedDefaultTemplate.createdAt,
        updatedAt: normalizedDefaultTemplate.updatedAt,
      }
    }

    return existingTemplate
  })

  normalizedTemplates.forEach(template => {
    if (defaultTemplates.some(defaultTemplate => defaultTemplate.id === template.id)) return
    mergedTemplates.push(template)
  })

  return mergedTemplates
}

const mergePositionsWithDefaults = (positions: Position[]): Position[] => {
  const normalizedPositions = positions.map(position => normalizePosition(position))
  const positionMap = new Map(normalizedPositions.map(position => [position.id, position]))

  const mergedPositions = defaultPositions.map(defaultPosition => {
    const normalizedDefaultPosition = normalizePosition(defaultPosition)
    return positionMap.get(normalizedDefaultPosition.id) ?? normalizedDefaultPosition
  })

  normalizedPositions.forEach(position => {
    if (defaultPositions.some(defaultPosition => defaultPosition.id === position.id)) return
    mergedPositions.push(position)
  })

  return mergedPositions
}

const normalizeTask = (task: Task, applications: Application[]): Task => {
  const application = applications.find(item => item.id === task.applicationId)
  const stageRecord = application?.stageRecords.find(record => record.id === task.stageRecordId)

  return {
    ...task,
    templateStageId: task.templateStageId || stageRecord?.templateStageId || application?.currentTemplateStageId || `legacy-template-stage-task-${task.id}`,
  }
}

const mergeUsersWithDefaults = (users: User[]): User[] => {
  const normalizedUsers = users.map(user => normalizeUser(user))
  const userMap = new Map(normalizedUsers.map(user => [user.id, user]))

  const mergedUsers = defaultUsers.map(defaultUser => {
    const normalizedDefaultUser = normalizeUser(defaultUser)
    return userMap.get(normalizedDefaultUser.id) ?? normalizedDefaultUser
  })

  normalizedUsers.forEach(user => {
    if (defaultUsers.some(defaultUser => defaultUser.id === user.id)) return
    mergedUsers.push(user)
  })

  return mergedUsers
}

export { normalizeLegacyOfferRecord }

export const mockStore = {
  // Stages
  getStages: (): Stage[] => {
    const stages = mergeStagesWithDefaults(load(KEYS.stages, defaultStages) as Stage[])
    save(KEYS.stages, stages)
    return stages
  },
  saveStages: (data: Stage[]) => save(KEYS.stages, data),

  // Process Templates
  getTemplates: (): ProcessTemplate[] => {
    const templates = mergeTemplatesWithDefaults(load(KEYS.templates, defaultTemplates) as ProcessTemplate[])
    save(KEYS.templates, templates)
    return templates
  },
  saveTemplates: (data: ProcessTemplate[]) => save(KEYS.templates, data),

  // Interview Rounds
  getRounds: (): InterviewRound[] => load(KEYS.rounds, defaultRounds),
  saveRounds: (data: InterviewRound[]) => save(KEYS.rounds, data),

  // Evaluation Forms
  getForms: (): EvaluationForm[] => load(KEYS.forms, defaultForms),
  saveForms: (data: EvaluationForm[]) => save(KEYS.forms, data),

  // Applications
  getApplications: (): Application[] => {
    const templates = mockStore.getTemplates()
    const applications = load(KEYS.applications, defaultApplications).map(application => normalizeApplication(application as Application, templates))
    save(KEYS.applications, applications)
    return applications
  },
  saveApplications: (data: Application[]) => save(KEYS.applications, data),

  // Tasks
  getTasks: (): Task[] => {
    const applications = mockStore.getApplications()
    const tasks = load(KEYS.tasks, defaultTasks).map(task => normalizeTask(task as Task, applications))
    save(KEYS.tasks, tasks)
    return tasks
  },
  saveTasks: (data: Task[]) => save(KEYS.tasks, data),

  // Users
  getUsers: (): User[] => {
    const users = mergeUsersWithDefaults(load(KEYS.users, defaultUsers) as User[])
    save(KEYS.users, users)
    return users
  },
  saveUsers: (data: User[]) => save(KEYS.users, data),

  // Current User
  getCurrentUser: (): User | null => {
    try {
      const raw = localStorage.getItem(KEYS.currentUser)
      if (!raw) return null
      return normalizeUser(JSON.parse(raw) as User)
    } catch {
      return null
    }
  },
  setCurrentUser: (user: User | null): void => {
    if (user) {
      localStorage.setItem(KEYS.currentUser, JSON.stringify(user))
    } else {
      localStorage.removeItem(KEYS.currentUser)
    }
  },

  // Positions
  getPositions: (): Position[] => {
    const positions = mergePositionsWithDefaults(load(KEYS.positions, defaultPositions) as Position[])
    save(KEYS.positions, positions)
    return positions
  },
  savePositions: (data: Position[]) => save(KEYS.positions, data),

  // 重置所有数据到默认值
  reset: () => {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k))
  },
}
