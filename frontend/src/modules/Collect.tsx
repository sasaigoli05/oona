import { useMemo, useState } from 'react'
import { api, type Instrument, type Participant, type Question, type Study } from '@/lib/api'
import { queue } from '@/lib/offline'
import { Card, Chip, ErrorNote, Field, Loading, Pip, useAsync } from '@/components/ui'

/**
 * Data entry.
 *
 * The form is rendered from the questionnaire definition, so a question added
 * in the builder appears here immediately. Skip logic and range validation run
 * locally, and a completed form is written to the device queue before it is
 * sent — so entry keeps working with no connection.
 */
export default function Collect() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const [studyId, setStudyId] = useState('')
  const [instrumentId, setInstrumentId] = useState('')
  const [started, setStarted] = useState(false)

  // The select shows the first study before anything is chosen, so the
  // questionnaire list has to follow that same effective value — not the
  // still-empty state, or the list comes back blank.
  const effectiveStudy = studyId || studies.data?.[0]?.id || ''
  const instruments = useAsync(
    () => (effectiveStudy ? api.get<Instrument[]>(`/instruments?study_id=${effectiveStudy}`) : Promise.resolve([])),
    [effectiveStudy],
  )

  if (studies.loading) return <Loading what="studies" />

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Data entry</h1>
          <div className="page-sub">
            <span>Works offline — everything is saved on this device first</span>
          </div>
        </div>
      </div>

      {!started ? (
        <Card title="Start a questionnaire" sub="Pick the study and the form to administer">
          <Field label="Study">
            <select value={effectiveStudy} onChange={(e) => { setStudyId(e.target.value); setInstrumentId('') }}>
              {(studies.data || []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </Field>
          <Field label="Questionnaire">
            <select value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)}>
              <option value="">Choose…</option>
              {(instruments.data || []).map((i) => (
                <option key={i.id} value={i.id}>{i.title} (v{i.version}{i.status !== 'published' ? ', draft' : ''})</option>
              ))}
            </select>
          </Field>
          <button className="btn btn-primary" disabled={!instrumentId} onClick={() => setStarted(true)}>
            Begin
          </button>
          <QueueStatus />
        </Card>
      ) : (
        <FillForm studyId={effectiveStudy} instrumentId={instrumentId} onDone={() => setStarted(false)} />
      )}
    </>
  )
}

function QueueStatus() {
  const [n, setN] = useState(queue.count())
  const [busy, setBusy] = useState(false)
  const items = queue.all()
  if (!n) return null
  return (
    <div className="ev ev-qual" style={{ marginTop: 16 }}>
      <div className="ev-label">Waiting to sync</div>
      {n} completed form{n > 1 ? 's' : ''} saved on this device.
      {items[0]?.lastError && <div className="small" style={{ marginTop: 6 }}>Last error: {items[0].lastError}</div>}
      <div style={{ marginTop: 10 }}>
        <button className="btn btn-sm btn-primary" disabled={busy || !navigator.onLine} onClick={async () => {
          setBusy(true); await queue.flush(); setN(queue.count()); setBusy(false)
        }}>{busy ? 'Sending…' : 'Send now'}</button>
      </div>
    </div>
  )
}

function visible(q: Question, answers: Record<string, any>): boolean {
  if (!q.condition) return true
  // Supports the simple forms the builder produces: `code == 'x'` and `code in ['a','b']`
  const eq = q.condition.match(/^\s*(\w+)\s*==\s*'([^']*)'\s*$/)
  if (eq) return String(answers[eq[1]] ?? '') === eq[2]
  const inm = q.condition.match(/^\s*(\w+)\s+in\s+\[([^\]]*)\]\s*$/)
  if (inm) {
    const vals = inm[2].split(',').map((s) => s.trim().replace(/^'|'$/g, ''))
    return vals.includes(String(answers[inm[1]] ?? ''))
  }
  return true
}

function FillForm({ studyId, instrumentId, onDone }: { studyId: string; instrumentId: string; onDone: () => void }) {
  const inst = useAsync(() => api.get<Instrument>(`/instruments/${instrumentId}`), [instrumentId])
  const people = useAsync(() => api.get<Participant[]>(`/participants?study_id=${studyId}&limit=400`), [studyId])
  const [participantId, setParticipantId] = useState('')
  const [locale, setLocale] = useState('')
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [startedAt] = useState(Date.now())
  const [saved, setSaved] = useState<null | 'queued' | 'sent'>(null)
  const [error, setError] = useState<unknown>(null)

  const questions = useMemo(
    () => (inst.data?.questions || []).filter((q) => q.type !== 'calculate'),
    [inst.data],
  )
  const shown = questions.filter((q) => visible(q, answers))
  const missing = shown.filter((q) => q.required && (answers[q.code] === undefined || answers[q.code] === ''))

  const outOfRange = shown.filter((q) => {
    const v = answers[q.code]
    if (v === undefined || v === '') return false
    const r = q.validation || {}
    if (r.min !== undefined && Number(v) < r.min) return true
    if (r.max !== undefined && Number(v) > r.max) return true
    return false
  })

  if (inst.loading) return <Loading what="the questionnaire" />
  const i = inst.data!
  const lang = locale || i.primary_locale
  const text = (m: Record<string, string>) => m[lang] || m[i.primary_locale] || Object.values(m)[0] || ''

  async function submit() {
    setError(null)
    const payload = {
      study_id: studyId, instrument_id: instrumentId,
      participant_id: participantId || null, locale: lang,
      duration_seconds: Math.round((Date.now() - startedAt) / 1000),
      collected_at: new Date().toISOString(),
      data: answers,
    }
    // Always queue first: the device is the system of record until the server confirms.
    queue.add(payload)
    if (navigator.onLine) {
      const res = await queue.flush()
      setSaved(res.failed ? 'queued' : 'sent')
    } else {
      setSaved('queued')
    }
  }

  if (saved) {
    return (
      <Card title="Saved">
        <div className="ev ev-data">
          <div className="ev-label">{saved === 'sent' ? 'Received by the server' : 'Saved on this device'}</div>
          {saved === 'sent'
            ? 'The response has been confirmed by the server and is now part of the dataset.'
            : 'The response is stored on this device and will be sent automatically when a connection returns. Nothing is lost if you close the app.'}
        </div>
        <div className="row gap-8" style={{ marginTop: 14 }}>
          <button className="btn btn-primary" onClick={() => { setAnswers({}); setParticipantId(''); setSaved(null) }}>
            Enter another
          </button>
          <button className="btn" onClick={onDone}>Finish</button>
        </div>
      </Card>
    )
  }

  return (
    <Card title={i.title} sub={`${i.code} · v${i.version} · question ${shown.length} shown of ${questions.length}`}
      action={
        <div className="seg">
          {i.locales.map((l) => (
            <button key={l} className={l === lang ? 'on' : ''} onClick={() => setLocale(l)}>{l}</button>
          ))}
        </div>
      }
      foot={
        <>
          <span className={missing.length || outOfRange.length ? 'chip chip-warn' : 'chip chip-good'}>
            {missing.length ? `${missing.length} required unanswered`
              : outOfRange.length ? `${outOfRange.length} out of range` : 'Ready to save'}
          </span>
          <button className="btn btn-primary mla" onClick={submit}
            disabled={missing.length > 0 || outOfRange.length > 0}>
            {navigator.onLine ? 'Save and send' : 'Save on device'}
          </button>
        </>
      }>
      <ErrorNote error={error} />
      <Field label="Participant" hint="Leave blank for an anonymous community survey">
        <select value={participantId} onChange={(e) => setParticipantId(e.target.value)}>
          <option value="">— not linked —</option>
          {(people.data || []).map((p) => (
            <option key={p.id} value={p.id}>{p.participant_code}</option>
          ))}
        </select>
      </Field>

      {shown.map((q) => {
        const v = answers[q.code]
        const answered = v !== undefined && v !== ''
        const bad = outOfRange.includes(q)
        return (
          <div key={q.id} className={`q-render${answered ? ' answered' : ''}`}>
            <div className="row gap-8">
              <span className="q-n">{q.code}</span>
              {q.required && <Chip tone="chip-outline">required</Chip>}
              {q.condition && <Chip tone="chip-primary">conditional</Chip>}
            </div>
            <div style={{ fontSize: 14, color: 'var(--ink)', marginTop: 5, lineHeight: 1.45 }}>
              {text(q.label)}
            </div>

            {['select_one', 'scale'].includes(q.type) && q.options.map((o) => (
              <label key={o.value} className={`choice${String(v) === o.value ? ' on' : ''}`}>
                <input type="radio" name={q.code} checked={String(v) === o.value}
                  onChange={() => setAnswers({ ...answers, [q.code]: o.value })} />
                {text(o.label)}
              </label>
            ))}

            {q.type === 'select_many' && q.options.map((o) => {
              const arr: string[] = Array.isArray(v) ? v : []
              return (
                <label key={o.value} className={`choice${arr.includes(o.value) ? ' on' : ''}`}>
                  <input type="checkbox" checked={arr.includes(o.value)} onChange={(e) =>
                    setAnswers({
                      ...answers,
                      [q.code]: e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value),
                    })} />
                  {text(o.label)}
                </label>
              )
            })}

            {['integer', 'decimal'].includes(q.type) && (
              <>
                <input className="inp" type="number" value={v ?? ''} style={{ maxWidth: 220 }}
                  step={q.type === 'decimal' ? '0.1' : '1'}
                  onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value === '' ? '' : Number(e.target.value) })} />
                {q.validation?.min !== undefined && (
                  <div className="small" style={{ marginTop: 5, color: bad ? 'var(--serious)' : 'var(--ink-3)' }}>
                    Accepted range {q.validation.min}–{q.validation.max} {q.validation.unit || ''}
                    {bad && ' — this value is outside it'}
                  </div>
                )}
              </>
            )}

            {['text'].includes(q.type) && (
              <input className="inp" value={v ?? ''} onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })} />
            )}
            {q.type === 'date' && (
              <input className="inp" type="date" style={{ maxWidth: 220 }} value={v ?? ''}
                onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })} />
            )}
            {['image', 'geopoint'].includes(q.type) && (
              <div className="small muted" style={{ marginTop: 8 }}>
                <span className="wip">Not yet built</span> {q.type === 'image' ? 'Photo capture' : 'GPS capture'} is specified but not implemented.
              </div>
            )}
          </div>
        )
      })}
    </Card>
  )
}
