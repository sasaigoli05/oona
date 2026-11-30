import { useMemo, useState } from 'react'
import { api, type Study } from '@/lib/api'
import { Card, ErrorNote, Kpi, Loading, Pip, useAsync, useDataVersion } from '@/components/ui'

/**
 * Manuscript indicators.
 *
 * The dashboard answers "how is the project going". This answers "what goes in
 * the paper": participant flow, prevalence with confidence intervals, a
 * stratified comparison, item completeness, laboratory turnaround and
 * recruitment rate — each with its numerator and denominator visible, because
 * a percentage with no denominator cannot be checked.
 *
 * Intervals are Wilson score, computed server-side. See services/indicators.py
 * for why not Wald.
 */

interface Estimate {
  label: string
  numerator: number
  denominator: number
  estimate: number | null
  ci_low: number | null
  ci_high: number | null
  suppressed: boolean
  question_code?: string
  of?: string
  stratum?: string
  analyte?: string
}

interface Pack {
  method_note: string
  flow: { stage: string; n: number; pct: number | null; note: string }[]
  prevalence: {
    instrument: { id: string; code: string; title: string; version: number } | null
    indicators: Estimate[]
  }
  stratified: {
    question_code: string
    label: string
    of: string
    by: string
    strata: Estimate[]
    comparison: null | {
      reference: string; comparator: string
      difference_pp: number; ratio: number | null; note: string
    }
    options: { code: string; label: string }[]
  } | null
  completeness: {
    instrument: string | null
    submissions: number
    overall: number | null
    items: { code: string; label: string; answered: number; expected: number
             percent: number; conditional: boolean; required: boolean }[]
  }
  laboratory: {
    specimens: number
    resulted: number
    positivity: Estimate[]
    turnaround_days: { n: number; median: number | null; min: number | null; max: number | null }
    integrity: Estimate
  }
  recruitment: {
    enrolled: number; per_month: number | null; target: number | null
    remaining: number | null; months_to_target: number | null
    first: string | null; last: string | null
  }
}

const pct = (n: number | null) => (n == null ? '—' : `${n.toFixed(1)}%`)

/** "72.2% (95% CI 65.3–78.2)" — the form a results section uses. */
function withCi(e: Estimate): string {
  if (e.estimate == null) return '—'
  if (e.ci_low == null) return pct(e.estimate)
  return `${e.estimate.toFixed(1)}% (95% CI ${e.ci_low.toFixed(1)}–${e.ci_high!.toFixed(1)})`
}

/* ── a dot-and-whisker row: point estimate with its interval ─────────────── */
function CiChart({ rows, color = 'var(--series-1)' }: { rows: Estimate[]; color?: string }) {
  const H = 34
  const L = 0, R = 100               // percent scale, always full 0–100
  const x = (v: number) => 6 + ((v - L) / (R - L)) * 88   // leave room for the dot radius

  return (
    <div>
      {rows.map((e) => (
        <div key={e.label + (e.stratum || '')} className="ci-row">
          <div className="ci-label">
            <span className="ci-name">{e.stratum || e.label}</span>
            <span className="ci-den">{e.numerator}/{e.denominator}</span>
          </div>
          <div className="ci-plot">
            <svg viewBox="0 0 100 18" preserveAspectRatio="none" role="img"
              aria-label={`${e.stratum || e.label}: ${withCi(e)}`}
              style={{ width: '100%', height: H / 2, overflow: 'visible' }}>
              {[0, 25, 50, 75, 100].map((t) => (
                <line key={t} x1={x(t)} x2={x(t)} y1={1} y2={17}
                  stroke="var(--grid)" strokeWidth={0.4} vectorEffect="non-scaling-stroke" />
              ))}
              {e.estimate != null && e.ci_low != null && (
                <>
                  {/* interval */}
                  <line x1={x(e.ci_low)} x2={x(e.ci_high!)} y1={9} y2={9}
                    stroke={color} strokeWidth={2} strokeLinecap="round"
                    vectorEffect="non-scaling-stroke" opacity={0.45} />
                  {/* caps */}
                  {[e.ci_low, e.ci_high!].map((v, i) => (
                    <line key={i} x1={x(v)} x2={x(v)} y1={5} y2={13} stroke={color}
                      strokeWidth={1.5} vectorEffect="non-scaling-stroke" opacity={0.65} />
                  ))}
                  {/* point estimate, ringed so it reads over the interval */}
                  <circle cx={x(e.estimate)} cy={9} r={2.6} fill={color}
                    stroke="var(--surface)" strokeWidth={1.2} vectorEffect="non-scaling-stroke">
                    <title>{`${e.stratum || e.label}: ${withCi(e)} — ${e.numerator} of ${e.denominator}`}</title>
                  </circle>
                </>
              )}
            </svg>
          </div>
          <div className="ci-val">
            {e.suppressed ? <Pip tone="idle">n&lt;5</Pip> : withCi(e)}
          </div>
        </div>
      ))}
      <div className="ci-axis">
        {[0, 25, 50, 75, 100].map((t) => <span key={t}>{t}%</span>)}
      </div>
    </div>
  )
}

/* ── participant flow: stage, n, and the share it represents ─────────────── */
function Flow({ rows }: { rows: Pack['flow'] }) {
  const top = rows[0]?.n || 1
  return (
    <div className="flow">
      {rows.map((r) => {
        const lost = r.stage.startsWith('Lost')
        const w = Math.max(1.5, (r.n / top) * 100)
        return (
          <div key={r.stage} className="flow-row">
            <div className="flow-head">
              <span className="flow-stage">{r.stage}</span>
              <span className="flow-n">
                <b>{r.n.toLocaleString()}</b>
                {r.pct != null && <span className="muted"> · {r.pct}%</span>}
              </span>
            </div>
            <div className="flow-track">
              <div className="flow-fill"
                style={{ width: `${w}%`, background: lost ? 'var(--warn)' : 'var(--series-1)' }} />
            </div>
            <div className="flow-note">{r.note}</div>
          </div>
        )
      })}
    </div>
  )
}

export default function Indicators() {
  const studies = useAsync(() => api.get<Study[]>('/studies'), [])
  const [studyId, setStudyId] = useState('')
  const [qCode, setQCode] = useState('')
  const [by, setBy] = useState('residence')
  const [copied, setCopied] = useState(false)

  const qs = useMemo(() => {
    const p = new URLSearchParams()
    if (studyId) p.set('study_id', studyId)
    if (qCode) p.set('question_code', qCode)
    if (by) p.set('stratify_by', by)
    const s = p.toString()
    return s ? `?${s}` : ''
  }, [studyId, qCode, by])

  const v = useDataVersion()
  const pack = useAsync(() => api.get<Pack>(`/analysis/indicators${qs}`), [qs, v])

  if (pack.loading && !pack.data) return <Loading what="indicators" />
  if (pack.error) return <ErrorNote error={pack.error} />
  const d = pack.data!
  const lab = d.laboratory
  const rec = d.recruitment

  /** A results paragraph in the form a manuscript uses — every figure from the
   *  same computation the tables above show, so the prose cannot drift. */
  const paragraph = (() => {
    const bits: string[] = []
    const flow = Object.fromEntries(d.flow.map((f) => [f.stage, f]))
    const enrolled = flow['Enrolled']?.n ?? 0
    bits.push(`A total of ${enrolled.toLocaleString()} participants were enrolled` +
      (rec.first && rec.last ? ` between ${rec.first} and ${rec.last}` : '') +
      `, a mean of ${rec.per_month ?? '—'} per month.`)
    const base = flow['Baseline questionnaire received']
    if (base) bits.push(`Baseline questionnaire data were received for ${base.n} participants (${base.pct}%).`)
    const due = flow['Due for follow-up'], done = flow['Follow-up completed']
    if (due && done) {
      bits.push(`Of ${due.n} participants whose follow-up window had elapsed, ` +
        `${done.n} (${done.pct}%) completed follow-up.`)
    }
    for (const i of d.prevalence.indicators) {
      if (i.estimate == null) continue
      bits.push(`The proportion answering “${i.of ?? 'yes'}” to “${i.label.replace(/\s*\?$/, '')}” ` +
        `was ${i.numerator}/${i.denominator}, ${withCi(i)}.`)
    }
    const s = d.stratified
    if (s?.comparison) {
      const a = s.strata.find((x) => x.stratum === s.comparison!.comparator)
      const b = s.strata.find((x) => x.stratum === s.comparison!.reference)
      if (a && b) {
        bits.push(`Stratified by ${s.by}, the proportion was ${withCi(a)} among ${a.stratum} ` +
          `participants and ${withCi(b)} among ${b.stratum} participants ` +
          `(crude difference ${s.comparison.difference_pp} percentage points; ` +
          `prevalence ratio ${s.comparison.ratio ?? '—'}).`)
      }
    }
    if (d.completeness.overall != null) {
      bits.push(`Item completeness across the instrument was ${d.completeness.overall}%.`)
    }
    for (const p of lab.positivity) {
      if (p.estimate != null) bits.push(`${p.label}: ${p.numerator}/${p.denominator}, ${withCi(p)}.`)
    }
    if (lab.turnaround_days.median != null) {
      bits.push(`Median laboratory turnaround from collection to result release was ` +
        `${lab.turnaround_days.median} days (range ${lab.turnaround_days.min}–${lab.turnaround_days.max}, ` +
        `n=${lab.turnaround_days.n}).`)
    }
    bits.push('Proportions are reported with 95% Wilson score confidence intervals.')
    return bits.join(' ')
  })()

  async function copy() {
    try {
      await navigator.clipboard.writeText(paragraph)
      setCopied(true); setTimeout(() => setCopied(false), 2200)
    } catch { /* clipboard blocked — the text is on screen to select by hand */ }
  }

  const retention = d.flow.find((f) => f.stage === 'Follow-up completed')

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Indicators</h1>
          <div className="page-sub">
            <span>Participant flow, prevalence and completeness — the figures a manuscript reports</span>
          </div>
        </div>
        <div className="row gap-8">
          <select value={studyId} onChange={(e) => { setStudyId(e.target.value); setQCode('') }}
            style={{ minWidth: 220, maxWidth: 380 }}>
            <option value="">All active studies</option>
            {(studies.data || []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </div>
      </div>

      <div className="kpi" style={{ marginBottom: 16 }}>
        <Kpi label="Enrolled" value={rec.enrolled.toLocaleString()}
          small={rec.target ? `/ ${rec.target.toLocaleString()}` : undefined}
          detail={rec.per_month != null ? `${rec.per_month} per month` : undefined} />
        <Kpi label="Months to target" value={rec.months_to_target ?? '—'}
          tone={rec.months_to_target && rec.months_to_target > 24 ? 'warn' : undefined}
          detail={rec.remaining != null ? `${rec.remaining.toLocaleString()} still to enrol` : 'No target set'} />
        <Kpi label="Retention" value={retention?.pct != null ? `${retention.pct}%` : '—'}
          detail={retention ? `${retention.n} of those due for follow-up` : 'No follow-up due yet'} />
        <Kpi label="Item completeness" value={d.completeness.overall != null ? `${d.completeness.overall}%` : '—'}
          detail={`Across ${d.completeness.submissions.toLocaleString()} submissions`} />
        <Kpi label="Lab turnaround" value={lab.turnaround_days.median != null ? `${lab.turnaround_days.median} d` : '—'}
          detail={lab.turnaround_days.n ? `Median of ${lab.turnaround_days.n} released results` : 'None released yet'} />
      </div>

      <div className="g-main">
        <div className="col">
          <Card title="Participant flow" sub="Enrolment through to analysable data"
            foot={<span>Follow-up is counted only once the window has elapsed — people who have
              simply not reached it yet are not counted as lost.</span>}>
            <Flow rows={d.flow} />
          </Card>

          <Card title="Prevalence estimates"
            sub={d.prevalence.instrument
              ? `${d.prevalence.instrument.title} (v${d.prevalence.instrument.version})`
              : 'No published questionnaire yet'}
            foot={<span>Point estimate with its 95% Wilson interval. Every binary question in the
              published instrument appears here automatically — build a new one and it joins this list.</span>}>
            {d.prevalence.indicators.length
              ? <CiChart rows={d.prevalence.indicators} />
              : <p className="small muted">No binary questions in the published instrument.</p>}
          </Card>

          {d.stratified && (
            <Card title="Stratified comparison" sub={`${d.stratified.label} — by ${d.stratified.by}`}
              action={
                <div className="row gap-8">
                  <select value={qCode || d.stratified.question_code}
                    onChange={(e) => setQCode(e.target.value)} style={{ maxWidth: 260 }}>
                    {d.stratified.options.map((o) =>
                      <option key={o.code} value={o.code}>{o.label}</option>)}
                  </select>
                  <select value={by} onChange={(e) => setBy(e.target.value)}>
                    <option value="residence">residence</option>
                    <option value="education">education</option>
                    <option value="age_band">age band</option>
                  </select>
                </div>
              }>
              <CiChart rows={d.stratified.strata} color="var(--series-2)" />
              {d.stratified.comparison ? (
                <div className="cmp">
                  <div className="cmp-fig">
                    <span className="cmp-n">{d.stratified.comparison.difference_pp > 0 ? '+' : ''}
                      {d.stratified.comparison.difference_pp}</span>
                    <span className="cmp-u">percentage points</span>
                  </div>
                  <div className="cmp-fig">
                    <span className="cmp-n">{d.stratified.comparison.ratio ?? '—'}</span>
                    <span className="cmp-u">prevalence ratio</span>
                  </div>
                  <p className="small muted" style={{ margin: 0, flex: 1 }}>
                    {d.stratified.comparison.note}
                  </p>
                </div>
              ) : (
                <p className="small muted">
                  Not enough in each stratum to compare — one or more groups is below n=5.
                </p>
              )}
            </Card>
          )}
        </div>

        <div className="col">
          <Card title="Results paragraph" sub="Generated from the figures on this page"
            action={<button className="btn btn-sm btn-primary" onClick={copy}>
              {copied ? 'Copied' : 'Copy'}</button>}
            foot={<span>Drafted from the same computation as the tables, so the prose cannot drift
              from the numbers. Check it before it goes anywhere near a journal.</span>}>
            <p className="para">{paragraph}</p>
          </Card>

          <Card title="Item completeness" sub="Lowest first — where the data actually has holes">
            <div className="stack gap-10">
              {d.completeness.items.slice(0, 9).map((i) => (
                <div key={i.code}>
                  <div className="row gap-8" style={{ marginBottom: 4 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 500 }}>{i.label || i.code}</span>
                    {i.conditional && <Pip tone="idle">conditional</Pip>}
                    <span className="small muted mla num">
                      {i.answered}/{i.expected} · {i.percent}%
                    </span>
                  </div>
                  <div className="flow-track">
                    <div className="flow-fill" style={{
                      width: `${i.percent}%`,
                      background: i.percent < 95 ? 'var(--warn)' : 'var(--series-1)',
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Laboratory" sub={`${lab.resulted} results across ${lab.specimens} specimens`}>
            {lab.positivity.length ? <CiChart rows={lab.positivity} color="var(--series-3)" /> : (
              <p className="small muted">No results entered yet.</p>
            )}
            <table className="dt" style={{ marginTop: 10 }}>
              <tbody>
                <tr><td className="t-main">Turnaround, collection → release</td>
                  <td className="num">{lab.turnaround_days.median != null
                    ? `${lab.turnaround_days.median} days` : '—'}</td>
                  <td className="small muted">{lab.turnaround_days.n
                    ? `median of ${lab.turnaround_days.n}, range ${lab.turnaround_days.min}–${lab.turnaround_days.max}`
                    : 'nothing released'}</td></tr>
                <tr><td className="t-main">Specimens held or flagged</td>
                  <td className="num">{lab.integrity.numerator}/{lab.integrity.denominator}</td>
                  <td className="small muted">{pct(lab.integrity.estimate)} of all specimens</td></tr>
              </tbody>
            </table>
          </Card>

          <Card title="Method" sub="What the intervals are and are not">
            <p className="small" style={{ margin: 0, color: 'var(--ink-2)', lineHeight: 1.55 }}>
              {d.method_note}
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}
