/**
 * Typed client for the Oona API.
 *
 * One place that knows about auth, errors and the base URL, so modules call
 * `api.get('/studies')` and nothing else needs to think about it.
 */
import { demoRequest, restoreDemoSession } from '@/demo/localApi'

/** True in the static build published to GitHub Pages, where there is no API. */
export const DEMO_MODE = import.meta.env.VITE_DEMO === '1'

const TOKEN_KEY = 'oona.token'

export const auth = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = auth.get()
  if (DEMO_MODE) {
    restoreDemoSession(token)
    try {
      return await demoRequest<T>(method, path, body)
    } catch (err: any) {
      if (err?.status === 401) {
        auth.clear()
        window.location.hash = '#/login'
      }
      throw new ApiError(err?.status ?? 500, err?.message ?? 'Demo request failed')
    }
  }
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 401) {
    auth.clear()
    window.location.hash = '#/login'
    throw new ApiError(401, 'Session expired — please sign in again')
  }
  if (!res.ok) {
    let detail = res.statusText
    try {
      const data = await res.json()
      detail = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)
    } catch { /* keep statusText */ }
    throw new ApiError(res.status, detail)
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

export const api = {
  get: <T>(p: string) => request<T>('GET', p),
  post: <T>(p: string, body?: unknown) => request<T>('POST', p, body ?? {}),
  patch: <T>(p: string, body: unknown) => request<T>('PATCH', p, body),
  del: <T>(p: string) => request<T>('DELETE', p),
}

/* ── shapes the UI relies on ─────────────────────────────────────────────── */
export interface Organization {
  id: string; name: string; slug: string; short_name?: string | null
  country?: string | null; currency: string; default_locale: string
  locales: string[]; enabled_modules: string[]; primary_color?: string | null
}
export interface User {
  id: string; email: string; full_name: string; role: string
  job_title?: string | null; organization_id: string; fte: number
}
export interface Study {
  id: string; code: string; title: string; short_title?: string | null
  description?: string | null; design?: string | null; status: string
  start_date?: string | null; end_date?: string | null
  target_enrollment?: number | null; ethics_reference?: string | null
  ethics_expires_on?: string | null; visit_schedule: any[]; arms: string[]
}
export interface Participant {
  id: string; participant_code: string; study_id: string; site_id?: string | null
  status: string; arm?: string | null; enrolled_on?: string | null
  household_code?: string | null; demographics: Record<string, any>
}
export interface Question {
  id: string; code: string; order_index: number; section?: string | null
  type: string; label: Record<string, string>; hint: Record<string, string>
  options: { value: string; label: Record<string, string> }[]
  required: boolean; validation: Record<string, any>
  condition?: string | null; calculation?: string | null
  researcher_note?: string | null
}
export interface Instrument {
  id: string; code: string; title: string; version: number; status: string
  study_id?: string | null; description?: string | null
  primary_locale: string; locales: string[]; sections: any[]
  questions?: Question[]
}
export interface QualSession {
  id: string; code: string; kind: string; title: string; study_id: string
  status: string; conducted_on?: string | null; duration_seconds?: number | null
  locale?: string | null; participant_count: number; summary?: string | null
}
export interface Photo {
  id: string; session_id: string; sequence: number; title?: string | null
  caption_original?: string | null; caption_translated?: string | null
  narrative?: string | null; prompts: Record<string, string>; status: string
  contains_people: boolean; consent_for_display: boolean; consent_for_publication: boolean
}
export interface Specimen {
  id: string; specimen_code: string; participant_id?: string | null
  specimen_type: string; container?: string | null; volume_ml?: number | null
  collected_at?: string | null; status: string; storage_location?: string | null
}
export interface InventoryItem {
  id: string; name: string; category?: string | null; lot_number?: string | null
  unit: string; quantity: number; minimum_quantity: number
  unit_cost?: number | null; expiry_date?: string | null
  storage_location?: string | null; supplier?: string | null; lead_time_days?: number | null
}
export interface Grant {
  id: string; code: string; title: string; funder_name: string; status: string
  amount: number; currency?: string | null; start_date?: string | null; end_date?: string | null
}
