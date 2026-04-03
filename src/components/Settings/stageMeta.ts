import type { StageType } from '../../typings/stage'

export const STAGE_TYPE_LABELS: Record<StageType, string> = {
  lead: '线索',
  intent_communication: '意向沟通',
  screening: '筛选',
  assessment: '考评',
  interview: '面试',
  offer: 'Offer',
  onboarding: '入职',
  probation: '转正/过保',
}

export const DISPLAY_FIELD_LABELS: Record<string, string> = {
  candidateName: '候选人姓名',
  phone: '手机号',
  applyTime: '申请时间',
  education: '最高学历',
  gender: '性别',
  age: '年龄',
  school: '学校',
  major: '专业',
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
}

export const OPERATION_LABELS: Record<string, string> = {
  move_to_next_stage: '转移至下一环节',
  move_to_stage: '转移至指定环节',
  archive: '归档',
  view_detail: '查看详情',
  initiate_outreach: '发起建联',
  record_outreach: '记录建联',
  initiate_screening: '发起筛选',
  initiate_exam: '发起考评',
  schedule_interview: '安排面试',
  schedule_ai_interview: '安排AI面试',
  mark_offer_status: '标记Offer状态',
  mark_onboard_status: '标记入职状态',
  mark_probation_status: '标记过保/转正状态',
}

export const TYPE_DEFAULTS: Record<StageType, { displayFields: string[]; operations: string[] }> = {
  lead: {
    displayFields: ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age'],
    operations: ['move_to_next_stage', 'move_to_stage', 'archive'],
  },
  intent_communication: {
    displayFields: [
      'candidateName',
      'phone',
      'applyTime',
      'education',
      'gender',
      'age',
      'outreachStatus',
      'outreachInitiatedAt',
      'intentResult',
    ],
    operations: ['initiate_outreach', 'move_to_next_stage', 'move_to_stage'],
  },
  screening: {
    displayFields: ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age', 'screener', 'screeningTime', 'screeningResult'],
    operations: ['initiate_screening', 'move_to_next_stage', 'move_to_stage', 'archive'],
  },
  assessment: {
    displayFields: [
      'candidateName',
      'phone',
      'applyTime',
      'education',
      'gender',
      'age',
      'assessmentType',
      'assessmentInitiatedAt',
      'assessmentDeadline',
      'assessmentCompletedAt',
      'assessmentScore',
      'assessmentReport',
    ],
    operations: ['initiate_exam', 'move_to_next_stage', 'move_to_stage', 'archive'],
  },
  interview: {
    displayFields: ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age', 'interviewRound', 'interviewer', 'interviewTime', 'interviewResult'],
    operations: ['schedule_interview', 'move_to_next_stage', 'move_to_stage', 'archive'],
  },
  offer: {
    displayFields: ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age', 'offerSentTime', 'offerSentStatus', 'offerAcceptStatus', 'offerSender'],
    operations: ['mark_offer_status', 'move_to_next_stage', 'move_to_stage', 'archive'],
  },
  onboarding: {
    displayFields: ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age', 'onboardingTime', 'onboardingStatus'],
    operations: ['mark_onboard_status', 'move_to_next_stage', 'move_to_stage', 'archive'],
  },
  probation: {
    displayFields: ['candidateName', 'phone', 'applyTime', 'education', 'gender', 'age', 'probationEndTime', 'probationStatus'],
    operations: ['mark_probation_status', 'archive'],
  },
}

export const TYPE_ALLOWED_OPERATIONS: Record<StageType, string[]> = {
  lead: TYPE_DEFAULTS.lead.operations,
  intent_communication: [...TYPE_DEFAULTS.intent_communication.operations],
  screening: TYPE_DEFAULTS.screening.operations,
  assessment: TYPE_DEFAULTS.assessment.operations,
  interview: TYPE_DEFAULTS.interview.operations,
  offer: TYPE_DEFAULTS.offer.operations,
  onboarding: TYPE_DEFAULTS.onboarding.operations,
  probation: TYPE_DEFAULTS.probation.operations,
}

export const ALL_DISPLAY_FIELDS = Object.keys(DISPLAY_FIELD_LABELS)
export const ALL_OPERATIONS = Object.keys(OPERATION_LABELS)
