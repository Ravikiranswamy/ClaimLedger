import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, isEvaluationMode, resetBackendCooldown, resetMockDemoState, setDemoSandboxMode } from '../api'
import { tokenStore } from '../api/http'
import type { RegisterRequest } from '../api/types'
import type { Role, User } from '../types'

interface AuthState {
  user: User | null
  loading: boolean
  switchingRole: boolean
  isDemoSandbox: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: RegisterRequest) => Promise<void>
  enterDemoRole: (role: Role, options?: { forceLive?: boolean }) => Promise<void>
  switchDemoBackendMode: (live: boolean) => Promise<void>
  resetDemoData: () => void
  logout: () => void
}

const DEMO_EMAIL_BY_ROLE: Record<Role, string> = {
  CREATOR: 'creator@nexora.com',
  REVIEWER: 'reviewer@nexora.com',
  DEPT_MANAGER: 'manager@nexora.com',
  ADMIN: 'admin@nexora.com',
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [switchingRole, setSwitchingRole] = useState(false)
  const [isDemoSandbox, setIsDemoSandbox] = useState<boolean>(() => isEvaluationMode())

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const asRole = params.get('as')
      if (asRole === 'creator') {
        setDemoSandboxMode(true)
        setIsDemoSandbox(true)
        tokenStore.set('mock-u2')
      } else if (asRole === 'reviewer') {
        setDemoSandboxMode(true)
        setIsDemoSandbox(true)
        tokenStore.set('mock-u4')
      } else if (asRole === 'admin') {
        setDemoSandboxMode(true)
        setIsDemoSandbox(true)
        tokenStore.set('mock-u5')
      }
    } catch {
      // ignore
    }

    const existingToken = tokenStore.get()
    if (!existingToken) {
      setLoading(false)
      return
    }
    if (existingToken.startsWith('mock-')) {
      setDemoSandboxMode(true)
      setIsDemoSandbox(true)
    }
    api.me()
      .then((u) => {
        setUser(u)
        setIsDemoSandbox(isEvaluationMode() || (tokenStore.get()?.startsWith('mock-') ?? false))
      })
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    setDemoSandboxMode(false)
    resetBackendCooldown()
    const res = await api.login(email, password)
    const landedInMock = res.token.startsWith('mock-')
    setDemoSandboxMode(landedInMock)
    setIsDemoSandbox(landedInMock)
    tokenStore.set(res.token)
    setUser(res.user)
    qc.invalidateQueries()
  }, [qc])

  const register = useCallback(async (data: RegisterRequest) => {
    setDemoSandboxMode(false)
    resetBackendCooldown()
    const res = await api.register(data)
    const landedInMock = res.token.startsWith('mock-')
    setDemoSandboxMode(landedInMock)
    setIsDemoSandbox(landedInMock)
    tokenStore.set(res.token)
    setUser(res.user)
    qc.invalidateQueries()
  }, [qc])

  const enterDemoRole = useCallback(async (role: Role, options?: { forceLive?: boolean }) => {
    setSwitchingRole(true)
    const email = DEMO_EMAIL_BY_ROLE[role]
    const wantLive = Boolean(options?.forceLive)
    try {
      setDemoSandboxMode(!wantLive)
      if (wantLive) resetBackendCooldown()
      const res = await api.login(email, 'Demo@1234')
      const landedInMock = res.token.startsWith('mock-')
      setDemoSandboxMode(landedInMock)
      setIsDemoSandbox(landedInMock)
      tokenStore.set(res.token)
      setUser(res.user)
      qc.invalidateQueries()
    } catch {
      setDemoSandboxMode(true)
      setIsDemoSandbox(true)
      const res = await api.login(email, 'Demo@1234')
      tokenStore.set(res.token)
      setUser(res.user)
      qc.invalidateQueries()
    } finally {
      setSwitchingRole(false)
    }
  }, [qc])

  const switchDemoBackendMode = useCallback(async (live: boolean) => {
    const activeRole = user?.role ?? 'CREATOR'
    await enterDemoRole(activeRole, { forceLive: live })
  }, [enterDemoRole, user?.role])

  const resetDemoData = useCallback(() => {
    resetMockDemoState()
    qc.invalidateQueries()
  }, [qc])

  const logout = useCallback(() => {
    tokenStore.clear()
    setDemoSandboxMode(false)
    setIsDemoSandbox(false)
    setUser(null)
    qc.clear()
  }, [qc])

  const value = useMemo(
    () => ({ user, loading, switchingRole, isDemoSandbox, login, register, enterDemoRole, switchDemoBackendMode, resetDemoData, logout }),
    [user, loading, switchingRole, isDemoSandbox, login, register, enterDemoRole, switchDemoBackendMode, resetDemoData, logout]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}

/** UI convenience only. The backend is the real permission check. */
export const NAV_BY_ROLE: Record<Role, string[]> = {
  CREATOR: ['home', 'create', 'my-content', 'guidelines', 'draft-check', 'history', 'evaluation'],
  DEPT_MANAGER: ['dept-home', 'dept-submissions', 'dept-insights', 'dept-activity', 'campaigns', 'evaluation'],
  REVIEWER: ['home', 'review', 'history', 'evaluation'],
  ADMIN: [
    'admin-overview',
    'admin-knowledge',
    'admin-submissions',
    'admin-users',
    'admin-approvals',
    'admin-audit',
    'admin-insights',
    'campaigns',
    'evaluation',
    'admin-settings',
  ],
}
