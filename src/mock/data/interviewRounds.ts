import type { InterviewRound } from '../../typings/interviewRound'

export const interviewRounds: InterviewRound[] = [
  {
    id: 'round-1',
    name: '初试',
    description: '第一轮面试，初步了解候选人',
    defaultInterviewMethod: 'Video',
    defaultDuration: 30,
    enabled: true,
    createdBy: '系统',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'round-2',
    name: '复试',
    description: '第二轮面试，深入考察专业能力',
    defaultInterviewMethod: 'Video',
    defaultDuration: 60,
    enabled: true,
    createdBy: '系统',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'round-3',
    name: '终面',
    description: '最终面试，由高层管理者主导',
    defaultInterviewMethod: 'Video',
    defaultDuration: 45,
    enabled: true,
    createdBy: '系统',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
]
