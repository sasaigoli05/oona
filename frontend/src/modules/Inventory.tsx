import { useState } from 'react'
import { api, type InventoryItem } from '@/lib/api'
import { useSession } from '@/lib/session'
import { Bar, Card, Chip, ErrorNote, Field, Loading, Modal, Pip, fmtDate, fmtMoney, useAsync } from '@/components/ui'

export default function Inventory() {
  const { org } = useSession()
  const items = useAsync(() => api.get<InventoryItem[]>('/lab/inventory'), [])
  const alerts = useAsync(() => api.get<any[]>('/lab/inventory/alerts'), [])
  const [adding, setAdding] = useState(false)
  const [adjusting, setAdjusting] = useState<InventoryItem | null>(null)
  const cur = org?.currency || 'USD'

  const value = (items.data || []).reduce((t, i) => t + (i.unit_cost || 0) * i.quantity, 0)

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Inventory</h1>
          <div className="page-sub">
            <span>Days of cover computed from actual consumption, not a fixed reorder point</span>
          </div>
        </div>
        <div className="page-head-aside">
          <button className="btn btn-primary" onClick={() => setAdding(true)}>Add item</button>
        </div>
      </div>

      <div className="kpi" style={{ marginBottom: 16 }}>
        <div className="kpi-c"><div className="kpi-l">Line items</div><div className="kpi-v">{items.data?.length ?? '—'}</div></div>
        <div className="kpi-c"><div className="kpi-l">Stock value</div><div className="kpi-v">{fmtMoney(value, cur)}</div></div>
        <div className="kpi-c"><div className="kpi-l">Alerts</div>
          <div className="kpi-v" style={{ color: alerts.data?.length ? 'var(--warn)' : undefined }}>
            {alerts.data?.length ?? '—'}</div></div>
      </div>

      {alerts.data && alerts.data.length > 0 && (
        <Card title="Needs ordering" sub="Projected from the last 60 days of movements">
          <div className="stack gap-10">
            {alerts.data.map((a) => (
              <div key={a.item_id} className="row gap-10" style={{ alignItems: 'flex-start' }}>
                <Pip tone={a.level === 'critical' ? 'bad' : 'warn'}>{a.level}</Pip>
                <div style={{ flex: 1 }}>
                  <b style={{ fontWeight: 500, fontSize: 12.5 }}>{a.name}</b>
                  <div className="small muted">
                    {a.days_cover != null ? `${a.days_cover} days of cover` : 'Below reorder point'}
                    {a.lead_time_days ? ` · supplier lead time ${a.lead_time_days} days` : ''}
                    {a.expiry_date ? ` · expires ${a.expiry_date}` : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {items.loading ? <Loading what="inventory" /> : items.error ? <ErrorNote error={items.error} /> : (
        <Card title="Stock on hand" sub={`${items.data!.length} items`}>
          <table className="dt">
            <thead><tr><th>Item</th><th>Lot</th><th className="num">On hand</th><th style={{ width: 150 }}>Level</th>
              <th>Expiry</th><th>Supplier</th><th></th></tr></thead>
            <tbody>
              {items.data!.map((i) => {
                const pct = i.minimum_quantity ? (i.quantity / (i.minimum_quantity * 3)) * 100 : 100
                const low = i.quantity <= i.minimum_quantity
                return (
                  <tr key={i.id}>
                    <td><div className="t-main">{i.name}</div><div className="t-sub">{i.category} · {i.storage_location}</div></td>
                    <td><span className="mono-sm">{i.lot_number || '—'}</span></td>
                    <td className="num">{i.quantity} {i.unit}</td>
                    <td><Bar pct={pct} color={low ? 'var(--serious)' : 'var(--primary)'} />
                      <div className="t-sub">min {i.minimum_quantity}</div></td>
                    <td>{i.expiry_date ? fmtDate(i.expiry_date) : '—'}</td>
                    <td className="small">{i.supplier || '—'}</td>
                    <td><button className="btn btn-sm" onClick={() => setAdjusting(i)}>Adjust</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Card>
      )}

      {adding && <AddItem onClose={() => setAdding(false)} onSaved={() => { setAdding(false); items.reload(); alerts.reload() }} />}
      {adjusting && <Adjust item={adjusting} onClose={() => setAdjusting(null)}
        onSaved={() => { setAdjusting(null); items.reload(); alerts.reload() }} />}
    </>
  )
}

function AddItem({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    name: '', category: 'Reagent', lot_number: '', unit: 'unit', quantity: '0',
    minimum_quantity: '0', unit_cost: '', expiry_date: '', storage_location: '', supplier: '', lead_time_days: '',
  })
  const [error, setError] = useState<unknown>(null)
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value })
  return (
    <Modal title="Add an inventory item" onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={!f.name} onClick={async () => {
          try {
            await api.post('/lab/inventory', {
              ...f,
              quantity: Number(f.quantity), minimum_quantity: Number(f.minimum_quantity),
              unit_cost: f.unit_cost ? Number(f.unit_cost) : null,
              lead_time_days: f.lead_time_days ? Number(f.lead_time_days) : null,
              expiry_date: f.expiry_date || null,
            })
            onSaved()
          } catch (e) { setError(e) }
        }}>Add</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Name"><input value={f.name} onChange={set('name')} autoFocus placeholder="HPV DNA extraction kit" /></Field>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Category"><input value={f.category} onChange={set('category')} /></Field>
        <Field label="Lot number"><input value={f.lot_number} onChange={set('lot_number')} /></Field>
      </div>
      <div className="g3" style={{ gap: 12 }}>
        <Field label="Quantity"><input type="number" value={f.quantity} onChange={set('quantity')} /></Field>
        <Field label="Unit"><input value={f.unit} onChange={set('unit')} /></Field>
        <Field label="Reorder at"><input type="number" value={f.minimum_quantity} onChange={set('minimum_quantity')} /></Field>
      </div>
      <div className="g3" style={{ gap: 12 }}>
        <Field label="Unit cost"><input type="number" value={f.unit_cost} onChange={set('unit_cost')} /></Field>
        <Field label="Expiry"><input type="date" value={f.expiry_date} onChange={set('expiry_date')} /></Field>
        <Field label="Lead time (days)"><input type="number" value={f.lead_time_days} onChange={set('lead_time_days')} /></Field>
      </div>
      <div className="g2" style={{ gap: 12 }}>
        <Field label="Location"><input value={f.storage_location} onChange={set('storage_location')} /></Field>
        <Field label="Supplier"><input value={f.supplier} onChange={set('supplier')} /></Field>
      </div>
    </Modal>
  )
}

function Adjust({ item, onClose, onSaved }: { item: InventoryItem; onClose: () => void; onSaved: () => void }) {
  const [delta, setDelta] = useState('-1')
  const [reason, setReason] = useState('Issued to run')
  const [error, setError] = useState<unknown>(null)
  return (
    <Modal title={`Adjust — ${item.name}`} sub={`Currently ${item.quantity} ${item.unit}`} onClose={onClose}
      foot={<>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={async () => {
          try {
            await api.post(`/lab/inventory/${item.id}/adjust`, { delta: Number(delta), reason })
            onSaved()
          } catch (e) { setError(e) }
        }}>Record movement</button>
      </>}>
      <ErrorNote error={error} />
      <Field label="Change" hint="Negative to issue stock, positive to receive it">
        <input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} autoFocus />
      </Field>
      <Field label="Reason">
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          {['Issued to run', 'Goods received', 'Stock count correction', 'Damaged or expired', 'Returned unused']
            .map((r) => <option key={r}>{r}</option>)}
        </select>
      </Field>
      <p className="small muted">Every movement is recorded, which is what makes the days-of-cover forecast possible.</p>
    </Modal>
  )
}
