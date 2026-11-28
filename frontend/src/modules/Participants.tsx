import { useState } from 'react'
import { api, type Participant, type Study } from '@/lib/api'
import { Card, ErrorNote, Field, Loading, Modal, Pip, fmtDate, useAsync } from '@/components/ui'

const TONE: Record<string, 'good' | 'warn' | 'idle' | 'bad'> = {
  active: 'good', enrolled: 'good', completed: 'idle', withdrawn: 'bad',
  lost_to_followup: 'warn', screened: 'idle',
}

export default function Participants() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const [studyId, setStudyId] = useState<string>('')
  const [search, setSearch] = useState('')
  const list = useAsync(
    () => api.get<Participant[]>(`/participants?${studyId ? `study_id=${studyId}&` : ''}${search ? `search=${encodeURIComponent(search)}` : ''}`),
    [studyId, search],
  )
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<Participant | null>(null)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Participants</h1>
          <div className="page-sub"><span>Identified by research code only — no names are stored here</span></div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={!studies.data?.length}>
            Enrol participant
          </button>
        </div>
      </div>

      <div className="row gap-8 wrap" style={{ marginBottom: 14 }}>
        <select className="inp" style={{ width: 280, marginTop: 0 }} value={studyId} onChange={(e) => setStudyId(e.target.value)}>
          <option value="">All studies</option>
          {(studies.data || []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <input className="inp" style={{ width: 240, marginTop: 0 }} placeholder="Search by code…"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {list.loading ? <Loading what="participants" /> : list.error ? <ErrorNote error={list.error} /> : (
        <Card title="Register" sub={`${list.data!.length} shown`}>
          {!list.data!.length ? <p className="small muted">No participants yet. Enrol the first one to get started.</p> : (
            <table className="dt">
              <thead><tr><th>Code</th><th>Enrolled</th><th>Arm</th><th>Household</th><th>Characteristics</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {list.data!.map((p) => (
                  <tr key={p.id}>
                    <td className="t-main"><span className="mono">{p.participant_code}</span></td>
                    <td>{fmtDate(p.enrolled_on)}</td>
                    <td>{p.arm || '—'}</td>
                    <td><span className="mono-sm">{p.household_code || '—'}</span></td>
                    <td>
                      {Object.entries(p.demographics || {}).slice(0, 3)
                        .map(([k, v]) => <span key={k} className="chip chip-outline" style={{ marginRight: 4 }}>{k}: {String(v)}</span>)}
                    </td>
                    <td><Pip tone={TONE[p.status] || 'idle'}>{p.status.replace(/_/g, ' ')}</Pip></td>
                    <td><button className="btn btn-sm btn-ghost" onClick={() => setDetail(p)}>Timeline</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {open && <Enrol studies={studies.data || []} onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); list.reload() }} />}
      {detail && <Timeline participant={detail} onClose={() => setDetail(null)} />}
    </>
  )
}

function Enrol({ studies, onClose, onSaved }: { studies: Study[]; onClose: () => void; onSaved: () => void }) {
  const [studyId, setStudyId] = useState(studies[0]?.id || '')
  const [demo, setDemo] = useState({ age_band: '30-34', education: 'primary', residence: 'rural', parity: '0' })
  const [household, setHousehold] = useState('')
  const [consents, setConsents] = useState<Record<string, boolean>>({
    participation: true, followup: true, specimen_storage: false, phone_contact: false,
  })
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true); setError(null)
    try {
      await api.post('/participants', {
        study_id: studyId, household_code: household || null,
        demographics: { ...demo, parity: Number(demo.parity) },
        consents,
      })
      onSaved()
    } catch (e) { setError(e) } finally { setBusy(false) }
  }

  return (
    <Modal title="Enrol a participant"
      sub="A research code is generated automatically — no identifying details are entered here"
      onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={busy || !studyId || !consents.participation}>
          {busy ? 'Enrolling…' : 'Enrol'}
        </button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Study">
        <select value={studyId} onChange={(e) => setStudyId(e.target.value)}>
          {studies.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Age band">
          <select value={demo.age_band} onChange={(e) => setDemo({ ...demo, age_band: e.target.value })}>
            {['under 30', '30-34', '35-39', '40-44', '45-49', '50+'].map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Education">
          <select value={demo.education} onChange={(e) => setDemo({ ...demo, education: e.target.value })}>
            {['none', 'primary', 'secondary', 'higher'].map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
      </div>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Residence">
          <select value={demo.residence} onChange={(e) => setDemo({ ...demo, residence: e.target.value })}>
            {['urban', 'rural'].map((v) => <option key={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Household code" hint="Optional — links participants in one household">
          <input value={household} onChange={(e) => setHousehold(e.target.value)} placeholder="HH-1042" />
        </Field>
      </div>

      <div style={{ marginTop: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
          Consent — recorded per purpose
        </span>
        <div className="stack gap-6" style={{ marginTop: 8 }}>
          {Object.entries({
            participation: 'Take part in the study',
            followup: 'Be contacted for follow-up visits',
            specimen_storage: 'Store specimens for future analysis',
            phone_contact: 'Be contacted by phone or message',
          }).map(([k, label]) => (
            <label key={k} className={`choice${consents[k] ? ' on' : ''}`}>
              <input type="checkbox" checked={consents[k]} onChange={(e) => setConsents({ ...consents, [k]: e.target.checked })} />
              {label}
            </label>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 8 }}>
          Consent is checked at the point an action happens, so declining phone contact stops
          messages even if a later workflow asks for them.
        </p>
      </div>
    </Modal>
  )
}

function Timeline({ participant, onClose }: { participant: Participant; onClose: () => void }) {
  const t = useAsync(() => api.get<any>(`/participants/${participant.id}/timeline`), [participant.id])
  const c = useAsync(() => api.get<any[]>(`/participants/${participant.id}/consents`), [participant.id])
  return (
    <Modal title={participant.participant_code} sub="Everything recorded about this person, across every module" onClose={onClose}>
      {t.loading ? <Loading what="timeline" /> : (
        <>
          <div className="coc" style={{ marginBottom: 18 }}>
            {(t.data?.events || []).map((e: any, i: number) => (
              <div className="coc-e" key={i}>
                <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                  <b style={{ fontWeight: 500 }}>{e.title}</b>
                </div>
                <div className="small muted">{fmtDate(e.at)} · {e.detail}</div>
              </div>
            ))}
            {!t.data?.events?.length && <p className="small muted">No events recorded yet.</p>}
          </div>
          <div className="ch-t" style={{ marginBottom: 8 }}>Consent</div>
          <div className="stack gap-6">
            {(c.data || []).map((x) => (
              <div key={x.id} className="row gap-8" style={{ fontSize: 12.5 }}>
                <span className={`chip ${x.granted ? 'chip-good' : 'chip'}`}>{x.granted ? 'Yes' : 'No'}</span>
                <span>{x.purpose.replace(/_/g, ' ')}{x.channel ? ` · ${x.channel}` : ''}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Modal>
  )
}
