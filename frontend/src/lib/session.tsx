import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, auth, type Organization, type User } from './api'

interface SessionValue {
  user: User | null
  org: Organization | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
  moduleEnabled: (key: string) => boolean
}

const Ctx = createContext<SessionValue>(null as any)

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [org, setOrg] = useState<Organization | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    if (!auth.get()) { setLoading(false); return }
    try {
      const s = await api.get<{ user: User; organization: Organization }>('/auth/session')
      setUser(s.user); setOrg(s.organization)
    } catch {
      auth.clear()
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const value: SessionValue = {
    user, org, loading,
    async login(email, password) {
      const t = await api.post<{ access_token: string }>('/auth/login', { email, password })
      auth.set(t.access_token)
      setLoading(true)
      await load()
    },
    logout() { auth.clear(); setUser(null); setOrg(null); window.location.hash = '#/login' },
    moduleEnabled: (key) => !!org?.enabled_modules?.includes(key),
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useSession = () => useContext(Ctx)
