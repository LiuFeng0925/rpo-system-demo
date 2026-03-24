import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import type { UserRole } from '../../typings/user'

const roleLabel: Record<UserRole, string> = {
  admin: '管理员',
  hr: 'HR',
  interviewer: '面试官',
}

const defaultRoute: Record<UserRole, string> = {
  admin: '/positions',
  hr: '/positions',
  interviewer: '/task-center',
}

const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const currentUser = useAuthStore(s => s.currentUser)
  const users = useAuthStore(s => s.users)
  const fetchUsers = useAuthStore(s => s.fetchUsers)
  const login = useAuthStore(s => s.login)
  const loading = useAuthStore(s => s.loading)
  const [selectedUserId, setSelectedUserId] = useState('')

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  useEffect(() => {
    if (currentUser) {
      navigate(defaultRoute[currentUser.role], { replace: true })
    }
  }, [currentUser, navigate])

  const handleLogin = async () => {
    if (!selectedUserId) return
    await login(selectedUserId)
  }

  const loginUsers = users.filter(user => user.loginPreset)
  const selectedUser = loginUsers.find(u => u.id === selectedUserId)

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #EDF1FD 0%, #F4F2FE 50%, #fff 100%)',
    }}>
      <div style={{
        width: 400,
        padding: '48px 40px',
        background: '#fff',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-card)',
      }}>
        <div style={{
          textAlign: 'center',
          marginBottom: 40,
        }}>
          <div style={{
            fontSize: 24,
            fontWeight: 600,
            color: 'var(--primary-color)',
            marginBottom: 8,
          }}>
            RPO 招聘系统
          </div>
          <div style={{ fontSize: 14, color: 'var(--text-tertiary)' }}>
            请选择账号登录
          </div>
        </div>

        <div style={{ marginBottom: 24 }}>
          <label style={{
            display: 'block',
            fontSize: 14,
            color: 'var(--text-secondary)',
            marginBottom: 8,
          }}>
            选择账号
          </label>
          <select
            value={selectedUserId}
            onChange={e => setSelectedUserId(e.target.value)}
            style={{
              width: '100%',
              height: 40,
              padding: '0 12px',
              borderRadius: 'var(--radius-base)',
              border: '1px solid var(--border-color)',
              fontSize: 14,
              color: selectedUserId ? 'var(--text-primary)' : 'var(--text-tertiary)',
              outline: 'none',
              cursor: 'pointer',
              appearance: 'auto',
            }}
          >
            <option value="">请选择账号</option>
            {loginUsers.map(u => (
              <option key={u.id} value={u.id}>{u.name} - {roleLabel[u.role]}</option>
            ))}
          </select>
        </div>

        {selectedUser && (
          <div style={{
            marginBottom: 24,
            padding: '12px 16px',
            background: 'var(--primary-bg-light)',
            borderRadius: 'var(--radius-base)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'var(--primary-color)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
              fontWeight: 500,
            }}>
              {selectedUser.name[0]}
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>{selectedUser.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{roleLabel[selectedUser.role]}</div>
            </div>
          </div>
        )}

        <button
          className="btn btn-primary"
          disabled={!selectedUserId || loading}
          onClick={handleLogin}
          style={{ width: '100%', height: 40, justifyContent: 'center', fontSize: 15 }}
        >
          {loading ? '登录中...' : '登录'}
        </button>
      </div>
    </div>
  )
}

export default LoginPage
