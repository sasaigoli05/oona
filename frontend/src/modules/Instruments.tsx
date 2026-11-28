import { useState } from 'react'
import { api, type Instrument, type Question, type Study } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Card, Chip, ErrorNote, Field, Loading, Modal, Pip, useAsync } from '@/components/ui'

const TYPES = [
  ['select_one', 'Single choice'], ['select_many', 'Multiple choice'], ['integer', 'Whole number'],
  ['decimal', 'Decimal'], ['text', 'Short text'], ['date', 'Date'], ['scale', 'Likert scale'],
  ['calculate', 'Calculated'], ['image', 'Photo'], ['geopoint', 'GPS point'],
]

export default function Instruments() {
  const { org } = useSession()
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const list = useAsync(() => api.get<Instrument[]>('/instruments'), [])
  const [openNew, setOpenNew] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Questionnaires</h1>
          <div className="page-sub">
            <span>One definition drives the form, the validation and the data dictionary</span>
          </div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setOpenNew(true)} disabled={!studies.data?.length}>
            New questionnaire
          </button>
        </div>
      </div>

      {list.loading ? <Loading what="questionnaires" /> : list.error ? <ErrorNote error={list.error} /> : (
        <Card title="All questionnaires" sub={`${list.data!.length} defined`}>
          <table className="dt">
            <thead><tr><th>Questionnaire</th><th>Study</th><th>Languages</th><th>Version</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {list.data!.map((i) => (
                <tr key={i.id}>
                  <td><div className="t-main">{i.title}</div><div className="t-sub"><span className="mono">{i.code}</span></div></td>
                  <td>{studies.data?.find((s) => s.id === i.study_id)?.short_title || '—'}</td>
                  <td>{i.locales.join(', ')}</td>
                  <td className="num">v{i.version}</td>
                  <td><Pip tone={i.status === 'published' ? 'good' : 'idle'}>{i.status}</Pip></td>
                  <td><button className="btn btn-sm" onClick={() => setEditing(i.id)}>Open builder</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {openNew && <NewInstrument studies={studies.data || []} locales={org?.locales || ['en']}
        onClose={() => setOpenNew(false)}
        onSaved={(id) => { setOpenNew(false); list.reload(); setEditing(id) }} />}
      {editing && <Builder id={editing} onClose={() => { setEditing(null); list.reload() }} />}
    </>
  )
}

function NewInstrument({ studies, locales, onClose, onSaved }: {
  studies: Study[]; locales: string[]; onClose: () => void; onSaved: (id: string) => void
}) {
  const [form, setForm] = useState({ code: '', title: '', study_id: studies[0]?.id || '', description: '' })
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Modal title="New questionnaire" sub="Add questions next — nothing is published until it is translated" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy || !form.code || !form.title}
          onClick={async () => {
            setBusy(true); setError(null)
            try {
              const created = await api.post<Instrument>('/instruments', {
                ...form, primary_locale: locales[0], locales, questions: [],
              })
              onSaved(created.id)
            } catch (e) { setError(e) } finally { setBusy(false) }
          }}>{busy ? 'Creating…' : 'Create'}</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Code" hint="Short identifier, e.g. CXCA-HH">
        <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} autoFocus />
      </Field>
      <Field label="Title">
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field label="Study">
        <select value={form.study_id} onChange={(e) => setForm({ ...form, study_id: e.target.value })}>
          {studies.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </Field>
      <Field label="Description"><textarea rows={2} value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      <p className="small muted">Languages: {locales.join(', ')} — set on the organisation.</p>
    </Modal>
  )
}

function Builder({ id, onClose }: { id: string; onClose: () => void }) {
  const inst = useAsync(() => api.get<Instrument>(`/instruments/${id}`), [id])
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [showDict, setShowDict] = useState(false)

  async function publish() {
    setError(null)
    try { await api.post(`/instruments/${id}/publish`); inst.reload() } catch (e) { setError(e) }
  }

  if (inst.loading) return <Modal title="Loading…" onClose={onClose}><Loading /></Modal>
  const i = inst.data!

  return (
    <Modal title={i.title} sub={`${i.code} · v${i.version} · ${i.questions?.length || 0} questions`} onClose={onClose}
      foot={<>
        <button className="btn btn-ghost" onClick={() => setShowDict(!showDict)}>
          {showDict ? 'Hide' : 'Data dictionary'}
        </button>
        <button className="btn" onClick={() => setAdding(true)}>Add question</button>
        {i.status !== 'published' && <button className="btn btn-primary" onClick={publish}>Publish</button>}
      </>}>
      <ErrorNote error={error} />
      {showDict ? <Dictionary id={id} /> : (
        <>
          {!i.questions?.length ? (
            <p className="small muted">No questions yet. Add the first one to start building the form.</p>
          ) : (
            <div className="stack gap-8">
              {i.questions!.map((q) => (
                <div key={q.id} className="q-card" style={{ cursor: 'default' }}>
                  <div className="row gap-8">
                    <span className="q-n">{q.code} · {TYPES.find((t) => t[0] === q.type)?.[1] || q.type}</span>
                    <button className="btn btn-sm btn-ghost mla" onClick={async () => {
                      await api.del(`/instruments/${id}/questions/${q.id}`); inst.reload()
                    }}>Remove</button>
                  </div>
                  <div className="q-t">{q.label[i.primary_locale] || Object.values(q.label)[0]}</div>
                  {i.locales.filter((l) => l !== i.primary_locale).map((l) => (
                    <div className="q-tr" key={l}>
                      {q.label[l] || <span style={{ color: 'var(--serious)' }}>not translated ({l})</span>}
                    </div>
                  ))}
                  {q.options?.length > 0 && (
                    <div className="q-meta" style={{ gap: 4 }}>
                      {q.options.map((o) => (
                        <Chip key={o.value} tone="chip-outline">{o.label[i.primary_locale] || o.value}</Chip>
                      ))}
                    </div>
                  )}
                  <div className="q-meta">
                    {q.required && <Chip tone="chip-outline">Required</Chip>}
                    {q.condition && <Chip tone="chip-primary">Shown when {q.condition}</Chip>}
                    {q.validation?.min !== undefined && <Chip tone="chip-outline">
                      {q.validation.min}–{q.validation.max} {q.validation.unit || ''}</Chip>}
                    {q.calculation && <Chip tone="chip-intel">Calculated</Chip>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {adding && <AddQuestion instrumentId={id} locales={i.locales} primary={i.primary_locale}
        onClose={() => setAdding(false)} onSaved={() => { setAdding(false); inst.reload() }} />}
    </Modal>
  )
}

function AddQuestion({ instrumentId, locales, primary, onClose, onSaved }: {
  instrumentId: string; locales: string[]; primary: string; onClose: () => void; onSaved: () => void
}) {
  const [code, setCode] = useState('')
  const [type, setType] = useState('select_one')
  const [labels, setLabels] = useState<Record<string, string>>({})
  const [options, setOptions] = useState([{ value: '1', label: '' }, { value: '0', label: '' }])
  const [required, setRequired] = useState(true)
  const [condition, setCondition] = useState('')
  const [range, setRange] = useState({ min: '', max: '', unit: '' })
  const [error, setError] = useState<unknown>(null)
  const needsOptions = ['select_one', 'select_many', 'scale'].includes(type)
  const needsRange = ['integer', 'decimal'].includes(type)

  async function save() {
    setError(null)
    try {
      await api.post(`/instruments/${instrumentId}/questions`, {
        code, type, label: labels, required, condition: condition || null,
        options: needsOptions ? options.filter((o) => o.label).map((o) => ({
          value: o.value, label: { [primary]: o.label },
        })) : [],
        validation: needsRange && range.min !== '' ? {
          min: Number(range.min), max: Number(range.max || 0), ...(range.unit ? { unit: range.unit } : {}),
        } : {},
      })
      onSaved()
    } catch (e) { setError(e) }
  }

  return (
    <Modal title="Add a question" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={save} disabled={!code || !labels[primary]}>Add</button>
      </>}>
      <ErrorNote error={error} />
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Variable name" hint="Used in exports and analysis">
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\s+/g, '_').toLowerCase())}
            placeholder="ever_screened" autoFocus />
        </Field>
        <Field label="Type">
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      {locales.map((l) => (
        <Field key={l} label={`Question text (${l})`}>
          <input value={labels[l] || ''} onChange={(e) => setLabels({ ...labels, [l]: e.target.value })} />
        </Field>
      ))}
      {needsOptions && (
        <div style={{ marginBottom: 12 }}>
          <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase', color: 'var(--ink-3)' }}>
            Answer options
          </span>
          <div className="stack gap-6" style={{ marginTop: 8 }}>
            {options.map((o, idx) => (
              <div className="row gap-8" key={idx}>
                <input className="inp" style={{ width: 70, marginTop: 0 }} value={o.value}
                  onChange={(e) => setOptions(options.map((x, j) => j === idx ? { ...x, value: e.target.value } : x))} />
                <input className="inp" style={{ flex: 1, marginTop: 0 }} placeholder="Label" value={o.label}
                  onChange={(e) => setOptions(options.map((x, j) => j === idx ? { ...x, label: e.target.value } : x))} />
                <button className="btn btn-sm btn-ghost" onClick={() => setOptions(options.filter((_, j) => j !== idx))}>×</button>
              </div>
            ))}
            <button className="btn btn-sm" style={{ alignSelf: 'flex-start' }}
              onClick={() => setOptions([...options, { value: String(options.length + 1), label: '' }])}>Add option</button>
          </div>
        </div>
      )}
      {needsRange && (
        <div className="g3" style={{ gap: 12 }}>
          <Field label="Minimum"><input type="number" value={range.min} onChange={(e) => setRange({ ...range, min: e.target.value })} /></Field>
          <Field label="Maximum"><input type="number" value={range.max} onChange={(e) => setRange({ ...range, max: e.target.value })} /></Field>
          <Field label="Unit"><input value={range.unit} onChange={(e) => setRange({ ...range, unit: e.target.value })} placeholder="km" /></Field>
        </div>
      )}
      <Field label="Show only when" hint="Optional, e.g. heard_screening == '1'">
        <input value={condition} onChange={(e) => setCondition(e.target.value)} />
      </Field>
      <label className="choice" style={{ marginTop: 0 }}>
        <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        Required — cannot be left blank
      </label>
    </Modal>
  )
}

function Dictionary({ id }: { id: string }) {
  const d = useAsync(() => api.get<any>(`/instruments/${id}/dictionary`), [id])
  if (d.loading) return <Loading what="dictionary" />
  return (
    <>
      <p className="small muted">Generated from the questionnaire definition — never maintained by hand.</p>
      <table className="dt" style={{ marginTop: 10 }}>
        <thead><tr><th>Variable</th><th>Label</th><th>Type</th><th>Values</th></tr></thead>
        <tbody>
          {d.data.variables.map((v: any) => (
            <tr key={v.name}>
              <td><span className="mono-sm">{v.name}</span></td>
              <td>{v.label}</td>
              <td>{v.type}</td>
              <td className="small muted">
                {v.values?.length ? v.values.map((x: any) => `${x.code}=${x.label}`).join(', ')
                  : v.validation?.min !== undefined ? `${v.validation.min}–${v.validation.max}` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
