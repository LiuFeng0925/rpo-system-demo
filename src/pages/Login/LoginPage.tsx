import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/useAuthStore'
import type { UserRole } from '../../typings/user'

const roleLabel: Record<UserRole, string> = {
  admin: '系统管理员',
  hr: 'HR / RPO 专员',
  recruitment_lead: '招聘负责人',
  interviewer: '面试官',
}

const defaultRoute: Record<UserRole, string> = {
  admin: '/positions',
  hr: '/positions',
  recruitment_lead: '/positions',
  interviewer: '/task-center',
}

const demoAccounts = [
  { role: '系统管理员', name: '张管理', description: '用于查看和维护系统配置、账号管理等后台能力' },
  { role: 'HR / RPO 专员', name: '王明', description: '用于查看岗位、推进候选人、处理招聘流程' },
  { role: '招聘负责人', name: '赵婷', description: '用于查看全局岗位、申请与任务推进情况' },
  { role: '面试官', name: '李强 / 周倩 / 孙岩 / 陈晨', description: '用于在任务中心处理个人待办任务' },
]

const demoSteps = [
  {
    title: 'Step 1 · 系统管理员登录',
    description: '查看账号管理、环节设置、流程模板、面试轮次与评价表等基础配置。',
  },
  {
    title: 'Step 2 · 切换 HR / RPO 专员',
    description: '进入岗位管理与申请列表，查看候选人推进过程。',
  },
  {
    title: 'Step 3 · 切换招聘负责人',
    description: '查看全局岗位、申请和任务推进情况。',
  },
  {
    title: 'Step 4 · 切换面试官',
    description: '进入任务中心，处理个人待办任务。',
  },
]

const LoginPage: React.FC = () => {
  const navigate = useNavigate()
  const currentUser = useAuthStore(s => s.currentUser)
  const users = useAuthStore(s => s.users)
  const fetchUsers = useAuthStore(s => s.fetchUsers)
  const login = useAuthStore(s => s.login)
  const loading = useAuthStore(s => s.loading)
  const [selectedUserId, setSelectedUserId] = useState('')
  const [loginName, setLoginName] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    void fetchUsers()
  }, [fetchUsers])

  useEffect(() => {
    if (currentUser) {
      navigate(defaultRoute[currentUser.role], { replace: true })
    }
  }, [currentUser, navigate])

  const loginUsers = users.filter(user => user.status === 'active')
  const selectedUser = loginUsers.find(u => u.id === selectedUserId)

  const handleAccountSelect = (userId: string) => {
    setSelectedUserId(userId)
    const user = loginUsers.find(item => item.id === userId)
    if (!user) return
    setLoginName(user.loginName)
    setPassword(user.password)
    setErrorMessage('')
  }

  const handleLogin = async () => {
    if (!loginName || !password) return
    try {
      setErrorMessage('')
      await login(loginName, password)
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '登录失败')
    }
  }

  return (
    <div style={{
      height: '100vh',
      display: 'flex',
      background: 'linear-gradient(135deg, #EDF1FD 0%, #F4F2FE 50%, #fff 100%)',
      overflow: 'hidden',
    }}>
      <div style={{
        flex: 7,
        padding: '48px 56px',
        overflowY: 'auto',
        borderRight: '1px solid var(--border-color)',
      }}>
        <div style={{
          maxWidth: 920,
        }}>
          <div style={{
            marginBottom: 20,
            padding: '18px 20px',
            background: '#fff',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-card)',
          }}>
            <div style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--primary-color)',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: 8,
            }}>
              演示范围说明
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.8, color: 'var(--text-secondary)' }}>
              本次演示基于一期成果继续展开。一期已完成岗位创建、候选人创建与意向沟通等基础能力，因此本 Demo 对相关内容做了适度简化，重点展示后续招聘流程中的关键协作场景。
            </div>
            <div style={{ fontSize: 14, lineHeight: 1.8, color: 'var(--text-secondary)', marginTop: 8 }}>
              本次演示将重点聚焦以下能力：流程自定义配置、环节推进、筛选与面试协作，以及 Offer 与入职状态标记。
            </div>
          </div>

          <div style={{ marginBottom: 24 }}>
            <div style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--primary-color)',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: 8,
            }}>
              Demo Guide
            </div>
            <div style={{
              fontSize: 32,
              fontWeight: 700,
              color: 'var(--text-primary)',
              lineHeight: 1.3,
              marginBottom: 12,
            }}>
              RPO 智能招聘系统演示版
            </div>
            <div style={{
              fontSize: 15,
              lineHeight: 1.8,
              color: 'var(--text-secondary)',
              maxWidth: 760,
            }}>
              本演示聚焦招聘主流程中的关键协作阶段，展示配置、推进、执行与结果标记之间的业务闭环，帮助快速了解系统能力与业务价值。
            </div>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 16,
            marginBottom: 20,
          }}>
            <div style={{
              background: '#fff',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px 22px',
              boxShadow: 'var(--shadow-card)',
            }}>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>
                预置角色与演示账号
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {demoAccounts.map(item => (
                  <div key={item.role}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.role}：{item.name}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.7, marginTop: 4 }}>
                      {item.description}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{
              background: '#fff',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--radius-lg)',
              padding: '20px 22px',
              boxShadow: 'var(--shadow-card)',
            }}>
              <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>
                角色切换方式
              </div>
              <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
                当前演示环境采用预置账号登录。如需切换角色，请先退出当前账号，再返回登录页重新选择其他角色进入系统。
              </div>
            </div>
          </div>

          <div style={{
            background: '#fff',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-lg)',
            padding: '20px 22px',
            boxShadow: 'var(--shadow-card)',
            marginBottom: 20,
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 14 }}>
              推荐演示路径
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
            }}
            >
              {demoSteps.map(step => (
                <div
                  key={step.title}
                  style={{
                    padding: '14px 16px',
                    borderRadius: 'var(--radius-base)',
                    background: 'var(--primary-bg-light)',
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
                    {step.title}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-tertiary)', lineHeight: 1.7 }}>
                    {step.description}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{
            padding: '16px 18px',
            borderRadius: 'var(--radius-lg)',
            border: '1px dashed var(--border-color)',
            background: 'rgba(255,255,255,0.72)',
          }}>
            <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
              演示环境说明
            </div>
            <div style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.8 }}>
              当前为前端演示环境，数据保存在当前浏览器中，适合功能展示与流程体验，不作为多人实时协作环境。
            </div>
          </div>
        </div>
      </div>

      <div style={{
        flex: 3,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 24px',
      }}>
        <div style={{
          width: '100%',
          maxWidth: 368,
          padding: '36px 30px',
          background: '#fff',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-card)',
        }}>
          <div style={{
            textAlign: 'center',
            marginBottom: 32,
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

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: 'block',
              fontSize: 14,
              color: 'var(--text-secondary)',
              marginBottom: 8,
            }}>
              快捷选择账号
            </label>
            <select
              value={selectedUserId}
              onChange={e => handleAccountSelect(e.target.value)}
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
              marginBottom: 20,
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

          <div style={{ marginBottom: 20 }}>
            <label style={{
              display: 'block',
              fontSize: 14,
              color: 'var(--text-secondary)',
              marginBottom: 8,
            }}>
              登录名
            </label>
            <input
              value={loginName}
              onChange={e => setLoginName(e.target.value)}
              placeholder="请输入登录名"
              className="input"
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{
              display: 'block',
              fontSize: 14,
              color: 'var(--text-secondary)',
              marginBottom: 8,
            }}>
              密码
            </label>
            <input
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="请输入密码"
              type="password"
              className="input"
            />
          </div>

          {errorMessage && (
            <div style={{ marginBottom: 16, fontSize: 13, color: 'var(--color-error)' }}>
              {errorMessage}
            </div>
          )}

          <button
            className="btn btn-primary"
            disabled={!loginName || !password || loading}
            onClick={handleLogin}
            style={{ width: '100%', height: 40, justifyContent: 'center', fontSize: 15 }}
          >
            {loading ? '登录中...' : '登录'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default LoginPage
