export type UserRole = 'admin' | 'hr' | 'recruitment_lead' | 'interviewer'
export type UserStatus = 'active' | 'inactive'

export interface User {
  id: string
  name: string
  loginName: string
  password: string
  role: UserRole
  department: string
  status: UserStatus
  managedPositionIds?: string[]
  avatar?: string
  createdAt: string
  updatedAt: string
}
