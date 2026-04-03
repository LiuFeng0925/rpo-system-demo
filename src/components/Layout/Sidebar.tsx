import React from 'react'
import { NavLink } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import type { UserRole } from '../../typings/user'

interface NavItem {
  label: string
  path: string
  roles: UserRole[]
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    label: '招聘管理',
    items: [
      { label: '岗位管理', path: '/positions', roles: ['admin', 'hr', 'recruitment_lead'] },
      { label: '申请列表', path: '/applications', roles: ['admin', 'hr', 'recruitment_lead'] },
    ],
  },
  {
    label: '任务中心',
    items: [
      { label: '任务列表', path: '/task-center', roles: ['admin', 'hr', 'recruitment_lead', 'interviewer'] },
    ],
  },
  {
    label: '系统设置',
    items: [
      { label: '环节类型说明', path: '/settings/stages', roles: ['admin'] },
      { label: '流程模板管理', path: '/settings/process-templates', roles: ['admin'] },
      { label: '面试轮次设置', path: '/settings/interview-rounds', roles: ['admin'] },
      { label: '面试评价表', path: '/settings/interview-evaluation-forms', roles: ['admin'] },
      { label: '账号管理', path: '/settings/accounts', roles: ['admin'] },
    ],
  },
]

const Sidebar: React.FC = () => {
  const currentUser = useAuthStore(s => s.currentUser)
  const role = currentUser?.role

  const visibleGroups = navGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => role && item.roles.includes(role)),
    }))
    .filter(group => group.items.length > 0)

  return (
    <aside style={{
      width: 'var(--sider-width)',
      minWidth: 'var(--sider-width)',
      height: '100vh',
      background: 'var(--bg-sider)',
      padding: '24px 12px',
      display: 'flex',
      flexDirection: 'column',
      position: 'sticky',
      top: 0,
      overflowY: 'auto',
      flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{
        padding: '0 12px 24px',
        fontSize: '16px',
        fontWeight: 600,
        color: 'var(--primary-color)',
        letterSpacing: '0.5px',
      }}>
        RPO 招聘系统
      </div>

      {/* Nav Groups */}
      {visibleGroups.map(group => (
        <div key={group.label} style={{ marginBottom: '8px' }}>
          <div style={{
            padding: '6px 12px',
            fontSize: '12px',
            color: 'var(--text-tertiary)',
            fontWeight: 500,
            letterSpacing: '0.5px',
          }}>
            {group.label}
          </div>

          {group.items.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                padding: '0 12px',
                height: '40px',
                borderRadius: 'var(--radius-base)',
                fontSize: '14px',
                fontWeight: isActive ? 500 : 400,
                color: isActive ? 'var(--primary-color)' : 'var(--text-primary)',
                background: isActive ? 'var(--primary-selected-bg)' : 'transparent',
                textDecoration: 'none',
                transition: 'background 0.15s, color 0.15s',
                marginBottom: '2px',
              })}
              onMouseEnter={e => {
                const el = e.currentTarget
                if (!el.getAttribute('aria-current')) {
                  el.style.background = 'var(--fill-hover)'
                }
              }}
              onMouseLeave={e => {
                const el = e.currentTarget
                if (!el.getAttribute('aria-current')) {
                  el.style.background = 'transparent'
                }
              }}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      ))}
    </aside>
  )
}

export default Sidebar
