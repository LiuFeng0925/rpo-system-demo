import { TYPE_DEFAULTS } from '../components/Settings/stageMeta'
import type { Stage, AnyStageType, StageType } from '../typings/stage'
import type { ProcessTemplate, StageInTemplate } from '../typings/template'

const buildRandomId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const STAGE_TYPE_MIGRATION_MAP: Record<AnyStageType, StageType> = {
  lead: 'lead',
  intent_communication: 'intent_communication',
  screening: 'screening',
  assessment: 'assessment',
  interview: 'interview',
  offer: 'offer',
  onboarding: 'onboarding',
  probation: 'probation',
  Lead: 'lead',
  IntentCommunication: 'intent_communication',
  Screening: 'screening',
  Exam: 'assessment',
  Interview: 'interview',
  Offer: 'offer',
  Onboarding: 'onboarding',
  Probation: 'probation',
  Custom: 'screening',
}

export const createTemplateStageId = () => buildRandomId('template-stage')

export const toStageType = (value: AnyStageType): StageType => STAGE_TYPE_MIGRATION_MAP[value] ?? 'screening'

export const sortTemplateStages = <T extends Pick<StageInTemplate, 'order'>>(stages: T[]): T[] => (
  [...stages].sort((left, right) => left.order - right.order)
)

const normalizeTemplateStage = (
  stage: StageInTemplate,
  templateId?: string,
  fallbackOrder?: number,
): StageInTemplate => {
  const stageType = toStageType(stage.stageType)
  const defaults = TYPE_DEFAULTS[stageType]
  const order = stage.order ?? fallbackOrder ?? 1

  return {
    ...stage,
    templateStageId: stage.templateStageId || createTemplateStageId(),
    templateId: stage.templateId || templateId || '',
    stageType,
    stageName: stage.stageName,
    order,
    isSystemStart: stage.isSystemStart ?? order === 1,
    displayFields: [...defaults.displayFields],
    operations: [...defaults.operations],
  }
}

export const normalizeTemplateStages = (
  stages: StageInTemplate[],
  templateId?: string,
): StageInTemplate[] => (
  sortTemplateStages(stages).map((stage, index) => normalizeTemplateStage(stage, templateId, index + 1))
)

export const createStageInTemplate = (stage: Pick<Stage, 'id' | 'name' | 'type' | 'displayFields' | 'operations'>, order: number, templateId = ''): StageInTemplate => ({
  templateStageId: createTemplateStageId(),
  templateId,
  stageId: stage.id,
  stageName: stage.name,
  stageType: toStageType(stage.type),
  order,
  isSystemStart: order === 1,
  displayFields: [...stage.displayFields],
  operations: [...stage.operations],
})

export const buildTemplateStageDraft = (order: number, templateId = ''): StageInTemplate => {
  const isSystemStart = order === 0
  const stageType: StageType = isSystemStart ? 'lead' : 'screening'
  const defaults = TYPE_DEFAULTS[stageType]

  return {
    templateStageId: createTemplateStageId(),
    templateId,
    stageType,
    stageName: isSystemStart ? '线索' : '',
    order: order + 1,
    isSystemStart,
    displayFields: [...defaults.displayFields],
    operations: [...defaults.operations],
  }
}

export const changeTemplateStageType = (stage: StageInTemplate, stageType: StageType): StageInTemplate => {
  if (stage.isSystemStart) {
    return {
      ...stage,
      stageType: 'lead',
      stageName: '线索',
      displayFields: [...TYPE_DEFAULTS.lead.displayFields],
      operations: [...TYPE_DEFAULTS.lead.operations],
    }
  }

  const defaults = TYPE_DEFAULTS[stageType]
  return {
    ...stage,
    stageType,
    displayFields: [...defaults.displayFields],
    operations: [...defaults.operations],
  }
}

export const cloneTemplateStagesWithNewIds = (stages: StageInTemplate[], templateId?: string): StageInTemplate[] => (
  normalizeTemplateStages(stages.map(stage => ({
    ...stage,
    templateId: templateId ?? stage.templateId,
    templateStageId: createTemplateStageId(),
    displayFields: [...stage.displayFields],
    operations: [...stage.operations],
  })), templateId)
)

export const findTemplateStageById = (
  template: ProcessTemplate | undefined,
  templateStageId: string,
): StageInTemplate | undefined => template?.stages.find(stage => stage.templateStageId === templateStageId)

export const getTemplateStageOccurrenceLabel = (
  stages: StageInTemplate[],
  templateStageId: string,
): string => {
  const orderedStages = sortTemplateStages(stages)
  const target = orderedStages.find(stage => stage.templateStageId === templateStageId)
  if (!target) return '-'

  const sameNameStages = orderedStages.filter(stage => stage.stageName === target.stageName)
  if (sameNameStages.length <= 1) return target.stageName

  const occurrence = sameNameStages.findIndex(stage => stage.templateStageId === templateStageId) + 1
  return `${target.stageName}（第${occurrence}次）`
}

export const backfillTemplateStageIdsByStageSequence = (
  template: ProcessTemplate | undefined,
  records: Array<{ id: string; stageId: string; templateStageId?: string }>,
): string[] => {
  const orderedStages = sortTemplateStages(template?.stages ?? [])
  const occurrenceCounter = new Map<string, number>()

  return records.map(record => {
    if (record.templateStageId && orderedStages.some(stage => stage.templateStageId === record.templateStageId)) {
      return record.templateStageId
    }

    const nextOccurrence = (occurrenceCounter.get(record.stageId) ?? 0) + 1
    occurrenceCounter.set(record.stageId, nextOccurrence)

    const sameStageCandidates = orderedStages.filter(stage => stage.stageId === record.stageId)
    const matchedStage = sameStageCandidates[nextOccurrence - 1] ?? sameStageCandidates.at(-1)
    return matchedStage?.templateStageId ?? `legacy-template-stage-${record.stageId}-${record.id}`
  })
}
