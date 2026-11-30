import { useEffect, useMemo, useState } from 'react'
import { api, type Instrument, type Participant, type Question, type Study } from '@/lib/api'
import { queue } from '@/lib/offline'
import { useSession } from '@/lib/session'

/**
 * The field data-collection app, shown in a phone frame.
 *
 * This is an emulator of the mobile client, not a picture of one: it renders
 * the same questionnaire definitions, runs the same skip logic, and writes to
 * the same offline queue as the desktop data-entry screen. A response captured
 * here appears in the participant timeline and moves the dashboard counts.
 *
 * The aeroplane toggle in the status bar is the point of the whole thing —
 * turn it on, fill a form, and the response is held on the device; turn it off
 * and it syncs. That is the behaviour a field team actually needs to see
 * before they trust a platform with a day's work in a village with no signal.
 */

type Screen = 'home' | 'form' | 'review' | 'done'

function visible(q: Question, answers: Record<string, any>): boolean {
  if (!q.condition) return true
  const [left, right] = q.condition.split('==')
  if (!right) return true
  return String(answers[left.trim()]) === right.trim().replace(/^['"]|['"]$/g, '')
}

const clock = () =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })

export default function FieldApp({ onClose }: { onClose: () => void }) {
  const { user, org } = useSession()
  const [airplane, setAirplane] = useState(false)
  const [screen, setScreen] = useState<Screen>('home')
  const [now, setNow] = useState(clock())
  const [queued, setQueued] = useState(queue.count())
  const [syncing, setSyncing] = useState(false)

  const [studies, setStudies] = useState<Study[]>([])
  const [instruments, setInstruments] = useState<Instrument[]>([])
  const [chosen, setChosen] = useState<{ study: Study; instrument: Instrument } | null>(null)
  const [full, setFull] = useState<Instrument | null>(null)
  const [people, setPeople] = useState<Participant[]>([])

  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [participantId, setParticipantId] = useState('')
  const [step, setStep] = useState(0)
  const [startedAt, setStartedAt] = useState(Date.now())
  const [outcome, setOutcome] = useState<'held' | 'sent' | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 20_000)
    const q = (e: Event) => setQueued((e as CustomEvent).detail ?? queue.count())
    window.addEventListener('oona:queue', q as EventListener)
    return () => { clearInterval(t); window.removeEventListener('oona:queue', q as EventListener) }
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const ss = await api.get<Study[]>('/studies')
        if (!alive) return
        setStudies(ss)
        const lists = await Promise.all(
          ss.filter((s) => s.status === 'active')
            .map((s) => api.get<Instrument[]>(`/instruments?study_id=${s.id}`).catch(() => [])),
        )
        if (alive) setInstruments(lists.flat().filter((i) => i.status === 'published'))
      } catch (e: any) { if (alive) setErr(e?.message || 'Could not load') }
    })()
    return () => { alive = false }
  }, [])

  async function start(inst: Instrument) {
    const study = studies.find((s) => s.id === inst.study_id)
    if (!study) return
    setChosen({ study, instrument: inst })
    setAnswers({}); setParticipantId(''); setStep(0); setOutcome(null)
    setStartedAt(Date.now()); setScreen('form')
    try {
      const [f, ps] = await Promise.all([
        api.get<Instrument>(`/instruments/${inst.id}`),
        api.get<Participant[]>(`/participants?study_id=${study.id}&limit=400`),
      ])
      setFull(f); setPeople(ps)
    } catch (e: any) { setErr(e?.message || 'Could not open the questionnaire') }
  }

  const questions = useMemo(
    () => (full?.questions || []).filter((q) => q.type !== 'calculate' && q.type !== 'note'),
    [full],
  )
  const shown = useMemo(() => questions.filter((q) => visible(q, answers)), [questions, answers])
  const q = shown[step]

  const lang = full?.primary_locale || 'en'
  const text = (m: Record<string, string> | undefined) =>
    (m && (m[lang] || Object.values(m).find(Boolean))) || ''

  const rangeBad = (() => {
    if (!q) return false
    const v = answers[q.code]
    if (v === undefined || v === '') return false
    const r: any = q.validation || {}
    return (r.min !== undefined && Number(v) < r.min) || (r.max !== undefined && Number(v) > r.max)
  })()
  const needed = q?.required && (answers[q.code] === undefined || answers[q.code] === '')

  async function save() {
    if (!chosen) return
    setErr(null)
    // Always queue first — on a phone the device is the system of record until
    // the server confirms. This is queue.add from lib/offline, not a stand-in.
    queue.add({
      study_id: chosen.study.id,
      instrument_id: chosen.instrument.id,
      participant_id: participantId || null,
      locale: lang,
      duration_seconds: Math.round((Date.now() - startedAt) / 1000),
      collected_at: new Date().toISOString(),
      data: answers,
    })
    setQueued(queue.count())
    if (airplane) { setOutcome('held'); setScreen('done'); return }
    try {
      const res = await queue.flush()
      setOutcome(res.failed ? 'held' : 'sent')
      if (res.sent) window.dispatchEvent(new CustomEvent('oona:data'))
    } catch { setOutcome('held') }
    setQueued(queue.count()); setScreen('done')
  }

  async function syncNow() {
    setSyncing(true)
    try {
      const res = await queue.flush()
      if (res.sent) window.dispatchEvent(new CustomEvent('oona:data'))
    } finally { setQueued(queue.count()); setSyncing(false) }
  }

  return (
    <aside className="fieldpane">
      <div className="fieldpane-head">
        <div className="stack">
          <b style={{ fontSize: 13 }}>Field app</b>
          <span className="small muted">Emulator — same data, same queue</span>
        </div>
        <button className="btn btn-sm btn-ghost mla" onClick={onClose}>Close</button>
      </div>

      <div className="phone-wrap">
        <div className="phone">
          <div className="phone-notch" />
          <div className={`phone-status${airplane ? ' off' : ''}`}>
            <span>{now}</span>
            <span className="mla phone-sig">
              {airplane ? '✈︎ No signal' : '▂▄▆ LTE'}
              <span className="phone-batt"><i /></span>
            </span>
          </div>

          <div className="phone-app">
            <div className="phone-bar">
              {screen !== 'home' ? (
                <button className="phone-back" onClick={() => {
                  if (screen === 'form' && step > 0) setStep(step - 1)
                  else if (screen === 'review') setScreen('form')
                  else { setScreen('home'); setFull(null) }
                }}>‹</button>
              ) : <span className="phone-logo">oona</span>}
              <span className="phone-title">
                {screen === 'home' ? 'Today' : chosen?.instrument.code}
              </span>
              <button className={`phone-air${airplane ? ' on' : ''}`}
                onClick={() => setAirplane(!airplane)}
                title="Aeroplane mode — hold everything on the device">✈</button>
            </div>

            <div className="phone-body">
              {err && <div className="phone-err">{err}</div>}

              {screen === 'home' && (
                <>
                  <div className="phone-card phone-me">
                    <div className="phone-me-n">{user?.full_name}</div>
                    <div className="phone-me-o">{org?.short_name || org?.name}</div>
                  </div>

                  <div className={`phone-queue${queued ? ' has' : ''}`}>
                    <div>
                      <b>{queued}</b> {queued === 1 ? 'record' : 'records'} on this device
                      <div className="phone-sub">
                        {airplane ? 'Will send when you leave aeroplane mode'
                          : queued ? 'Not yet confirmed by the server' : 'Everything is synced'}
                      </div>
                    </div>
                    {queued > 0 && !airplane && (
                      <button className="phone-btn sm" onClick={syncNow} disabled={syncing}>
                        {syncing ? '…' : 'Sync'}
                      </button>
                    )}
                  </div>

                  <div className="phone-h">Questionnaires</div>
                  {instruments.length === 0 && <div className="phone-empty">Loading…</div>}
                  {instruments.map((i) => (
                    <button key={i.id} className="phone-card phone-tap" onClick={() => start(i)}>
                      <div className="phone-card-t">{i.title}</div>
                      <div className="phone-card-s">
                        {i.code} · v{i.version} · {(i.locales || []).join(' / ')}
                      </div>
                      <span className="phone-chev">›</span>
                    </button>
                  ))}
                </>
              )}

              {screen === 'form' && (
                !full ? <div className="phone-empty">Opening…</div> : (
                  <>
                    <div className="phone-prog">
                      <div className="phone-prog-f"
                        style={{ width: `${((step + 1) / Math.max(1, shown.length)) * 100}%` }} />
                    </div>
                    <div className="phone-step">Question {step + 1} of {shown.length}</div>

                    {step === 0 && (
                      <div className="phone-field">
                        <label>Participant</label>
                        <select value={participantId} onChange={(e) => setParticipantId(e.target.value)}>
                          <option value="">Not linked</option>
                          {people.map((p) => (
                            <option key={p.id} value={p.id}>{p.participant_code}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {q && (
                      <div className="phone-q">
                        <div className="phone-q-l">{text(q.label as any)}</div>
                        {q.hint && <div className="phone-q-h">{text(q.hint as any)}</div>}

                        {q.type === 'select_one' && (q.options || []).map((o: any) => (
                          <button key={o.value}
                            className={`phone-opt${String(answers[q.code]) === String(o.value) ? ' on' : ''}`}
                            onClick={() => setAnswers({ ...answers, [q.code]: o.value })}>
                            {text(o.label)}
                          </button>
                        ))}

                        {q.type === 'select_many' && (q.options || []).map((o: any) => {
                          const cur: any[] = answers[q.code] || []
                          const on = cur.includes(o.value)
                          return (
                            <button key={o.value} className={`phone-opt${on ? ' on' : ''}`}
                              onClick={() => setAnswers({
                                ...answers,
                                [q.code]: on ? cur.filter((v) => v !== o.value) : [...cur, o.value],
                              })}>
                              <span className="phone-box">{on ? '✓' : ''}</span>{text(o.label)}
                            </button>
                          )
                        })}

                        {['integer', 'decimal'].includes(q.type) && (
                          <input className="phone-in" type="number" inputMode="decimal"
                            value={answers[q.code] ?? ''}
                            placeholder={(q.validation as any)?.unit || 'Enter a number'}
                            onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })} />
                        )}
                        {q.type === 'text' && (
                          <textarea className="phone-in" rows={3} value={answers[q.code] ?? ''}
                            onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })} />
                        )}
                        {q.type === 'date' && (
                          <input className="phone-in" type="date" value={answers[q.code] ?? ''}
                            onChange={(e) => setAnswers({ ...answers, [q.code]: e.target.value })} />
                        )}

                        {rangeBad && (
                          <div className="phone-warn">
                            Outside the expected range
                            {(q.validation as any)?.min !== undefined &&
                              ` (${(q.validation as any).min}–${(q.validation as any).max})`}.
                            You can still record it — it will be flagged for review.
                          </div>
                        )}
                      </div>
                    )}

                    <button className="phone-btn" disabled={needed}
                      onClick={() => (step + 1 < shown.length ? setStep(step + 1) : setScreen('review'))}>
                      {needed ? 'Answer to continue'
                        : step + 1 < shown.length ? 'Next' : 'Review'}
                    </button>
                    {!q && <div className="phone-empty">No questions to show.</div>}
                  </>
                )
              )}

              {screen === 'review' && (
                <>
                  <div className="phone-h">Check before saving</div>
                  {shown.map((x) => (
                    <div key={x.code} className="phone-rev">
                      <div className="phone-rev-q">{text(x.label as any)}</div>
                      <div className="phone-rev-a">
                        {(() => {
                          const v = answers[x.code]
                          if (v === undefined || v === '') return <span className="muted">—</span>
                          const opts: any[] = (x.options as any) || []
                          if (Array.isArray(v)) {
                            return v.map((o) => text(opts.find((p) => String(p.value) === String(o))?.label)).join(', ')
                          }
                          const hit = opts.find((p) => String(p.value) === String(v))
                          return hit ? text(hit.label) : String(v)
                        })()}
                      </div>
                    </div>
                  ))}
                  <button className="phone-btn" onClick={save}>
                    {airplane ? 'Save on this device' : 'Save and send'}
                  </button>
                </>
              )}

              {screen === 'done' && (
                <div className="phone-done">
                  <div className={`phone-tick${outcome === 'sent' ? ' sent' : ''}`}>
                    {outcome === 'sent' ? '✓' : '⤓'}
                  </div>
                  <div className="phone-done-t">
                    {outcome === 'sent' ? 'Received by the server' : 'Saved on this device'}
                  </div>
                  <p className="phone-done-s">
                    {outcome === 'sent'
                      ? 'Confirmed and now part of the dataset. The dashboard has already moved.'
                      : 'Held on the phone. It will be sent as soon as there is a connection — nothing is lost if the app closes or the battery dies.'}
                  </p>
                  <button className="phone-btn" onClick={() => { setScreen('home'); setFull(null) }}>
                    New entry
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="phone-home" />
        </div>
      </div>

      <p className="fieldpane-foot">
        Not a mock-up. This runs the same questionnaire definitions, the same skip
        logic and the same offline queue as the desktop screens — a record saved
        here moves the dashboard. Use <b>✈</b> to hold data on the device and watch
        it sync when you turn it off.
      </p>
    </aside>
  )
}
