import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ApplicationDetail from '../../components/Applications/ApplicationDetail'
import CreateApplicationModal, { type CreateApplicationFormValue } from '../../components/Applications/CreateApplicationModal'
import {
  APPLICATION_OPERATION_META,
  getApplicationOperationLabel,
  isSingleOnlyOperation,
  type ApplicationOperationId,
} from '../../components/Applications/applicationOperationMeta'
import { TYPE_DEFAULTS } from '../../components/Settings/stageMeta'
import MultiSelectDropdown from '../../components/MultiSelectDropdown'
import { ToastList } from '../../components/Toast'
import { useToast } from '../../hooks/useToast'
import {
  formatDate,
  getApplicationFieldValue,
  getLatestExamRecord,
  getLatestOfferRecord,
  getLatestOnboardingRecord,
  getLatestProbationRecord,
  getTemplateStageDisplayName,
  getValidPositionDefaultAssigneeIds,
  getVisibleTemplateStages,
  normalizeAssessmentDisplayFields,
  nowIso,
  toChinaDateIso,
  toChinaDateTimeIso,
  toDateTimeLocalValue,
} from '../../mock/domain'
import { mockStore } from '../../mock/store'
import { toStageType } from '../../mock/templateStage'
import { useApplicationStore } from '../../store/useApplicationStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useStageStore } from '../../store/useStageStore'
import { useTaskStore } from '../../store/useTaskStore'
import { useTemplateStore } from '../../store/useTemplateStore'
import type { Application, ArchiveReason, OnboardingStatus, ProbationStatus } from '../../typings/application'
import type { InterviewMethod } from '../../typings/interviewRound'
import type { Task } from '../../typings/task'
import type { ProcessTemplate, StageInTemplate } from '../../typings/template'
import type { StageType } from '../../typings/stage'

type SortDirection = 'asc' | 'desc'

const PAGE_SIZE = 20
const DEFAULT_FIELDS = ['candidateName', 'gender', 'age', 'school', 'education', 'major']
const FIELD_LABELS: Record<string, string> = {
  candidateName: '候选人姓名',
  gender: '性别',
  age: '年龄',
  school: '学校',
  education: '学历',
  major: '专业',
  phone: '手机号',
  applyTime: '申请时间',
  outreachStatus: '建联状态',
  outreachInitiatedAt: '建联发起时间',
  intentResult: '意向结果',
  screener: '筛选人',
  screeningTime: '筛选时间',
  screeningResult: '筛选结论',
  assessmentType: '考评类型',
  assessmentInitiatedAt: '发起时间',
  assessmentDeadline: '截止时间',
  assessmentCompletedAt: '考生完成时间',
  assessmentScore: '考评得分',
  assessmentReport: '考评报告',
  interviewRound: '面试轮次',
  interviewer: '面试官',
  interviewTime: '面试时间',
  interviewResult: '面试结论',
  offerSentTime: 'Offer发送时间',
  offerSentStatus: '发送状态',
  offerAcceptStatus: '候选人接受状态',
  offerSender: 'Offer发送人',
  onboardingTime: '入职时间',
  onboardingStatus: '入职状态',
  probationEndTime: '转正/过保时间',
  probationStatus: '转正/过保状态',
  tags: '标签',
}

const normalizeSavedFilters = (filters: Record<string, string>) => {
  const next: Record<string, string> = {}

  Object.entries(filters).forEach(([field, value]) => {
    if (!value.trim()) return

    if (field === 'examTime') {
      next.assessmentDeadline = value
      return
    }

    if (field === 'examScore') {
      next.assessmentScore = value
      return
    }

    if (field === 'examStatus') {
      return
    }

    next[field] = value
  })

  return next
}

const ARCHIVE_REASONS: ArchiveReason[] = ['淘汰', '候选人拒绝 Offer', '候选人放弃入职', '其他']
const OFFER_SEND_STATUS_OPTIONS: Array<{ value: 'pending' | 'sent' | 'cancelled'; label: string }> = [
  { value: 'pending', label: '待发送' },
  { value: 'sent', label: '已发送' },
  { value: 'cancelled', label: '已取消' },
]
const OFFER_RESPONSE_RESULT_OPTIONS: Array<{ value: 'pending' | 'accepted' | 'rejected'; label: string }> = [
  { value: 'pending', label: '未答复' },
  { value: 'accepted', label: '接受' },
  { value: 'rejected', label: '拒绝' },
]
const ONBOARD_STATUS_OPTIONS: Array<{ value: Exclude<OnboardingStatus, null>; label: string }> = [
  { value: 'pending', label: '待入职' },
  { value: 'completed', label: '已入职' },
  { value: 'no_show', label: '未报到' },
]
const PROBATION_STATUS_OPTIONS: Array<{ value: Exclude<ProbationStatus, null>; label: string }> = [
  { value: 'pending', label: '待转正/过保' },
  { value: 'completed', label: '已转正' },
  { value: 'left', label: '已离职' },
]

const getSelectableInterviewers = () => (
  mockStore.getUsers().filter(user => user.status === 'active')
)
const INTERVIEW_METHOD_LABELS: Record<InterviewMethod, string> = {
  Video: '视频',
  Phone: '电话',
  Onsite: '现场',
}

const readSavedColumns = (key: string, fallback: string[]) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as string[]
    const normalized = normalizeAssessmentDisplayFields(parsed.length > 0 ? parsed : fallback)
    if (raw !== JSON.stringify(normalized)) {
      localStorage.setItem(key, JSON.stringify(normalized))
    }
    return normalized.length > 0 ? normalized : fallback
  } catch {
    return fallback
  }
}

const readSavedFilters = (key: string) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return {}
    const normalized = normalizeSavedFilters(JSON.parse(raw) as Record<string, string>)
    if (raw !== JSON.stringify(normalized)) {
      localStorage.setItem(key, JSON.stringify(normalized))
    }
    return normalized
  } catch {
    return {}
  }
}

const normalizeFields = (fields: string[], fallback: string[]) => {
  const source = normalizeAssessmentDisplayFields(fields.length > 0 ? fields : fallback)
  const unique = Array.from(new Set(source))
  return unique.includes('candidateName') ? unique : ['candidateName', ...unique]
}

const formatPageInfo = (count: number, total: number) => {
  if (total === 0) return '0-0 共0条'
  return `1-${count} 共${total}条`
}

const getSortableValue = (application: Application, field: string) => {
  if (field === 'updatedAt') return application.updatedAt
  if (field === 'age') return application.age
  return getApplicationFieldValue(application, field)
}

const getDefaultColumnWidth = (field: string) => {
  if (field === 'candidateName') return 160
  if (field === 'tags') return 220
  return 140
}

const buildStageTabs = (
  template: ProcessTemplate | undefined,
  applications: Application[],
) => {
  const templateStages = getVisibleTemplateStages(template)
  const templateStageIds = new Set(templateStages.map(stage => stage.templateStageId))
  const extraTemplateStageIds = Array.from(new Set(
    applications
      .filter(application => application.status === 'active')
      .map(application => application.currentTemplateStageId)
      .filter(templateStageId => !templateStageIds.has(templateStageId)),
  ))

  const tabs = [
    ...templateStages.map(stage => ({ id: stage.templateStageId, name: getTemplateStageDisplayName(template, stage.templateStageId) })),
    ...extraTemplateStageIds.map(templateStageId => {
      const matchingApplication = applications.find(application => application.currentTemplateStageId === templateStageId)
      const currentStageRecord = matchingApplication?.stageRecords.find(record => record.endTime === null)
      return {
        id: templateStageId,
        name: currentStageRecord?.stageName ?? templateStageId,
      }
    }),
  ]

  return [
    ...tabs,
    { id: 'archived', name: '归档' },
  ]
}

const getTemplateStageType = (
  templateStage: StageInTemplate | Application['stageRecords'][number] | null,
  stages: ReturnType<typeof useStageStore.getState>['stages'],
): StageType | null => {
  if (!templateStage) return null
  if ('stageType' in templateStage && templateStage.stageType) return toStageType(templateStage.stageType)
  if ('stageId' in templateStage && templateStage.stageId) {
    const matchedStage = stages.find(stage => stage.id === templateStage.stageId)
    return matchedStage ? toStageType(matchedStage.type) : null
  }
  return null
}

const getRowActionByStageType = (stageType: StageType | null): ApplicationOperationId | null => {
  switch (stageType) {
    case 'intent_communication':
      return 'record_outreach'
    case 'screening':
      return 'record_screening'
    case 'interview':
      return 'record_interview'
    case 'offer':
      return 'mark_offer_status'
    case 'onboarding':
      return 'mark_onboard_status'
    case 'probation':
      return 'mark_probation_status'
    default:
      return null
  }
}

const getTemplateStageOperations = (stageType: StageType | null): ApplicationOperationId[] => {
  if (!stageType) return []
  return TYPE_DEFAULTS[stageType].operations.filter(
    (operation): operation is ApplicationOperationId => operation in APPLICATION_OPERATION_META,
  )
}

const getTemplateStageDisplayFields = (stageType: StageType | null): string[] => {
  if (!stageType) return DEFAULT_FIELDS
  return TYPE_DEFAULTS[stageType].displayFields
}

const ApplicationListPage: React.FC = () => {
  const navigate = useNavigate()
  const currentUser = useAuthStore(state => state.currentUser)
  const {
    applications,
    jobs,
    loading,
    selectedJobId,
    fetch,
    fetchJobs,
    create,
    setSelectedJob,
    moveToNextStage,
    moveToStage,
    archiveApps,
    initiateOutreach,
    recordOutreach,
    initiateScreening,
    initiateExam,
    scheduleAiInterview,
    scheduleInterview,
    updateInterviewTask,
    markOfferStatus,
    markOnboardStatus,
    markProbationStatus,
    recordScreening,
    recordInterview,
  } = useApplicationStore()
  const stages = useStageStore(state => state.stages)
  const fetchStages = useStageStore(state => state.fetch)
  const templates = useTemplateStore(state => state.templates)
  const fetchTemplates = useTemplateStore(state => state.fetch)
  const fetchTasks = useTaskStore(state => state.fetch)
  const { toasts, success, error: showError } = useToast()

  const [preferredStageId, setPreferredStageId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [detailApplicationId, setDetailApplicationId] = useState<string | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detailHasExternalUpdate, setDetailHasExternalUpdate] = useState(false)
  const [detailRefreshingLatest, setDetailRefreshingLatest] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [searchText, setSearchText] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)
  const [showColumnPanel, setShowColumnPanel] = useState(false)
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const [columnOverrides, setColumnOverrides] = useState<Record<string, string[]>>({})
  const [filterOverrides, setFilterOverrides] = useState<Record<string, Record<string, string>>>({})
  const [filterDraft, setFilterDraft] = useState<Record<string, string>>({})
  const [sortField, setSortField] = useState<string>('updatedAt')
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc')
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({})
  const [activeAction, setActiveAction] = useState<ApplicationOperationId | null>(null)
  const [actionApplicationIds, setActionApplicationIds] = useState<string[]>([])

  const [moveToStageTarget, setMoveToStageTarget] = useState('')
  const [archiveReason, setArchiveReason] = useState<ArchiveReason>('其他')
  const [outreachStatus, setOutreachStatus] = useState<'pending' | 'request_sent' | 'connected' | 'failed'>('connected')
  const [outreachIntentResult, setOutreachIntentResult] = useState<'accepted' | 'rejected' | 'unknown'>('accepted')
  const [outreachRemark, setOutreachRemark] = useState('')
  const [screeningAssigneeIds, setScreeningAssigneeIds] = useState<string[]>([])
  const [screeningNote, setScreeningNote] = useState('')
  const [recordScreeningStatus, setRecordScreeningStatus] = useState<'pending' | 'completed' | 'cancelled'>('pending')
  const [recordScreeningResult, setRecordScreeningResult] = useState<'pass' | 'fail' | 'pending'>('pending')
  const [recordScreeningResultAt, setRecordScreeningResultAt] = useState('')
  const [examType, setExamType] = useState<'written' | 'ai'>('written')
  const [examPaper, setExamPaper] = useState('')
  const [examDuration, setExamDuration] = useState('60')
  const [examDeadline, setExamDeadline] = useState('')
  const [aiInterviewType, setAiInterviewType] = useState('')
  const [aiInterviewDeadline, setAiInterviewDeadline] = useState('')
  const [aiQuestionBank, setAiQuestionBank] = useState('')
  const [interviewRoundId, setInterviewRoundId] = useState('')
  const [interviewerIds, setInterviewerIds] = useState<string[]>([])
  const [interviewMethod, setInterviewMethod] = useState<InterviewMethod>('Video')
  const [interviewTime, setInterviewTime] = useState('')
  const [interviewDuration, setInterviewDuration] = useState('60')
  const [interviewFormId, setInterviewFormId] = useState('')
  const [meetingLink, setMeetingLink] = useState('')
  const [meetingLocation, setMeetingLocation] = useState('')
  const [interviewNote, setInterviewNote] = useState('')
  const [recordInterviewStatus, setRecordInterviewStatus] = useState<'scheduled' | 'completed' | 'cancelled'>('scheduled')
  const [recordInterviewResult, setRecordInterviewResult] = useState<'pass' | 'fail' | 'pending' | 'no_show'>('pending')
  const [recordInterviewResultAt, setRecordInterviewResultAt] = useState('')
  const [editingInterviewTaskId, setEditingInterviewTaskId] = useState<string | null>(null)
  const [offerSendStatus, setOfferSendStatus] = useState<'pending' | 'sent' | 'cancelled'>('pending')
  const [offerSentAt, setOfferSentAt] = useState('')
  const [offerResponseResult, setOfferResponseResult] = useState<'pending' | 'accepted' | 'rejected'>('pending')
  const [offerResponseAt, setOfferResponseAt] = useState('')
  const [offerNote, setOfferNote] = useState('')
  const [onboardStatus, setOnboardStatus] = useState<Exclude<OnboardingStatus, null>>('pending')
  const [onboardMarkedAt, setOnboardMarkedAt] = useState('')
  const [onboardNote, setOnboardNote] = useState('')
  const [probationStatus, setProbationStatus] = useState<Exclude<ProbationStatus, null>>('pending')
  const [probationMarkedAt, setProbationMarkedAt] = useState('')
  const [probationNote, setProbationNote] = useState('')
  const [submittingAction, setSubmittingAction] = useState(false)

  const bottomRef = useRef<HTMLDivElement>(null)
  const resizeStateRef = useRef<{ field: string; startX: number; startWidth: number } | null>(null)

  const effectiveJobId = selectedJobId ?? jobs[0]?.id ?? null
  const currentPosition = mockStore.getPositions().find(position => position.id === effectiveJobId) ?? null
  const currentTemplate = useMemo(
    () => templates.find(template => template.id === currentPosition?.processTemplateId),
    [currentPosition?.processTemplateId, templates],
  )
  const stageTabs = useMemo(
    () => buildStageTabs(currentTemplate, applications),
    [applications, currentTemplate],
  )
  const effectiveStageId = preferredStageId && stageTabs.some(tab => tab.id === preferredStageId)
    ? preferredStageId
    : stageTabs[0]?.id ?? null
  const currentTemplateStage = effectiveStageId && effectiveStageId !== 'archived'
    ? currentTemplate?.stages.find(stage => stage.templateStageId === effectiveStageId)
      ?? applications.find(application => application.currentTemplateStageId === effectiveStageId)?.stageRecords.find(record => record.endTime === null)
      ?? null
    : null
  const currentStageType = useMemo(
    () => getTemplateStageType(currentTemplateStage, stages),
    [currentTemplateStage, stages],
  )
  const stageOperations = useMemo(
    () => getTemplateStageOperations(currentStageType),
    [currentStageType],
  )
  const defaultVisibleFields = useMemo(
    () => normalizeFields(getTemplateStageDisplayFields(currentStageType), DEFAULT_FIELDS),
    [currentStageType],
  )
  const columnStorageKey = `application_columns_${currentUser?.id ?? 'anonymous'}_${effectiveJobId ?? 'none'}_${effectiveStageId ?? 'none'}`
  const filterStorageKey = `application_filters_${currentUser?.id ?? 'anonymous'}_${effectiveJobId ?? 'none'}_${effectiveStageId ?? 'none'}`
  const visibleFields = useMemo(() => {
    const override = columnOverrides[columnStorageKey]
    return normalizeFields(
      override ?? readSavedColumns(columnStorageKey, defaultVisibleFields),
      defaultVisibleFields,
    )
  }, [columnOverrides, columnStorageKey, defaultVisibleFields])
  const fieldFilters = useMemo(
    () => filterOverrides[filterStorageKey] ?? readSavedFilters(filterStorageKey),
    [filterOverrides, filterStorageKey],
  )
  const availableColumnFields = useMemo(
    () => Array.from(new Set([...DEFAULT_FIELDS, ...getTemplateStageDisplayFields(currentStageType)])),
    [currentStageType],
  )

  const filteredApplications = useMemo(() => {
    const keyword = debouncedSearch.trim().toLowerCase()

    return applications
      .filter(application => {
        if (effectiveStageId === 'archived') return application.status === 'archived'
        if (application.status === 'archived') return false
        if (effectiveStageId) return application.currentTemplateStageId === effectiveStageId
        return true
      })
      .filter(application => {
        if (!keyword) return true
        return (
          application.candidateName.toLowerCase().includes(keyword) ||
          application.phone.includes(keyword) ||
          (application.email ?? '').toLowerCase().includes(keyword)
        )
      })
      .filter(application => (
        Object.entries(fieldFilters).every(([field, rawValue]) => {
          const value = rawValue.trim().toLowerCase()
          if (!value) return true
          return String(getApplicationFieldValue(application, field)).toLowerCase().includes(value)
        })
      ))
      .sort((left, right) => {
        const leftValue = getSortableValue(left, sortField)
        const rightValue = getSortableValue(right, sortField)

        if (typeof leftValue === 'number' && typeof rightValue === 'number') {
          return sortDirection === 'asc' ? leftValue - rightValue : rightValue - leftValue
        }

        const leftText = String(leftValue)
        const rightText = String(rightValue)
        return sortDirection === 'asc'
          ? leftText.localeCompare(rightText, 'zh-CN')
          : rightText.localeCompare(leftText, 'zh-CN')
      })
  }, [applications, debouncedSearch, effectiveStageId, fieldFilters, sortDirection, sortField])

  const paginatedApplications = filteredApplications.slice(0, page * PAGE_SIZE)
  const selectedCount = selectedIds.size
  const detailApplication = detailApplicationId
    ? applications.find(application => application.id === detailApplicationId) ?? null
    : null
  const selectedApplications = useMemo(
    () => applications.filter(application => actionApplicationIds.includes(application.id)),
    [actionApplicationIds, applications],
  )
  const actionApplication = selectedApplications[0] ?? null
  const rounds = mockStore.getRounds().filter(round => round.enabled)
  const forms = mockStore.getForms().filter(form => form.enabled)
  const interviewerOptions = useMemo(() => {
    return actionApplication ? getSelectableInterviewers() : []
  }, [actionApplication])
  const screeningAssignees = useMemo(() => {
    return selectedApplications[0] ? getSelectableInterviewers() : []
  }, [selectedApplications])
  const resolveDefaultAssigneeIds = useCallback((application: Application | null) => {
    if (!application) return []

    const selectableIds = new Set(getSelectableInterviewers().map(user => user.id))
    return getValidPositionDefaultAssigneeIds(currentPosition, application.currentTemplateStageId, mockStore.getUsers())
      .filter(userId => selectableIds.has(userId))
  }, [currentPosition])

  const groupedJobs = useMemo(() => {
    const map = new Map<string, typeof jobs>()
    jobs.forEach(job => {
      const bucket = map.get(job.department) ?? []
      bucket.push(job)
      map.set(job.department, bucket)
    })
    return Array.from(map.entries())
  }, [jobs])

  const rowActionOperation = useMemo<ApplicationOperationId | null>(
    () => getRowActionByStageType(currentStageType),
    [currentStageType],
  )


  const refreshPageData = useCallback(async () => {
    await Promise.all([
      fetchJobs(),
      fetchStages(),
      fetchTemplates(),
      fetchTasks({ scope: 'application-detail' }),
      fetch(effectiveJobId ? { jobId: effectiveJobId } : undefined),
    ])
  }, [effectiveJobId, fetch, fetchJobs, fetchStages, fetchTasks, fetchTemplates])

  useEffect(() => {
    void Promise.all([
      fetchJobs(),
      fetchStages(),
      fetchTemplates(),
      fetchTasks({ scope: 'application-detail' }),
    ])
  }, [fetchJobs, fetchStages, fetchTemplates, fetchTasks])

  useEffect(() => {
    if (!effectiveJobId) return
    void fetch({ jobId: effectiveJobId })
  }, [effectiveJobId, fetch])

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchText), 200)
    return () => window.clearTimeout(timer)
  }, [searchText])

  useEffect(() => {
    const resetTimer = window.setTimeout(() => setPage(1), 0)
    return () => window.clearTimeout(resetTimer)
  }, [debouncedSearch, effectiveJobId, effectiveStageId, fieldFilters, sortDirection, sortField])

  useEffect(() => {
    if (!detailApplicationId) return undefined

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'mock_applications' || event.key === 'mock_tasks') {
        setDetailHasExternalUpdate(true)
      }
    }

    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [detailApplicationId])

  useEffect(() => {
    const observerTarget = bottomRef.current
    if (!observerTarget) return

    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting && paginatedApplications.length < filteredApplications.length) {
        setPage(current => current + 1)
      }
    }, { rootMargin: '200px' })

    observer.observe(observerTarget)
    return () => observer.disconnect()
  }, [filteredApplications.length, paginatedApplications.length])

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      if (!resizeStateRef.current) return
      const { field, startX, startWidth } = resizeStateRef.current
      const nextWidth = Math.max(88, startWidth + event.clientX - startX)
      setColumnWidths(current => (
        current[field] === nextWidth ? current : { ...current, [field]: nextWidth }
      ))
    }

    const handleMouseUp = () => {
      resizeStateRef.current = null
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [])

  const toggleSelect = (applicationId: string) => {
    setSelectedIds(current => {
      const next = new Set(current)
      if (next.has(applicationId)) {
        next.delete(applicationId)
      } else {
        next.add(applicationId)
      }
      return next
    })
  }

  const toggleSelectAll = () => {
    const currentPageIds = paginatedApplications.map(application => application.id)
    const isAllSelected = currentPageIds.every(id => selectedIds.has(id))
    setSelectedIds(current => {
      const next = new Set(current)
      if (isAllSelected) {
        currentPageIds.forEach(id => next.delete(id))
      } else {
        currentPageIds.forEach(id => next.add(id))
      }
      return next
    })
  }

  const persistColumns = (fields: string[]) => {
    localStorage.setItem(columnStorageKey, JSON.stringify(fields))
    setColumnOverrides(current => ({ ...current, [columnStorageKey]: fields }))
  }

  const persistFilters = (filters: Record<string, string>) => {
    localStorage.setItem(filterStorageKey, JSON.stringify(filters))
    setFilterOverrides(current => ({ ...current, [filterStorageKey]: filters }))
  }

  const handleToggleField = (field: string) => {
    const next = visibleFields.includes(field)
      ? visibleFields.filter(item => item !== field)
      : [...visibleFields, field]
    persistColumns(normalizeFields(next, defaultVisibleFields))
  }

  const handleApplyFilters = () => {
    const normalized = Object.fromEntries(
      Object.entries(filterDraft).filter(([, value]) => value.trim()),
    )
    persistFilters(normalized)
    setShowFilterPanel(false)
  }

  const handleResetFilters = () => {
    setFilterDraft({})
    persistFilters({})
    setShowFilterPanel(false)
  }

  const handleSort = (field: string) => {
    setSortField(currentField => {
      if (currentField === field) {
        setSortDirection(currentDirection => currentDirection === 'asc' ? 'desc' : 'asc')
        return currentField
      }
      setSortDirection('asc')
      return field
    })
  }

  const handleResizeStart = (field: string, event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    resizeStateRef.current = {
      field,
      startX: event.clientX,
      startWidth: columnWidths[field] ?? getDefaultColumnWidth(field),
    }
  }

  const resetActionState = () => {
    setActiveAction(null)
    setActionApplicationIds([])
    setMoveToStageTarget('')
    setArchiveReason('其他')
    setOutreachStatus('connected')
    setOutreachIntentResult('accepted')
    setOutreachRemark('')
    setScreeningAssigneeIds([])
    setScreeningNote('')
    setRecordScreeningStatus('pending')
    setRecordScreeningResult('pending')
    setRecordScreeningResultAt('')
    setExamType('written')
    setExamPaper('')
    setExamDuration('60')
    setExamDeadline('')
    setAiInterviewType('')
    setAiInterviewDeadline('')
    setAiQuestionBank('')
    setInterviewRoundId('')
    setInterviewerIds([])
    setInterviewMethod('Video')
    setInterviewTime('')
    setInterviewDuration('60')
    setInterviewFormId('')
    setMeetingLink('')
    setMeetingLocation('')
    setInterviewNote('')
    setRecordInterviewStatus('scheduled')
    setRecordInterviewResult('pending')
    setRecordInterviewResultAt('')
    setEditingInterviewTaskId(null)
    setOfferSendStatus('pending')
    setOfferSentAt('')
    setOfferResponseResult('pending')
    setOfferResponseAt('')
    setOfferNote('')
    setOnboardStatus('pending')
    setOnboardMarkedAt('')
    setOnboardNote('')
    setProbationStatus('pending')
    setProbationMarkedAt('')
    setProbationNote('')
    setSubmittingAction(false)
  }

  const clearHandledSelection = (ids: string[]) => {
    setSelectedIds(current => {
      const next = new Set(current)
      ids.forEach(id => next.delete(id))
      return next
    })
  }

  const toErrorMessage = (error: unknown) => {
    const raw = error instanceof Error ? error.message : '操作失败'
    return raw.startsWith('操作失败') ? raw : `操作失败：${raw}`
  }

  const refreshDetailApplication = useCallback(async () => {
    if (!detailApplicationId) return
    setDetailError('')
    setDetailRefreshingLatest(true)
    try {
      await refreshPageData()
      setDetailHasExternalUpdate(false)
    } catch (error) {
      setDetailError(toErrorMessage(error))
    } finally {
      setDetailRefreshingLatest(false)
    }
  }, [detailApplicationId, refreshPageData])

  const openDetailApplication = async (applicationId: string) => {
    setDetailApplicationId(applicationId)
    setDetailError('')
    setDetailHasExternalUpdate(false)
    setDetailLoading(true)
    try {
      await refreshPageData()
    } catch (error) {
      setDetailError(toErrorMessage(error))
    } finally {
      setDetailLoading(false)
    }
  }

  const handleCreateApplication = async (payload: CreateApplicationFormValue) => {
    if (!effectiveJobId || !currentPosition) {
      throw new Error('请先选择岗位')
    }

    await create({
      jobId: effectiveJobId,
      ...payload,
    })
    const firstStageId = currentTemplate?.stages.slice().sort((left, right) => left.order - right.order)[0]?.templateStageId ?? null
    setPreferredStageId(firstStageId)
    setSelectedIds(new Set())
    setDetailApplicationId(null)
    success('候选人添加成功')
  }

  const openAction = (operation: ApplicationOperationId, ids: string[]) => {
    if (isSingleOnlyOperation(operation) && ids.length !== 1) {
      showError('该操作仅支持单人执行')
      return
    }

    if (ids.length === 0) {
      showError('请先选择申请')
      return
    }

    if (operation === 'move_to_next_stage') {
      setActionApplicationIds(ids)
      setSubmittingAction(true)
      void moveToNextStage(ids)
        .then(async () => {
          await refreshPageData()
          clearHandledSelection(ids)
          success('已转移到下一环节')
        })
        .catch(error => {
          showError(toErrorMessage(error))
        })
        .finally(() => {
          setSubmittingAction(false)
          resetActionState()
        })
      return
    }

    if (operation === 'initiate_outreach') {
      setActionApplicationIds(ids)
      setSubmittingAction(true)
      void initiateOutreach(ids)
        .then(async () => {
          await refreshPageData()
          clearHandledSelection(ids)
          success('已同步建联结果')
        })
        .catch(error => {
          showError(toErrorMessage(error))
        })
        .finally(() => {
          setSubmittingAction(false)
          resetActionState()
        })
      return
    }

    const currentTimestamp = nowIso()
    const todayDate = formatDate(currentTimestamp)
    const todayDateTime = toDateTimeLocalValue(currentTimestamp)
    const primaryApplication = applications.find(application => application.id === ids[0]) ?? null

    resetActionState()
    setActionApplicationIds(ids)

    if (operation === 'initiate_exam') {
      setExamDeadline(todayDateTime)
    }

    if (operation === 'schedule_interview') {
      setInterviewerIds(resolveDefaultAssigneeIds(primaryApplication))
      setInterviewTime(todayDateTime)
    }

    if (operation === 'record_interview') {
      const latestRecord = primaryApplication?.interviewRecords.at(-1) ?? null
      setInterviewRoundId(latestRecord?.roundId ?? rounds[0]?.id ?? '')
      setInterviewerIds(
        latestRecord?.interviewers.map(item => item.interviewerId) ?? resolveDefaultAssigneeIds(primaryApplication),
      )
      setInterviewMethod(latestRecord?.interviewMethod ?? 'Video')
      setInterviewTime(latestRecord ? toDateTimeLocalValue(latestRecord.scheduledStart) : todayDateTime)
      setInterviewDuration(String(latestRecord?.duration ?? 60))
      setInterviewFormId(latestRecord?.evaluationFormId ?? forms[0]?.id ?? '')
      setMeetingLink(latestRecord?.meetingLink ?? '')
      setMeetingLocation(latestRecord?.meetingLocation ?? '')
      setInterviewNote(latestRecord?.note ?? '')
      setRecordInterviewStatus(latestRecord?.status ?? 'scheduled')
      setRecordInterviewResult(latestRecord?.finalResult ?? 'pending')
      setRecordInterviewResultAt(latestRecord?.resultAt ? toDateTimeLocalValue(latestRecord.resultAt) : todayDateTime)
    }

    if (operation === 'schedule_ai_interview') {
      setAiInterviewDeadline(todayDateTime)
    }

    if (operation === 'mark_offer_status') {
      const latestOfferRecord = primaryApplication ? getLatestOfferRecord(primaryApplication) : null
      setOfferSendStatus(latestOfferRecord?.sendStatus ?? 'pending')
      setOfferSentAt(latestOfferRecord?.sentAt ? toDateTimeLocalValue(latestOfferRecord.sentAt) : todayDateTime)
      setOfferResponseResult(latestOfferRecord?.responseResult ?? 'pending')
      setOfferResponseAt(latestOfferRecord?.responseAt ? toDateTimeLocalValue(latestOfferRecord.responseAt) : todayDateTime)
    }

    if (operation === 'mark_onboard_status') {
      setOnboardStatus(primaryApplication ? (getLatestOnboardingRecord(primaryApplication)?.status ?? primaryApplication.onboardingStatus ?? 'pending') : 'pending')
      setOnboardMarkedAt(todayDate)
    }

    if (operation === 'mark_probation_status') {
      setProbationStatus(primaryApplication ? (getLatestProbationRecord(primaryApplication)?.status ?? primaryApplication.probationStatus ?? 'pending') : 'pending')
      setProbationMarkedAt(todayDate)
    }

    if (operation === 'initiate_screening') {
      setScreeningAssigneeIds(resolveDefaultAssigneeIds(primaryApplication))
    }

    if (operation === 'record_outreach') {
      setOutreachStatus(primaryApplication?.outreachStatus ?? 'connected')
      setOutreachIntentResult(primaryApplication?.intentResult ?? 'accepted')
      setOutreachRemark(primaryApplication?.outreachRemark ?? '')
    }

    if (operation === 'record_screening') {
      const latestRecord = primaryApplication?.screeningRecords.at(-1) ?? null
      setScreeningAssigneeIds(
        latestRecord?.participants.map(item => item.assigneeId) ?? resolveDefaultAssigneeIds(primaryApplication),
      )
      setScreeningNote(latestRecord?.note ?? '')
      setRecordScreeningStatus(latestRecord?.status === 'cancelled' ? 'cancelled' : 'completed')
      setRecordScreeningResult(latestRecord?.finalResult ?? 'pending')
      setRecordScreeningResultAt(latestRecord?.resultAt ? toDateTimeLocalValue(latestRecord.resultAt) : todayDateTime)
    }

    setActiveAction(operation)
  }

  const handleActionRequestFromDetail = (operation: ApplicationOperationId, application: Application) => {
    openAction(operation, [application.id])
  }

  const handleModifyTaskFromDetail = (task: Task) => {
    if (task.type !== 'interview' || !task.interviewRecordId) {
      showError('当前任务不支持修改')
      return
    }
    if (task.status === 'completed' || task.status === 'cancelled') {
      showError('仅待处理任务可修改')
      return
    }

    const relatedTasks = useTaskStore.getState().tasks.filter(item => item.interviewRecordId === task.interviewRecordId)
    const uniqueInterviewerIds = Array.from(new Set(relatedTasks.map(item => item.assigneeId)))
    const duration = task.interviewTime && task.interviewEndTime
      ? Math.max(1, Math.round((new Date(task.interviewEndTime).getTime() - new Date(task.interviewTime).getTime()) / 60000))
      : 60

    setActionApplicationIds([task.applicationId])
    setActiveAction('schedule_interview')
    setEditingInterviewTaskId(task.id)
    setInterviewRoundId(task.interviewRoundId ?? '')
    setInterviewerIds(uniqueInterviewerIds)
    setInterviewMethod(task.interviewMethod ?? 'Video')
    setInterviewTime(toDateTimeLocalValue(task.interviewTime))
    setInterviewDuration(String(duration))
    setInterviewFormId(task.evaluationFormId ?? '')
    setMeetingLink(task.meetingLink ?? '')
    setMeetingLocation(task.meetingLocation ?? '')
    setInterviewNote(task.description ?? '')
  }

  const ensureDateValue = (value: string, withTime = false) => {
    if (!value) return ''
    if (withTime) return toChinaDateTimeIso(value)
    return toChinaDateIso(value)
  }

  const handleSubmitAction = async () => {
    if (!activeAction || actionApplicationIds.length === 0) return
    setSubmittingAction(true)

    try {
      if (activeAction === 'move_to_stage') {
        if (!moveToStageTarget) throw new Error('请选择目标环节')
        await moveToStage(actionApplicationIds, moveToStageTarget)
        const targetStageName = stageTabs.find(tab => tab.id === moveToStageTarget)?.name ?? '目标环节'
        success(`已转移到${targetStageName}`)
      }

      if (activeAction === 'archive') {
        await archiveApps(actionApplicationIds, archiveReason)
        success(`已归档 ${actionApplicationIds.length} 条申请`)
      }

      if (activeAction === 'initiate_screening') {
        if (screeningAssigneeIds.length === 0) throw new Error('请至少选择1位面试官')
        await initiateScreening(actionApplicationIds, screeningAssigneeIds, screeningNote)
        success(`已推送给 ${screeningAssigneeIds.length} 位面试官`)
      }

      if (activeAction === 'record_outreach') {
        if (!actionApplication) throw new Error('申请不存在')
        if (outreachStatus === 'failed' && !outreachRemark.trim()) throw new Error('建联失败时必须填写备注')
        await recordOutreach(actionApplication.id, {
          outreachStatus,
          intentResult: outreachIntentResult,
          outreachRemark,
        })
        success('建联记录已更新')
      }

      if (activeAction === 'record_screening') {
        if (!actionApplication) throw new Error('申请不存在')
        const selectedParticipants = screeningAssignees
          .filter(user => screeningAssigneeIds.includes(user.id))
          .map(user => ({ assigneeId: user.id, assigneeName: user.name, department: user.department }))
        if (recordScreeningStatus === 'completed' && !recordScreeningResultAt) throw new Error('请选择结果时间')

        await recordScreening(actionApplication.id, {
          participants: selectedParticipants,
          status: recordScreeningStatus,
          finalResult: recordScreeningStatus === 'completed' ? recordScreeningResult : null,
          resultAt: recordScreeningStatus === 'completed' ? ensureDateValue(recordScreeningResultAt, true) : null,
          note: screeningNote,
        })
        success('筛选记录已保存')
      }

      if (activeAction === 'initiate_exam') {
        if (!examDeadline) throw new Error('请选择截止时间')
        if (examType === 'written' && !examPaper) throw new Error('请选择试卷/题库')
        if (examType === 'written' && Number(examDuration) <= 0) throw new Error('考试时长必须大于0')
        await initiateExam(actionApplicationIds, examType, ensureDateValue(examDeadline, true))
        success('已发起考评')
      }

      if (activeAction === 'schedule_interview') {
        if (!actionApplication) throw new Error('申请不存在')
        if (!interviewRoundId) throw new Error('请选择面试记录')
        if (interviewerIds.length === 0) throw new Error('请至少选择1位面试官')
        if (!interviewTime) throw new Error('请选择面试时间')
        if (Number(interviewDuration) <= 0) throw new Error('面试时长必须大于0')
        if (!interviewFormId) throw new Error('请选择面试评价表')
        const payload = {
          roundId: interviewRoundId,
          interviewerIds,
          interviewMethod,
          interviewTime: ensureDateValue(interviewTime, true),
          duration: Number(interviewDuration),
          evaluationFormId: interviewFormId,
          meetingLink: meetingLink || undefined,
          meetingLocation: meetingLocation || undefined,
          note: interviewNote || undefined,
        }
        if (editingInterviewTaskId) {
          await updateInterviewTask(editingInterviewTaskId, payload)
          success('面试已修改')
        } else {
          await scheduleInterview(actionApplication.id, payload)
          success('面试已安排')
        }
      }

      if (activeAction === 'record_interview') {
        if (!actionApplication) throw new Error('申请不存在')
        if (!interviewRoundId) throw new Error('请选择面试记录')
        if (interviewerIds.length === 0) throw new Error('请至少选择1位面试官')
        if (!interviewTime) throw new Error('请选择面试时间')
        if (Number(interviewDuration) <= 0) throw new Error('面试时长必须大于0')
        if (!interviewFormId) throw new Error('请选择面试评价表')
        if (recordInterviewStatus === 'completed' && !recordInterviewResultAt) throw new Error('请选择结果时间')

        await recordInterview(actionApplication.id, {
          roundId: interviewRoundId,
          interviewerIds,
          interviewMethod,
          scheduledStart: ensureDateValue(interviewTime, true),
          scheduledEnd: ensureDateValue(interviewTime, true),
          duration: Number(interviewDuration),
          evaluationFormId: interviewFormId,
          meetingLink: meetingLink || undefined,
          meetingLocation: meetingLocation || undefined,
          status: recordInterviewStatus,
          finalResult: recordInterviewStatus === 'completed' ? recordInterviewResult : null,
          resultAt: recordInterviewStatus === 'completed' ? ensureDateValue(recordInterviewResultAt, true) : null,
          note: interviewNote,
        })
        success('面试记录已保存')
      }

      if (activeAction === 'schedule_ai_interview') {
        if (!aiInterviewType.trim()) throw new Error('请选择AI面试类型')
        if (!aiInterviewDeadline) throw new Error('请选择面试截止时间')
        if (!aiQuestionBank.trim()) throw new Error('请选择面试题库')
        await scheduleAiInterview(actionApplicationIds, {
          interviewType: aiInterviewType.trim(),
          deadline: ensureDateValue(aiInterviewDeadline, true),
          questionBank: aiQuestionBank.trim(),
        })
        success(`已发起AI面试，共 ${actionApplicationIds.length} 人`)
      }

      if (activeAction === 'mark_offer_status') {
        if (!actionApplication) throw new Error('申请不存在')
        if (offerSendStatus === 'sent' && !offerSentAt) throw new Error('请选择发送时间')
        if ((offerResponseResult === 'accepted' || offerResponseResult === 'rejected') && !offerResponseAt) {
          throw new Error('请选择答复时间')
        }
        await markOfferStatus(actionApplication.id, {
          sendStatus: offerSendStatus,
          sentAt: offerSendStatus === 'sent' ? ensureDateValue(offerSentAt, true) : null,
          responseResult: offerSendStatus === 'sent' ? offerResponseResult : 'pending',
          responseAt: offerSendStatus === 'sent' && (offerResponseResult === 'accepted' || offerResponseResult === 'rejected')
            ? ensureDateValue(offerResponseAt, true)
            : null,
          note: offerNote,
        })
        success('Offer已更新')
      }

      if (activeAction === 'mark_onboard_status') {
        if (!actionApplication) throw new Error('申请不存在')
        if (!onboardMarkedAt) throw new Error('请选择状态变更时间')
        await markOnboardStatus(actionApplication.id, {
          status: onboardStatus,
          markedAt: ensureDateValue(onboardMarkedAt),
          note: onboardNote,
        })
        success('入职状态已更新')
      }

      if (activeAction === 'mark_probation_status') {
        if (!actionApplication) throw new Error('申请不存在')
        if (!probationMarkedAt) throw new Error('请选择状态变更时间')
        await markProbationStatus(actionApplication.id, {
          status: probationStatus,
          markedAt: ensureDateValue(probationMarkedAt),
          note: probationNote,
        })
        success('过保/转正状态已更新')
      }

      await refreshPageData()
      clearHandledSelection(actionApplicationIds)
      resetActionState()
    } catch (error) {
      showError(toErrorMessage(error))
    } finally {
      setSubmittingAction(false)
    }
  }

  const selectedPageAll = paginatedApplications.length > 0 && paginatedApplications.every(application => selectedIds.has(application.id))

  return (
    <div className="page">
      <ToastList toasts={toasts} />

      <div style={{ display: 'flex', height: '100%', minHeight: 0 }}>
        <div style={{
          flex: '0 0 30%',
          maxWidth: 320,
          minWidth: 260,
          borderRight: '1px solid var(--border-color-soft)',
          padding: '16px 12px',
          overflowY: 'auto',
        }}>
          <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 12 }}>职位列表</div>
          {jobs.length === 0 ? (
            <div className="empty" style={{ padding: 16 }}>
              <span>暂无职位，请先创建职位</span>
              <button className="btn btn-primary" onClick={() => navigate('/positions')}>创建职位</button>
            </div>
          ) : groupedJobs.map(([department, departmentJobs]) => (
            <div key={department} style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', padding: '4px 10px' }}>{department}</div>
              {departmentJobs.map(job => {
                const isActive = effectiveJobId === job.id
                return (
                  <button
                    key={job.id}
                    className="btn btn-link"
                    style={{
                      width: '100%',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      marginBottom: 4,
                      borderRadius: 8,
                      background: isActive ? 'var(--primary-selected-bg)' : 'transparent',
                      color: isActive ? 'var(--primary-color)' : 'var(--text-primary)',
                    }}
                    onClick={() => {
                      setSelectedJob(job.id)
                      setPreferredStageId(null)
                      setSelectedIds(new Set())
                      setDetailApplicationId(null)
                    }}
                  >
                    <span>{job.name}</span>
                    <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>({job.count})</span>
                  </button>
                )
              })}
            </div>
          ))}
        </div>

        <div style={{ flex: 1, minWidth: 0, padding: '16px 20px 24px', display: 'flex', flexDirection: 'column' }}>
          <div className="page-header" style={{ padding: 0, marginBottom: 16 }}>
            <h1 className="page-title">招聘管理</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button className="btn btn-primary" onClick={() => setShowCreateModal(true)} disabled={!currentPosition}>添加</button>
              <button className="btn btn-default" onClick={() => setShowSearch(current => !current)}>🔍</button>
              {showSearch && (
                <input
                  className="input"
                  style={{ width: 240 }}
                  placeholder="搜索姓名 / 手机号 / 邮箱"
                  value={searchText}
                  onChange={event => setSearchText(event.target.value)}
                />
              )}
            </div>
          </div>

          {effectiveJobId && (
            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color-soft)', marginBottom: 16, overflowX: 'auto' }}>
              {stageTabs.map(tab => {
                const count = tab.id === 'archived'
                  ? applications.filter(application => application.status === 'archived').length
                  : applications.filter(application => application.status === 'active' && application.currentTemplateStageId === tab.id).length
                const isActive = effectiveStageId === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setPreferredStageId(tab.id)
                      setSelectedIds(new Set())
                    }}
                    style={{
                      padding: '10px 18px',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      fontSize: 14,
                      fontWeight: isActive ? 500 : 400,
                      color: isActive ? 'var(--primary-color)' : 'var(--text-secondary)',
                      borderBottom: isActive ? '2px solid var(--primary-color)' : '2px solid transparent',
                      marginBottom: -1,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tab.name} {count}
                  </button>
                )
              })}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input type="checkbox" checked={selectedPageAll} onChange={toggleSelectAll} />
                全选({selectedCount})
              </label>
              {stageOperations.map(operation => (
                <button
                  key={operation}
                  className={APPLICATION_OPERATION_META[operation].danger ? 'btn btn-danger' : 'btn btn-default'}
                  disabled={selectedCount === 0 || submittingAction}
                  onClick={() => openAction(operation, Array.from(selectedIds))}
                >
                  {getApplicationOperationLabel(operation)}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ position: 'relative' }}>
                <button
                  className="btn btn-default"
                  onClick={() => {
                    setFilterDraft(fieldFilters)
                    setShowFilterPanel(current => !current)
                  }}
                >
                  筛选
                </button>
                {showFilterPanel && (
                  <div style={{
                    position: 'absolute',
                    right: 0,
                    top: 36,
                    width: 320,
                    background: '#fff',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    boxShadow: 'var(--shadow-card)',
                    padding: 12,
                    zIndex: 20,
                  }}>
                    <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>字段筛选</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 320, overflowY: 'auto' }}>
                      {visibleFields.map(field => (
                        <label key={field}>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{FIELD_LABELS[field] ?? field}</div>
                          <input
                            className="input"
                            value={filterDraft[field] ?? ''}
                            onChange={event => setFilterDraft(current => ({ ...current, [field]: event.target.value }))}
                            placeholder={`按${FIELD_LABELS[field] ?? field}筛选`}
                          />
                        </label>
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                      <button className="btn btn-default" onClick={handleResetFilters}>重置</button>
                      <button className="btn btn-primary" onClick={handleApplyFilters}>确定</button>
                    </div>
                  </div>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <button className="btn btn-default" onClick={() => setShowColumnPanel(current => !current)}>＋</button>
                {showColumnPanel && (
                  <div style={{
                    position: 'absolute',
                    right: 0,
                    top: 36,
                    width: 240,
                    background: '#fff',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    boxShadow: 'var(--shadow-card)',
                    padding: 12,
                    zIndex: 20,
                  }}>
                    <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>列配置</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {availableColumnFields.map(field => (
                        <label key={field} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={visibleFields.includes(field)}
                            disabled={field === 'candidateName'}
                            onChange={() => handleToggleField(field)}
                          />
                          {FIELD_LABELS[field] ?? field}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{formatPageInfo(paginatedApplications.length, filteredApplications.length)}</span>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 8 }}>
              {[1, 2, 3, 4, 5].map(index => (
                <div key={index} style={{ height: 48, background: '#f5f5f5', borderRadius: 8, marginBottom: 8 }} />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="empty">
              <span>暂无职位，请先创建职位</span>
              <button className="btn btn-primary" onClick={() => navigate('/positions')}>创建职位</button>
            </div>
          ) : filteredApplications.length === 0 ? (
            <div className="empty">
              <span>{effectiveStageId === 'archived' ? '暂无归档申请' : '暂无申请数据'}</span>
            </div>
          ) : (
            <>
              <div className="table-wrap" style={{ flex: 1 }}>
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 40 }} />
                      {visibleFields.map(field => (
                        <th
                          key={field}
                          onClick={() => handleSort(field)}
                          style={{
                            position: 'relative',
                            minWidth: columnWidths[field] ?? getDefaultColumnWidth(field),
                            width: columnWidths[field] ?? getDefaultColumnWidth(field),
                            cursor: 'pointer',
                            userSelect: 'none',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span>{FIELD_LABELS[field] ?? field}</span>
                            {sortField === field && <span style={{ fontSize: 11 }}>{sortDirection === 'asc' ? '▲' : '▼'}</span>}
                          </div>
                          <span
                            onClick={event => event.stopPropagation()}
                            onMouseDown={event => handleResizeStart(field, event)}
                            style={{
                              position: 'absolute',
                              top: 0,
                              right: 0,
                              width: 10,
                              height: '100%',
                              cursor: 'col-resize',
                            }}
                          />
                        </th>
                      ))}
                      {rowActionOperation && (
                        <th
                          style={{
                            position: 'sticky',
                            right: 0,
                            background: '#fff',
                            zIndex: 2,
                            minWidth: 120,
                            width: 120,
                            boxShadow: '-4px 0 8px rgba(0, 0, 0, 0.04)',
                          }}
                        >
                          操作
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedApplications.map(application => (
                      <tr
                        key={application.id}
                        style={{ cursor: 'pointer' }}
                        onClick={() => void openDetailApplication(application.id)}
                      >
                        <td onClick={event => event.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedIds.has(application.id)}
                            onChange={() => toggleSelect(application.id)}
                          />
                        </td>
                        {visibleFields.map(field => (
                          <td
                            key={field}
                            style={{
                              minWidth: columnWidths[field] ?? getDefaultColumnWidth(field),
                              width: columnWidths[field] ?? getDefaultColumnWidth(field),
                            }}
                          >
                            {renderField(application, field)}
                          </td>
                        ))}
                        {rowActionOperation && (
                          <td
                            style={{
                              position: 'sticky',
                              right: 0,
                              background: '#fff',
                              zIndex: 1,
                              minWidth: 120,
                              width: 120,
                              boxShadow: '-4px 0 8px rgba(0, 0, 0, 0.04)',
                            }}
                            onClick={event => event.stopPropagation()}
                          >
                            <button
                              className="btn btn-default"
                              style={{ height: 30, fontSize: 12, width: '100%' }}
                              onClick={() => openAction(rowActionOperation, [application.id])}
                            >
                              {getApplicationOperationLabel(rowActionOperation)}
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div ref={bottomRef} style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>
                {paginatedApplications.length < filteredApplications.length ? 'Loading...' : ''}
              </div>
            </>
          )}
        </div>
      </div>

      {detailApplicationId && detailLoading && (
        <>
          <div className="drawer-overlay" onClick={() => setDetailApplicationId(null)} />
          <div className="drawer" style={{ width: '76vw', maxWidth: 1180, display: 'flex', flexDirection: 'column', padding: 0 }}>
            <div className="drawer-header">
              <span className="drawer-title">加载中</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setDetailApplicationId(null)}>×</button>
            </div>
            <div style={{ padding: 20 }}>
              {[1, 2, 3, 4].map(index => (
                <div key={index} style={{ height: 68, background: '#f5f5f5', borderRadius: 8, marginBottom: 12 }} />
              ))}
            </div>
          </div>
        </>
      )}

      {detailApplicationId && !detailLoading && detailError && (
        <>
          <div className="drawer-overlay" onClick={() => setDetailApplicationId(null)} />
          <div className="drawer" style={{ width: 420, display: 'flex', flexDirection: 'column', padding: 0 }}>
            <div className="drawer-header">
              <span className="drawer-title">加载失败</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setDetailApplicationId(null)}>×</button>
            </div>
            <div className="drawer-body">
              <div style={{ marginBottom: 16 }}>{detailError}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-default" onClick={() => setDetailApplicationId(null)}>返回</button>
                <button className="btn btn-primary" onClick={() => void refreshDetailApplication()}>重试</button>
              </div>
            </div>
          </div>
        </>
      )}

      {detailApplicationId && !detailLoading && !detailError && !detailApplication && (
        <>
          <div className="drawer-overlay" onClick={() => setDetailApplicationId(null)} />
          <div className="drawer" style={{ width: 420, display: 'flex', flexDirection: 'column', padding: 0 }}>
            <div className="drawer-header">
              <span className="drawer-title">加载失败</span>
              <button className="btn btn-link" style={{ fontSize: 20 }} onClick={() => setDetailApplicationId(null)}>×</button>
            </div>
            <div className="drawer-body">
              <div style={{ marginBottom: 16 }}>操作失败：当前申请不存在或已无权限访问</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-default" onClick={() => setDetailApplicationId(null)}>返回</button>
                <button className="btn btn-primary" onClick={() => void refreshDetailApplication()}>重试</button>
              </div>
            </div>
          </div>
        </>
      )}

      {detailApplicationId && !detailLoading && !detailError && detailApplication && (
        <ApplicationDetail
          application={detailApplication}
          stageOperations={getTemplateStageOperations(getTemplateStageType(
            currentTemplate?.stages.find(stage => stage.templateStageId === detailApplication.currentTemplateStageId)
              ?? detailApplication.stageRecords.find(record => record.endTime === null)
              ?? null,
            stages,
          ))}
          onClose={() => setDetailApplicationId(null)}
          onRefresh={refreshDetailApplication}
          showRefreshHint={detailHasExternalUpdate}
          refreshingLatest={detailRefreshingLatest}
          onRefreshLatest={refreshDetailApplication}
          onActionRequest={handleActionRequestFromDetail}
          onTaskModifyRequest={handleModifyTaskFromDetail}
          onSuccess={success}
          onError={showError}
        />
      )}

      {activeAction && (
        <ActionModal
          title={getApplicationOperationLabel(activeAction)}
          onClose={resetActionState}
          onSubmit={() => void handleSubmitAction()}
          submitting={submittingAction}
        >
          {activeAction === 'move_to_stage' && (
            <div className="form-item">
              <label className="form-label required">目标环节</label>
              <select className="select" style={{ width: '100%' }} value={moveToStageTarget} onChange={event => setMoveToStageTarget(event.target.value)}>
                <option value="">请选择</option>
                {stageTabs.filter(tab => tab.id !== 'archived').map(tab => (
                  <option key={tab.id} value={tab.id}>{tab.name}</option>
                ))}
              </select>
            </div>
          )}

          {activeAction === 'archive' && (
            <div className="form-item">
              <label className="form-label required">归档原因</label>
              <select className="select" style={{ width: '100%' }} value={archiveReason} onChange={event => setArchiveReason(event.target.value as ArchiveReason)}>
                {ARCHIVE_REASONS.map(reason => (
                  <option key={reason} value={reason}>{reason}</option>
                ))}
              </select>
            </div>
          )}

          {activeAction === 'initiate_screening' && (
            <>
              <div className="form-item">
                <label className="form-label required">推送面试官</label>
                <MultiSelectDropdown
                  options={screeningAssignees.map(user => ({ value: user.id, label: user.name }))}
                  selectedValues={screeningAssigneeIds}
                  onChange={setScreeningAssigneeIds}
                  placeholder="请选择面试官"
                />
              </div>
              <div className="form-item">
                <label className="form-label">备注说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={screeningNote} onChange={event => setScreeningNote(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'record_outreach' && (
            <>
              <div className="form-item">
                <label className="form-label required">建联状态</label>
                <select className="select" style={{ width: '100%' }} value={outreachStatus} onChange={event => setOutreachStatus(event.target.value as 'pending' | 'request_sent' | 'connected' | 'failed')}>
                  <option value="pending">待建联</option>
                  <option value="request_sent">好友请求已发送</option>
                  <option value="connected">已建联</option>
                  <option value="failed">建联失败</option>
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">意向结果</label>
                <select className="select" style={{ width: '100%' }} value={outreachIntentResult} onChange={event => setOutreachIntentResult(event.target.value as 'accepted' | 'rejected' | 'unknown')}>
                  <option value="accepted">接受</option>
                  <option value="rejected">拒绝</option>
                  <option value="unknown">未获取</option>
                </select>
              </div>
              <div className="form-item">
                <label className="form-label">建联备注</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={outreachRemark} onChange={event => setOutreachRemark(event.target.value)} placeholder={outreachStatus === 'failed' ? '建联失败时请填写原因' : '可选填写备注'} />
              </div>
            </>
          )}

          {activeAction === 'record_screening' && (
            <>
              <div className="form-item">
                <label className="form-label">筛选人</label>
                <MultiSelectDropdown
                  options={screeningAssignees.map(user => ({ value: user.id, label: user.name }))}
                  selectedValues={screeningAssigneeIds}
                  onChange={setScreeningAssigneeIds}
                  placeholder="请选择筛选人"
                />
              </div>
              <div className="form-item">
                <label className="form-label required">筛选状态</label>
                <select className="select" style={{ width: '100%' }} value={recordScreeningStatus} onChange={event => setRecordScreeningStatus(event.target.value as 'pending' | 'completed' | 'cancelled')}>
                  <option value="pending">待反馈</option>
                  <option value="completed">已完成</option>
                  <option value="cancelled">已取消</option>
                </select>
              </div>
              {recordScreeningStatus === 'completed' && (
                <>
                  <div className="form-item">
                    <label className="form-label required">筛选结果</label>
                    <select className="select" style={{ width: '100%' }} value={recordScreeningResult} onChange={event => setRecordScreeningResult(event.target.value as 'pass' | 'fail' | 'pending')}>
                      <option value="pass">通过</option>
                      <option value="fail">不通过</option>
                      <option value="pending">待定</option>
                    </select>
                  </div>
                  <div className="form-item">
                    <label className="form-label required">结果时间</label>
                    <input className="input" type="datetime-local" value={recordScreeningResultAt} onChange={event => setRecordScreeningResultAt(event.target.value)} />
                  </div>
                </>
              )}
              <div className="form-item">
                <label className="form-label">结果说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={screeningNote} onChange={event => setScreeningNote(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'schedule_interview' && (
            <>
              <div className="form-item">
                <label className="form-label required">面试记录</label>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={interviewRoundId}
                  onChange={event => {
                    const roundId = event.target.value
                    const round = rounds.find(item => item.id === roundId)
                    setInterviewRoundId(roundId)
                    if (round) {
                      setInterviewMethod(round.defaultInterviewMethod)
                      setInterviewDuration(String(round.defaultDuration))
                    }
                  }}
                >
                  <option value="">请选择</option>
                  {rounds.map(round => (
                    <option key={round.id} value={round.id}>{round.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">面试官</label>
                <MultiSelectDropdown
                  options={interviewerOptions.map(user => ({ value: user.id, label: user.name }))}
                  selectedValues={interviewerIds}
                  onChange={setInterviewerIds}
                  placeholder="请选择面试官"
                />
              </div>
              <div className="form-item">
                <label className="form-label required">面试方式</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(Object.entries(INTERVIEW_METHOD_LABELS) as Array<[InterviewMethod, string]>).map(([value, label]) => (
                    <button
                      key={value}
                      className="btn btn-default"
                      style={{
                        borderColor: interviewMethod === value ? 'var(--primary-color)' : undefined,
                        color: interviewMethod === value ? 'var(--primary-color)' : undefined,
                      }}
                      onClick={() => setInterviewMethod(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="form-item">
                <label className="form-label required">面试时间</label>
                <input className="input" type="datetime-local" value={interviewTime} onChange={event => setInterviewTime(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label required">面试时长（分钟）</label>
                <input className="input" type="number" min={1} value={interviewDuration} onChange={event => setInterviewDuration(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label required">面试评价表</label>
                <select className="select" style={{ width: '100%' }} value={interviewFormId} onChange={event => setInterviewFormId(event.target.value)}>
                  <option value="">请选择</option>
                  {forms.map(form => (
                    <option key={form.id} value={form.id}>{form.name}</option>
                  ))}
                </select>
              </div>
              {interviewMethod === 'Video' && (
                <div className="form-item">
                  <label className="form-label">会议链接</label>
                  <input className="input" value={meetingLink} onChange={event => setMeetingLink(event.target.value)} placeholder="请输入会议链接" />
                </div>
              )}
              {interviewMethod === 'Onsite' && (
                <div className="form-item">
                  <label className="form-label">会议地点</label>
                  <input className="input" value={meetingLocation} onChange={event => setMeetingLocation(event.target.value)} placeholder="请输入会议地点" />
                </div>
              )}
              <div className="form-item">
                <label className="form-label">备注说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={interviewNote} onChange={event => setInterviewNote(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'initiate_exam' && (
            <>
              <div className="form-item">
                <label className="form-label required">考评类型</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {([
                    ['written', '笔试'],
                    ['ai', 'AI面试'],
                  ] as const).map(([value, label]) => (
                    <button
                      key={value}
                      className="btn btn-default"
                      style={{
                        borderColor: examType === value ? 'var(--primary-color)' : undefined,
                        color: examType === value ? 'var(--primary-color)' : undefined,
                      }}
                      onClick={() => setExamType(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {examType === 'written' && (
                <>
                  <div className="form-item">
                    <label className="form-label required">试卷/题库</label>
                    <input className="input" value={examPaper} onChange={event => setExamPaper(event.target.value)} placeholder="请输入试卷/题库名称" />
                  </div>
                  <div className="form-item">
                    <label className="form-label required">考评时长（分钟）</label>
                    <input className="input" type="number" min={1} value={examDuration} onChange={event => setExamDuration(event.target.value)} />
                  </div>
                </>
              )}
              <div className="form-item">
                <label className="form-label required">考评截止时间</label>
                <input className="input" type="datetime-local" value={examDeadline} onChange={event => setExamDeadline(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'schedule_ai_interview' && (
            <>
              <div className="form-item">
                <label className="form-label required">AI面试类型</label>
                <input className="input" value={aiInterviewType} onChange={event => setAiInterviewType(event.target.value)} placeholder="请输入AI面试类型" />
              </div>
              <div className="form-item">
                <label className="form-label required">面试截止时间</label>
                <input className="input" type="datetime-local" value={aiInterviewDeadline} onChange={event => setAiInterviewDeadline(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label required">面试题库</label>
                <input className="input" value={aiQuestionBank} onChange={event => setAiQuestionBank(event.target.value)} placeholder="请输入题库名称" />
              </div>
            </>
          )}

          {activeAction === 'record_interview' && (
            <>
              <div className="form-item">
                <label className="form-label required">面试记录</label>
                <select className="select" style={{ width: '100%' }} value={interviewRoundId} onChange={event => setInterviewRoundId(event.target.value)}>
                  <option value="">请选择</option>
                  {rounds.map(round => (
                    <option key={round.id} value={round.id}>{round.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">面试官</label>
                <MultiSelectDropdown
                  options={interviewerOptions.map(user => ({ value: user.id, label: user.name }))}
                  selectedValues={interviewerIds}
                  onChange={setInterviewerIds}
                  placeholder="请选择面试官"
                />
              </div>
              <div className="form-item">
                <label className="form-label required">面试方式</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(Object.entries(INTERVIEW_METHOD_LABELS) as Array<[InterviewMethod, string]>).map(([value, label]) => (
                    <button
                      key={value}
                      className="btn btn-default"
                      style={{
                        borderColor: interviewMethod === value ? 'var(--primary-color)' : undefined,
                        color: interviewMethod === value ? 'var(--primary-color)' : undefined,
                      }}
                      onClick={() => setInterviewMethod(value)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="form-item">
                <label className="form-label required">面试时间</label>
                <input className="input" type="datetime-local" value={interviewTime} onChange={event => setInterviewTime(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label required">面试时长（分钟）</label>
                <input className="input" type="number" min={1} value={interviewDuration} onChange={event => setInterviewDuration(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label required">面试评价表</label>
                <select className="select" style={{ width: '100%' }} value={interviewFormId} onChange={event => setInterviewFormId(event.target.value)}>
                  <option value="">请选择</option>
                  {forms.map(form => (
                    <option key={form.id} value={form.id}>{form.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">面试状态</label>
                <select className="select" style={{ width: '100%' }} value={recordInterviewStatus} onChange={event => setRecordInterviewStatus(event.target.value as 'scheduled' | 'completed' | 'cancelled')}>
                  <option value="scheduled">已安排</option>
                  <option value="completed">已完成</option>
                  <option value="cancelled">已取消</option>
                </select>
              </div>
              {recordInterviewStatus === 'completed' && (
                <>
                  <div className="form-item">
                    <label className="form-label required">面试结果</label>
                    <select className="select" style={{ width: '100%' }} value={recordInterviewResult} onChange={event => setRecordInterviewResult(event.target.value as 'pass' | 'fail' | 'pending' | 'no_show')}>
                      <option value="pass">通过</option>
                      <option value="fail">不通过</option>
                      <option value="pending">待定</option>
                      <option value="no_show">未到面</option>
                    </select>
                  </div>
                  <div className="form-item">
                    <label className="form-label required">结果时间</label>
                    <input className="input" type="datetime-local" value={recordInterviewResultAt} onChange={event => setRecordInterviewResultAt(event.target.value)} />
                  </div>
                </>
              )}
              {interviewMethod === 'Video' && (
                <div className="form-item">
                  <label className="form-label">会议链接</label>
                  <input className="input" value={meetingLink} onChange={event => setMeetingLink(event.target.value)} placeholder="请输入会议链接" />
                </div>
              )}
              {interviewMethod === 'Onsite' && (
                <div className="form-item">
                  <label className="form-label">会议地点</label>
                  <input className="input" value={meetingLocation} onChange={event => setMeetingLocation(event.target.value)} placeholder="请输入会议地点" />
                </div>
              )}
              <div className="form-item">
                <label className="form-label">结果说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={interviewNote} onChange={event => setInterviewNote(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'mark_offer_status' && (
            <>
              <div className="form-item">
                <label className="form-label required">Offer发送状态</label>
                <select className="select" style={{ width: '100%' }} value={offerSendStatus} onChange={event => setOfferSendStatus(event.target.value as 'pending' | 'sent' | 'cancelled')}>
                  {OFFER_SEND_STATUS_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              {offerSendStatus === 'sent' && (
                <div className="form-item">
                  <label className="form-label required">Offer发送时间</label>
                  <input className="input" type="datetime-local" value={offerSentAt} onChange={event => setOfferSentAt(event.target.value)} />
                </div>
              )}
              <div className="form-item">
                <label className="form-label required">候选人答复结果</label>
                <select
                  className="select"
                  style={{ width: '100%' }}
                  value={offerSendStatus === 'sent' ? offerResponseResult : 'pending'}
                  onChange={event => setOfferResponseResult(event.target.value as 'pending' | 'accepted' | 'rejected')}
                  disabled={offerSendStatus !== 'sent'}
                >
                  {OFFER_RESPONSE_RESULT_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              {offerSendStatus === 'sent' && (offerResponseResult === 'accepted' || offerResponseResult === 'rejected') && (
                <div className="form-item">
                  <label className="form-label required">候选人答复时间</label>
                  <input className="input" type="datetime-local" value={offerResponseAt} onChange={event => setOfferResponseAt(event.target.value)} />
                </div>
              )}
              <div className="form-item">
                <label className="form-label">备注说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={offerNote} onChange={event => setOfferNote(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'mark_onboard_status' && (
            <>
              <div className="form-item">
                <label className="form-label required">入职状态</label>
                <select className="select" style={{ width: '100%' }} value={onboardStatus} onChange={event => setOnboardStatus(event.target.value as Exclude<OnboardingStatus, null>)}>
                  {ONBOARD_STATUS_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">状态变更时间</label>
                <input className="input" type="date" value={onboardMarkedAt} onChange={event => setOnboardMarkedAt(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label">备注说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={onboardNote} onChange={event => setOnboardNote(event.target.value)} />
              </div>
            </>
          )}

          {activeAction === 'mark_probation_status' && (
            <>
              <div className="form-item">
                <label className="form-label required">过保/转正状态</label>
                <select className="select" style={{ width: '100%' }} value={probationStatus} onChange={event => setProbationStatus(event.target.value as Exclude<ProbationStatus, null>)}>
                  {PROBATION_STATUS_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-item">
                <label className="form-label required">状态变更时间</label>
                <input className="input" type="date" value={probationMarkedAt} onChange={event => setProbationMarkedAt(event.target.value)} />
              </div>
              <div className="form-item">
                <label className="form-label">备注说明</label>
                <textarea className="input" style={{ height: 90, resize: 'vertical', paddingTop: 8 }} value={probationNote} onChange={event => setProbationNote(event.target.value)} />
              </div>
            </>
          )}
        </ActionModal>
      )}

      {currentPosition && (
        <CreateApplicationModal
          open={showCreateModal}
          jobName={currentPosition.name}
          existingApplications={applications}
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateApplication}
          onError={showError}
        />
      )}
    </div>
  )
}

const ActionModal: React.FC<{
  title: string
  submitting: boolean
  onClose: () => void
  onSubmit: () => void
  children: React.ReactNode
}> = ({ title, submitting, onClose, onSubmit, children }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal" style={{ width: 640, maxWidth: '92vw' }} onClick={event => event.stopPropagation()}>
      <div className="modal-title">{title}</div>
      <div className="modal-body">{children}</div>
      <div className="modal-footer">
        <button className="btn btn-default" onClick={onClose}>取消</button>
        <button className="btn btn-primary" onClick={onSubmit} disabled={submitting}>
          {submitting ? '提交中...' : '确定'}
        </button>
      </div>
    </div>
  </div>
)

const renderField = (application: Application, field: string) => {
  if (field === 'candidateName') {
    return <span style={{ fontWeight: 500, color: 'var(--primary-color)' }}>{application.candidateName}</span>
  }

  if (field === 'assessmentReport') {
    const reportUrl = getLatestExamRecord(application)?.reportUrl
    if (!reportUrl) return '-'

    return (
      <a
        href={reportUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={event => event.stopPropagation()}
        style={{ color: 'var(--primary-color)', textDecoration: 'none' }}
      >
        查看报告
      </a>
    )
  }

  if (field === 'tags') {
    const tags = [...application.attributes, ...application.risks]
    if (tags.length === 0) return '-'
    const visible = tags.slice(0, 3)
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
        {visible.map(tag => <span key={tag} className="tag tag-default">{tag}</span>)}
        {tags.length > 3 && <span className="tag tag-default">+{tags.length - 3}</span>}
      </div>
    )
  }

  return getApplicationFieldValue(application, field)
}

export default ApplicationListPage
