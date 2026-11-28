import { useState } from 'react'
import { api, type Photo, type QualSession, type Study } from '@/lib/api'
import { Card, Chip, ErrorNote, Field, Loading, Modal, Pip, fmtDate, useAsync } from '@/components/ui'

/**
 * Photovoice.
 *
 * Participants photograph what affects them and caption it in their own words.
 * It carries a consent problem ordinary survey data does not — images can show
 * identifiable people and places — so review and consent sit on each image, and
 * the API refuses to approve a photo of people without display consent.
 */
export default function Photovoice() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const projects = useAsync(() => api.get<QualSession[]>('/qualitative/sessions?kind=photovoice'), [])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<QualSession | null>(null)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Photovoice</h1>
          <div className="page-sub">
            <span>Participants photograph what affects them, and say what it means in their own words</span>
          </div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setOpen(true)} disabled={!studies.data?.length}>
            New project
          </button>
        </div>
      </div>

      {projects.loading ? <Loading what="photovoice projects" /> : (
        <div className="g2">
          <div className="col">
            <Card title="Projects" sub={`${projects.data?.length || 0} running`}>
              {!projects.data?.length ? <p className="small muted">No photovoice projects yet.</p> : (
                <table className="dt">
                  <thead><tr><th>Project</th><th>Date</th><th className="num">Participants</th><th>Stage</th><th></th></tr></thead>
                  <tbody>
                    {projects.data.map((p) => (
                      <tr key={p.id}>
                        <td><div className="t-main">{p.title}</div><div className="t-sub"><span className="mono">{p.code}</span></div></td>
                        <td>{fmtDate(p.conducted_on)}</td>
                        <td className="num">{p.participant_count}</td>
                        <td><Pip tone={p.status === 'complete' ? 'good' : 'warn'}>{p.status}</Pip></td>
                        <td><button className="btn btn-sm" onClick={() => setActive(p)}>Open images</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>
            {active && <Images session={active} />}
          </div>

          <div className="col">
            <Card title="How the method works" sub="Why it has its own screen rather than being filed as attachments">
              <div className="stack gap-11" style={{ fontSize: 12.5 }}>
                {[
                  ['1', 'Participants take photographs', 'Over one to two weeks, in response to a prompt such as "what makes it hard to get screened".'],
                  ['2', 'They caption them in their own language', 'The caption is data. It is not replaced by its translation.'],
                  ['3', 'The group discusses the images', 'Usually using SHOWeD prompts — what do you See, what is Happening, how does it relate to Our lives.'],
                  ['4', 'Images and narratives are coded', 'A code can attach to a photograph as readily as to a line of transcript.'],
                  ['5', 'Findings go back to the community', 'An exhibition or a meeting — which is why display consent is tracked separately from study consent.'],
                ].map(([n, t, d]) => (
                  <div className="row gap-10" key={n} style={{ alignItems: 'flex-start' }}>
                    <span className="chip chip-outline" style={{ minWidth: 26, justifyContent: 'center' }}>{n}</span>
                    <div><b style={{ fontWeight: 500 }}>{t}</b>
                      <div className="small muted" style={{ lineHeight: 1.45 }}>{d}</div></div>
                  </div>
                ))}
              </div>
            </Card>
            <Card title="Consent on an image" sub="Enforced by the API, not by remembering">
              <p className="small" style={{ color: 'var(--ink-2)' }}>
                A photograph that shows identifiable people is forced into review and cannot be
                approved for display unless display consent has been recorded. Attempting it
                returns an error rather than a warning.
              </p>
            </Card>
          </div>
        </div>
      )}

      {open && <NewProject studies={studies.data || []} onClose={() => setOpen(false)}
        onSaved={() => { setOpen(false); projects.reload() }} />}
    </>
  )
}

function Images({ session }: { session: QualSession }) {
  const photos = useAsync(() => api.get<Photo[]>(`/qualitative/sessions/${session.id}/photos`), [session.id])
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function review(p: Photo, approve: boolean) {
    setError(null)
    try { await api.post(`/qualitative/photos/${p.id}/review`, { approve }); photos.reload() }
    catch (e) { setError(e) }
  }

  return (
    <Card title={`Images — ${session.code}`} sub={`${photos.data?.length || 0} submitted`}
      action={<button className="btn btn-sm" onClick={() => setAdding(true)}>Add image record</button>}>
      <ErrorNote error={error} />
      {photos.loading ? <Loading what="images" /> : !photos.data?.length ? (
        <p className="small muted">No images recorded for this project yet.</p>
      ) : (
        <div className="stack gap-12">
          {photos.data.map((p) => (
            <div key={p.id} className="card" style={{ boxShadow: 'none' }}>
              <div className="card-pad" style={{ padding: '14px 16px' }}>
                <div className="row gap-8" style={{ marginBottom: 6 }}>
                  <span className="q-n">#{p.sequence}</span>
                  <Pip tone={p.status === 'approved' ? 'good' : p.status === 'withheld' ? 'bad' : 'warn'}>
                    {p.status.replace(/_/g, ' ')}
                  </Pip>
                  {p.contains_people && <Chip tone="chip-warn">shows people</Chip>}
                  {p.consent_for_display && <Chip tone="chip-good">display consent</Chip>}
                  {p.consent_for_publication && <Chip tone="chip-good">publication consent</Chip>}
                </div>
                <div style={{ fontFamily: 'var(--display)', fontSize: 17, color: 'var(--deep)' }}>{p.title}</div>
                {p.caption_original && <div className="q-tr" style={{ marginTop: 3 }}>{p.caption_original}</div>}
                {p.narrative && (
                  <blockquote style={{
                    borderLeft: '2px solid var(--clay)', padding: '2px 0 2px 13px', margin: '10px 0 0',
                    fontFamily: 'var(--display)', fontSize: 14.5, lineHeight: 1.5, color: 'var(--ink)',
                  }}>{p.narrative}</blockquote>
                )}
                {Object.keys(p.prompts || {}).length > 0 && (
                  <div className="stack gap-6" style={{ marginTop: 11 }}>
                    {Object.entries(p.prompts).map(([q, a]) => (
                      <div key={q} style={{ fontSize: 12 }}>
                        <b style={{ fontWeight: 500, color: 'var(--ink-2)' }}>{q}</b>
                        <div className="small muted">{a}</div>
                      </div>
                    ))}
                  </div>
                )}
                {p.status === 'review' && (
                  <div className="row gap-6" style={{ marginTop: 12 }}>
                    <button className="btn btn-sm btn-primary" onClick={() => review(p, true)}>Approve for display</button>
                    <button className="btn btn-sm" onClick={() => review(p, false)}>Withhold</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {adding && <AddPhoto sessionId={session.id} onClose={() => setAdding(false)}
        onSaved={() => { setAdding(false); photos.reload() }} />}
    </Card>
  )
}

function AddPhoto({ sessionId, onClose, onSaved }: { sessionId: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    title: '', caption_original: '', narrative: '',
    contains_people: false, consent_for_display: false, consent_for_publication: false,
  })
  const [error, setError] = useState<unknown>(null)
  return (
    <Modal title="Add an image record" sub="Image upload is not implemented — this records the caption, narrative and consent"
      onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.title} onClick={async () => {
          try { await api.post('/qualitative/photos', { session_id: sessionId, ...f }); onSaved() }
          catch (e) { setError(e) }
        }}>Add</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Title given by the participant"><input value={f.title} autoFocus
        onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="The bus stop" /></Field>
      <Field label="Caption in the original language"><input value={f.caption_original}
        onChange={(e) => setF({ ...f, caption_original: e.target.value })} /></Field>
      <Field label="Narrative" hint="What the participant said about the image in the group discussion">
        <textarea rows={3} value={f.narrative} onChange={(e) => setF({ ...f, narrative: e.target.value })} />
      </Field>
      <div className="stack gap-6">
        {([
          ['contains_people', 'The image shows identifiable people'],
          ['consent_for_display', 'Consent given to display within the community'],
          ['consent_for_publication', 'Consent given to publish'],
        ] as const).map(([k, label]) => (
          <label key={k} className={`choice${(f as any)[k] ? ' on' : ''}`}>
            <input type="checkbox" checked={(f as any)[k]}
              onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
            {label}
          </label>
        ))}
      </div>
      <p className="small muted" style={{ marginTop: 10 }}>
        An image showing people goes into review automatically and cannot be approved without display consent.
      </p>
    </Modal>
  )
}

function NewProject({ studies, onClose, onSaved }: { studies: Study[]; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    title: '', study_id: studies[0]?.id || '', participant_count: '8',
    conducted_on: new Date().toISOString().slice(0, 10), summary: '',
  })
  const [error, setError] = useState<unknown>(null)
  return (
    <Modal title="New photovoice project" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.title} onClick={async () => {
          try {
            await api.post('/qualitative/sessions', {
              ...f, kind: 'photovoice', participant_count: Number(f.participant_count),
            })
            onSaved()
          } catch (e) { setError(e) }
        }}>Create</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Prompt or title"><input value={f.title} autoFocus
        onChange={(e) => setF({ ...f, title: e.target.value })}
        placeholder="What makes it hard to get screened" /></Field>
      <Field label="Study">
        <select value={f.study_id} onChange={(e) => setF({ ...f, study_id: e.target.value })}>
          {studies.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Start date"><input type="date" value={f.conducted_on}
          onChange={(e) => setF({ ...f, conducted_on: e.target.value })} /></Field>
        <Field label="Participants"><input type="number" value={f.participant_count}
          onChange={(e) => setF({ ...f, participant_count: e.target.value })} /></Field>
      </div>
    </Modal>
  )
}
