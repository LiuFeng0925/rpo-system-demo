import { describe, expect, it } from 'vitest'

import { buildTemplateStageDraft, changeTemplateStageType } from './templateStage'

describe('templateStage helpers', () => {
  it('creates the first stage as fixed lead stage', () => {
    const firstStage = buildTemplateStageDraft(0)

    expect(firstStage.stageType).toBe('lead')
    expect(firstStage.stageName).toBe('线索')
    expect(firstStage.isSystemStart).toBe(true)
  })

  it('creates a blank non-fixed stage draft for direct card insertion', () => {
    const stage = buildTemplateStageDraft(1)

    expect(stage.stageType).toBe('screening')
    expect(stage.stageName).toBe('')
    expect(stage.isSystemStart).toBe(false)
    expect(stage.order).toBe(2)
    expect(stage.displayFields).toContain('screener')
    expect(stage.operations).toContain('initiate_screening')
  })

  it('allows non-fixed stage type changes and refreshes default fields and operations', () => {
    const stage = buildTemplateStageDraft(1)
    const changed = changeTemplateStageType(stage, 'interview')

    expect(changed.stageType).toBe('interview')
    expect(changed.displayFields).toContain('interviewRound')
    expect(changed.operations).toContain('schedule_interview')
    expect(changed.displayFields).not.toContain('screener')
    expect(changed.operations).not.toContain('initiate_screening')
  })
})
