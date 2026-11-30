import { Link } from 'react-router-dom'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Bar, Card, ErrorNote, Kpi, Loading, Pip, fmtMoney, useAsync, useDataVersion } from '@/components/ui'

/** The subset of the indicator pack worth putting on the front page. */
interface Headline {
  flow: { stage: string; n: number; pct: number | null }[]
  prevalence: { indicators: { label: string; numerator: number; denominator: number
                              estimate: number | null; ci_low: number | null; ci_high: number | null }[] }
  laboratory: { positivity: { label: string; numerator: number; denominator: number
                              estimate: number | null; ci_low: number | null; ci_high: number | null }[] }
}

interface Overview {
  studies: { total: number; active: number }
  participants: { enrolled: number; target: number; percent: number | null; new_30d: number }
  data_collection: { submissions: number; submissions_30d: number; instruments: number }
  qualitative: { sessions: number; idi: number; fgd: number; photovoice: number; photos: number }
  lab: { specimens: number; in_analysis: number; runs: number; low_stock: number }
  operations: { grants: number; awarded: number; spent: number; percent_spent: number | null; staff: number; compliance_expiring_90d: number }
}

export default function Dashboard() {
  const { org } = useSession()
  const cur = org?.currency || 'USD'
  const v = useDataVersion()
  const ov = useAsync(() => api.get<Overview>('/analysis/overview'), [v])
  const series = useAsync(() => api.get<{ month: string; new: number; cumulative: number }[]>('/analysis/enrollment'), [v])
  const alerts = useAsync(() => api.get<any[]>('/lab/inventory/alerts'), [v])
  const ind = useAsync(() => api.get<Headline>('/analysis/indicators'), [v])

  if (ov.loading) return <Loading what="your dashboard" />
  if (ov.error) return <ErrorNote error={ov.error} />
  const d = ov.data!

  const max = Math.max(1, ...(series.data || []).map((p) => p.cumulative))

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{org?.name}</h1>
          <div className="page-sub">
            <span className="chip chip-good">{d.studies.active} active studies</span>
            <span>{d.participants.enrolled.toLocaleString()} participants enrolled</span>
            <span className="muted">·</span>
            <span>{d.qualitative.sessions} qualitative sessions</span>
            <span className="muted">·</span>
            <span>{d.lab.specimens} specimens</span>
          </div>
        </div>
      </div>

      <div className="kpi" style={{ marginBottom: 16 }}>
        <Kpi label="Participants enrolled" value={d.participants.enrolled.toLocaleString()}
          small={d.participants.target ? `/ ${d.participants.target.toLocaleString()}` : undefined}
          detail={d.participants.percent != null ? `${d.participants.percent}% of target` : undefined} />
        <Kpi label="Enrolled in last 30 days" value={d.participants.new_30d} detail="Across all active studies" />
        <Kpi label="Questionnaires completed" value={d.data_collection.submissions.toLocaleString()}
          detail={`${d.data_collection.instruments} instruments in use`} />
        <Kpi label="Qualitative sessions" value={d.qualitative.sessions}
          detail={`${d.qualitative.idi} IDI · ${d.qualitative.fgd} FGD · ${d.qualitative.photovoice} photovoice`} />
        <Kpi label="Specimens" value={d.lab.specimens} detail={`${d.lab.in_analysis} in analysis`} />
        <Kpi label="Stock alerts" value={d.lab.low_stock} tone={d.lab.low_stock ? 'warn' : undefined}
          detail="Below reorder point" />
      </div>

      <div className="g-main">
        <div className="col">
          <Card title="Enrolment over time" sub="Cumulative, from the participant register"
            foot={<span>Updates as soon as a participant is enrolled — no separate tracker.</span>}>
            {series.loading ? <Loading what="enrolment" /> : !series.data?.length ? (
              <p className="small muted">No enrolment recorded yet.</p>
            ) : (
              <svg viewBox={`0 0 760 220`} style={{ width: '100%', height: 'auto', overflow: 'visible' }} role="img"
                aria-label="Cumulative enrolment by month">
                {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                  <line key={f} x1={44} x2={740} y1={20 + f * 160} y2={20 + f * 160}
                    stroke="var(--grid)" strokeWidth={1} />
                ))}
                {[0, 0.5, 1].map((f) => (
                  <text key={f} x={36} y={24 + (1 - f) * 160} textAnchor="end" fontSize={12} fill="var(--ink-4)">
                    {Math.round(max * f)}
                  </text>
                ))}
                <path
                  d={(series.data || []).map((p, i, arr) => {
                    const x = 44 + (i / Math.max(1, arr.length - 1)) * 696
                    const y = 180 - (p.cumulative / max) * 160
                    return `${i ? 'L' : 'M'}${x},${y}`
                  }).join('')}
                  fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />
                {(series.data || []).map((p, i, arr) => {
                  const x = 44 + (i / Math.max(1, arr.length - 1)) * 696
                  const y = 180 - (p.cumulative / max) * 160
                  return (
                    <g key={p.month}>
                      <circle cx={x} cy={y} r={4} fill="var(--series-1)" stroke="var(--surface)" strokeWidth={2}>
                        <title>{`${p.month}: ${p.cumulative} enrolled (${p.new} new)`}</title>
                      </circle>
                      {(i === 0 || i === arr.length - 1 || i % 3 === 0) && (
                        <text x={x} y={202} textAnchor="middle" fontSize={11.5} fill="var(--ink-4)">
                          {p.month.slice(2)}
                        </text>
                      )}
                    </g>
                  )
                })}
              </svg>
            )}
          </Card>

          <Card title="Headline indicators"
            sub="Point estimates with 95% Wilson confidence intervals"
            action={<Link className="btn btn-sm" to="/indicators">All indicators</Link>}
            foot={<span>Computed from the participant register and the submission data — the
              same figures the indicators page and a funder report would quote.</span>}>
            {ind.loading ? <Loading what="indicators" /> : !ind.data ? (
              <p className="small muted">Indicators are not available for this organisation yet.</p>
            ) : (
              <table className="dt">
                <thead><tr><th>Indicator</th><th className="num">n/N</th><th className="num">Estimate</th><th>95% CI</th></tr></thead>
                <tbody>
                  {[...ind.data.prevalence.indicators, ...ind.data.laboratory.positivity]
                    .filter((i) => i.estimate != null).slice(0, 5).map((i) => (
                    <tr key={i.label}>
                      <td className="t-main">{i.label}</td>
                      <td className="num">{i.numerator}/{i.denominator}</td>
                      <td className="num">{i.estimate!.toFixed(1)}%</td>
                      <td className="small muted num">
                        {i.ci_low != null ? `${i.ci_low.toFixed(1)}–${i.ci_high!.toFixed(1)}` : '—'}
                      </td>
                    </tr>
                  ))}
                  {(() => {
                    const r = ind.data.flow.find((f) => f.stage === 'Follow-up completed')
                    const due = ind.data.flow.find((f) => f.stage === 'Due for follow-up')
                    return r && due ? (
                      <tr>
                        <td className="t-main">Retention at follow-up</td>
                        <td className="num">{r.n}/{due.n}</td>
                        <td className="num">{r.pct}%</td>
                        <td className="small muted">of those whose window has elapsed</td>
                      </tr>
                    ) : null
                  })()}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Where the work is" sub="Across every module, from one data model">
            <table className="dt">
              <thead><tr><th>Area</th><th className="num">Count</th><th>Detail</th></tr></thead>
              <tbody>
                <tr><td className="t-main">Studies</td><td className="num">{d.studies.total}</td>
                  <td>{d.studies.active} active</td></tr>
                <tr><td className="t-main">Questionnaire responses</td><td className="num">{d.data_collection.submissions}</td>
                  <td>{d.data_collection.submissions_30d} in the last 30 days</td></tr>
                <tr><td className="t-main">Photovoice images</td><td className="num">{d.qualitative.photos}</td>
                  <td>Participant-taken, consent recorded per image</td></tr>
                <tr><td className="t-main">Assay runs</td><td className="num">{d.lab.runs}</td>
                  <td>{d.lab.in_analysis} specimens currently in analysis</td></tr>
                <tr><td className="t-main">Staff and researchers</td><td className="num">{d.operations.staff}</td>
                  <td>Across all roles</td></tr>
              </tbody>
            </table>
          </Card>
        </div>

        <div className="col">
          <Card title="Needs attention" sub="Computed from live data, not a manual list">
            {alerts.loading ? <Loading what="alerts" /> : (
              <div className="stack gap-10">
                {(alerts.data || []).map((a) => (
                  <div key={a.item_id} className="att" style={{ paddingTop: 0 }}>
                    <div style={{ flex: 1 }}>
                      <div className="att-t">{a.name}</div>
                      <div className="att-s">
                        {a.level === 'critical'
                          ? `${a.days_cover} days of stock left against a ${a.lead_time_days}-day lead time — order now`
                          : a.level === 'expiring'
                            ? `Expires ${a.expiry_date}; unlikely to be used in time`
                            : `Below reorder point (${a.quantity} ${a.unit})`}
                      </div>
                    </div>
                    <Pip tone={a.level === 'critical' ? 'bad' : 'warn'}>{a.level}</Pip>
                  </div>
                ))}
                {d.operations.compliance_expiring_90d > 0 && (
                  <div className="att">
                    <div style={{ flex: 1 }}>
                      <div className="att-t">{d.operations.compliance_expiring_90d} approvals expiring within 90 days</div>
                      <div className="att-s">Ethics approvals and registrations — renewal takes weeks</div>
                    </div>
                    <Pip tone="warn">review</Pip>
                  </div>
                )}
                {!alerts.data?.length && d.operations.compliance_expiring_90d === 0 && (
                  <p className="small muted">Nothing needs attention right now.</p>
                )}
              </div>
            )}
          </Card>

          <Card title="Funding" sub={`${d.operations.grants} grants on the register`}>
            <div className="stack gap-10">
              <div>
                <div className="row gap-8" style={{ marginBottom: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 500 }}>Awarded</span>
                  <span className="small muted mla num">{fmtMoney(d.operations.awarded, cur)}</span>
                </div>
                <Bar pct={100} color="var(--seq-300)" />
              </div>
              <div>
                <div className="row gap-8" style={{ marginBottom: 5 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 500 }}>Spent</span>
                  <span className="small muted mla num">{fmtMoney(d.operations.spent, cur)}</span>
                </div>
                <Bar pct={d.operations.percent_spent ?? 0} />
              </div>
              <p className="small muted" style={{ margin: 0 }}>
                {d.operations.percent_spent != null
                  ? `${d.operations.percent_spent}% of awarded funds recorded as spent.`
                  : 'No expenditure recorded yet.'}
              </p>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
