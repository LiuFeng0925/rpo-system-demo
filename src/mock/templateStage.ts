import type { Stage } from '../typings/stage'
import type { ProcessTemplate, StageInTemplate } from '../typings/template'

const buildRandomId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

export const createTemplateStageId = () => buildRandomId('template-stage')

export const sortTemplateStages = <T extends Pick<StageInTemplate, 'order'>>(stages: T[]): T[] => (
  [...stages].sort((left, right) => left.order - right.order)
)

export const normalizeTemplateStages = (stages: StageInTemplate[]): StageInTemplate[] => (
  sortTemplateStages(stages).map((stage, index) => ({
    ...stage,
    templateStageId: stage.templateStageId || createTemplateStageId(),
    order: index + 1,
    displayFields: [...stage.displayFields],
    operations: [...stage.operations],
  }))
)

export const createStageInTemplate = (stage: Pick<Stage, 'id' | 'name' | 'type' | 'displayFields' | 'operations'>, order: number): StageInTemplate => ({
  templateStageId: createTemplateStageId(),
  stageId: stage.id,
  stageName: stage.name,
  stageType: stage.type,
  order,
  displayFields: [...stage.displayFields],
  operations: [...stage.operations],
})

export const cloneTemplateStagesWithNewIds = (stages: StageInTemplate[]): StageInTemplate[] => (
  normalizeTemplateStages(stages.map(stage => ({
    ...stage,
    templateStageId: createTemplateStageId(),
    displayFields: [...stage.displayFields],
    operations: [...stage.operations],
  })))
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
