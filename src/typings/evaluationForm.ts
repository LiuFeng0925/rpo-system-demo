export type DimensionRatingType = 'FivePoint' | 'TenPoint' | 'Level' | 'Text'

export interface EvaluationDimension {
  id: string
  name: string
  description?: string
  ratingType: DimensionRatingType
  levels?: string[]   // Level 类型时自定义选项
  isRequired: boolean
  order: number
}

export interface EvaluationForm {
  id: string
  name: string
  description: string
  dimensions: EvaluationDimension[]
  conclusion: string[]  // 固定：['满意', '不满意', '待定']
  usageCount?: number
  enabled: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}
