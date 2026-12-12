// Types for the backend's JSON, and one fetch helper that sends the token and turns error responses into ApiError.

import { getToken, signOut } from './auth'

export const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const
export type Stage = (typeof STAGES)[number]
export const OPEN_STAGES: Stage[] = ['New', 'Qualified', 'Proposal', 'Negotiation']
export const STATUSES = ['lead', 'qualified', 'customer'] as const
export type Status = (typeof STATUSES)[number]
export const ACTIVITY_TYPES = ['note', 'call', 'email'] as const
export type ActivityType = (typeof ACTIVITY_TYPES)[number]

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count?: number
  open_deal_count?: number
  open_value?: number
  created_by: string | null
  updated_by: string | null
}

export type Contact = {
  id: number
  name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization_id: number | null
  organization_name: string | null
  created_by: string | null
  updated_by: string | null
}

export type Deal = {
  id: number
  name: string
  value: number
  probability: number
  stage: Stage
  close_date: string | null
  position: number
  organization_id: number | null
  contact_id: number | null
  organization_name: string | null
  contact_name: string | null
  expected_revenue: number
  late: boolean
  created_by: string | null
  updated_by: string | null
}

export type Activity = {
  id: number
  type: ActivityType | 'stage_change'
  description: string
  happened_at: string
  follow_up_date: string | null
  done: boolean
  overdue: boolean
  contact_id: number | null
  deal_id: number | null
  contact_name: string | null
  deal_name: string | null
  created_by: string | null
  updated_by: string | null
}

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] }
export type ContactDetail = Contact & { deals: Deal[]; timeline: Activity[] }
export type DealDetail = Deal & { timeline: Activity[] }

export type Dashboard = {
  today: string
  open_pipeline: { value: number; count: number }
  expected_revenue: number
  won_12_months: { value: number; count: number }
  months: { month: string; revenue: number; deals: number }[]
  stages: { stage: Stage; count: number; value: number; expected_revenue: number }[]
  funnel: { stage: Stage; value: number }[]
  follow_ups: Activity[]
  recent_activity: Activity[]
}

/** The signed-in person, from GET /api/me. */
export type Me = { id: string; name: string | null; email: string; initials: string }

export type SearchResults = {
  organizations: { id: number; name: string }[]
  contacts: { id: number; name: string; organization: string | null }[]
  deals: { id: number; name: string; organization: string | null; stage: Stage }[]
}

export class ApiError extends Error {
  status: number
  /** Field name to message, from a 422 response. */
  fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

type Detail =
  | string
  | { loc?: (string | number)[]; msg: string; type?: string; ctx?: Record<string, unknown> }[]

/** Plain wording for the validation errors a form can cause. */
function message(d: { msg: string; type?: string; ctx?: Record<string, unknown> }): string {
  switch (d.type) {
    case 'missing':
    case 'string_too_short':
    case 'string_type':
    case 'int_type':
    case 'int_parsing':
      return 'Required'
    case 'greater_than_equal':
      return `Must be ${d.ctx?.ge} or more`
    case 'less_than_equal':
      return `Must be ${d.ctx?.le} or less`
    default:
      return d.msg.replace(/^Value error, /, '')
  }
}

function toError(status: number, detail: Detail | undefined): ApiError {
  if (Array.isArray(detail)) {
    const fields: Record<string, string> = {}
    for (const d of detail) {
      const field = d.loc && d.loc.length > 1 ? String(d.loc[d.loc.length - 1]) : ''
      fields[field] = message(d)
    }
    return new ApiError(status, Object.values(fields)[0] ?? 'Check the form', fields)
  }
  return new ApiError(status, detail ?? `The server returned ${status}`)
}

export async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
  // The session has ended: back to the sign-in screen, at the same address (R41).
  if (res.status === 401) void signOut()
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw toError(res.status, json.detail)
  }
  return res.status === 204 ? (undefined as T) : res.json()
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  del: (path: string) => request<void>('DELETE', path),
}

export const getMe = () => api.get<Me>('/me')

export const search = (q: string, signal?: AbortSignal) =>
  request<SearchResults>('GET', `/search?q=${encodeURIComponent(q)}`, undefined, signal)
