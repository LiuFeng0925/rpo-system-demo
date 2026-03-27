interface ApplicationOperationMeta {
  label: string
  bulk: boolean
  danger?: boolean
  successMessage: string
}

export const APPLICATION_OPERATION_META: Record<string, ApplicationOperationMeta> = {
  move_to_next_stage: {
    label: '转移至下一环节',
    bulk: true,
    successMessage: '操作成功',
  },
  move_to_stage: {
    label: '转移至指定环节',
    bulk: true,
    successMessage: '操作成功',
  },
  archive: {
    label: '归档',
    bulk: true,
    danger: true,
    successMessage: '操作成功',
  },
  initiate_outreach: {
    label: '发起建联',
    bulk: true,
    successMessage: '已同步建联结果',
  },
  initiate_screening: {
    label: '发起筛选',
    bulk: true,
    successMessage: '已推送给面试官',
  },
  initiate_exam: {
    label: '发起考评',
    bulk: true,
    successMessage: '已发起考评',
  },
  schedule_interview: {
    label: '安排面试',
    bulk: false,
    successMessage: '面试已安排',
  },
  schedule_ai_interview: {
    label: '安排AI面试',
    bulk: true,
    successMessage: '已发起AI面试',
  },
  mark_offer_status: {
    label: '标记Offer状态',
    bulk: false,
    successMessage: 'Offer状态已更新',
  },
  mark_onboard_status: {
    label: '标记入职状态',
    bulk: false,
    successMessage: '入职状态已更新',
  },
  mark_probation_status: {
    label: '标记转正状态',
    bulk: false,
    successMessage: '转正状态已更新',
  },
} as const

export type ApplicationOperationId = keyof typeof APPLICATION_OPERATION_META

export const isSingleOnlyOperation = (operation: string): operation is ApplicationOperationId => (
  operation in APPLICATION_OPERATION_META &&
  APPLICATION_OPERATION_META[operation as ApplicationOperationId].bulk === false
)

export const getApplicationOperationLabel = (operation: string): string =>
  operation in APPLICATION_OPERATION_META
    ? APPLICATION_OPERATION_META[operation as ApplicationOperationId].label
    : operation
