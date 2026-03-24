import type { User } from '../../typings/user'

export const users: User[] = [
  {
    id: 'user-1',
    name: '张管理',
    role: 'admin',
    department: '平台管理',
    loginPreset: true,
  },
  {
    id: 'user-2',
    name: '王明',
    role: 'hr',
    department: '招聘中心',
    managedPositionIds: ['pos-1', 'pos-2'],
    loginPreset: true,
  },
  {
    id: 'user-3',
    name: '李强',
    role: 'interviewer',
    department: '技术部',
    loginPreset: true,
  },
  {
    id: 'user-4',
    name: '周倩',
    role: 'interviewer',
    department: '技术部',
    loginPreset: true,
  },
  {
    id: 'user-5',
    name: '孙岩',
    role: 'interviewer',
    department: '售后部',
    loginPreset: true,
  },
  {
    id: 'user-6',
    name: '陈晨',
    role: 'interviewer',
    department: '售后部',
    loginPreset: true,
  },
]
