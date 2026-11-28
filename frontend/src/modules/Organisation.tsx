import { useState } from 'react'
import { api, type Grant } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Bar, Card, Chip, ErrorNote, Field, Loading, Modal, Pip, fmtDate, fmtMoney, useAsync } from '@/components/ui'

export default function Organisation() {
  const { org } = useSession()
  const cur = org?.currency || 'USD'
  const grants = useAsync(() => api.get<Grant[]>('/organization/grants'), [])
  const partners = useAsync(() => api.get<any[]>('/organization/partners'), [])
  const compliance = useAsync(() => api.get<any[]>('/organization/compliance'), [])
  const people = useAsync(() => api.get<any[]>('/organization/people'), [])
  const modules = useAsync(() => api.get<{ available: string[]; enabled: string[] }>('/organization/modules'), [])
  const [adding, setAdding] = useState(false)

  const active = (grants.data || []).filter((g) => ['active', 'closing'].includes(g.status))
  const awarded = active.reduce((t, g) => t + g.amount, 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Projects &amp; funding</h1>
          <div className="page-sub">
            <span>{org?.name}</span>
            {org?.country && <><span className="muted">·</span><span>{org.country}</span></>}
            <span className="muted">·</span><span>Reporting in {cur}</span>
          </div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setAdding(true)}>Add funding source</button>
        </div>
      </div>

      <div className="kpi" style={{ marginBottom: 16 }}>
        <div className="kpi-c"><div className="kpi-l">Active funding</div>
          <div className="kpi-v">{fmtMoney(awarded, cur)}</div>
          <div className="kpi-d trend-flat">{active.length} grants</div></div>
        <div className="kpi-c"><div className="kpi-l">Partners</div>
          <div className="kpi-v">{partners.data?.length ?? '—'}</div></div>
        <div className="kpi-c"><div className="kpi-l">People</div>
          <div className="kpi-v">{people.data?.length ?? '—'}</div></div>
        <div className="kpi-c"><div className="kpi-l">Compliance documents</div>
          <div className="kpi-v">{compliance.data?.length ?? '—'}</div></div>
      </div>

      <div className="g-main">
        <div className="col">
          <Card title="Funding sources" sub="Every grant, its funder and its period">
            {grants.loading ? <Loading what="grants" /> : (
              <table className="dt">
                <thead><tr><th>Grant</th><th>Funder</th><th className="num">Amount</th><th>Period</th><th>Status</th></tr></thead>
                <tbody>
                  {(grants.data || []).map((g) => (
                    <tr key={g.id}>
                      <td><div className="t-main">{g.title}</div><div className="t-sub"><span className="mono">{g.code}</span></div></td>
                      <td>{g.funder_name}</td>
                      <td className="num">{fmtMoney(g.amount, g.currency || cur)}</td>
                      <td>{fmtDate(g.start_date)} – {fmtDate(g.end_date)}</td>
                      <td><Pip tone={g.status === 'active' ? 'good' : g.status === 'submitted' ? 'warn' : 'idle'}>
                        {g.status}</Pip></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="Partners" sub="Organisations delivering part of the work">
            {partners.loading ? <Loading what="partners" /> : !partners.data?.length ? (
              <p className="small muted">No partners recorded.</p>
            ) : (
              <table className="dt">
                <thead><tr><th>Partner</th><th>Role</th><th className="num">Subaward</th><th style={{ width: 140 }}>Disbursed</th></tr></thead>
                <tbody>
                  {partners.data.map((p) => (
                    <tr key={p.id}>
                      <td><div className="t-main">{p.name}</div><div className="t-sub">{p.kind} · {p.location}</div></td>
                      <td className="small">{p.role}</td>
                      <td className="num">{fmtMoney(p.subaward_amount, cur)}</td>
                      <td><Bar pct={p.subaward_amount ? (p.disbursed_amount / p.subaward_amount) * 100 : 0} />
                        <div className="t-sub">{fmtMoney(p.disbursed_amount, cur)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="People" sub="Roles determine what each person can see">
            {people.loading ? <Loading what="people" /> : (
              <table className="dt">
                <thead><tr><th>Name</th><th>Role</th><th>Title</th><th className="num">FTE</th></tr></thead>
                <tbody>
                  {(people.data || []).map((p) => (
                    <tr key={p.id}>
                      <td className="t-main">{p.full_name}</td>
                      <td><Chip tone="chip-outline">{p.role.replace(/_/g, ' ')}</Chip></td>
                      <td className="small">{p.job_title}</td>
                      <td className="num">{p.fte}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>

        <div className="col">
          <Card title="Compliance" sub="Ethics approvals, policies and registrations">
            {compliance.loading ? <Loading what="documents" /> : (
              <div className="stack gap-11">
                {(compliance.data || []).map((c) => {
                  const days = c.expires_on
                    ? Math.round((new Date(c.expires_on).getTime() - Date.now()) / 86400000) : null
                  const urgent = days != null && days < 120
                  return (
                    <div key={c.id} className="row gap-10" style={{ alignItems: 'flex-start' }}>
                      <Pip tone={urgent ? 'warn' : 'good'}>{c.kind}</Pip>
                      <div style={{ flex: 1 }}>
                        <b style={{ fontWeight: 500, fontSize: 12.5 }}>{c.title}</b>
                        <div className="small muted">
                          {c.reference && <span className="mono-sm">{c.reference}</span>}
                          {days != null && ` · expires in ${days} days`}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          <Card title="Enabled modules" sub="AIMCorp switches these on per organisation">
            {modules.loading ? <Loading /> : (
              <div className="row gap-6 wrap">
                {modules.data!.available.map((m) => (
                  <Chip key={m} tone={modules.data!.enabled.includes(m) ? 'chip-good' : 'chip'}>{m}</Chip>
                ))}
              </div>
            )}
            <p className="small muted" style={{ marginTop: 10 }}>
              Modules a tenant has not enabled are hidden from navigation and refused by the API.
              This is how one platform serves organisations that do different work.
            </p>
          </Card>
        </div>
      </div>

      {adding && <AddGrant cur={cur} onClose={() => setAdding(false)}
        onSaved={() => { setAdding(false); grants.reload() }} />}
    </>
  )
}

function AddGrant({ cur, onClose, onSaved }: { cur: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    code: '', title: '', funder_name: '', status: 'active', amount: '',
    start_date: '', end_date: '',
  })
  const [error, setError] = useState<unknown>(null)
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title="Add a funding source" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.code || !f.title || !f.funder_name}
          onClick={async () => {
            try {
              await api.post('/organization/grants', {
                ...f, amount: Number(f.amount || 0), currency: cur,
                start_date: f.start_date || null, end_date: f.end_date || null, study_ids: [],
              })
              onSaved()
            } catch (e) { setError(e) }
          }}>Add</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Reference"><input value={f.code} onChange={set('code')} placeholder="GR-2027-01" autoFocus /></Field>
      <Field label="Title"><input value={f.title} onChange={set('title')} /></Field>
      <Field label="Funder"><input value={f.funder_name} onChange={set('funder_name')} /></Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label={`Amount (${cur})`}><input type="number" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Status">
          <select value={f.status} onChange={set('status')}>
            {['pipeline', 'submitted', 'active', 'closing', 'closed'].map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Start"><input type="date" value={f.start_date} onChange={set('start_date')} /></Field>
        <Field label="End"><input type="date" value={f.end_date} onChange={set('end_date')} /></Field>
      </div>
    </Modal>
  )
}
