import React, { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from '../components/Layout/MainLayout'
import { useAuthStore } from '../store/useAuthStore'
import type { UserRole } from '../typings/user'

const LoginPage = lazy(() => import('../pages/Login/LoginPage'))
const ApplicationListPage = lazy(() => import('../pages/Applications/ApplicationListPage'))
const TaskListPage = lazy(() => import('../pages/Tasks/TaskListPage'))
const StageListPage = lazy(() => import('../pages/Settings/StageListPage')) // 环节类型说明页
const ProcessTemplateListPage = lazy(() => import('../pages/Settings/ProcessTemplateListPage'))
const ProcessTemplateEditPage = lazy(() => import('../pages/Settings/ProcessTemplateEditPage'))
const InterviewRoundListPage = lazy(() => import('../pages/Settings/InterviewRoundListPage'))
const EvaluationFormListPage = lazy(() => import('../pages/Settings/EvaluationFormListPage'))
const AccountListPage = lazy(() => import('../pages/Settings/AccountListPage'))
const PositionListPage = lazy(() => import('../pages/Positions/PositionListPage'))
const PositionDetailPage = lazy(() => import('../pages/Positions/PositionDetailPage'))

const Loading = () => <div className="loading">加载中...</div>

const defaultRoute: Record<UserRole, string> = {
  admin: '/positions',
  hr: '/positions',
  recruitment_lead: '/positions',
  interviewer: '/task-center',
}

// 路由权限配置
const routeRoles: Record<string, UserRole[]> = {
  '/positions': ['admin', 'hr', 'recruitment_lead'],
  '/applications': ['admin', 'hr', 'recruitment_lead'],
  '/task-center': ['admin', 'hr', 'recruitment_lead', 'interviewer'],
  '/settings': ['admin'],
}

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const currentUser = useAuthStore(s => s.currentUser)
  if (!currentUser) return <Navigate to="/login" replace />
  return <>{children}</>
}

const RequireRole: React.FC<{ children: React.ReactNode; prefix: string }> = ({ children, prefix }) => {
  const currentUser = useAuthStore(s => s.currentUser)
  if (!currentUser) return <Navigate to="/login" replace />
  const allowedRoles = routeRoles[prefix]
  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate to={defaultRoute[currentUser.role]} replace />
  }
  return <>{children}</>
}

const AppRouter: React.FC = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/login" element={<Suspense fallback={<Loading />}><LoginPage /></Suspense>} />
      <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>
        <Route index element={<RedirectToDefault />} />
        <Route path="positions" element={<RequireRole prefix="/positions"><Suspense fallback={<Loading />}><PositionListPage /></Suspense></RequireRole>} />
        <Route path="positions/:id" element={<RequireRole prefix="/positions"><Suspense fallback={<Loading />}><PositionDetailPage /></Suspense></RequireRole>} />
        <Route path="applications" element={<RequireRole prefix="/applications"><Suspense fallback={<Loading />}><ApplicationListPage /></Suspense></RequireRole>} />
        <Route path="task-center" element={<RequireRole prefix="/task-center"><Suspense fallback={<Loading />}><TaskListPage /></Suspense></RequireRole>} />
        <Route path="settings/stages" element={<RequireRole prefix="/settings"><Suspense fallback={<Loading />}><StageListPage /></Suspense></RequireRole>} />
        <Route path="settings/process-templates" element={<RequireRole prefix="/settings"><Suspense fallback={<Loading />}><ProcessTemplateListPage /></Suspense></RequireRole>} />
        <Route path="settings/process-templates/edit" element={<RequireRole prefix="/settings"><Suspense fallback={<Loading />}><ProcessTemplateEditPage /></Suspense></RequireRole>} />
        <Route path="settings/interview-rounds" element={<RequireRole prefix="/settings"><Suspense fallback={<Loading />}><InterviewRoundListPage /></Suspense></RequireRole>} />
        <Route path="settings/interview-evaluation-forms" element={<RequireRole prefix="/settings"><Suspense fallback={<Loading />}><EvaluationFormListPage /></Suspense></RequireRole>} />
        <Route path="settings/accounts" element={<RequireRole prefix="/settings"><Suspense fallback={<Loading />}><AccountListPage /></Suspense></RequireRole>} />
        <Route path="*" element={<RedirectToDefault />} />
      </Route>
    </Routes>
  </BrowserRouter>
)

const RedirectToDefault: React.FC = () => {
  const currentUser = useAuthStore(s => s.currentUser)
  if (!currentUser) return <Navigate to="/login" replace />
  return <Navigate to={defaultRoute[currentUser.role]} replace />
}

export default AppRouter
