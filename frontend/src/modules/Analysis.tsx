import { useState } from 'react'
import { api, type Instrument, type Question, type Study } from '@/lib/api'
import { Card, Chip, ErrorNote, Field, Loading, useAsync } from '@/components/ui'

/**
 * Analysis and safe-to-share summaries.
 *
 * Community-based research reports back to the community, so a summary has to
 * be genuinely safe to hand over. Small-cell suppression is applied server-side
 * and shown here honestly rather than quietly rounding numbers.
 */
export default function Analysis() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const [studyId, setStudyId] = useState('')
  const [field, setField] = useState('education')
  const [minCell, setMinCell] = useState(5)

  const breakdown = useAsync(
    () => api.get<any>(`/analysis/breakdown?field=${field}&min_cell=${minCell}${studyId ? `&study_id=${studyId}` : ''}`),
    [field, minCell, studyId],
  )
  const instruments = useAsync(
    () => studyId ? api.get<Instrument[]>(`/instruments?study_id=${studyId}`) : api.get<Instrument[]>('/instruments'),
    [studyId],
  )
  const [instrumentId, setInstrumentId] = useState('')
  const [qcode, setQcode] = useState('')
  const inst = useAsync<Instrument | null>(
    () => (instrumentId ? api.get<Instrument>(`/instruments/${instrumentId}`) : Promise.resolve(null)),
    [instrumentId],
  )
  const dist = useAsync<any | null>(
    () => (instrumentId && qcode
      ? api.get<any>(`/analysis/responses?instrument_id=${instrumentId}&question_code=${qcode}&min_cell=${minCell}`)
      : Promise.resolve(null)),
    [instrumentId, qcode, minCell],
  )

  const [exporting, setExporting] = useState(false)

  async function downloadAnonymised() {
    if (!studyId) return
    setExporting(true)
    try {
      const res = await api.get<any>(`/analysis/export/anonymised?study_id=${studyId}`)
      const rows = res.data as Record<string, any>[]
      const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))))
      const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => JSON.stringify(r[c] ?? '')).join(','))].join('\n')
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
      const a = document.createElement('a')
      a.href = url; a.download = `anonymised-${studyId.slice(0, 8)}.csv`; a.click()
      URL.revokeObjectURL(url)
    } finally { setExporting(false) }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Analysis &amp; summaries</h1>
          <div className="page-sub">
            <span>Figures you can share with a community or a funder without disclosing anyone</span>
          </div>
        </div>
      </div>

      <div className="row gap-8 wrap" style={{ marginBottom: 16 }}>
        <select className="inp" style={{ width: 300, marginTop: 0 }} value={studyId}
          onChange={(e) => { setStudyId(e.target.value); setInstrumentId(''); setQcode('') }}>
          <option value="">All studies</option>
          {(studies.data || []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <label className="row gap-6" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
          Suppress groups under
          <input className="inp" type="number" min={1} max={50} value={minCell} style={{ width: 70, marginTop: 0 }}
            onChange={(e) => setMinCell(Number(e.target.value))} />
        </label>
      </div>

      <div className="g2">
        <div className="col">
          <Card title="Participants by characteristic" sub="Small groups are withheld, never rounded"
            action={
              <select className="inp" style={{ width: 160, marginTop: 0 }} value={field}
                onChange={(e) => setField(e.target.value)}>
                {['education', 'age_band', 'residence', 'parity'].map((f) =>
                  <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>)}
              </select>
            }
            foot={<span>
              {breakdown.data?.suppressed_cells
                ? `${breakdown.data.suppressed_cells} group(s) withheld to protect individuals.`
                : 'No group was small enough to need suppression.'}
            </span>}>
            {breakdown.loading ? <Loading what="summary" /> : breakdown.error ? <ErrorNote error={breakdown.error} /> : (
              <Distribution data={breakdown.data.values} total={breakdown.data.total} />
            )}
          </Card>

          <Card title="Anonymised export" sub="Row-level data with identifiers and long free text removed">
            <ul style={{ margin: '0 0 14px', paddingLeft: 20, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.7 }}>
              <li>Participant codes replaced with a per-export sequence number</li>
              <li>Free text longer than 60 characters removed — it can re-identify</li>
              <li>Dates reduced to year and month</li>
            </ul>
            <button className="btn btn-primary" disabled={!studyId || exporting} onClick={downloadAnonymised}>
              {exporting ? 'Preparing…' : 'Download CSV'}
            </button>
            {!studyId && <p className="small muted" style={{ marginTop: 8 }}>Choose a study first.</p>}
          </Card>
        </div>

        <div className="col">
          <Card title="Answer distribution" sub="Pick a questionnaire and a question">
            <Field label="Questionnaire">
              <select value={instrumentId} onChange={(e) => { setInstrumentId(e.target.value); setQcode('') }}>
                <option value="">Choose…</option>
                {(instruments.data || []).map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
              </select>
            </Field>
            {inst.data && (
              <Field label="Question">
                <select value={qcode} onChange={(e) => setQcode(e.target.value)}>
                  <option value="">Choose…</option>
                  {(inst.data.questions ?? []).map((q: Question) => (
                    <option key={q.id} value={q.code}>
                      {q.code} — {q.label[inst.data!.primary_locale] || Object.values(q.label)[0]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {dist.data && (
              <>
                <Distribution data={dist.data.values} total={dist.data.responses}
                  labels={Object.fromEntries(
                    (inst.data?.questions?.find((q: Question) => q.code === qcode)?.options ?? [])
                      .map((o: Question['options'][number]) => [
                        o.value, o.label[inst.data!.primary_locale] || o.value,
                      ]))} />
                <p className="small muted" style={{ marginTop: 10 }}>
                  {dist.data.responses} responses to <span className="mono-sm">{qcode}</span>.
                </p>
              </>
            )}
            {!instrumentId && <p className="small muted">Choose a questionnaire to see its answers summarised.</p>}
          </Card>

          <Card title="What is not built yet">
            <p className="small" style={{ color: 'var(--ink-2)' }}>
              Cross-tabulation, regression, figure export for publication and scheduled funder
              reports are all specified in the scope document and not implemented here. What works
              today is the part that matters most for safe sharing: suppression, anonymised export,
              and summaries drawn from one source of truth.
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}

function Distribution({ data, total, labels = {} }: {
  data: Record<string, number | string>; total: number; labels?: Record<string, string>
}) {
  const entries = Object.entries(data)
  const max = Math.max(1, ...entries.map(([, v]) => (typeof v === 'number' ? v : 0)))
  return (
    <div className="stack gap-10">
      {entries.map(([k, v]) => {
        const suppressed = v === 'suppressed'
        const n = typeof v === 'number' ? v : 0
        return (
          <div key={k}>
            <div className="row gap-8" style={{ marginBottom: 5 }}>
              <span style={{ fontSize: 12.5, fontWeight: 500 }}>{labels[k] || k}</span>
              <span className="small muted mla num">
                {suppressed ? <Chip tone="chip-warn">withheld</Chip>
                  : `${n} (${total ? Math.round((n / total) * 100) : 0}%)`}
              </span>
            </div>
            <div className="bar">
              <span style={{
                width: suppressed ? '100%' : `${(n / max) * 100}%`,
                background: suppressed
                  ? 'repeating-linear-gradient(135deg, var(--surface-4) 0 6px, var(--surface-3) 6px 12px)'
                  : 'var(--primary)',
              }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}
