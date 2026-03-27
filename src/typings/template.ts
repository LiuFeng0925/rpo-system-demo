import type { StageType } from './stage'

export interface StageInTemplate {
  templateStageId: string
  stageId: string
  stageName: string
  stageType: StageType
  order: number
  displayFields: string[]
  operations: string[]
}

export interface ProcessTemplate {
  id: string
  name: string
  description: string
  stages: StageInTemplate[]
  linkedJobCount: number
  enabled: boolean
  isSystem: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}
