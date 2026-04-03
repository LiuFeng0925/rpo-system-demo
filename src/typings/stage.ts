export type StageType =
  | 'lead'
  | 'intent_communication'
  | 'screening'
  | 'assessment'
  | 'interview'
  | 'offer'
  | 'onboarding'
  | 'probation'

export type LegacyStageType =
  | 'Lead'
  | 'IntentCommunication'
  | 'Screening'
  | 'Exam'
  | 'Interview'
  | 'Offer'
  | 'Onboarding'
  | 'Probation'
  | 'Custom'

export type AnyStageType = StageType | LegacyStageType

export interface Stage {
  id: string
  name: string
  type: AnyStageType
  description?: string
  enabled: boolean
  isSystem: boolean
  isRequired: boolean
  displayFields: string[]
  operations: string[]
  createdBy: string
  createdAt: string
  updatedAt: string
}
