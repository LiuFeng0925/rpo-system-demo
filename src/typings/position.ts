export interface Position {
  id: string
  name: string
  department: string
  businessLine: string
  headcount: number
  processTemplateId: string
  processTemplateName: string
  ownerIds: string[]
  collaboratorIds: string[]
  status: 'open' | 'paused' | 'closed'
  createdBy: string
  createdAt: string
  updatedAt: string
}
