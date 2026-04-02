import React, { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import type { UserRole } from '../../typings/user'

const titleMap: Record<string, string> = {
  '/positions': '招聘管理',
  '/applications': '招聘管理',
  '/task-center': '任务中心',
  '/settings/stages': '系统设置',
  '/settings/process-templates': '系统设置',
  '/settings/interview-rounds': '系统设置',
  '/settings/interview-evaluation-forms': '系统设置',
  '/settings/accounts': '账号管理',
}

const roleLabel: Record<UserRole, string> = {
  admin: '系统管理员',
  hr: 'HR / RPO 专员',
  recruitment_lead: '招聘负责人',
  interviewer: '面试官',
}

const Header: React.FC = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const currentUser = useAuthStore(s => s.currentUser)
  const logout = useAuthStore(s => s.logout)
  const [showMenu, setShowMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const title = Object.entries(titleMap).find(([path]) =>
    location.pathname.startsWith(path)
  )?.[1] ?? 'RPO 招聘系统'

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const handleSwitch = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header style={{
      height: 'var(--header-height)',
      background: '#fff',
      borderBottom: '1px solid var(--border-color-soft)',
      display: 'flex',
      alignItems: 'center',
      padding: '0 24px',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      flexShrink: 0,
    }}>
      <span style={{ fontSize: '16px', fontWeight: 500, color: 'var(--text-primary)' }}>
        {title}
      </span>
      <div ref={menuRef} style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '12px', position: 'relative' }}>
        <div
          onClick={() => setShowMenu(!showMenu)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
            padding: '4px 8px',
            borderRadius: 'var(--radius-base)',
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => (e.currentTarget.style.background = 'var(--fill-hover)')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          <div style={{
            width: 32,
            height: 32,
            borderRadius: '50%',
            background: 'var(--primary-bg-light)',
            color: 'var(--primary-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 500,
          }}>
            {currentUser?.name[0] ?? '?'}
          </div>
          <span style={{ fontSize: 14, color: 'var(--text-primary)' }}>{currentUser?.name}</span>
        </div>

        {showMenu && (
          <div style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            marginTop: 4,
            width: 180,
            background: '#fff',
            borderRadius: 'var(--radius-base)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
            border: '1px solid var(--border-color-soft)',
            overflow: 'hidden',
            zIndex: 200,
          }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color-soft)' }}>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{currentUser?.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>
                {currentUser ? roleLabel[currentUser.role] : ''}
              </div>
            </div>
            <div
              onClick={handleSwitch}
              style={{ padding: '10px 16px', fontSize: 14, cursor: 'pointer', transition: 'background 0.15s' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--fill-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              切换账号
            </div>
            <div
              onClick={handleLogout}
              style={{ padding: '10px 16px', fontSize: 14, cursor: 'pointer', color: 'var(--color-error)', transition: 'background 0.15s' }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--fill-hover)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              退出登录
            </div>
          </div>
        )}
      </div>
    </header>
  )
}

export default Header
