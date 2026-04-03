import type { PositionFlowStageConfig, PositionStageDefaultAssignee } from '../typings/position'
import type { TemplateStage } from '../typings/template'
import { toStageType } from './templateStage'

const isAssignableStageType = (stageType: TemplateStage['stageType']) => (
  stageType === 'screening' || stageType === 'interview'
)

const cloneAssigneeConfig = (item: PositionStageDefaultAssignee): PositionStageDefaultAssignee => ({
  ...item,
  assigneeIds: [...item.assigneeIds],
})

export const syncPositionDefaultStageAssignees = (
  templateStages: TemplateStage[],
  currentAssignees: PositionStageDefaultAssignee[],
): PositionStageDefaultAssignee[] => {
  const assigneeMap = new Map(currentAssignees.map(item => [item.templateStageId, item]))

  return templateStages.reduce<PositionStageDefaultAssignee[]>((configs, stage) => {
    const normalizedStageType = toStageType(stage.stageType)
    if (!isAssignableStageType(normalizedStageType)) return configs

    const matchedAssignee = assigneeMap.get(stage.templateStageId)
    if (matchedAssignee) {
      configs.push({
        ...cloneAssigneeConfig(matchedAssignee),
        templateStageId: stage.templateStageId,
        stageId: stage.stageId,
        stageName: stage.stageName,
        stageType: normalizedStageType,
      })
      return configs
    }

    configs.push({
      templateStageId: stage.templateStageId,
      stageId: stage.stageId,
      stageName: stage.stageName,
      stageType: normalizedStageType,
      assigneeIds: [],
    })
    return configs
  }, [])
}

export const buildPositionFlowStageConfigs = (
  templateStages: TemplateStage[],
  assignees: PositionStageDefaultAssignee[],
): PositionFlowStageConfig[] => {
  const syncedAssignees = syncPositionDefaultStageAssignees(templateStages, assignees)
  const assigneeMap = new Map(syncedAssignees.map(item => [item.templateStageId, item]))

  return templateStages.reduce<PositionFlowStageConfig[]>((configs, stage) => {
    const normalizedStageType = toStageType(stage.stageType)
    if (!isAssignableStageType(normalizedStageType)) return configs

    const matchedAssignee = assigneeMap.get(stage.templateStageId)
    if (!matchedAssignee || matchedAssignee.assigneeIds.length === 0) return configs

    if (normalizedStageType === 'screening') {
      configs.push({
        templateStageId: stage.templateStageId,
        defaultScreenerIds: [...matchedAssignee.assigneeIds],
      })
      return configs
    }

    configs.push({
      templateStageId: stage.templateStageId,
      defaultInterviewerIds: [...matchedAssignee.assigneeIds],
    })
    return configs
  }, [])
}
