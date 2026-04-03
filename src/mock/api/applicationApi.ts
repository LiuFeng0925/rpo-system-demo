import {
  addMinutesToIso,
  buildAssessmentReportUrl,
  clone,
  findTemplate,
  getCurrentStageRecord,
  getTemplateStageFromTemplate,
  isActiveOfferStatus,
  nowIso,
  onboardingStatusLabel,
  probationStatusLabel,
  shouldUnlockCandidate,
} from '../domain'
import { TYPE_DEFAULTS } from '../../components/Settings/stageMeta'
import { mockStore } from '../store'
import type {
  Application,
  AttachmentResume,
  ArchiveReason,
  CandidateProfile,
  ExamRecord,
  InterviewRecord,
  OfferRecord,
  OnboardingRecord,
  ProbationRecord,
  ScreeningRecord,
  StageRecord,
} from '../../typings/application'
import type { Task } from '../../typings/task'
import type { Job } from '../../typings/application'
import type { InterviewMethod } from '../../typings/interviewRound'
import type { StageType } from '../../typings/stage'
import type { ProcessTemplate, StageInTemplate } from '../../typings/template'

const delay = (ms = 120) => new Promise(resolve => setTimeout(resolve, ms))

const getOrderedTemplateStages = (template: ProcessTemplate | undefined): StageInTemplate[] => (
  template?.stages.slice().sort((left, right) => left.order - right.order) ?? []
)

const getOperator = () => {
  const currentUser = mockStore.getCurrentUser()
  if (currentUser) return currentUser
  return mockStore.getUsers().find(user => user.id === 'user-2') ?? mockStore.getUsers()[0]
}

const getCurrentStageContext = (application: Application) => {
  const currentStageRecord = getCurrentStageRecord(application)
  if (!currentStageRecord) throw new Error('当前申请缺少有效环节记录')
  const { currentTemplateStage } = getCurrentTemplateStage(application)

  return {
    currentStageRecord,
    currentTemplateStage,
    currentStageType: currentTemplateStage.stageType,
    currentStageOperations: TYPE_DEFAULTS[currentTemplateStage.stageType]?.operations ?? [],
  }
}

const getCurrentTemplateStage = (application: Application, templates = mockStore.getTemplates()) => {
  const template = findTemplate(templates, application.processTemplateId)
  const currentTemplateStage = template?.stages.find(stage => stage.templateStageId === application.currentTemplateStageId)
  if (!currentTemplateStage) throw new Error('当前流程节点不存在')

  return { template, currentTemplateStage, orderedTemplateStages: getOrderedTemplateStages(template) }
}

const ensureCurrentStageOperation = (
  application: Application,
  operationId: string,
  errorMessage: string,
) => {
  const context = getCurrentStageContext(application)
  if (!context.currentStageOperations.includes(operationId)) {
    throw new Error(errorMessage)
  }
  return context
}

const ensureRecordOperationByStageType = (
  application: Application,
  expectedStageType: StageType,
  errorMessage: string,
) => {
  const context = getCurrentStageContext(application)
  if (context.currentStageType !== expectedStageType) {
    throw new Error(errorMessage)
  }
  return context
}

const ensureRecordOutreachAvailability = (application: Application) => {
  const context = getCurrentStageContext(application)
  if (context.currentStageType !== 'intent_communication') {
    throw new Error('当前环节不可记录建联')
  }
  if (!context.currentStageOperations.includes('initiate_outreach') && !context.currentStageOperations.includes('record_outreach')) {
    throw new Error('当前环节不可记录建联')
  }
  return context
}

const createStageRecord = (applicationId: string, templateStage: StageInTemplate): StageRecord => {
  const timestamp = nowIso()
  const stageId = templateStage.stageId ?? templateStage.templateStageId
  return {
    id: `stage-record-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    applicationId,
    templateStageId: templateStage.templateStageId,
    stageId,
    stageName: templateStage.stageName,
    stageType: templateStage.stageType,
    startTime: timestamp,
    endTime: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

const createCandidateProfile = (payload: {
  existingProfile?: CandidateProfile
  candidateName: string
  gender: '男' | '女'
  age: number
  education: string
  school?: string
  major?: string
  phone: string
  email?: string
  isFullTime: boolean
}): CandidateProfile => {
  const base = payload.existingProfile
  return {
    candidateId: base?.candidateId ?? `cand-${Date.now()}`,
    candidateName: payload.candidateName,
    gender: payload.gender,
    age: payload.age,
    education: payload.education,
    school: payload.school,
    major: payload.major,
    phone: payload.phone,
    email: payload.email,
    workYears: base?.workYears ?? 0,
    jobIntentStatus: base?.jobIntentStatus ?? '正在找工作',
    sourceChannel: base?.sourceChannel ?? '手动录入',
    attributes: base?.attributes ?? [],
    risks: base?.risks ?? [],
    isFullTime: payload.isFullTime,
    skills: base?.skills ?? [],
    resume: base?.resume ?? {
      fileName: `${payload.candidateName}-附件简历.pdf`,
      fileType: 'pdf',
      fileSizeInMb: 1,
      updatedAt: nowIso(),
      previewText: `${payload.candidateName} 简历预览`,
    },
    educations: base?.educations ?? [],
    workExperiences: base?.workExperiences ?? [],
    projectExperiences: base?.projectExperiences ?? [],
  }
}

const closeCurrentStageRecord = (application: Application): Application => {
  const timestamp = nowIso()
  const stageRecords = application.stageRecords.map(record => (
    record.endTime === null
      ? { ...record, endTime: timestamp, updatedAt: timestamp }
      : record
  ))
  return { ...application, stageRecords, updatedAt: timestamp }
}

const saveApplications = (applications: Application[]) => {
  mockStore.saveApplications(applications)
  return applications
}

const saveApplicationsAndTasks = (applications: Application[], tasks: Task[]) => {
  mockStore.saveApplications(applications)
  mockStore.saveTasks(tasks)
}

const visibleApplicationsForUser = (applications: Application[]): Application[] => {
  const currentUser = mockStore.getCurrentUser()
  if (!currentUser) return []
  if (currentUser.role === 'admin' || currentUser.role === 'recruitment_lead') return applications
  if (currentUser.role === 'interviewer') return []
  const managedPositionIds = new Set(currentUser.managedPositionIds ?? [])
  const positions = mockStore.getPositions()
  positions.forEach(position => {
    if (position.ownerIds.includes(currentUser.id) || position.collaboratorIds.includes(currentUser.id)) {
      managedPositionIds.add(position.id)
    }
  })
  return applications.filter(application => managedPositionIds.has(application.jobId))
}

const getActiveOfferConflict = (applications: Application[], candidateId: string, applicationId: string) =>
  applications.find(application => (
    application.candidateId === candidateId &&
    application.id !== applicationId &&
    application.offerRecords.length > 0 &&
    isActiveOfferStatus(application.offerRecords[application.offerRecords.length - 1].status)
  ))

const getLatestMarkedRecord = <T extends { markedAt: string }>(records: T[]): T | undefined =>
  records.slice().sort((left, right) => left.markedAt.localeCompare(right.markedAt)).at(-1)

const ensureOfferStageEntryAllowed = (applications: Application[], ids: string[], resolver: (application: Application) => StageType | undefined) => {
  const candidateIds = new Set<string>()

  ids.forEach(id => {
    const application = applications.find(item => item.id === id)
    if (!application) return

    if (resolver(application) !== 'offer') return

    if (candidateIds.has(application.candidateId)) {
      throw new Error('同一候选人不能同时进入多个 Offer 环节')
    }
    candidateIds.add(application.candidateId)

    const conflict = getActiveOfferConflict(applications, application.candidateId, application.id)
    if (conflict) {
      throw new Error(`该候选人已在 ${conflict.jobName} 保留有效 Offer`)
    }
  })
}

const appendInteraction = (application: Application, content: string): Application => ({
  ...application,
  interactions: [
    ...application.interactions,
    {
      id: `${application.id}-note-${Date.now()}`,
      type: 'internal_note',
      channel: '内部备注',
      content,
      createdAt: nowIso(),
      createdBy: getOperator().name,
    },
  ],
})

const syncIntentCommunicationDefaults = (application: Application, markedAt: string, content: string): Application => appendInteraction({
  ...application,
  outreachStatus: 'connected',
  outreachInitiatedAt: markedAt,
  intentResult: 'accepted',
  updatedAt: markedAt,
}, content)

const applyStageEntryDefaults = (application: Application, stageType: StageType, markedAt: string): Application => {
  const operator = getOperator()

  if (stageType === 'intent_communication') {
    return syncIntentCommunicationDefaults(application, markedAt, '进入意向沟通环节，系统已自动同步建联结果')
  }

  if (stageType === 'offer') {
    const latestRecord = getLatestMarkedRecord(application.offerRecords)
    const shouldCreateNew = !latestRecord || !isActiveOfferStatus(latestRecord.status)
    const record: OfferRecord = shouldCreateNew
      ? {
          id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          applicationId: application.id,
          status: 'pending',
          markedAt,
          sentAt: null,
          note: '进入 Offer 环节自动初始化',
          operatorId: operator.id,
          operatorName: operator.name,
        }
      : {
          ...latestRecord,
          status: 'pending',
          markedAt,
          sentAt: null,
          note: '进入 Offer 环节自动初始化',
          operatorId: operator.id,
          operatorName: operator.name,
        }

    const offerRecords = shouldCreateNew
      ? [...application.offerRecords, record]
      : application.offerRecords.map(item => (item.id === latestRecord.id ? record : item))

    return appendInteraction({
      ...application,
      offerRecords,
      updatedAt: markedAt,
    }, '进入 Offer 环节，系统已自动标记为待发 Offer')
  }

  if (stageType === 'onboarding') {
    const latestRecord = getLatestMarkedRecord(application.onboardingRecords)
    const record: OnboardingRecord = latestRecord
      ? {
          ...latestRecord,
          status: 'pending',
          markedAt,
          onboardedAt: null,
          note: '进入入职环节自动初始化',
          operatorId: operator.id,
          operatorName: operator.name,
        }
      : {
          id: `onboarding-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          applicationId: application.id,
          status: 'pending',
          markedAt,
          onboardedAt: null,
          note: '进入入职环节自动初始化',
          operatorId: operator.id,
          operatorName: operator.name,
        }

    const onboardingRecords = latestRecord
      ? application.onboardingRecords.map(item => (item.id === latestRecord.id ? record : item))
      : [...application.onboardingRecords, record]

    return appendInteraction({
      ...application,
      onboardingStatus: 'pending',
      onboardingRecords,
      updatedAt: markedAt,
    }, '进入入职环节，系统已自动标记为待入职')
  }

  if (stageType === 'probation') {
    const latestRecord = getLatestMarkedRecord(application.probationRecords)
    const record: ProbationRecord = latestRecord
      ? {
          ...latestRecord,
          status: 'pending',
          markedAt,
          completedAt: null,
          note: '进入转正/过保环节自动初始化',
          operatorId: operator.id,
          operatorName: operator.name,
        }
      : {
          id: `probation-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          applicationId: application.id,
          status: 'pending',
          markedAt,
          completedAt: null,
          note: '进入转正/过保环节自动初始化',
          operatorId: operator.id,
          operatorName: operator.name,
        }

    const probationRecords = latestRecord
      ? application.probationRecords.map(item => (item.id === latestRecord.id ? record : item))
      : [...application.probationRecords, record]

    return appendInteraction({
      ...application,
      probationStatus: 'pending',
      probationRecords,
      updatedAt: markedAt,
    }, '进入转正/过保环节，系统已自动标记为待转正/过保')
  }

  return application
}

export const applicationApi = {
  list: async (filters?: { jobId?: string; stageId?: string; status?: string }): Promise<Application[]> => {
    await delay()
    let applications = visibleApplicationsForUser(clone(mockStore.getApplications()))
    if (filters?.jobId) applications = applications.filter(application => application.jobId === filters.jobId)
    if (filters?.stageId) {
      if (filters.stageId === 'archived') {
        applications = applications.filter(application => application.status === 'archived')
      } else {
        applications = applications.filter(application => (
          application.currentTemplateStageId === filters.stageId || application.currentStageId === filters.stageId
        ))
      }
    }
    if (filters?.status) applications = applications.filter(application => application.status === filters.status)
    return applications.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  },

  getById: async (id: string): Promise<Application> => {
    await delay()
    const application = mockStore.getApplications().find(item => item.id === id)
    if (!application) throw new Error('申请不存在')
    return clone(application)
  },

  create: async (payload: {
    jobId: string
    candidateName: string
    gender: '男' | '女'
    age: number
    phone: string
    email?: string
    education: string
    school?: string
    major?: string
    isFullTime: boolean
  }): Promise<Application> => {
    await delay()
    const positions = mockStore.getPositions()
    const position = positions.find(item => item.id === payload.jobId)
    if (!position) throw new Error('岗位不存在')
    if (position.status === 'closed') throw new Error('岗位已关闭，不能创建新申请')

    const applications = mockStore.getApplications()
    const duplicate = applications.find(application => application.jobId === payload.jobId && application.phone === payload.phone)
    if (duplicate) throw new Error('该候选人已在此岗位中')

    const template = findTemplate(mockStore.getTemplates(), position.processTemplateId)
    const firstStage = getOrderedTemplateStages(template)[0]
    if (!template || !firstStage) throw new Error('岗位未绑定有效流程模板')

    const existingProfile = applications.find(application => application.phone === payload.phone)?.candidateProfile
    const profile = createCandidateProfile({ ...payload, existingProfile })
    const stageRecord = createStageRecord(`app-${Date.now()}`, firstStage)
    const timestamp = nowIso()
    const application: Application = {
      id: stageRecord.applicationId,
      candidateId: profile.candidateId,
      candidateName: profile.candidateName,
      gender: profile.gender,
      age: profile.age,
      school: profile.school,
      education: profile.education,
      major: profile.major,
      phone: profile.phone,
      email: profile.email,
      attributes: profile.attributes,
      risks: profile.risks,
      workYears: profile.workYears,
      sourceChannel: profile.sourceChannel,
      isFullTime: profile.isFullTime,
      candidateProfile: profile,
      currentStageId: firstStage.stageId ?? firstStage.templateStageId,
      currentTemplateStageId: firstStage.templateStageId,
      processTemplateId: template.id,
      jobId: position.id,
      jobName: position.name,
      department: position.department,
      status: 'active',
      outreachStatus: null,
      outreachInitiatedAt: null,
      intentResult: null,
      onboardingStatus: null,
      probationStatus: null,
      lockStatus: 'unlocked',
      createdBy: getOperator().name,
      createdAt: timestamp,
      updatedAt: timestamp,
      stageRecords: [{ ...stageRecord, applicationId: stageRecord.applicationId }],
      examRecords: [],
      screeningRecords: [],
      interviewRecords: [],
      offerRecords: [],
      onboardingRecords: [],
      probationRecords: [],
      interactions: [
        {
          id: `${stageRecord.applicationId}-interaction-1`,
          type: 'internal_note',
          channel: '内部备注',
          content: '候选人申请已创建。',
          createdAt: timestamp,
          createdBy: getOperator().name,
        },
      ],
    }

    const initializedApplication = applyStageEntryDefaults(application, firstStage.stageType, timestamp)
    saveApplications([...applications, initializedApplication])
    return clone(initializedApplication)
  },

  updateCandidateProfile: async (
    id: string,
    updater: Partial<Pick<CandidateProfile, 'candidateName' | 'gender' | 'age' | 'phone' | 'email' | 'education' | 'school' | 'major' | 'isFullTime'>>,
  ): Promise<Application> => {
    await delay()
    const applications = mockStore.getApplications()
    const target = applications.find(application => application.id === id)
    if (!target) throw new Error('申请不存在')

    const candidateId = target.candidateId
    const timestamp = nowIso()
    const updatedApplications = applications.map(application => {
      if (application.candidateId !== candidateId) return application
      const candidateProfile = {
        ...application.candidateProfile,
        ...updater,
      }
      return {
        ...application,
        candidateName: candidateProfile.candidateName,
        gender: candidateProfile.gender,
        age: candidateProfile.age,
        phone: candidateProfile.phone,
        email: candidateProfile.email,
        education: candidateProfile.education,
        school: candidateProfile.school,
        major: candidateProfile.major,
        isFullTime: candidateProfile.isFullTime,
        candidateProfile,
        updatedAt: timestamp,
      }
    })
    saveApplications(updatedApplications)
    return clone(updatedApplications.find(application => application.id === id)!)
  },

  updateResume: async (
    id: string,
    updater: Pick<AttachmentResume, 'fileName' | 'fileType' | 'fileSizeInMb' | 'previewText'>,
  ): Promise<Application> => {
    await delay()
    const applications = mockStore.getApplications()
    const target = applications.find(application => application.id === id)
    if (!target) throw new Error('申请不存在')

    const timestamp = nowIso()
    const updatedApplications = applications.map(application => {
      if (application.candidateId !== target.candidateId) return application
      return {
        ...application,
        candidateProfile: {
          ...application.candidateProfile,
          resume: {
            ...application.candidateProfile.resume,
            ...updater,
            updatedAt: timestamp,
          },
        },
        updatedAt: timestamp,
      }
    })

    saveApplications(updatedApplications)
    return clone(updatedApplications.find(application => application.id === id)!)
  },

  moveToNextStage: async (ids: string[]): Promise<void> => {
    await delay()
    const templates = mockStore.getTemplates()
    const applications = mockStore.getApplications()

    ids.forEach(id => {
      const application = applications.find(item => item.id === id)
      if (!application) throw new Error('申请不存在')
      if (application.status === 'archived') throw new Error('已归档申请不能转移环节')
      if (application.lockStatus === 'locked') throw new Error('当前申请已被锁定，不能转移环节')
      const { orderedTemplateStages } = getCurrentTemplateStage(application, templates)
      const currentIndex = orderedTemplateStages.findIndex(stage => stage.templateStageId === application.currentTemplateStageId)
      if (currentIndex === -1 || !orderedTemplateStages[currentIndex + 1]) {
        throw new Error('当前环节已是最后一环，无法继续转移')
      }
    })

    ensureOfferStageEntryAllowed(applications, ids, application => {
      const { orderedTemplateStages } = getCurrentTemplateStage(application, templates)
      const currentIndex = orderedTemplateStages.findIndex(stage => stage.templateStageId === application.currentTemplateStageId)
      return orderedTemplateStages[currentIndex + 1]?.stageType
    })

    const nextApplications = applications.map(application => {
      if (!ids.includes(application.id) || application.status === 'archived' || application.lockStatus === 'locked') {
        return application
      }
      const { orderedTemplateStages } = getCurrentTemplateStage(application, templates)
      const currentIndex = orderedTemplateStages.findIndex(stage => stage.templateStageId === application.currentTemplateStageId)
      const nextStage = orderedTemplateStages[currentIndex + 1]
      if (!nextStage) return application
      const closed = closeCurrentStageRecord(application)
      const nextRecord = createStageRecord(application.id, nextStage)
      const movedApplication = appendInteraction({
        ...closed,
        currentStageId: nextStage.stageId ?? nextStage.templateStageId,
        currentTemplateStageId: nextStage.templateStageId,
        updatedAt: nextRecord.createdAt,
        stageRecords: [...closed.stageRecords, nextRecord],
      }, `申请已转移到 ${nextStage.stageName}`)
      return applyStageEntryDefaults(movedApplication, nextStage.stageType, nextRecord.createdAt)
    })
    saveApplications(nextApplications)
  },

  moveToStage: async (ids: string[], targetStageId: string): Promise<void> => {
    await delay()
    const currentApplications = mockStore.getApplications()
    const templates = mockStore.getTemplates()

    ids.forEach(id => {
      const application = currentApplications.find(item => item.id === id)
      if (!application) throw new Error('申请不存在')
      if (application.status === 'archived') throw new Error('已归档申请不能转移环节')
      if (application.lockStatus === 'locked') throw new Error('当前申请已被锁定，不能转移环节')
      if (application.currentTemplateStageId === targetStageId || application.currentStageId === targetStageId) {
        throw new Error('目标环节不能与当前环节相同')
      }
    })

    ensureOfferStageEntryAllowed(currentApplications, ids, application => (
      getTemplateStageFromTemplate(templates, application.processTemplateId, targetStageId)?.stageType
    ))

    const applications = currentApplications.map(application => {
      if (!ids.includes(application.id) || application.status === 'archived' || application.lockStatus === 'locked') {
        return application
      }
      const targetStage = getTemplateStageFromTemplate(templates, application.processTemplateId, targetStageId)
      if (!targetStage) throw new Error('目标环节不存在')
      const closed = closeCurrentStageRecord(application)
      const nextRecord = createStageRecord(application.id, targetStage)
      nextRecord.remark = 'HR 手动转移环节'
      const movedApplication = {
        ...appendInteraction(closed, `申请已转移到 ${targetStage.stageName}`),
        currentStageId: targetStage.stageId ?? targetStage.templateStageId,
        currentTemplateStageId: targetStage.templateStageId,
        updatedAt: nextRecord.createdAt,
        stageRecords: [...closed.stageRecords, nextRecord],
      }
      return applyStageEntryDefaults(movedApplication, targetStage.stageType, nextRecord.createdAt)
    })
    saveApplications(applications)
  },

  archiveApps: async (ids: string[], reason: ArchiveReason = '其他'): Promise<void> => {
    await delay()
    let applications = mockStore.getApplications()
    let tasks = mockStore.getTasks()

    applications = applications.map(application => {
      if (!ids.includes(application.id)) return application
      const closed = closeCurrentStageRecord(application)
      return appendInteraction({
        ...closed,
        status: 'archived',
        archiveReason: reason,
        updatedAt: nowIso(),
      }, `申请已归档，原因：${reason}`)
    })

    tasks = tasks.map(task => (
      ids.includes(task.applicationId) && (task.status === 'pending' || task.status === 'in_progress')
        ? {
            ...task,
            status: 'cancelled',
            cancelReason: '申请已归档',
            updatedAt: nowIso(),
          }
        : task
    ))

    ids.forEach(id => {
      if (applications.some(application => application.lockedByApplicationId === id)) {
        applications = shouldUnlockCandidate(applications, id, reason)
      }
    })

    saveApplicationsAndTasks(applications, tasks)
  },

  initiateScreening: async (ids: string[], assigneeIds: string[], note: string): Promise<void> => {
    await delay()
    const users = mockStore.getUsers()
    const applications = mockStore.getApplications()
    const tasks = mockStore.getTasks()
    const timestamp = nowIso()
    const operator = getOperator()
    const nextApplications = clone(applications)
    const nextTasks = clone(tasks)

    ids.forEach(applicationId => {
      const application = nextApplications.find(item => item.id === applicationId)
      if (!application) return
      if (application.status === 'archived') throw new Error('已归档申请不能发起筛选')
      const { currentStageRecord } = ensureCurrentStageOperation(application, 'initiate_screening', '当前环节不可发起筛选')

      const record: ScreeningRecord = {
        id: `screening-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        applicationId,
        stageRecordId: currentStageRecord.id,
        templateStageId: currentStageRecord.templateStageId,
        stageId: currentStageRecord.stageId,
        stageName: currentStageRecord.stageName,
        note,
        participants: [],
        feedbacks: [],
        createdById: operator.id,
        createdByName: operator.name,
        createdAt: timestamp,
        updatedAt: timestamp,
      }

      assigneeIds.forEach(assigneeId => {
        const assignee = users.find(user => user.id === assigneeId)
        if (!assignee) return
        if (assignee.status !== 'active') throw new Error(`${assignee.name}账号已停用，无法安排筛选`)
        const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        record.participants.push({
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          department: assignee.department,
        })
        record.feedbacks.push({
          taskId,
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          result: null,
          comment: '',
        })
        nextTasks.push({
          id: taskId,
          applicationId: application.id,
          stageRecordId: currentStageRecord.id,
          templateStageId: currentStageRecord.templateStageId,
          type: 'screening',
          title: `筛选任务 - ${application.candidateName}`,
          description: note || '请完成候选人筛选反馈',
          candidateId: application.candidateId,
          candidateName: application.candidateName,
          positionId: application.jobId,
          positionName: application.jobName,
          department: application.department,
          stageId: currentStageRecord.stageId,
          stageName: currentStageRecord.stageName,
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          assigneeDepartment: assignee.department,
          status: 'pending',
          result: null,
          dueDate: null,
          createdById: operator.id,
          createdByName: operator.name,
          createdAt: timestamp,
          updatedAt: timestamp,
          screeningRecordId: record.id,
        })
      })

      application.screeningRecords = [...application.screeningRecords, record]
      application.updatedAt = timestamp
    })

    saveApplicationsAndTasks(nextApplications, nextTasks)
  },

  initiateOutreach: async (ids: string[]): Promise<void> => {
    await delay()
    const currentApplications = mockStore.getApplications()
    ids.forEach(id => {
      const application = currentApplications.find(item => item.id === id)
      if (!application) return
      if (application.status === 'archived') throw new Error('已归档申请不能发起建联')
      ensureCurrentStageOperation(application, 'initiate_outreach', '当前环节不可发起建联')
    })

    const applications = currentApplications.map(application => {
      if (!ids.includes(application.id) || application.status === 'archived') return application
      return syncIntentCommunicationDefaults(application, nowIso(), '已同步建联结果')
    })
    saveApplications(applications)
  },

  recordOutreach: async (applicationId: string, payload: {
    outreachStatus: Exclude<Application['outreachStatus'], null>
    intentResult: Exclude<Application['intentResult'], null>
    outreachRemark: string
  }): Promise<void> => {
    await delay()
    const applications = mockStore.getApplications()
    const target = applications.find(application => application.id === applicationId)
    if (!target) throw new Error('申请不存在')
    if (target.status === 'archived') throw new Error('已归档申请不能记录建联')
    ensureRecordOutreachAvailability(target)
    if (payload.outreachStatus === 'failed' && !payload.outreachRemark.trim()) {
      throw new Error('建联失败时必须填写备注')
    }
    const timestamp = nowIso()

    const nextApplications = applications.map(application => {
      if (application.id !== applicationId) return application
      return appendInteraction({
        ...application,
        outreachStatus: payload.outreachStatus,
        outreachInitiatedAt: timestamp,
        intentResult: payload.intentResult,
        outreachRemark: payload.outreachRemark.trim() || null,
        updatedAt: timestamp,
      }, `建联记录已更新`)
    })
    saveApplications(nextApplications)
  },

  initiateExam: async (ids: string[], examType: 'written' | 'ai', deadline: string): Promise<void> => {
    await delay()
    const currentApplications = mockStore.getApplications()
    ids.forEach(id => {
      const application = currentApplications.find(item => item.id === id)
      if (!application) return
      if (application.status === 'archived') throw new Error('已归档申请不能发起考评')
      ensureCurrentStageOperation(application, 'initiate_exam', '当前环节不可发起考评')
    })

    const applications = currentApplications.map(application => {
      if (!ids.includes(application.id)) return application
      const { currentStageRecord } = ensureCurrentStageOperation(application, 'initiate_exam', '当前环节不可发起考评')
      const record: ExamRecord = {
        id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        applicationId: application.id,
        stageRecordId: currentStageRecord.id,
        templateStageId: currentStageRecord.templateStageId,
        examType,
        deadline,
        status: 'pending',
        completedAt: null,
        reportUrl: '',
        createdById: getOperator().id,
        createdByName: getOperator().name,
        remark: '已发起考评',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      }
      record.reportUrl = buildAssessmentReportUrl(record)
      return appendInteraction({
        ...application,
        examRecords: [...application.examRecords, record],
        updatedAt: record.updatedAt,
      }, record.remark ?? '已发起考评')
    })
    saveApplications(applications)
  },

  scheduleAiInterview: async (
    ids: string[],
    payload: { interviewType: string; deadline: string; questionBank: string },
  ): Promise<void> => {
    await delay()
    const applications = mockStore.getApplications().map(application => {
      if (!ids.includes(application.id) || application.status === 'archived') return application
      const currentStageRecord = getCurrentStageRecord(application)
      if (!currentStageRecord) throw new Error('当前申请缺少有效环节记录')
      const timestamp = nowIso()
      const record: ExamRecord = {
        id: `exam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        applicationId: application.id,
        stageRecordId: currentStageRecord.id,
        templateStageId: currentStageRecord.templateStageId,
        examType: 'ai',
        deadline: payload.deadline,
        status: 'pending',
        completedAt: null,
        reportUrl: '',
        createdById: getOperator().id,
        createdByName: getOperator().name,
        remark: `已发起考评：AI面试 / ${payload.interviewType} / ${payload.questionBank}`,
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      record.reportUrl = buildAssessmentReportUrl(record)
      return appendInteraction({
        ...application,
        examRecords: [...application.examRecords, record],
        updatedAt: timestamp,
      }, `已发起考评：AI面试 / ${payload.interviewType}`)
    })
    saveApplications(applications)
  },

  scheduleInterview: async (applicationId: string, payload: {
    roundId: string
    interviewerIds: string[]
    interviewMethod: InterviewMethod
    interviewTime: string
    duration: number
    evaluationFormId: string
    meetingLink?: string
    meetingLocation?: string
    note?: string
  }): Promise<void> => {
    await delay()
    const applications = mockStore.getApplications()
    const tasks = mockStore.getTasks()
    const rounds = mockStore.getRounds()
    const forms = mockStore.getForms()
    const users = mockStore.getUsers()
    const application = applications.find(item => item.id === applicationId)
    if (!application) throw new Error('申请不存在')
    const { currentStageRecord } = ensureCurrentStageOperation(application, 'schedule_interview', '当前环节不可安排面试')

    const round = rounds.find(item => item.id === payload.roundId)
    if (!round) throw new Error('面试轮次不存在')
    const form = forms.find(item => item.id === payload.evaluationFormId)
    if (!form) throw new Error('面试评价表不存在')

    const timestamp = nowIso()
    const scheduledEnd = addMinutesToIso(payload.interviewTime, payload.duration)
    const interviewRecord: InterviewRecord = {
      id: `interview-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      applicationId,
      stageRecordId: currentStageRecord.id,
      templateStageId: currentStageRecord.templateStageId,
      stageId: currentStageRecord.stageId,
      stageName: currentStageRecord.stageName,
      roundId: round.id,
      roundName: round.name,
      interviewers: [],
      interviewMethod: payload.interviewMethod,
      scheduledStart: payload.interviewTime,
      scheduledEnd,
      duration: payload.duration,
      evaluationFormId: form.id,
      evaluationFormSnapshot: clone(form),
      meetingLink: payload.meetingLink ?? null,
      meetingLocation: payload.meetingLocation ?? null,
      note: payload.note,
      status: 'scheduled',
      evaluations: [],
      createdById: getOperator().id,
      createdByName: getOperator().name,
      createdAt: timestamp,
      updatedAt: timestamp,
    }

    const nextTasks = clone(tasks)
    payload.interviewerIds.forEach(interviewerId => {
      const interviewer = users.find(user => user.id === interviewerId)
      if (!interviewer) return
      if (interviewer.status !== 'active') throw new Error(`${interviewer.name}账号已停用，无法安排面试`)
      const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      interviewRecord.interviewers.push({
        interviewerId: interviewer.id,
        interviewerName: interviewer.name,
      })
      interviewRecord.evaluations.push({
        taskId,
        interviewerId: interviewer.id,
        interviewerName: interviewer.name,
        conclusion: null,
        summary: '',
        dimensionScores: {},
      })
      nextTasks.push({
        id: taskId,
        applicationId: application.id,
        stageRecordId: currentStageRecord.id,
        templateStageId: currentStageRecord.templateStageId,
        type: 'interview',
        title: `面试评价 - ${application.candidateName}`,
        description: payload.note ?? `${round.name}面试评价任务`,
        candidateId: application.candidateId,
        candidateName: application.candidateName,
        positionId: application.jobId,
        positionName: application.jobName,
        department: application.department,
        stageId: currentStageRecord.stageId,
        stageName: currentStageRecord.stageName,
        assigneeId: interviewer.id,
        assigneeName: interviewer.name,
        assigneeDepartment: interviewer.department,
        status: 'pending',
        result: null,
        dueDate: scheduledEnd,
        createdById: getOperator().id,
        createdByName: getOperator().name,
        createdAt: timestamp,
        updatedAt: timestamp,
        interviewRecordId: interviewRecord.id,
        evaluationFormId: form.id,
        evaluationFormSnapshot: clone(form),
        interviewRoundId: round.id,
        interviewRoundName: round.name,
        interviewMethod: payload.interviewMethod,
        interviewTime: payload.interviewTime,
        interviewEndTime: scheduledEnd,
        meetingLink: payload.meetingLink ?? null,
        meetingLocation: payload.meetingLocation ?? null,
      })
    })

    const nextApplications = applications.map(item => (
      item.id === application.id
        ? appendInteraction({
            ...item,
            interviewRecords: [...item.interviewRecords, interviewRecord],
            updatedAt: timestamp,
          }, `已安排${round.name}，共 ${interviewRecord.interviewers.length} 位面试官。`)
        : item
    ))

    saveApplicationsAndTasks(nextApplications, nextTasks)
  },

  updateInterviewTask: async (taskId: string, payload: {
    roundId: string
    interviewerIds: string[]
    interviewMethod: InterviewMethod
    interviewTime: string
    duration: number
    evaluationFormId: string
    meetingLink?: string
    meetingLocation?: string
    note?: string
  }): Promise<void> => {
    await delay()
    const tasks = mockStore.getTasks()
    const targetTask = tasks.find(task => task.id === taskId)
    if (!targetTask || targetTask.type !== 'interview' || !targetTask.interviewRecordId) {
      throw new Error('面试任务不存在')
    }
    if (targetTask.status === 'completed' || targetTask.status === 'cancelled') {
      throw new Error('仅待处理任务可修改')
    }

    const relatedTasks = tasks.filter(task => task.interviewRecordId === targetTask.interviewRecordId)
    if (relatedTasks.some(task => task.status === 'completed')) {
      throw new Error('仅可在面试官未完成评价时修改面试')
    }

    const rounds = mockStore.getRounds()
    const forms = mockStore.getForms()
    const users = mockStore.getUsers()
    const applications = mockStore.getApplications()

    const round = rounds.find(item => item.id === payload.roundId)
    if (!round) throw new Error('面试轮次不存在')
    const form = forms.find(item => item.id === payload.evaluationFormId)
    if (!form) throw new Error('面试评价表不存在')

    const timestamp = nowIso()
    const scheduledEnd = addMinutesToIso(payload.interviewTime, payload.duration)

    const rebuiltTasks: Task[] = payload.interviewerIds.flatMap(interviewerId => {
      const interviewer = users.find(user => user.id === interviewerId)
      if (!interviewer) return []
      if (interviewer.status !== 'active') throw new Error(`${interviewer.name}账号已停用，无法安排面试`)
      return [{
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        applicationId: targetTask.applicationId,
        stageRecordId: targetTask.stageRecordId,
        templateStageId: targetTask.templateStageId,
        type: 'interview' as const,
        title: `面试评价 - ${targetTask.candidateName}`,
        description: payload.note ?? `${round.name}面试评价任务`,
        candidateId: targetTask.candidateId,
        candidateName: targetTask.candidateName,
        positionId: targetTask.positionId,
        positionName: targetTask.positionName,
        department: targetTask.department,
        stageId: targetTask.stageId,
        stageName: targetTask.stageName,
        assigneeId: interviewer.id,
        assigneeName: interviewer.name,
        assigneeDepartment: interviewer.department,
        status: 'pending' as const,
        result: null,
        dueDate: scheduledEnd,
        createdById: getOperator().id,
        createdByName: getOperator().name,
        createdAt: timestamp,
        updatedAt: timestamp,
        interviewRecordId: targetTask.interviewRecordId,
        evaluationFormId: form.id,
        evaluationFormSnapshot: clone(form),
        interviewRoundId: round.id,
        interviewRoundName: round.name,
        interviewMethod: payload.interviewMethod,
        interviewTime: payload.interviewTime,
        interviewEndTime: scheduledEnd,
        meetingLink: payload.meetingLink ?? null,
        meetingLocation: payload.meetingLocation ?? null,
      }]
    })

    const nextTasks = [
      ...tasks.filter(task => task.interviewRecordId !== targetTask.interviewRecordId),
      ...rebuiltTasks,
    ]

    const nextApplications = applications.map(application => {
      if (application.id !== targetTask.applicationId) return application
      return appendInteraction({
        ...application,
        interviewRecords: application.interviewRecords.map(record => (
          record.id !== targetTask.interviewRecordId
            ? record
            : {
                ...record,
                roundId: round.id,
                roundName: round.name,
                interviewers: rebuiltTasks.map(task => ({
                  interviewerId: task.assigneeId,
                  interviewerName: task.assigneeName,
                })),
                interviewMethod: payload.interviewMethod,
                scheduledStart: payload.interviewTime,
                scheduledEnd,
                duration: payload.duration,
                evaluationFormId: form.id,
                evaluationFormSnapshot: clone(form),
                meetingLink: payload.meetingLink ?? null,
                meetingLocation: payload.meetingLocation ?? null,
                note: payload.note,
                status: 'scheduled',
                evaluations: rebuiltTasks.map(task => ({
                  taskId: task.id,
                  interviewerId: task.assigneeId,
                  interviewerName: task.assigneeName,
                  conclusion: null,
                  summary: '',
                  dimensionScores: {},
                })),
                updatedAt: timestamp,
              }
        )),
        updatedAt: timestamp,
      }, `已修改${round.name}，共 ${rebuiltTasks.length} 位面试官。`)
    })

    saveApplicationsAndTasks(nextApplications, nextTasks)
  },

  markOfferStatus: async (applicationId: string, payload: {
    sendStatus: 'pending' | 'sent' | 'cancelled'
    sentAt: string | null
    responseResult: 'pending' | 'accepted' | 'rejected'
    responseAt: string | null
    note: string
  }): Promise<void> => {
    await delay()
    let applications = mockStore.getApplications()
    const target = applications.find(application => application.id === applicationId)
    if (!target) throw new Error('申请不存在')
    ensureCurrentStageOperation(target, 'mark_offer_status', '当前环节不可标记 Offer 状态')

    const isActive = payload.sendStatus === 'pending' || (payload.sendStatus === 'sent' && payload.responseResult === 'pending')
    const conflict = isActive ? getActiveOfferConflict(applications, target.candidateId, target.id) : undefined
    if (conflict) throw new Error(`该候选人已在 ${conflict.jobName} 保留有效 Offer`)

    applications = applications.map(application => {
      if (application.id !== applicationId) return application
      const latestRecord = getLatestMarkedRecord(application.offerRecords)
      const shouldCreateNew = !latestRecord || !isActiveOfferStatus(latestRecord.status)

      const status: OfferRecord['status'] = payload.responseResult === 'accepted'
        ? 'accepted'
        : payload.responseResult === 'rejected'
          ? 'rejected'
          : payload.sendStatus === 'sent'
            ? 'sent'
            : payload.sendStatus === 'cancelled'
              ? 'cancelled'
              : 'pending'

      const record: OfferRecord = shouldCreateNew
        ? {
            id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            applicationId,
            status,
            sendStatus: payload.sendStatus,
            sentAt: payload.sendStatus === 'sent' ? payload.sentAt : null,
            responseResult: payload.responseResult,
            responseAt: payload.responseResult === 'accepted' || payload.responseResult === 'rejected' ? payload.responseAt : null,
            markedAt: payload.sentAt ?? payload.responseAt ?? nowIso(),
            note: payload.note,
            operatorId: getOperator().id,
            operatorName: getOperator().name,
          }
        : {
            ...latestRecord,
            status,
            sendStatus: payload.sendStatus,
            sentAt: payload.sendStatus === 'sent' ? payload.sentAt : null,
            responseResult: payload.responseResult,
            responseAt: payload.responseResult === 'accepted' || payload.responseResult === 'rejected' ? payload.responseAt : null,
            markedAt: payload.sentAt ?? payload.responseAt ?? latestRecord.markedAt,
            note: payload.note,
            operatorId: getOperator().id,
            operatorName: getOperator().name,
          }

      const offerRecords = shouldCreateNew
        ? [...application.offerRecords, record]
        : application.offerRecords.map(item => (item.id === latestRecord.id ? record : item))

      return appendInteraction({
        ...application,
        offerRecords,
        updatedAt: record.markedAt,
      }, `Offer 已更新：${payload.sendStatus === 'pending' ? '待发送' : payload.sendStatus === 'sent' ? '已发送' : '已取消'} / ${payload.responseResult === 'pending' ? '未答复' : payload.responseResult === 'accepted' ? '接受' : '拒绝'}`)
    })

    if (payload.responseResult === 'rejected') {
      applications = shouldUnlockCandidate(applications, applicationId, 'offer_rejected')
    }

    saveApplications(applications)
  },

  markOnboardStatus: async (applicationId: string, payload: { status: Exclude<Application['onboardingStatus'], null>; markedAt: string; note: string }): Promise<void> => {
    await delay()
    const currentApplications = mockStore.getApplications()
    const target = currentApplications.find(application => application.id === applicationId)
    if (!target) throw new Error('申请不存在')
    ensureCurrentStageOperation(target, 'mark_onboard_status', '当前环节不可标记入职状态')

    const applications = currentApplications.map(application => {
      if (application.id !== applicationId) return application
      const latestRecord = getLatestMarkedRecord(application.onboardingRecords)
      const record: OnboardingRecord = latestRecord
        ? {
            ...latestRecord,
            status: payload.status,
            markedAt: payload.markedAt,
            onboardedAt: payload.status === 'completed' ? payload.markedAt : null,
            note: payload.note,
            operatorId: getOperator().id,
            operatorName: getOperator().name,
          }
        : {
            id: `onboarding-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            applicationId,
            status: payload.status,
            markedAt: payload.markedAt,
            onboardedAt: payload.status === 'completed' ? payload.markedAt : null,
            note: payload.note,
            operatorId: getOperator().id,
            operatorName: getOperator().name,
          }

      const onboardingRecords = latestRecord
        ? application.onboardingRecords.map(item => (item.id === latestRecord.id ? record : item))
        : [...application.onboardingRecords, record]

      return appendInteraction({
        ...application,
        onboardingStatus: payload.status,
        onboardingRecords,
        updatedAt: payload.markedAt,
      }, `入职状态已更新为：${onboardingStatusLabel(payload.status)}`)
    })
    saveApplications(applications)
  },

  markProbationStatus: async (applicationId: string, payload: { status: Exclude<Application['probationStatus'], null>; markedAt: string; note: string }): Promise<void> => {
    await delay()
    const currentApplications = mockStore.getApplications()
    const target = currentApplications.find(application => application.id === applicationId)
    if (!target) throw new Error('申请不存在')
    ensureCurrentStageOperation(target, 'mark_probation_status', '当前环节不可标记转正状态')

    const applications = currentApplications.map(application => {
      if (application.id !== applicationId) return application
      const latestRecord = getLatestMarkedRecord(application.probationRecords)
      const record: ProbationRecord = latestRecord
        ? {
            ...latestRecord,
            status: payload.status,
            markedAt: payload.markedAt,
            completedAt: payload.status === 'completed' ? payload.markedAt : null,
            note: payload.note,
            operatorId: getOperator().id,
            operatorName: getOperator().name,
          }
        : {
            id: `probation-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            applicationId,
            status: payload.status,
            markedAt: payload.markedAt,
            completedAt: payload.status === 'completed' ? payload.markedAt : null,
            note: payload.note,
            operatorId: getOperator().id,
            operatorName: getOperator().name,
          }

      const probationRecords = latestRecord
        ? application.probationRecords.map(item => (item.id === latestRecord.id ? record : item))
        : [...application.probationRecords, record]

      return appendInteraction({
        ...application,
        probationStatus: payload.status,
        probationRecords,
        updatedAt: payload.markedAt,
      }, `转正状态已更新为：${probationStatusLabel(payload.status)}`)
    })
    saveApplications(applications)
  },

  getJobs: async (): Promise<Job[]> => {
    await delay()
    const positions = mockStore.getPositions()
    const visible = visibleApplicationsForUser(mockStore.getApplications())
    const counts = new Map<string, number>()
    visible.filter(application => application.status === 'active').forEach(application => {
      counts.set(application.jobId, (counts.get(application.jobId) ?? 0) + 1)
    })

    return positions
      .filter(position => {
        const user = mockStore.getCurrentUser()
        if (!user) return false
        if (user.role === 'admin') return true
        if (user.role === 'interviewer') return false
        return (user.managedPositionIds ?? []).includes(position.id) || position.ownerIds.includes(user.id) || position.collaboratorIds.includes(user.id)
      })
      .map(position => ({
        id: position.id,
        name: position.name,
        department: position.department,
        businessLine: position.businessLine,
        count: counts.get(position.id) ?? 0,
      }))
  },

  createTask: async (taskData: Task): Promise<void> => {
    await delay()
    const tasks = mockStore.getTasks()
    tasks.push(taskData)
    mockStore.saveTasks(tasks)
  },

  recordScreening: async (
    applicationId: string,
    payload: {
      participants: { assigneeId: string; assigneeName: string; department: string }[]
      status: 'pending' | 'completed' | 'cancelled'
      finalResult: 'pass' | 'fail' | 'pending' | null
      resultAt: string | null
      note: string
    },
  ): Promise<void> => {
    await delay()
    const applications = mockStore.getApplications()
    const target = applications.find(application => application.id === applicationId)
    if (!target) throw new Error('申请不存在')
    ensureRecordOperationByStageType(target, 'screening', '当前环节不可记录筛选')
    const { currentStageRecord } = getCurrentStageContext(target)
    const operator = getOperator()
    const timestamp = nowIso()

    const existing = [...target.screeningRecords]
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
      .find(record => record.stageRecordId === currentStageRecord.id)

    const nextApplications = applications.map(application => {
      if (application.id !== applicationId) return application

      const nextRecord: ScreeningRecord = existing
        ? {
            ...existing,
            participants: payload.participants,
            status: payload.status,
            finalResult: payload.status === 'completed' ? payload.finalResult : null,
            resultSource: payload.status === 'completed' ? 'manual' : null,
            resultAt: payload.status === 'completed' ? payload.resultAt : null,
            note: payload.note,
            updatedAt: timestamp,
          }
        : {
            id: `screening-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            applicationId,
            stageRecordId: currentStageRecord.id,
            templateStageId: currentStageRecord.templateStageId,
            stageId: currentStageRecord.stageId,
            stageName: currentStageRecord.stageName,
            mode: 'hr_direct' as const,
            participants: payload.participants,
            feedbacks: [],
            status: payload.status,
            finalResult: payload.status === 'completed' ? payload.finalResult : null,
            resultSource: payload.status === 'completed' ? 'manual' as const : null,
            resultAt: payload.status === 'completed' ? payload.resultAt : null,
            note: payload.note,
            createdById: operator.id,
            createdByName: operator.name,
            createdAt: timestamp,
            updatedAt: timestamp,
          }

      const screeningRecords = existing
        ? application.screeningRecords.map(record => record.id === existing.id ? nextRecord : record)
        : [...application.screeningRecords, nextRecord]

      return appendInteraction(
        { ...application, screeningRecords, updatedAt: timestamp },
        `已${existing ? '更新' : '创建'}筛选记录，状态：${payload.status === 'completed' ? '已完成' : payload.status === 'cancelled' ? '已取消' : '待反馈'}。`,
      )
    })

    mockStore.saveApplications(nextApplications)
  },

  recordInterview: async (
    applicationId: string,
    payload: {
      roundId: string
      interviewerIds: string[]
      interviewMethod: InterviewMethod
      scheduledStart: string
      scheduledEnd: string
      duration: number
      evaluationFormId: string
      meetingLink?: string
      meetingLocation?: string
      status: 'scheduled' | 'completed' | 'cancelled'
      finalResult: 'pass' | 'fail' | 'pending' | 'no_show' | null
      resultAt: string | null
      note: string
    },
  ): Promise<void> => {
    await delay()
    const applications = mockStore.getApplications()
    const target = applications.find(application => application.id === applicationId)
    if (!target) throw new Error('申请不存在')
    ensureRecordOperationByStageType(target, 'interview', '当前环节不可记录面试')
    const { currentStageRecord } = getCurrentStageContext(target)
    const operator = getOperator()
    const timestamp = nowIso()
    const users = mockStore.getUsers()
    const rounds = mockStore.getRounds()
    const forms = mockStore.getForms()
    const round = rounds.find(item => item.id === payload.roundId)
    if (!round) throw new Error('面试轮次不存在')
    const form = forms.find(item => item.id === payload.evaluationFormId)
    if (!form) throw new Error('评价表不存在')

    const existing = [...target.interviewRecords]
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
      .find(record => record.stageRecordId === currentStageRecord.id)

    const interviewers = payload.interviewerIds
      .map(id => users.find(user => user.id === id))
      .filter(Boolean)
      .map(user => ({ interviewerId: user!.id, interviewerName: user!.name }))

    const nextApplications = applications.map(application => {
      if (application.id !== applicationId) return application

      const baseRecord: InterviewRecord = existing
        ? {
            ...existing,
            roundId: round.id,
            roundName: round.name,
            interviewers,
            interviewMethod: payload.interviewMethod,
            scheduledStart: payload.scheduledStart,
            scheduledEnd: payload.scheduledEnd,
            duration: payload.duration,
            evaluationFormId: form.id,
            evaluationFormSnapshot: form,
            meetingLink: payload.meetingLink ?? null,
            meetingLocation: payload.meetingLocation ?? null,
            note: payload.note,
            status: payload.status,
            finalResult: payload.status === 'completed' ? payload.finalResult : existing.finalResult ?? null,
            resultSource: payload.status === 'completed' ? 'manual' as const : existing.resultSource ?? null,
            resultAt: payload.status === 'completed' ? payload.resultAt : existing.resultAt ?? null,
            updatedAt: timestamp,
          }
        : {
            id: `interview-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            applicationId,
            stageRecordId: currentStageRecord.id,
            templateStageId: currentStageRecord.templateStageId,
            stageId: currentStageRecord.stageId,
            stageName: currentStageRecord.stageName,
            roundId: round.id,
            roundName: round.name,
            interviewers,
            interviewMethod: payload.interviewMethod,
            scheduledStart: payload.scheduledStart,
            scheduledEnd: payload.scheduledEnd,
            duration: payload.duration,
            evaluationFormId: form.id,
            evaluationFormSnapshot: form,
            meetingLink: payload.meetingLink ?? null,
            meetingLocation: payload.meetingLocation ?? null,
            note: payload.note,
            status: payload.status,
            finalResult: payload.status === 'completed' ? payload.finalResult : null,
            resultSource: payload.status === 'completed' ? 'manual' as const : null,
            resultAt: payload.status === 'completed' ? payload.resultAt : null,
            evaluations: [],
            createdById: operator.id,
            createdByName: operator.name,
            createdAt: timestamp,
            updatedAt: timestamp,
          }

      const interviewRecords = existing
        ? application.interviewRecords.map(record => record.id === existing.id ? baseRecord : record)
        : [...application.interviewRecords, baseRecord]

      return appendInteraction(
        { ...application, interviewRecords, updatedAt: timestamp },
        `已${existing ? '更新' : '创建'}面试记录，状态：${payload.status === 'completed' ? '已完成' : payload.status === 'cancelled' ? '已取消' : '已安排'}。`,
      )
    })

    mockStore.saveApplications(nextApplications)
  },
}
