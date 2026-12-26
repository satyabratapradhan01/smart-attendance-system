import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api } from '../lib/api'
import { AuthContext } from './useAuth'
import type { AuthUser } from './useAuth'

interface MeResponse {
  success: boolean
  user: AuthUser
  unreadNotifications: number
}

async function fetchCurrentUser(): Promise<{ user: AuthUser; unreadNotifications: number }> {
  const res = await api.get<MeResponse>('/auth/me')
  return {
    user: res.data.user,
    unreadNotifications: res.data.unreadNotifications ?? 0,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [unreadNotifications, setUnreadNotifications] = useState(0)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const data = await fetchCurrentUser()
      setUser(data.user)
      setUnreadNotifications(data.unreadNotifications)
    } catch {
      setUser(null)
      setUnreadNotifications(0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchCurrentUser()
      .then((data) => {
        if (!active) return
        setUser(data.user)
        setUnreadNotifications(data.unreadNotifications)
      })
      .catch(() => {
        if (!active) return
        setUser(null)
        setUnreadNotifications(0)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const verifyOtp = useCallback(
    async (email: string, otp: string, deviceId?: string) => {
      const res = await api.post<{ success: boolean; user: AuthUser }>('/auth/otp/verify', {
        email,
        otp,
        ...(deviceId ? { deviceId } : {}),
      })
      setUser(res.data.user)
      return res.data.user
    },
    [],
  )

  const loginWithGoogle = useCallback(
    async (idToken: string, deviceId?: string) => {
      const res = await api.post<{ success: boolean; user: AuthUser }>('/auth/google', {
        idToken,
        ...(deviceId ? { deviceId } : {}),
      })
      setUser(res.data.user)
      return res.data.user
    },
    [],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      setUser(null)
      setUnreadNotifications(0)
    }
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        unreadNotifications,
        loading,
        refreshUser,
        verifyOtp,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
