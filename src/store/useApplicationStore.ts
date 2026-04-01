import { create } from 'zustand'
import { applicationApi } from '../mock/api/applicationApi'
import type { Application } from '../typings/application'
import type { InterviewMethod } from '../typings/interviewRound'

interface Job { id: string; name: string; department: string; count: number }

interface ApplicationStore {
  applications: Application[]
  jobs: Job[]
  loading: boolean
  selectedJobId: string | null
  selectedStageId: string | null
  fetch: (filters?: { jobId?: string; stageId?: string; status?: string }) => Promise<void>
  fetchJobs: () => Promise<void>
  create: (data: {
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
  }) => Promise<Application>
  updateCandidateProfile: (id: string, data: Partial<Pick<Application['candidateProfile'], 'candidateName' | 'gender' | 'age' | 'phone' | 'email' | 'education' | 'school' | 'major' | 'isFullTime'>>) => Promise<Application>
  updateResume: (id: string, data: Pick<Application['candidateProfile']['resume'], 'fileName' | 'fileType' | 'fileSizeInMb' | 'previewText'>) => Promise<Application>
  setSelectedJob: (jobId: string | null) => void
  setSelectedStage: (stageId: string | null) => void
  moveToNextStage: (ids: string[]) => Promise<void>
  moveToStage: (ids: string[], targetStageId: string) => Promise<void>
  archiveApps: (ids: string[], reason?: Application['archiveReason']) => Promise<void>
  initiateOutreach: (ids: string[]) => Promise<void>
  recordOutreach: (applicationId: string, payload: {
    outreachStatus: 'pending' | 'request_sent' | 'connected' | 'failed'
    intentResult: 'accepted' | 'rejected' | 'unknown'
    outreachRemark: string
  }) => Promise<void>
  initiateScreening: (ids: string[], assigneeIds: string[], note: string) => Promise<void>
  initiateExam: (ids: string[], examType: 'written' | 'ai', deadline: string) => Promise<void>
  scheduleAiInterview: (ids: string[], payload: { interviewType: string; deadline: string; questionBank: string }) => Promise<void>
  scheduleInterview: (applicationId: string, payload: {
    roundId: string
    interviewerIds: string[]
    interviewMethod: InterviewMethod
    interviewTime: string
    duration: number
    evaluationFormId: string
    meetingLink?: string
    meetingLocation?: string
    note?: string
  }) => Promise<void>
  updateInterviewTask: (taskId: string, payload: {
    roundId: string
    interviewerIds: string[]
    interviewMethod: InterviewMethod
    interviewTime: string
    duration: number
    evaluationFormId: string
    meetingLink?: string
    meetingLocation?: string
    note?: string
  }) => Promise<void>
  markOfferStatus: (applicationId: string, payload: {
    sendStatus: 'pending' | 'sent' | 'cancelled'
    sentAt: string | null
    responseResult: 'pending' | 'accepted' | 'rejected'
    responseAt: string | null
    note: string
  }) => Promise<void>
  markOnboardStatus: (applicationId: string, payload: { status: 'pending' | 'completed' | 'no_show'; markedAt: string; note: string }) => Promise<void>
  markProbationStatus: (applicationId: string, payload: { status: 'pending' | 'completed' | 'left'; markedAt: string; note: string }) => Promise<void>
  recordScreening: (applicationId: string, payload: {
    participants: { assigneeId: string; assigneeName: string; department: string }[]
    status: 'pending' | 'completed' | 'cancelled'
    finalResult: 'pass' | 'fail' | 'pending' | null
    resultAt: string | null
    note: string
  }) => Promise<void>
  recordInterview: (applicationId: string, payload: {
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
  }) => Promise<void>
}

export const useApplicationStore = create<ApplicationStore>((set) => ({
  applications: [],
  jobs: [],
  loading: false,
  selectedJobId: null,
  selectedStageId: null,

  fetch: async (filters) => {
    set({ loading: true })
    const applications = await applicationApi.list(filters)
    set({ applications, loading: false })
  },

  fetchJobs: async () => {
    const jobs = await applicationApi.getJobs()
    set({ jobs })
  },

  create: async (data) => {
    const application = await applicationApi.create(data)
    const state = useApplicationStore.getState()
    await state.fetchJobs()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
    return application
  },

  updateCandidateProfile: async (id, data) => {
    const application = await applicationApi.updateCandidateProfile(id, data)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
    return application
  },

  updateResume: async (id, data) => {
    const application = await applicationApi.updateResume(id, data)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
    return application
  },

  setSelectedJob: (jobId) => set({ selectedJobId: jobId, selectedStageId: null }),
  setSelectedStage: (stageId) => set({ selectedStageId: stageId }),

  moveToNextStage: async (ids) => {
    await applicationApi.moveToNextStage(ids)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  moveToStage: async (ids, targetStageId) => {
    await applicationApi.moveToStage(ids, targetStageId)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  archiveApps: async (ids, reason) => {
    await applicationApi.archiveApps(ids, reason)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  initiateOutreach: async (ids) => {
    await applicationApi.initiateOutreach(ids)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  recordOutreach: async (applicationId, payload) => {
    await applicationApi.recordOutreach(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  initiateScreening: async (ids, assigneeIds, note) => {
    await applicationApi.initiateScreening(ids, assigneeIds, note)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  initiateExam: async (ids, examType, deadline) => {
    await applicationApi.initiateExam(ids, examType, deadline)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  scheduleAiInterview: async (ids, payload) => {
    await applicationApi.scheduleAiInterview(ids, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  scheduleInterview: async (applicationId, payload) => {
    await applicationApi.scheduleInterview(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  updateInterviewTask: async (taskId, payload) => {
    await applicationApi.updateInterviewTask(taskId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  markOfferStatus: async (applicationId, payload) => {
    await applicationApi.markOfferStatus(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  markOnboardStatus: async (applicationId, payload) => {
    await applicationApi.markOnboardStatus(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  markProbationStatus: async (applicationId, payload) => {
    await applicationApi.markProbationStatus(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  recordScreening: async (applicationId, payload) => {
    await applicationApi.recordScreening(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },

  recordInterview: async (applicationId, payload) => {
    await applicationApi.recordInterview(applicationId, payload)
    const state = useApplicationStore.getState()
    await state.fetch(state.selectedJobId ? { jobId: state.selectedJobId } : undefined)
  },
}))
