import { useState } from 'react'
import { api, type Study } from '@/lib/api'
import { Card, Chip, ErrorNote, Field, Loading, Modal, Pip, fmtDate, useAsync } from '@/components/ui'

const TONE: Record<string, 'good' | 'warn' | 'idle' | 'bad'> = {
  active: 'good', draft: 'idle', paused: 'warn', closed: 'idle',
}

export default function Studies() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Studies</h1>
          <div className="page-sub"><span>Every research project in this organisation</span></div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setOpen(true)}>New study</button>
        </div>
      </div>

      {studies.loading ? <Loading what="studies" /> : studies.error ? <ErrorNote error={studies.error} /> : (
        <Card title="All studies" sub={`${studies.data!.length} on the register`}>
          <table className="dt">
            <thead>
              <tr><th>Study</th><th>Design</th><th>Period</th><th className="num">Target</th><th>Ethics</th><th>Status</th></tr>
            </thead>
            <tbody>
              {studies.data!.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="t-main">{s.title}</div>
                    <div className="t-sub"><span className="mono">{s.code}</span>
                      {s.arms.length > 0 && ` · ${s.arms.length} arms`}
                      {s.visit_schedule.length > 0 && ` · ${s.visit_schedule.length} visits`}</div>
                  </td>
                  <td>{s.design || '—'}</td>
                  <td>{fmtDate(s.start_date)} – {s.end_date ? fmtDate(s.end_date) : 'open'}</td>
                  <td className="num">{s.target_enrollment?.toLocaleString() ?? '—'}</td>
                  <td>
                    {s.ethics_reference
                      ? <><span className="mono-sm">{s.ethics_reference}</span>
                        <div className="t-sub">expires {fmtDate(s.ethics_expires_on)}</div></>
                      : <span className="muted">not recorded</span>}
                  </td>
                  <td><Pip tone={TONE[s.status] || 'idle'}>{s.status}</Pip></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {open && <NewStudy onClose={() => setOpen(false)} onSaved={() => { setOpen(false); studies.reload() }} />}
    </>
  )
}

function NewStudy({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    code: '', title: '', design: 'Mixed-methods cohort', status: 'draft',
    start_date: '', end_date: '', target_enrollment: '', ethics_reference: '', description: '',
  })
  const [visits, setVisits] = useState([{ code: 'baseline', label: 'Baseline', offset_days: 0, window_days: 14 }])
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: string) => (e: any) => setForm({ ...form, [k]: e.target.value })

  async function save() {
    setBusy(true); setError(null)
    try {
      await api.post('/studies', {
        ...form,
        target_enrollment: form.target_enrollment ? Number(form.target_enrollment) : null,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        visit_schedule: visits,
        arms: [],
      })
      onSaved()
    } catch (e) { setError(e) } finally { setBusy(false) }
  }

  return (
    <Modal title="New study" sub="You can add questionnaires and participants once it exists" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || !form.code || !form.title}>
          {busy ? 'Creating…' : 'Create study'}
        </button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Study code" hint="Short identifier used in participant codes, e.g. STUDY-01">
        <input value={form.code} onChange={set('code')} placeholder="STUDY-04" autoFocus />
      </Field>
      <Field label="Title">
        <input value={form.title} onChange={set('title')} placeholder="Cervical Cancer Screening Uptake and Barriers" />
      </Field>
      <Field label="Design">
        <input value={form.design} onChange={set('design')} />
      </Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Start date"><input type="date" value={form.start_date} onChange={set('start_date')} /></Field>
        <Field label="End date"><input type="date" value={form.end_date} onChange={set('end_date')} /></Field>
      </div>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Target enrolment">
          <input type="number" value={form.target_enrollment} onChange={set('target_enrollment')} placeholder="1200" />
        </Field>
        <Field label="Ethics reference">
          <input value={form.ethics_reference} onChange={set('ethics_reference')} placeholder="IEC/2026/014" />
        </Field>
      </div>
      <Field label="Description"><textarea rows={3} value={form.description} onChange={set('description')} /></Field>

      <div style={{ marginTop: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
          Visit schedule
        </span>
        <div className="stack gap-8" style={{ marginTop: 8 }}>
          {visits.map((v, i) => (
            <div key={i} className="row gap-8">
              <input className="inp" style={{ flex: 2, marginTop: 0 }} value={v.label}
                onChange={(e) => setVisits(visits.map((x, j) => j === i ? { ...x, label: e.target.value, code: e.target.value.toLowerCase().replace(/\s+/g, '_') } : x))} />
              <input className="inp" style={{ flex: 1, marginTop: 0 }} type="number" value={v.offset_days}
                onChange={(e) => setVisits(visits.map((x, j) => j === i ? { ...x, offset_days: Number(e.target.value) } : x))} />
              <span className="small muted" style={{ minWidth: 72 }}>days after</span>
              <button className="btn btn-sm btn-ghost" onClick={() => setVisits(visits.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <button className="btn btn-sm" style={{ alignSelf: 'flex-start' }}
            onClick={() => setVisits([...visits, { code: `visit_${visits.length}`, label: `Visit ${visits.length}`, offset_days: 90, window_days: 30 }])}>
            Add visit
          </button>
        </div>
      </div>
    </Modal>
  )
}
