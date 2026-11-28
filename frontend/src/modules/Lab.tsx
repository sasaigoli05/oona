import { useState } from 'react'
import { api, type Participant, type Specimen, type Study } from '@/lib/api'
import { Card, Chip, ErrorNote, Field, Loading, Modal, Pip, fmtDate, useAsync } from '@/components/ui'

const TONE: Record<string, 'good' | 'warn' | 'bad' | 'idle' | 'intel'> = {
  collected: 'warn', in_transit: 'warn', received: 'intel', processed: 'intel',
  stored: 'good', in_analysis: 'intel', held: 'bad', discarded: 'idle', depleted: 'idle',
}

export default function Lab() {
  const specimens = useAsync(() => api.get<Specimen[]>('/lab/specimens?limit=300'), [])
  const runs = useAsync(() => api.get<any[]>('/lab/runs'), [])
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const [tab, setTab] = useState<'specimens' | 'results'>('specimens')
  const [adding, setAdding] = useState(false)
  const [custody, setCustody] = useState<Specimen | null>(null)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Laboratory</h1>
          <div className="page-sub">
            <span>Specimens linked to participants, so a released result lands on the research record</span>
          </div>
        </div>
        <div className="page-head-aside">
          <div className="seg">
            <button className={tab === 'specimens' ? 'on' : ''} onClick={() => setTab('specimens')}>Specimens</button>
            <button className={tab === 'results' ? 'on' : ''} onClick={() => setTab('results')}>Runs &amp; results</button>
          </div>
          {tab === 'specimens' && <button className="btn btn-primary" onClick={() => setAdding(true)}>Log specimen</button>}
        </div>
      </div>

      {tab === 'specimens' ? (
        specimens.loading ? <Loading what="specimens" /> : specimens.error ? <ErrorNote error={specimens.error} /> : (
          <Card title="Specimen register" sub={`${specimens.data!.length} recorded`}>
            <table className="dt">
              <thead><tr><th>Code</th><th>Type</th><th>Collected</th><th>Location</th><th>Status</th><th></th></tr></thead>
              <tbody>
                {specimens.data!.slice(0, 60).map((s) => (
                  <tr key={s.id}>
                    <td className="t-main"><span className="mono">{s.specimen_code}</span></td>
                    <td><div className="t-main">{s.specimen_type}</div>
                      <div className="t-sub">{s.container} {s.volume_ml ? `· ${s.volume_ml} mL` : ''}</div></td>
                    <td>{fmtDate(s.collected_at)}</td>
                    <td><span className="mono-sm">{s.storage_location || '—'}</span></td>
                    <td><Pip tone={TONE[s.status] || 'idle'}>{s.status.replace(/_/g, ' ')}</Pip></td>
                    <td><button className="btn btn-sm btn-ghost" onClick={() => setCustody(s)}>Chain of custody</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )
      ) : (
        <Runs runs={runs} studies={studies.data || []} />
      )}

      {adding && <LogSpecimen studies={studies.data || []} onClose={() => setAdding(false)}
        onSaved={() => { setAdding(false); specimens.reload() }} />}
      {custody && <Custody specimen={custody} onClose={() => setCustody(null)}
        onChanged={() => specimens.reload()} />}
    </>
  )
}

function LogSpecimen({ studies, onClose, onSaved }: { studies: Study[]; onClose: () => void; onSaved: () => void }) {
  const [studyId, setStudyId] = useState(studies[0]?.id || '')
  const people = useAsync(() => studyId ? api.get<Participant[]>(`/participants?study_id=${studyId}&limit=400`) : Promise.resolve([]), [studyId])
  const [f, setF] = useState({
    participant_id: '', specimen_type: 'Cervical swab', container: 'Transport medium 2 mL',
    volume_ml: '2', storage_location: '',
  })
  const [error, setError] = useState<unknown>(null)
  return (
    <Modal title="Log a specimen" sub="A collection custody event is created automatically" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={async () => {
          try {
            await api.post('/lab/specimens', {
              study_id: studyId, participant_id: f.participant_id || null,
              specimen_type: f.specimen_type, container: f.container,
              volume_ml: f.volume_ml ? Number(f.volume_ml) : null,
              storage_location: f.storage_location || null,
            })
            onSaved()
          } catch (e) { setError(e) }
        }}>Log specimen</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Study">
        <select value={studyId} onChange={(e) => setStudyId(e.target.value)}>
          {studies.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </Field>
      <Field label="Participant" hint="Linking here is what lets a result reach the research record">
        <select value={f.participant_id} onChange={(e) => setF({ ...f, participant_id: e.target.value })}>
          <option value="">— not linked —</option>
          {(people.data || []).map((p) => <option key={p.id} value={p.id}>{p.participant_code}</option>)}
        </select>
      </Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Specimen type"><input value={f.specimen_type}
          onChange={(e) => setF({ ...f, specimen_type: e.target.value })} /></Field>
        <Field label="Container"><input value={f.container}
          onChange={(e) => setF({ ...f, container: e.target.value })} /></Field>
      </div>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Volume (mL)"><input type="number" step="0.1" value={f.volume_ml}
          onChange={(e) => setF({ ...f, volume_ml: e.target.value })} /></Field>
        <Field label="Storage location"><input value={f.storage_location}
          onChange={(e) => setF({ ...f, storage_location: e.target.value })} placeholder="FRZ-01 / B4 / 22" /></Field>
      </div>
      <p className="small muted">A specimen code is generated automatically.</p>
    </Modal>
  )
}

function Custody({ specimen, onClose, onChanged }: { specimen: Specimen; onClose: () => void; onChanged: () => void }) {
  const events = useAsync(() => api.get<any[]>(`/lab/specimens/${specimen.id}/custody`), [specimen.id])
  const [type, setType] = useState('received')
  const [location, setLocation] = useState('')
  const [error, setError] = useState<unknown>(null)

  return (
    <Modal title={specimen.specimen_code} sub="Append-only — a correction is a new event, never an edit" onClose={onClose}>
      <ErrorNote error={error} />
      {events.loading ? <Loading what="custody" /> : (
        <div className="coc" style={{ marginBottom: 18 }}>
          {events.data!.map((e) => (
            <div className="coc-e" key={e.id}>
              <div style={{ fontSize: 12.5, color: 'var(--ink)' }}>
                <b style={{ fontWeight: 500 }}>{e.event_type.replace(/_/g, ' ')}</b>
              </div>
              <div className="small muted">
                {new Date(e.occurred_at).toLocaleString()} {e.location ? `· ${e.location}` : ''}
                {e.temperature_c != null ? ` · ${e.temperature_c} °C` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="row gap-8 wrap" style={{ alignItems: 'flex-end' }}>
        <div style={{ flex: 1, minWidth: 160 }}>
          <Field label="Add event">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {['received', 'accessioned', 'processed', 'aliquoted', 'stored', 'added_to_run', 'held', 'shipped']
                .map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
            </select>
          </Field>
        </div>
        <div style={{ flex: 1, minWidth: 160 }}>
          <Field label="Location"><input value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
        </div>
        <button className="btn btn-primary" style={{ marginBottom: 13 }} onClick={async () => {
          try {
            await api.post(`/lab/specimens/${specimen.id}/custody`, { event_type: type, location: location || null })
            events.reload(); onChanged(); setLocation('')
          } catch (e) { setError(e) }
        }}>Record</button>
      </div>
    </Modal>
  )
}

function Runs({ runs, studies }: { runs: ReturnType<typeof useAsync<any[]>>; studies: Study[] }) {
  const [open, setOpen] = useState<any | null>(null)
  const [creating, setCreating] = useState(false)
  return (
    <>
      <Card title="Assay runs" sub={`${runs.data?.length || 0} recorded`}
        action={<button className="btn btn-sm btn-primary" onClick={() => setCreating(true)}>Start a run</button>}>
        {runs.loading ? <Loading what="runs" /> : !runs.data?.length ? (
          <p className="small muted">No runs yet.</p>
        ) : (
          <table className="dt">
            <thead><tr><th>Run</th><th>Assay</th><th>Started</th><th className="num">Specimens</th><th>Lot</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {runs.data.map((r) => (
                <tr key={r.id}>
                  <td className="t-main"><span className="mono">{r.run_code}</span></td>
                  <td>{r.assay_name}</td>
                  <td>{fmtDate(r.started_at)}</td>
                  <td className="num">{r.specimen_count}</td>
                  <td><span className="mono-sm">{r.reagent_lot || '—'}</span></td>
                  <td><Pip tone={r.status === 'released' ? 'good' : 'intel'}>{r.status.replace(/_/g, ' ')}</Pip></td>
                  <td><button className="btn btn-sm" onClick={() => setOpen(r)}>Results</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {open && <Results run={open} onClose={() => { setOpen(null); runs.reload() }} />}
      {creating && (
        <Modal title="Start an assay run" onClose={() => setCreating(false)}
          foot={<button className="btn btn-primary" onClick={async () => {
            await api.post('/lab/runs', {
              assay_name: (document.getElementById('assay') as HTMLInputElement).value || 'Assay',
              study_id: studies[0]?.id, reagent_lot: (document.getElementById('lot') as HTMLInputElement).value || null,
            })
            setCreating(false); runs.reload()
          }}>Start</button>}>
          <Field label="Assay"><input id="assay" defaultValue="HPV DNA (hrHPV)" autoFocus /></Field>
          <Field label="Reagent lot"><input id="lot" placeholder="HPV-4471" /></Field>
        </Modal>
      )}
    </>
  )
}

function Results({ run, onClose }: { run: any; onClose: () => void }) {
  const results = useAsync(() => api.get<any[]>(`/lab/runs/${run.id}/results`), [run.id])
  const specimens = useAsync(() => api.get<Specimen[]>('/lab/specimens?limit=300'), [])
  const [entering, setEntering] = useState(false)
  const [error, setError] = useState<unknown>(null)

  return (
    <Modal title={`${run.run_code} — ${run.assay_name}`} sub="A result must be released by a second person before it reaches the participant record"
      onClose={onClose}
      foot={<button className="btn btn-primary" onClick={() => setEntering(true)}>Enter a result</button>}>
      <ErrorNote error={error} />
      {results.loading ? <Loading what="results" /> : !results.data?.length ? (
        <p className="small muted">No results entered yet.</p>
      ) : (
        <table className="dt">
          <thead><tr><th>Well</th><th>Specimen</th><th>Result</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {results.data.map((r) => (
              <tr key={r.id}>
                <td><span className="mono-sm">{r.well_position || '—'}</span></td>
                <td><span className="mono-sm">
                  {specimens.data?.find((s) => s.id === r.specimen_id)?.specimen_code || '—'}</span></td>
                <td><div className="t-main">{r.value_text || r.value_numeric}</div>
                  <div className="t-sub">{r.interpretation}</div></td>
                <td><Pip tone={r.status === 'released' ? 'good' : r.status === 'invalid' ? 'bad' : 'warn'}>
                  {r.status}</Pip></td>
                <td>
                  {r.status === 'entered' && (
                    <button className="btn btn-sm" onClick={async () => {
                      try { await api.post(`/lab/results/${r.id}/release`); results.reload() }
                      catch (e) { setError(e) }
                    }}>Verify &amp; release</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {entering && (
        <Modal title="Enter a result" onClose={() => setEntering(false)}
          foot={<button className="btn btn-primary" onClick={async () => {
            const sp = (document.getElementById('sp') as HTMLSelectElement).value
            try {
              await api.post('/lab/results', {
                run_id: run.id, specimen_id: sp || null,
                analyte: (document.getElementById('an') as HTMLInputElement).value,
                value_text: (document.getElementById('vt') as HTMLInputElement).value,
                well_position: (document.getElementById('wp') as HTMLInputElement).value || null,
              })
              setEntering(false); results.reload()
            } catch (e) { setError(e) }
          }}>Save result</button>}>
          <Field label="Specimen">
            <select id="sp">
              <option value="">— none —</option>
              {(specimens.data || []).slice(0, 80).map((s) =>
                <option key={s.id} value={s.id}>{s.specimen_code}</option>)}
            </select>
          </Field>
          <Field label="Analyte"><input id="an" defaultValue="hrHPV" /></Field>
          <Field label="Result"><input id="vt" placeholder="Not detected" /></Field>
          <Field label="Well"><input id="wp" placeholder="A1" /></Field>
        </Modal>
      )}
    </Modal>
  )
}
