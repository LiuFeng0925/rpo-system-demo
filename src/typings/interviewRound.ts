export type InterviewMethod = 'Video' | 'Phone' | 'Onsite'

export interface InterviewRound {
  id: string
  name: string
  description: string
  defaultInterviewMethod: InterviewMethod
  defaultDuration: number
  usageCount?: number
  enabled: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}
