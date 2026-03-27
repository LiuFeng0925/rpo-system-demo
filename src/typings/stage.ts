export type StageType = 'Lead' | 'IntentCommunication' | 'Screening' | 'Exam' | 'Interview' | 'Offer' | 'Onboarding' | 'Probation' | 'Custom'

export interface Stage {
  id: string
  name: string
  type: StageType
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
