/**
 * Mock 持久化存储 - 基于 localStorage
 * 所有 mock 数据通过此模块读写，实现跨页面数据互通
 */
import { stages as defaultStages } from './data/stages'
import { processTemplates as defaultTemplates } from './data/processTemplates'
import { interviewRounds as defaultRounds } from './data/interviewRounds'
import { evaluationForms as defaultForms } from './data/evaluationForms'
import { applications as defaultApplications } from './data/applications'
import { tasks as defaultTasks } from './data/tasks'
import { users as defaultUsers } from './data/users'
import { positions as defaultPositions } from './data/positions'
import type { Stage } from '../typings/stage'
import type { ProcessTemplate } from '../typings/template'
import type { InterviewRound } from '../typings/interviewRound'
import type { EvaluationForm } from '../typings/evaluationForm'
import type { Application } from '../typings/application'
import type { Task } from '../typings/task'
import type { User } from '../typings/user'
import type { Position } from '../typings/position'

const KEYS = {
  stages: 'mock_stages',
  templates: 'mock_templates',
  rounds: 'mock_rounds',
  forms: 'mock_forms',
  applications: 'mock_applications',
  tasks: 'mock_tasks',
  users: 'mock_users',
  positions: 'mock_positions',
  currentUser: 'mock_current_user',
}

function load<T>(key: string, defaults: T[]): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : defaults
  } catch {
    return defaults
  }
}

function save<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data))
}

export const mockStore = {
  // Stages
  getStages: (): Stage[] => load(KEYS.stages, defaultStages),
  saveStages: (data: Stage[]) => save(KEYS.stages, data),

  // Process Templates
  getTemplates: (): ProcessTemplate[] => load(KEYS.templates, defaultTemplates),
  saveTemplates: (data: ProcessTemplate[]) => save(KEYS.templates, data),

  // Interview Rounds
  getRounds: (): InterviewRound[] => load(KEYS.rounds, defaultRounds),
  saveRounds: (data: InterviewRound[]) => save(KEYS.rounds, data),

  // Evaluation Forms
  getForms: (): EvaluationForm[] => load(KEYS.forms, defaultForms),
  saveForms: (data: EvaluationForm[]) => save(KEYS.forms, data),

  // Applications
  getApplications: (): Application[] => load(KEYS.applications, defaultApplications),
  saveApplications: (data: Application[]) => save(KEYS.applications, data),

  // Tasks
  getTasks: (): Task[] => load(KEYS.tasks, defaultTasks),
  saveTasks: (data: Task[]) => save(KEYS.tasks, data),

  // Users
  getUsers: (): User[] => load(KEYS.users, defaultUsers),

  // Current User
  getCurrentUser: (): User | null => {
    try {
      const raw = localStorage.getItem(KEYS.currentUser)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  },
  setCurrentUser: (user: User | null): void => {
    if (user) {
      localStorage.setItem(KEYS.currentUser, JSON.stringify(user))
    } else {
      localStorage.removeItem(KEYS.currentUser)
    }
  },

  // Positions
  getPositions: (): Position[] => load(KEYS.positions, defaultPositions),
  savePositions: (data: Position[]) => save(KEYS.positions, data),

  // 重置所有数据到默认值
  reset: () => {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k))
  },
}
