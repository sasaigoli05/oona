import { useState } from 'react'
import { api, type QualSession, type Study } from '@/lib/api'
import { Card, Chip, ErrorNote, Field, Loading, Modal, Pip, fmtDate, useAsync } from '@/components/ui'

const KIND_LABEL: Record<string, string> = {
  idi: 'In-depth interview', fgd: 'Focus group', kii: 'Key informant', photovoice: 'Photovoice',
}

export default function Interviews() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const list = useAsync(() => api.get<QualSession[]>('/qualitative/sessions'), [])
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState<QualSession | null>(null)
  const sessions = (list.data || []).filter((s) => s.kind !== 'photovoice')

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Interviews &amp; focus groups</h1>
          <div className="page-sub">
            <span>Qualitative work as research data — the original language is never replaced</span>
          </div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={!studies.data?.length}>
            New session
          </button>
        </div>
      </div>

      {list.loading ? <Loading what="sessions" /> : list.error ? <ErrorNote error={list.error} /> : (
        <Card title="Sessions" sub={`${sessions.length} recorded`}>
          {!sessions.length ? <p className="small muted">No interviews or focus groups yet.</p> : (
            <table className="dt">
              <thead><tr><th>Session</th><th>Type</th><th>Date</th><th className="num">Participants</th><th>Language</th><th>Stage</th><th></th></tr></thead>
              <tbody>
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td><div className="t-main">{s.title}</div><div className="t-sub"><span className="mono">{s.code}</span></div></td>
                    <td>{KIND_LABEL[s.kind] || s.kind}</td>
                    <td>{fmtDate(s.conducted_on)}</td>
                    <td className="num">{s.participant_count}</td>
                    <td>{s.locale || '—'}</td>
                    <td><Pip tone={s.status === 'complete' ? 'good' : 'warn'}>{s.status}</Pip></td>
                    <td><button className="btn btn-sm" onClick={() => setDetail(s)}>Open</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {open && <NewSession studies={studies.data || []} onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); list.reload() }} />}
      {detail && <SessionDetail session={detail} onClose={() => setDetail(null)} />}
    </>
  )
}

function NewSession({ studies, onClose, onSaved }: { studies: Study[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    kind: 'idi', title: '', study_id: studies[0]?.id || '',
    conducted_on: new Date().toISOString().slice(0, 10), participant_count: '1', summary: '',
  })
  const [error, setError] = useState<unknown>(null)
  return (
    <Modal title="New qualitative session" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.title} onClick={async () => {
          try {
            await api.post('/qualitative/sessions', { ...f, participant_count: Number(f.participant_count) })
            onSaved()
          } catch (e) { setError(e) }
        }}>Create</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Type">
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          <option value="idi">In-depth interview (IDI)</option>
          <option value="fgd">Focus group discussion (FGD)</option>
          <option value="kii">Key informant interview</option>
        </select>
      </Field>
      <Field label="Title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })}
        placeholder="Example interview — never-screened participant" autoFocus /></Field>
      <Field label="Study">
        <select value={f.study_id} onChange={(e) => setF({ ...f, study_id: e.target.value })}>
          {studies.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Date conducted"><input type="date" value={f.conducted_on}
          onChange={(e) => setF({ ...f, conducted_on: e.target.value })} /></Field>
        <Field label="Participants"><input type="number" value={f.participant_count}
          onChange={(e) => setF({ ...f, participant_count: e.target.value })} /></Field>
      </div>
      <Field label="Summary"><textarea rows={3} value={f.summary}
        onChange={(e) => setF({ ...f, summary: e.target.value })} /></Field>
      <p className="small muted">
        <span className="wip">Not yet built</span> Audio upload, machine transcription and translation
        are specified in the data model but not implemented.
      </p>
    </Modal>
  )
}

function SessionDetail({ session, onClose }: { session: QualSession; onClose: () => void }) {
  const turns = useAsync(() => api.get<any[]>(`/qualitative/sessions/${session.id}/transcript`), [session.id])
  const [showOriginal, setShowOriginal] = useState(true)
  return (
    <Modal title={session.title} sub={`${session.code} · ${KIND_LABEL[session.kind]} · ${fmtDate(session.conducted_on)}`}
      onClose={onClose}>
      {session.summary && (
        <div className="ev ev-qual" style={{ marginBottom: 14 }}>
          <div className="ev-label">Summary</div>{session.summary}
        </div>
      )}
      <div className="row gap-8" style={{ marginBottom: 12 }}>
        <div className="seg">
          <button className={showOriginal ? 'on' : ''} onClick={() => setShowOriginal(true)}>Both languages</button>
          <button className={!showOriginal ? 'on' : ''} onClick={() => setShowOriginal(false)}>Translation only</button>
        </div>
      </div>
      {turns.loading ? <Loading what="transcript" /> : !turns.data?.length ? (
        <p className="small muted">No transcript yet. Transcription is not implemented in this build.</p>
      ) : (
        <div>
          {turns.data.map((t) => (
            <div className="turn" key={t.id}>
              <div className="turn-meta">
                <div className="turn-time">{t.start_ms ? new Date(t.start_ms).toISOString().slice(14, 19) : ''}</div>
                <div className={`turn-spk ${t.speaker_label === 'Facilitator' ? 'spk-i' : 'spk-p'}`}>{t.speaker_label}</div>
              </div>
              <div className="turn-body">
                {showOriginal && <div className="turn-orig">{t.text_original}</div>}
                <div className={showOriginal ? 'turn-tr' : 'turn-orig'}>{t.text_translated}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
