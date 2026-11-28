/**
 * Offline submission queue.
 *
 * Field data entry has to survive no connectivity, so a submission is written
 * to localStorage first and only then sent. Nothing leaves the queue until the
 * server confirms it — "sent" and "received" are deliberately different states.
 *
 * `client_reference` makes the POST idempotent, so a retry after a dropped
 * connection returns the original record instead of creating a duplicate.
 */
import { api } from './api'

const KEY = 'oona.queue'

export interface QueuedSubmission {
  client_reference: string
  queued_at: string
  study_id: string
  instrument_id: string
  participant_id?: string | null
  locale?: string | null
  duration_seconds?: number | null
  collected_at?: string | null
  data: Record<string, any>
  lastError?: string
}

function read(): QueuedSubmission[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

function write(items: QueuedSubmission[]) {
  localStorage.setItem(KEY, JSON.stringify(items))
  window.dispatchEvent(new CustomEvent('oona:queue', { detail: items.length }))
}

export const queue = {
  all: read,
  count: () => read().length,

  add(item: Omit<QueuedSubmission, 'client_reference' | 'queued_at'>) {
    const entry: QueuedSubmission = {
      ...item,
      client_reference: `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      queued_at: new Date().toISOString(),
    }
    write([...read(), entry])
    return entry
  },

  /** Try to send everything queued. Items that fail stay put with their error. */
  async flush(): Promise<{ sent: number; failed: number }> {
    const items = read()
    if (!items.length) return { sent: 0, failed: 0 }

    const remaining: QueuedSubmission[] = []
    let sent = 0
    for (const item of items) {
      try {
        await api.post('/submissions', {
          study_id: item.study_id,
          instrument_id: item.instrument_id,
          participant_id: item.participant_id,
          collected_at: item.collected_at ?? item.queued_at,
          duration_seconds: item.duration_seconds,
          locale: item.locale,
          data: item.data,
          client_reference: item.client_reference,
        })
        sent += 1
      } catch (err: any) {
        remaining.push({ ...item, lastError: err?.message ?? 'Unknown error' })
      }
    }
    write(remaining)
    return { sent, failed: remaining.length }
  },

  clear() {
    write([])
  },
}

/** Flush automatically whenever the browser regains a connection. */
export function installAutoFlush() {
  window.addEventListener('online', () => {
    queue.flush().catch(() => { /* stays queued, surfaced in the UI */ })
  })
}
