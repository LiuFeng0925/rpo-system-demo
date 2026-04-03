export interface PositionFlowStageConfig {
  templateStageId: string
  defaultScreenerIds?: string[]
  defaultInterviewerIds?: string[]
  slaHours?: number
  notifyRule?: string
}

export interface PositionFlowConfig {
  id: string
  positionId: string
  templateId: string
  baseConfig: {
    ownerId?: string
    coordinatorIds?: string[]
    remark?: string
  }
  notifyConfig: {
    enableStageReminder?: boolean
    enableTaskNotification?: boolean
    enableSystemMessage?: boolean
  }
  integrationConfig: {
    ehrSyncEnabled?: boolean
    examPlatformEnabled?: boolean
    webhookEnabled?: boolean
  }
  stageConfigs: PositionFlowStageConfig[]
}

export interface PositionStageDefaultAssignee {
  templateStageId: string
  stageId?: string
  stageName?: string
  stageType?: 'screening' | 'interview' | 'Screening' | 'Interview'
  assigneeIds: string[]
}

export interface Position {
  id: string
  name: string
  department: string
  businessLine: string
  headcount: number
  processTemplateId: string
  processTemplateName: string
  flowConfig: PositionFlowConfig
  defaultStageAssignees?: PositionStageDefaultAssignee[]
  ownerIds: string[]
  collaboratorIds: string[]
  status: 'open' | 'paused' | 'closed'
  createdBy: string
  createdAt: string
  updatedAt: string
}

export interface PositionFlowConfigUpdatePayload {
  processTemplateId: string
  processTemplateName: string
  defaultStageAssignees?: PositionStageDefaultAssignee[]
  ownerIds?: string[]
  flowConfig?: PositionFlowConfig
}
