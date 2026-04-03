import type { StageType } from './stage'

export interface TemplateStage {
  templateStageId: string
  templateId: string
  stageType: StageType
  stageName: string
  order: number
  isSystemStart: boolean
  displayFields: string[]
  operations: string[]
  stageId?: string
}

export interface ProcessTemplate {
  id: string
  name: string
  description: string
  stages: TemplateStage[]
  linkedJobCount: number
  enabled: boolean
  isSystem: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type StageInTemplate = TemplateStage
