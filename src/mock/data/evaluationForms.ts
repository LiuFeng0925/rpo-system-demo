import type { EvaluationForm } from '../../typings/evaluationForm'

export const evaluationForms: EvaluationForm[] = [
  {
    id: 'form-1',
    name: '通用面试评价表',
    description: '适用于大多数岗位的通用评价表',
    dimensions: [
      {
        id: 'dim-1',
        name: '优势描述',
        ratingType: 'Text',
        isRequired: true,
        order: 1,
      },
      {
        id: 'dim-2',
        name: '劣势描述',
        ratingType: 'Text',
        isRequired: true,
        order: 2,
      },
    ],
    conclusion: ['满意', '不满意', '待定'],
    enabled: true,
    createdBy: '系统',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
]
