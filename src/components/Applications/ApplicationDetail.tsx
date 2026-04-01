import React, { useEffect, useMemo, useState } from 'react'
import {
  assessmentStatusLabel,
  assessmentTypeLabel,
  canViewApplication,
  formatDateTime,
  formatDateTimeRange,
  offerResponseResultLabel,
  offerSendStatusLabel,
  onboardingStatusLabel,
  probationStatusLabel,
  screeningResultLabel,
} from '../../mock/domain'
import { mockStore } from '../../mock/store'
import { useApplicationStore } from '../../store/useApplicationStore'
import { useAuthStore } from '../../store/useAuthStore'
import { useTaskStore } from '../../store/useTaskStore'
import type {
  Application,
  ExamRecord,
  InterviewRecord,
  OfferRecord,
  OnboardingRecord,
  ProbationRecord,
  ScreeningRecord,
} from '../../typings/application'
import type { Task } from '../../typings/task'
import { CandidateInfoView, CandidateOverview, ResumePreview } from './CandidatePanels'
import {
  APPLICATION_OPERATION_META,
  getApplicationOperationLabel,
  type ApplicationOperationId,
} from './applicationOperationMeta'

interface Props {
  application: Application
  stageOperations: string[]
  onClose: () => void
  onRefresh: () => Promise<void>
  showRefreshHint?: boolean
  refreshingLatest?: boolean
  onRefreshLatest?: () => Promise<void>
  onActionRequest: (operation: ApplicationOperationId, application: Application) => void
  onTaskModifyRequest: (task: Task) => void
  onSuccess: (message: string) => void
  onError: (message: string) => void
}

type TabKey = 'progress' | 'info' | 'resume' | 'timeline'

interface TimelineItem {
  id: string
  createdAt: string
  initiator: string
  taskType: string
  feedbackBy: string
  feedbackAt: string
  result?: string
  currentStatus?: string
  currentStatusClassName?: string
  canViewDetail?: boolean
  detailTitle?: string
  detailFields?: Array<{ label: string; value: React.ReactNode }>
}

interface CandidateInfoDraft {
  candidateName: string
  gender: Application['gender']
  age: number
  education: string
  phone: string
  email: string
  school: string
  major: string
  isFullTime: boolean
}

interface RecordProgressItem {
  id: string
  tagLabel: string
  tagClassName: string
  title: string
  ownerName: string
  status: string
  statusClassName: string
  hint: string
  markedAt: string
}

type ProgressEntry =
  | {
      kind: 'record'
      id: string
      sortTime: string
      record: RecordProgressItem
    }
  | {
      kind: 'task'
      id: string
      sortTime: string
      task: Task
    }

const TASK_TYPE_LABELS: Record<Task['type'], string> = {
  screening: '筛选任务',
  interview: '面试任务',
}

const TASK_STATUS_LABELS: Record<Task['status'], string> = {
  pending: '待处理',
  in_progress: '进行中',
  completed: '已完成',
  cancelled: '已取消',
}

const getTaskStatusMeta = (status?: Task['status'] | null) => {
  if (!status) return null
  return {
    label: TASK_STATUS_LABELS[status],
    className: (
      status === 'completed'
        ? 'tag-success'
        : status === 'in_progress'
          ? 'tag-primary'
          : status === 'cancelled'
            ? 'tag-default'
            : 'tag-warning'
    ),
  }
}

const getBusinessStatusMeta = (status: string) => {
  if (status === '待发 Offer' || status === '待入职' || status === '待转正') {
    return 'tag-warning'
  }
  if (status === '已发' || status === '进行中') {
    return 'tag-primary'
  }
  if (status === '已接受' || status === '已入职' || status === '已转正') {
    return 'tag-success'
  }
  if (status === '已拒绝' || status === '已取消' || status === '未报到' || status === '已离职') {
    return 'tag-default'
  }
  return 'tag-default'
}

const buildScreeningTimeline = (record: ScreeningRecord, tasks: Task[]): TimelineItem[] => {
  if (record.finalResult || record.status || record.resultAt) {
    return [{
      id: record.id,
      createdAt: record.createdAt,
      initiator: record.createdByName,
      taskType: '简历筛选',
      feedbackBy: record.createdByName,
      feedbackAt: formatDateTime(record.resultAt ?? record.updatedAt),
      result: screeningResultLabel(record.finalResult ?? null),
      currentStatus: record.status === 'completed' ? '已完成' : record.status === 'cancelled' ? '已取消' : '待反馈',
      currentStatusClassName: record.status === 'completed' ? 'tag-success' : record.status === 'cancelled' ? 'tag-default' : 'tag-warning',
    }]
  }

  return record.feedbacks.length === 0
    ? [{
        id: record.id,
        createdAt: record.createdAt,
        initiator: record.createdByName,
        taskType: '简历筛选',
        feedbackBy: '-',
        feedbackAt: '-',
        result: '-',
      }]
    : record.feedbacks.map(feedback => {
        const taskStatus = getTaskStatusMeta(tasks.find(task => task.id === feedback.taskId)?.status ?? null)
        return {
          id: `${record.id}-${feedback.taskId}`,
          createdAt: record.createdAt,
          initiator: record.createdByName,
          taskType: '简历筛选',
          feedbackBy: feedback.assigneeName,
          feedbackAt: formatDateTime(feedback.submittedAt),
          result: screeningResultLabel(feedback.result),
          currentStatus: taskStatus?.label,
          currentStatusClassName: taskStatus?.className,
        }
      })
}

const buildExamTimeline = (record: ExamRecord): TimelineItem => ({
  id: record.id,
  createdAt: record.createdAt,
  initiator: record.createdByName,
  taskType: '考评',
  feedbackBy: record.createdByName,
  feedbackAt: formatDateTime(record.completedAt ?? record.updatedAt),
  result: assessmentStatusLabel(record.status),
  canViewDetail: true,
  detailTitle: '考评详情',
  detailFields: [
    { label: '考评类型', value: assessmentTypeLabel(record.examType) },
    { label: '发起时间', value: formatDateTime(record.createdAt) },
    { label: '截止时间', value: formatDateTime(record.deadline) },
    { label: '考生完成时间', value: formatDateTime(record.completedAt) },
    { label: '考评得分', value: record.score === null || record.score === undefined ? '-' : String(record.score) },
    {
      label: '考评报告',
      value: record.reportUrl ? (
        <a href={record.reportUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary-color)', textDecoration: 'none' }}>
          查看报告
        </a>
      ) : '-',
    },
    { label: '状态', value: assessmentStatusLabel(record.status) },
    { label: '备注', value: record.remark || '-' },
  ],
})

const buildInterviewTimeline = (record: InterviewRecord, tasks: Task[]): TimelineItem[] => {
  if (record.finalResult || record.resultAt) {
    const resultLabel = record.finalResult === 'pass'
      ? '通过'
      : record.finalResult === 'fail'
        ? '不通过'
        : record.finalResult === 'pending'
          ? '待定'
          : record.finalResult === 'no_show'
            ? '未到面'
            : '-'

    return [{
      id: record.id,
      createdAt: record.createdAt,
      initiator: record.createdByName,
      taskType: '面试',
      feedbackBy: record.createdByName,
      feedbackAt: formatDateTime(record.resultAt ?? record.updatedAt),
      result: resultLabel,
      currentStatus: record.status === 'completed' ? '已完成' : record.status === 'cancelled' ? '已取消' : '已安排',
      currentStatusClassName: record.status === 'completed' ? 'tag-success' : record.status === 'cancelled' ? 'tag-default' : 'tag-primary',
      canViewDetail: true,
      detailTitle: `${record.roundName}详情`,
      detailFields: [
        { label: '面试轮次', value: record.roundName },
        { label: '面试时间', value: formatDateTimeRange(record.scheduledStart, record.scheduledEnd) },
        { label: '面试方式', value: record.interviewMethod === 'Video' ? '视频' : record.interviewMethod === 'Phone' ? '电话' : '现场' },
        { label: '面试官', value: record.interviewers.map(item => item.interviewerName).join('、') || '-' },
        { label: '面试状态', value: record.status === 'completed' ? '已完成' : record.status === 'cancelled' ? '已取消' : '已安排' },
        { label: '面试结果', value: resultLabel },
        { label: '会议链接/地点', value: record.meetingLink || record.meetingLocation || '-' },
        { label: '结果说明', value: record.note || '-' },
      ],
    }]
  }

  return record.evaluations.length === 0
    ? [{
        id: record.id,
        createdAt: record.createdAt,
        initiator: record.createdByName,
        taskType: '面试',
        feedbackBy: '-',
        feedbackAt: '-',
        result: '-',
        canViewDetail: true,
        detailTitle: `${record.roundName}详情`,
        detailFields: [
          { label: '面试轮次', value: record.roundName },
          { label: '面试时间', value: formatDateTimeRange(record.scheduledStart, record.scheduledEnd) },
          { label: '面试方式', value: record.interviewMethod === 'Video' ? '视频' : record.interviewMethod === 'Phone' ? '电话' : '现场' },
          { label: '面试官', value: record.interviewers.map(item => item.interviewerName).join('、') || '-' },
          { label: '会议链接/地点', value: record.meetingLink || record.meetingLocation || '-' },
          { label: '综合评价', value: '-' },
        ],
      }]
    : record.evaluations.map(evaluation => {
        const taskStatus = getTaskStatusMeta(tasks.find(task => task.id === evaluation.taskId)?.status ?? null)
        return {
          id: `${record.id}-${evaluation.taskId}`,
          createdAt: record.createdAt,
          initiator: record.createdByName,
          taskType: '面试',
          feedbackBy: evaluation.interviewerName,
          feedbackAt: formatDateTime(evaluation.submittedAt),
          result: evaluation.conclusion ?? '-',
          currentStatus: taskStatus?.label,
          currentStatusClassName: taskStatus?.className,
          canViewDetail: true,
          detailTitle: `${record.roundName}详情`,
          detailFields: [
            { label: '面试轮次', value: record.roundName },
            { label: '面试时间', value: formatDateTimeRange(record.scheduledStart, record.scheduledEnd) },
            { label: '面试方式', value: record.interviewMethod === 'Video' ? '视频' : record.interviewMethod === 'Phone' ? '电话' : '现场' },
            { label: '面试官', value: evaluation.interviewerName },
            { label: '当前状态', value: taskStatus?.label ?? '-' },
            { label: '会议链接/地点', value: record.meetingLink || record.meetingLocation || '-' },
            { label: '面试结论', value: evaluation.conclusion ?? '-' },
            { label: '综合评价', value: evaluation.summary || '-' },
            {
              label: '维度评分',
              value: Object.entries(evaluation.dimensionScores).length === 0
                ? '-'
                : Object.entries(evaluation.dimensionScores)
                    .map(([dimensionId, value]) => {
                      const label = record.evaluationFormSnapshot.dimensions.find(item => item.id === dimensionId)?.name ?? dimensionId
                      return `${label}: ${value}`
                    })
                    .join('；'),
            },
          ],
        }
      })
}

const buildOfferTimeline = (record: OfferRecord): TimelineItem => ({
  id: record.id,
  createdAt: record.markedAt,
  initiator: record.operatorName,
  taskType: 'Offer',
  feedbackBy: record.operatorName,
  feedbackAt: formatDateTime(record.markedAt),
  currentStatus: `${offerSendStatusLabel(record.sendStatus ?? null)} / ${offerResponseResultLabel(record.responseResult ?? null)}`,
  currentStatusClassName: getBusinessStatusMeta(offerResponseResultLabel(record.responseResult ?? null)),
  canViewDetail: true,
  detailTitle: 'Offer详情',
  detailFields: [
    { label: 'Offer发送状态', value: offerSendStatusLabel(record.sendStatus ?? null) },
    { label: 'Offer发送时间', value: formatDateTime(record.sentAt) },
    { label: '候选人答复结果', value: offerResponseResultLabel(record.responseResult ?? null) },
    { label: '候选人答复时间', value: formatDateTime(record.responseAt) },
    { label: '备注说明', value: record.note || '-' },
  ],
})

const buildOnboardingTimeline = (record: OnboardingRecord): TimelineItem => ({
  id: record.id,
  createdAt: record.markedAt,
  initiator: record.operatorName,
  taskType: '入职',
  feedbackBy: record.operatorName,
  feedbackAt: formatDateTime(record.markedAt),
  currentStatus: onboardingStatusLabel(record.status),
  currentStatusClassName: getBusinessStatusMeta(onboardingStatusLabel(record.status)),
})

const buildProbationTimeline = (record: ProbationRecord): TimelineItem => ({
  id: record.id,
  createdAt: record.markedAt,
  initiator: record.operatorName,
  taskType: '转正/过保',
  feedbackBy: record.operatorName,
  feedbackAt: formatDateTime(record.markedAt),
  currentStatus: probationStatusLabel(record.status),
  currentStatusClassName: getBusinessStatusMeta(probationStatusLabel(record.status)),
})

const normalizeOfferTimelineRecords = (records: OfferRecord[]): OfferRecord[] => {
  const sortedRecords = [...records].sort((left, right) => left.markedAt.localeCompare(right.markedAt))
  const normalized: OfferRecord[] = []

  sortedRecords.forEach(record => {
    const previous = normalized.at(-1)
    const previousIsActive = previous ? (previous.status === 'pending' || previous.status === 'sent') : false

    if (previousIsActive) {
      normalized[normalized.length - 1] = record
      return
    }

    normalized.push(record)
  })

  return normalized
}

const getLatestMarkedRecord = <T extends { markedAt: string }>(records: T[]): T | null => (
  [...records].sort((left, right) => left.markedAt.localeCompare(right.markedAt)).at(-1) ?? null
)

const ApplicationDetail: React.FC<Props> = ({
  application,
  stageOperations,
  onClose,
  onRefresh,
  showRefreshHint = false,
  refreshingLatest = false,
  onRefreshLatest,
  onActionRequest,
  onTaskModifyRequest,
  onSuccess,
  onError,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('progress')
  const [showMore, setShowMore] = useState(false)
  const [infoEditMode, setInfoEditMode] = useState(false)
  const [savingInfo, setSavingInfo] = useState(false)
  const [uploadingResume, setUploadingResume] = useState(false)
  const [timelineDetail, setTimelineDetail] = useState<TimelineItem | null>(null)
  const [infoDraft, setInfoDraft] = useState<CandidateInfoDraft>({
    candidateName: application.candidateName,
    gender: application.gender,
    age: application.age,
    education: application.education,
    phone: application.phone,
    email: application.email ?? '',
    school: application.school ?? '',
    major: application.major ?? '',
    isFullTime: application.isFullTime,
  })
  const tasks = useTaskStore(state => state.tasks)
  const cancelTask = useTaskStore(state => state.cancel)
  const updateCandidateProfile = useApplicationStore(state => state.updateCandidateProfile)
  const updateResume = useApplicationStore(state => state.updateResume)
  const currentUser = useAuthStore(state => state.currentUser)

  useEffect(() => {
    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [onClose])

  useEffect(() => {
    setInfoDraft({
      candidateName: application.candidateName,
      gender: application.gender,
      age: application.age,
      education: application.education,
      phone: application.phone,
      email: application.email ?? '',
      school: application.school ?? '',
      major: application.major ?? '',
      isFullTime: application.isFullTime,
    })
    setInfoEditMode(false)
  }, [application])

  const actionOperations = useMemo(
    () => stageOperations.filter((operation): operation is ApplicationOperationId => operation in APPLICATION_OPERATION_META),
    [stageOperations],
  )

  const mainOperations = actionOperations.slice(0, 3)
  const moreOperations = actionOperations.slice(3)

  const applicationTasks = useMemo(() => {
    return tasks
      .filter(task => task.applicationId === application.id)
      .filter(task => task.status === 'pending' || task.status === 'in_progress')
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  }, [application.id, tasks])

  const recordProgressItems = useMemo(() => {
    const items: RecordProgressItem[] = []
    const latestScreeningRecord = [...application.screeningRecords].sort((left, right) => left.updatedAt.localeCompare(right.updatedAt)).at(-1) ?? null
    const latestInterviewRecord = [...application.interviewRecords].sort((left, right) => left.updatedAt.localeCompare(right.updatedAt)).at(-1) ?? null
    const latestOfferRecord = normalizeOfferTimelineRecords(application.offerRecords).at(-1) ?? null
    const latestOnboardingRecord = getLatestMarkedRecord(application.onboardingRecords)
    const latestProbationRecord = getLatestMarkedRecord(application.probationRecords)

    if (latestScreeningRecord && latestScreeningRecord.status !== 'completed' && latestScreeningRecord.status !== 'cancelled') {
      items.push({
        id: latestScreeningRecord.id,
        tagLabel: '筛选',
        tagClassName: 'tag-info',
        title: '筛选记录',
        ownerName: latestScreeningRecord.createdByName,
        status: latestScreeningRecord.status === 'partial' ? '进行中' : '待反馈',
        statusClassName: latestScreeningRecord.status === 'partial' ? 'tag-primary' : 'tag-warning',
        hint: '当前还没有完成，可继续记录筛选结果。',
        markedAt: latestScreeningRecord.resultAt ?? latestScreeningRecord.updatedAt,
      })
    }

    if (latestInterviewRecord && latestInterviewRecord.status !== 'completed' && latestInterviewRecord.status !== 'cancelled') {
      items.push({
        id: latestInterviewRecord.id,
        tagLabel: '面试',
        tagClassName: 'tag-primary',
        title: latestInterviewRecord.roundName || '面试记录',
        ownerName: latestInterviewRecord.createdByName,
        status: latestInterviewRecord.status === 'scheduled' ? '已安排' : latestInterviewRecord.status,
        statusClassName: latestInterviewRecord.status === 'scheduled' ? 'tag-primary' : 'tag-default',
        hint: '当前还没有完成，可继续记录面试结果。',
        markedAt: latestInterviewRecord.resultAt ?? latestInterviewRecord.updatedAt,
      })
    }
    if (latestOfferRecord?.status === 'pending') {
      items.push({
        id: latestOfferRecord.id,
        tagLabel: 'Offer',
        tagClassName: 'tag-primary',
        title: 'Offer 记录',
        ownerName: latestOfferRecord.operatorName,
        status: `${offerSendStatusLabel(latestOfferRecord.sendStatus ?? null)} / ${offerResponseResultLabel(latestOfferRecord.responseResult ?? null)}`,
        statusClassName: 'tag-warning',
        hint: '当前还没有完成，请继续在申请侧标记 Offer 状态。',
        markedAt: latestOfferRecord.markedAt,
      })
    }

    if (latestOnboardingRecord?.status === 'pending') {
      items.push({
        id: latestOnboardingRecord.id,
        tagLabel: '入职',
        tagClassName: 'tag-info',
        title: '入职记录',
        ownerName: latestOnboardingRecord.operatorName,
        status: onboardingStatusLabel(latestOnboardingRecord.status),
        statusClassName: 'tag-warning',
        hint: '当前还没有完成，请继续在申请侧标记入职状态。',
        markedAt: latestOnboardingRecord.markedAt,
      })
    }

    if (latestProbationRecord?.status === 'pending') {
      items.push({
        id: latestProbationRecord.id,
        tagLabel: '转正/过保',
        tagClassName: 'tag-default',
        title: '转正/过保记录',
        ownerName: latestProbationRecord.operatorName,
        status: probationStatusLabel(latestProbationRecord.status),
        statusClassName: 'tag-warning',
        hint: '当前还没有完成，请继续在申请侧标记转正/过保状态。',
        markedAt: latestProbationRecord.markedAt,
      })
    }

    return items.sort((left, right) => right.markedAt.localeCompare(left.markedAt))
  }, [
    application.screeningRecords,
    application.interviewRecords,
    application.offerRecords,
    application.onboardingRecords,
    application.probationRecords,
  ])

  const timelineItems = useMemo(() => {
    const items: TimelineItem[] = []
    application.screeningRecords.forEach(record => items.push(...buildScreeningTimeline(record, tasks)))
    application.examRecords.forEach(record => items.push(buildExamTimeline(record)))
    application.interviewRecords.forEach(record => items.push(...buildInterviewTimeline(record, tasks)))
    normalizeOfferTimelineRecords(application.offerRecords).forEach(record => items.push(buildOfferTimeline(record)))

    const latestOnboardingRecord = getLatestMarkedRecord(application.onboardingRecords)
    if (latestOnboardingRecord) {
      items.push(buildOnboardingTimeline(latestOnboardingRecord))
    }

    const latestProbationRecord = getLatestMarkedRecord(application.probationRecords)
    if (latestProbationRecord) {
      items.push(buildProbationTimeline(latestProbationRecord))
    }

    return items.sort((left, right) => left.createdAt.localeCompare(right.createdAt))
  }, [application, tasks])

  const interactions = useMemo(
    () => [...application.interactions].sort((left, right) => left.createdAt.localeCompare(right.createdAt)),
    [application.interactions],
  )

  const canOpenDetail = useMemo(() => {
    const position = mockStore.getPositions().find(item => item.id === application.jobId)
    return canViewApplication(currentUser, application, position)
  }, [application, currentUser])

  const handleCancelTask = async (task: Task) => {
    const reason = window.prompt('请输入取消原因', 'HR取消任务')?.trim()
    if (!reason) return

    try {
      await cancelTask(task.id, reason)
      await onRefresh()
      onSuccess('任务已取消')
    } catch (error) {
      onError(error instanceof Error ? error.message : '取消失败')
    }
  }

  const handleSaveCandidateInfo = async () => {
    if (!infoDraft.candidateName.trim()) {
      onError('操作失败：候选人姓名不能为空')
      return
    }
    if (!infoDraft.phone.trim()) {
      onError('操作失败：手机号不能为空')
      return
    }
    if (!infoDraft.education.trim()) {
      onError('操作失败：学历不能为空')
      return
    }

    setSavingInfo(true)
    try {
      await updateCandidateProfile(application.id, {
        candidateName: infoDraft.candidateName.trim(),
        gender: infoDraft.gender,
        age: infoDraft.age,
        phone: infoDraft.phone.trim(),
        email: infoDraft.email.trim(),
        education: infoDraft.education.trim(),
        school: infoDraft.school.trim(),
        major: infoDraft.major.trim(),
        isFullTime: infoDraft.isFullTime,
      })
      await onRefresh()
      setInfoEditMode(false)
      onSuccess('保存成功')
    } catch (error) {
      onError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    } finally {
      setSavingInfo(false)
    }
  }

  const handleResumeUpload = async (file: File) => {
    const lowerName = file.name.toLowerCase()
    const fileSizeInMb = Number((file.size / 1024 / 1024).toFixed(2))
    const isPdf = lowerName.endsWith('.pdf')
    const isWord = lowerName.endsWith('.doc') || lowerName.endsWith('.docx')
    const isImage = file.type.startsWith('image/')

    if (!isPdf && !isWord && !isImage) {
      onError('操作失败：仅支持 PDF、Word、图片格式')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      onError('操作失败：文件大小不能超过10MB')
      return
    }

    setUploadingResume(true)
    try {
      await updateResume(application.id, {
        fileName: file.name,
        fileType: isPdf ? 'pdf' : isWord ? 'word' : 'image',
        fileSizeInMb,
        previewText: `已上传附件简历：${file.name}\n\n当前为模拟预览模式，文件元数据已更新，可继续在此 Tab 中查看附件信息。`,
      })
      await onRefresh()
      onSuccess('保存成功')
    } catch (error) {
      onError(error instanceof Error ? `操作失败：${error.message}` : '操作失败')
    } finally {
      setUploadingResume(false)
    }
  }

  if (!canOpenDetail) {
    return (
      <>
        <div className="drawer-overlay" onClick={onClose} />
        <div className="drawer" style={{ width: 480, display: 'flex', flexDirection: 'column', padding: 0 }}>
          <div className="drawer-header">
            <span className="drawer-title">无权限</span>
            <button className="btn btn-link" style={{ fontSize: 20 }} onClick={onClose}>×</button>
          </div>
          <div className="drawer-body">
            当前用户无权查看该申请详情。
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <div className="drawer" style={{ width: '76vw', maxWidth: 1180, display: 'flex', flexDirection: 'column', padding: 0 }}>
        <div style={{
          padding: '12px 20px',
          borderBottom: '1px solid var(--border-color-soft)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexShrink: 0,
          background: '#fff',
        }}>
          <span style={{ fontWeight: 500, fontSize: 15 }}>{application.candidateName}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {mainOperations.map(operation => (
              <button
                key={operation}
                className="btn btn-default"
                style={{ height: 30, fontSize: 13 }}
                onClick={() => onActionRequest(operation, application)}
              >
                {getApplicationOperationLabel(operation)}
              </button>
            ))}
            {moreOperations.length > 0 && (
              <div style={{ position: 'relative' }}>
                <button
                  className="btn btn-default"
                  style={{ height: 30, fontSize: 13 }}
                  onClick={() => setShowMore(current => !current)}
                >
                  更多 ▾
                </button>
                {showMore && (
                  <div style={{
                    position: 'absolute',
                    right: 0,
                    top: 34,
                    background: '#fff',
                    border: '1px solid var(--border-color)',
                    borderRadius: 8,
                    padding: '4px 0',
                    zIndex: 300,
                    minWidth: 148,
                    boxShadow: 'var(--shadow-card)',
                  }}>
                    {moreOperations.map(operation => (
                      <button
                        key={operation}
                        className="btn btn-link"
                        style={{
                          width: '100%',
                          justifyContent: 'flex-start',
                          padding: '8px 16px',
                          color: APPLICATION_OPERATION_META[operation].danger ? 'var(--color-error)' : 'var(--text-primary)',
                        }}
                        onClick={() => {
                          setShowMore(false)
                          onActionRequest(operation, application)
                        }}
                      >
                        {getApplicationOperationLabel(operation)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <button className="btn btn-link" style={{ fontSize: 20 }} onClick={onClose}>×</button>
          </div>
        </div>

        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          <div style={{ flex: '0 0 60%', borderRight: '1px solid var(--border-color-soft)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <CandidateOverview application={application} />

            <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color-soft)', flexShrink: 0 }}>
              {([
                ['progress', '当前进展'],
                ['info', '候选人信息'],
                ['resume', '附件简历'],
                ['timeline', '申请过程'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  style={{
                    padding: '10px 16px',
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: activeTab === key ? 500 : 400,
                    color: activeTab === key ? 'var(--primary-color)' : 'var(--text-secondary)',
                    borderBottom: activeTab === key ? '2px solid var(--primary-color)' : '2px solid transparent',
                    marginBottom: -1,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
              <div className="panel-fade-in">
              {activeTab === 'progress' && (
                <ProgressTab
                  tasks={applicationTasks}
                  records={recordProgressItems}
                  onCancelTask={handleCancelTask}
                  onModifyTask={onTaskModifyRequest}
                />
              )}
              {activeTab === 'info' && (
                <CandidateInfoView
                  application={application}
                  editable={infoEditMode}
                  draft={infoDraft}
                  saving={savingInfo}
                  onEdit={() => setInfoEditMode(true)}
                  onCancel={() => {
                    setInfoEditMode(false)
                    setInfoDraft({
                      candidateName: application.candidateName,
                      gender: application.gender,
                      age: application.age,
                      education: application.education,
                      phone: application.phone,
                      email: application.email ?? '',
                      school: application.school ?? '',
                      major: application.major ?? '',
                      isFullTime: application.isFullTime,
                    })
                  }}
                  onSave={() => void handleSaveCandidateInfo()}
                  onDraftChange={patch => setInfoDraft(current => ({ ...current, ...patch }))}
                />
              )}
              {activeTab === 'resume' && (
                <ResumePreview
                  application={application}
                  uploading={uploadingResume}
                  onUpload={file => void handleResumeUpload(file)}
                />
              )}
              {activeTab === 'timeline' && (
                <TimelineTab
                  items={timelineItems}
                  onViewDetail={item => setTimelineDetail(item)}
                />
              )}
              </div>
            </div>
          </div>

          <div style={{ flex: '0 0 40%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {showRefreshHint && onRefreshLatest && (
              <div style={{
                padding: '10px 16px',
                borderBottom: '1px solid var(--border-color-soft)',
                background: 'var(--primary-bg-light)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                fontSize: 13,
                flexShrink: 0,
              }}
              >
                <span>检测到申请数据已变更，可刷新查看最新进展和互动记录。</span>
                <button className="btn btn-default" style={{ height: 28, fontSize: 12 }} onClick={() => void onRefreshLatest()} disabled={refreshingLatest}>
                  {refreshingLatest ? '刷新中...' : '刷新'}
                </button>
              </div>
            )}
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color-soft)', fontSize: 14, fontWeight: 500, flexShrink: 0 }}>
              互动记录
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {interactions.length === 0 ? (
                <div className="empty">暂无互动记录</div>
              ) : interactions.map(item => (
                <div
                  key={item.id}
                  style={{
                    background: item.type === 'internal_note' ? '#fff7e6' : 'var(--primary-bg-light)',
                    border: `1px solid ${item.type === 'internal_note' ? '#ffd591' : 'var(--primary-selected-bg)'}`,
                    borderRadius: 8,
                    padding: '10px 12px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 12, color: 'var(--text-tertiary)' }}>
                    <span>{item.type === 'internal_note' ? '📝 内部备注' : `💬 ${item.channel}`}</span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{item.content}</div>
                </div>
              ))}
            </div>
            <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-color-soft)', flexShrink: 0 }}>
              <textarea
                className="input"
                style={{ width: '100%', height: 72, resize: 'none', paddingTop: 8, marginBottom: 8 }}
                placeholder="输入消息...（本期仅展示，不支持发送）"
                disabled
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button className="btn btn-default" style={{ height: 28, fontSize: 12 }} disabled>@成员</button>
                  <button className="btn btn-default" style={{ height: 28, fontSize: 12 }} disabled>上传附件</button>
                  <select className="select" style={{ height: 28, fontSize: 12, minWidth: 120 }} disabled>
                    <option>站内信</option>
                    <option>邮件</option>
                    <option>短信</option>
                    <option>企业微信</option>
                  </select>
                </div>
                <button className="btn btn-primary" style={{ height: 28, fontSize: 13 }} disabled>发送</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {timelineDetail && (
        <div className="modal-overlay" onClick={() => setTimelineDetail(null)}>
          <div className="modal" style={{ width: 560, maxWidth: '90vw' }} onClick={event => event.stopPropagation()}>
            <div className="modal-title">{timelineDetail.detailTitle ?? '过程详情'}</div>
            <div style={{ display: 'grid', gap: 12 }}>
              {(timelineDetail.detailFields ?? []).map(field => (
                <div key={field.label}>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 4 }}>{field.label}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{field.value}</div>
                </div>
              ))}
            </div>
            <div className="modal-footer">
              <button className="btn btn-default" onClick={() => setTimelineDetail(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

const ProgressTab: React.FC<{
  tasks: Task[]
  records: RecordProgressItem[]
  onCancelTask: (task: Task) => Promise<void>
  onModifyTask: (task: Task) => void
}> = ({ tasks, records, onCancelTask, onModifyTask }) => {
  if (tasks.length === 0 && records.length === 0) {
    return <div className="empty">暂无未完成事项</div>
  }

  const entries: ProgressEntry[] = [
    ...records.map(record => ({
      kind: 'record' as const,
      id: record.id,
      sortTime: record.markedAt,
      record,
    })),
    ...tasks.map(task => ({
      kind: 'task' as const,
      id: task.id,
      sortTime: task.createdAt,
      task,
    })),
  ].sort((left, right) => right.sortTime.localeCompare(left.sortTime))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {entries.map(entry => {
        if (entry.kind === 'record') {
          const { record } = entry
          return (
            <div
              key={record.id}
              style={{
                border: '1px solid var(--border-color)',
                borderRadius: 8,
                padding: '12px 16px',
                background: '#fff',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`tag ${record.tagClassName}`} style={{ fontSize: 11 }}>
                    {record.tagLabel}
                  </span>
                  <span style={{ fontWeight: 500, fontSize: 14 }}>{record.title}</span>
                </div>
                <span className={`tag ${record.statusClassName}`} style={{ fontSize: 11 }}>
                  {record.status}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                <span>最近操作人：{record.ownerName}</span>
                <span>状态时间：{formatDateTime(record.markedAt)}</span>
              </div>
              <div style={{ marginTop: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
                {record.hint}
              </div>
            </div>
          )
        }

        const { task } = entry
        return (
          <div
            key={task.id}
            style={{
              border: '1px solid var(--border-color)',
              borderRadius: 8,
              padding: '12px 16px',
              background: '#fff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className={`tag ${task.type === 'screening' ? 'tag-info' : 'tag-primary'}`} style={{ fontSize: 11 }}>
                  {TASK_TYPE_LABELS[task.type]}
                </span>
                <span style={{ fontWeight: 500, fontSize: 14 }}>{task.title}</span>
              </div>
              <span className={`tag ${task.status === 'in_progress' ? 'tag-primary' : 'tag-warning'}`} style={{ fontSize: 11 }}>
                {TASK_STATUS_LABELS[task.status]}
              </span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <span>负责人：{task.assigneeName}</span>
              <span>截止时间：{formatDateTime(task.dueDate)}</span>
            </div>
            <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
              {task.type === 'interview' && (
                <button
                  className="btn btn-link"
                  style={{ fontSize: 12, padding: '0 4px' }}
                  onClick={() => onModifyTask(task)}
                >
                  修改任务
                </button>
              )}
              <button
                className="btn btn-link"
                style={{ fontSize: 12, padding: '0 4px', color: 'var(--color-error)' }}
                onClick={() => void onCancelTask(task)}
              >
                取消任务
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

const TimelineTab: React.FC<{
  items: TimelineItem[]
  onViewDetail: (item: TimelineItem) => void
}> = ({ items, onViewDetail }) => {
  if (items.length === 0) {
    return <div className="empty">暂无过程记录</div>
  }

  return (
    <div style={{ position: 'relative', paddingLeft: 20 }}>
      <div style={{ position: 'absolute', left: 7, top: 0, bottom: 0, width: 2, background: 'var(--border-color-soft)' }} />
      {items.map(item => (
        <div key={item.id} style={{ position: 'relative', marginBottom: 24 }}>
          <div style={{
            position: 'absolute',
            left: -20,
            top: 4,
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: 'var(--primary-color)',
            border: '2px solid #fff',
            boxShadow: '0 0 0 2px var(--primary-color)',
          }} />
          <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 4 }}>{formatDateTime(item.createdAt)}</div>
          <div style={{ background: '#fff', border: '1px solid var(--border-color-soft)', borderRadius: 8, padding: '10px 14px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
              {item.initiator} 发起了 {item.taskType}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              <span>反馈人：{item.feedbackBy}</span>
              <span>反馈时间：{item.feedbackAt}</span>
              {item.result !== undefined && <span>结果：{item.result}</span>}
              {item.currentStatus && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  当前状态：
                  <span className={`tag ${item.currentStatusClassName ?? 'tag-default'}`}>{item.currentStatus}</span>
                </span>
              )}
              {item.canViewDetail && (
                <button className="btn btn-link" style={{ padding: 0, fontSize: 12 }} onClick={() => onViewDetail(item)}>
                  查看详情
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default ApplicationDetail
