import { createContext, useContext } from 'react'

export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  role: UserRole
  rollNumber: string | null
  employeeId: string | null
  boundDeviceId: string | null
  isVerified?: boolean
  branch: {
    id: string
    name: string
    code: string
  }
  department: {
    id: string
    name: string
    code: string
  } | null
  classRoom: {
    id: string
    name: string
    semester: number
  } | null
}

export interface AuthContextValue {
  user: AuthUser | null
  unreadNotifications: number
  loading: boolean
  refreshUser: () => Promise<void>
  verifyOtp: (email: string, otp: string, deviceId?: string) => Promise<AuthUser>
  loginWithGoogle: (idToken: string, deviceId?: string) => Promise<AuthUser>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin'
    case 'TEACHER':
      return '/teacher'
    case 'STUDENT':
      return '/student'
  }
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
