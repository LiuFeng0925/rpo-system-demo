export type UserRole = 'admin' | 'hr' | 'interviewer'

export interface User {
  id: string
  name: string
  role: UserRole
  department: string
  managedPositionIds?: string[]
  loginPreset?: boolean
  avatar?: string
}
