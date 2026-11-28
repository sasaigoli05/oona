/**
 * In-browser implementation of the Oona API, for the static demo.
 *
 * GitHub Pages serves files, not Python, so the published demo has no backend.
 * This module answers the same paths as `app/api/v1` against a snapshot of the
 * demo tenant held in localStorage, which lets the identical React code run
 * either way — `lib/api.ts` picks between them at build time.
 *
 * The server-side rules are re-implemented here deliberately. If the demo let
 * you do something the real API refuses, the demo would be lying. Each one is
 * marked `RULE:` and mirrors a check in the corresponding endpoint.
 *
 * Writes persist to localStorage so a visitor's changes survive a reload, and
 * `resetDemo()` puts it back.
 */
import seed from './seed.json'

const STORE_KEY = 'oona.demo.store'
const DEMO_PASSWORD = 'oona-demo'

type Row = Record<string, any>
type Store = Record<string, Row[]>

/* ── storage ─────────────────────────────────────────────────────────────── */

function freshStore(): Store {
  return JSON.parse(JSON.stringify(seed)) as Store
}

function load(): Store {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* fall through to a fresh copy */ }
  const s = freshStore()
  save(s)
  return s
}

function save(s: Store) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s))
  } catch {
    // Quota exceeded: the demo keeps working in memory for this session.
    console.warn('Demo store could not be saved; changes last until reload.')
  }
}

export function resetDemo() {
  localStorage.removeItem(STORE_KEY)
  localStorage.removeItem('oona.queue')
  localStorage.removeItem('oona.token')
  location.reload()
}

export function isDemo() {
  return true
}

let db: Store = load()
const commit = () => save(db)

const uid = () =>
  'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
const nowIso = () => new Date().toISOString()
const today = () => new Date().toISOString().slice(0, 10)

/* ── session ─────────────────────────────────────────────────────────────── */

let currentUserId: string | null = null

class DemoError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

function me(): Row {
  const u = db.users.find((x) => x.id === currentUserId)
  if (!u) throw new DemoError(401, 'Not authenticated')
  return u
}

const orgId = () => me().organization_id
/** Every list is scoped the same way the real API scopes it. */
const scoped = (table: string) => (db[table] || []).filter((r) => r.organization_id === orgId())

/* ── helpers mirroring the backend ───────────────────────────────────────── */

const MIN_CELL = 5

/** Port of services/aggregate.py — small-cell plus complementary suppression. */
function suppress(counts: Record<string, number>, minCell: number) {
  const small = Object.keys(counts).filter((k) => counts[k] > 0 && counts[k] < minCell)
  if (small.length === 1) {
    const next = Object.keys(counts)
      .filter((k) => !small.includes(k))
      .sort((a, b) => counts[a] - counts[b])[0]
    if (next) small.push(next)
  }
  const out: Record<string, number | string> = {}
  for (const [k, v] of Object.entries(counts)) out[k] = small.includes(k) ? 'suppressed' : v
  return { values: out, suppressed: small.length }
}

function questionsFor(instrumentId: string) {
  return (db.questions || [])
    .filter((q) => q.instrument_id === instrumentId)
    .sort((a, b) => a.order_index - b.order_index)
}

function daysCover(item: Row): number | null {
  const cutoff = Date.now() - 60 * 86400_000
  const used = (db.stock_movements || [])
    .filter((m) => m.item_id === item.id && m.delta < 0 && new Date(m.occurred_at).getTime() >= cutoff)
    .reduce((t, m) => t - m.delta, 0)
  const perDay = used / 60
  return perDay > 0 ? Math.round(item.quantity / perDay) : null
}

/* ── router ──────────────────────────────────────────────────────────────── */

interface Req { method: string; path: string; query: URLSearchParams; body: any }

type Handler = (req: Req, params: string[]) => any

const routes: [string, RegExp, Handler][] = [
  /* auth */
  ['POST', /^\/auth\/login$/, (r) => {
    const email = String(r.body?.email || '').toLowerCase().trim()
    const user = db.users.find((u) => u.email === email)
    // RULE: endpoints/auth.py — unknown email or wrong password is a 401.
    if (!user || r.body?.password !== DEMO_PASSWORD) {
      throw new DemoError(401, 'Incorrect email or password')
    }
    if (user.organization_id !== db.organizations.find((o) => o.slug === 'demo')?.id) {
      throw new DemoError(403, 'Only the demo organisation is available in the hosted demo')
    }
    currentUserId = user.id
    return { access_token: `demo.${user.id}`, token_type: 'bearer' }
  }],
  ['GET', /^\/auth\/session$/, () => ({
    user: me(),
    organization: db.organizations.find((o) => o.id === orgId()),
  })],

  /* organisation */
  ['GET', /^\/organization\/me$/, () => db.organizations.find((o) => o.id === orgId())],
  ['GET', /^\/organization\/modules$/, () => {
    const org = db.organizations.find((o) => o.id === orgId())!
    return {
      available: ['studies', 'participants', 'instruments', 'collect', 'photovoice',
        'interviews', 'analysis', 'lab', 'inventory', 'grants', 'finance', 'compliance'],
      enabled: org.enabled_modules,
    }
  }],
  ['GET', /^\/organization\/people$/, () => db.users.filter((u) => u.organization_id === orgId())],
  ['GET', /^\/organization\/grants$/, () => scoped('grants')],
  ['POST', /^\/organization\/grants$/, (r) => {
    const row = { id: uid(), organization_id: orgId(), ...r.body }
    db.grants.push(row); commit(); return row
  }],
  ['GET', /^\/organization\/partners$/, () => scoped('partners')],
  ['GET', /^\/organization\/compliance$/, () => scoped('compliance_documents')],

  /* studies */
  ['GET', /^\/studies$/, () => scoped('studies')],
  ['POST', /^\/studies$/, (r) => {
    // RULE: endpoints/studies.py — study codes are unique within an organisation.
    if (scoped('studies').some((s) => s.code === r.body.code)) {
      throw new DemoError(409, `A study with code '${r.body.code}' already exists`)
    }
    const row = {
      id: uid(), organization_id: orgId(), status: 'draft',
      visit_schedule: [], arms: [], ...r.body,
    }
    db.studies.unshift(row); commit(); return row
  }],
  ['GET', /^\/studies\/([^/]+)$/, (_r, p) => {
    const s = scoped('studies').find((x) => x.id === p[0])
    if (!s) throw new DemoError(404, 'Study not found')
    return s
  }],
  ['PATCH', /^\/studies\/([^/]+)$/, (r, p) => {
    const s = scoped('studies').find((x) => x.id === p[0])
    if (!s) throw new DemoError(404, 'Study not found')
    Object.assign(s, r.body); commit(); return s
  }],
  ['GET', /^\/studies\/([^/]+)\/summary$/, (_r, p) => {
    const ps = scoped('participants').filter((x) => x.study_id === p[0])
    const by: Record<string, number> = {}
    ps.forEach((x) => { by[x.status] = (by[x.status] || 0) + 1 })
    return { study_id: p[0], enrolled: ps.length, by_status: by }
  }],
  ['GET', /^\/sites$/, () => scoped('sites')],

  /* participants */
  ['GET', /^\/participants$/, (r) => {
    let rows = scoped('participants')
    const study = r.query.get('study_id'); const status = r.query.get('status')
    const search = r.query.get('search')
    if (study) rows = rows.filter((x) => x.study_id === study)
    if (status) rows = rows.filter((x) => x.status === status)
    if (search) rows = rows.filter((x) => x.participant_code.toLowerCase().includes(search.toLowerCase()))
    return rows
      .slice()
      .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, Number(r.query.get('limit') || 200))
  }],
  ['POST', /^\/participants$/, (r) => {
    const study = scoped('studies').find((s) => s.id === r.body.study_id)
    if (!study) throw new DemoError(404, 'Study not found')
    const n = scoped('participants').filter((p) => p.study_id === study.id).length
    const code = r.body.participant_code || `${study.code}-${String(n + 1).padStart(4, '0')}`
    if (scoped('participants').some((p) => p.participant_code === code)) {
      throw new DemoError(409, `Participant code '${code}' is already in use`)
    }
    const row = {
      id: uid(), organization_id: orgId(), participant_code: code,
      study_id: study.id, site_id: r.body.site_id ?? null,
      status: r.body.status || 'enrolled', arm: r.body.arm ?? null,
      enrolled_on: r.body.enrolled_on || today(),
      household_code: r.body.household_code ?? null,
      demographics: r.body.demographics || {}, created_at: nowIso(),
    }
    db.participants.unshift(row)
    for (const [purpose, granted] of Object.entries(r.body.consents || {})) {
      db.consents.push({
        id: uid(), participant_id: row.id, purpose, channel: null,
        granted: !!granted, granted_on: granted ? today() : null, expires_on: null,
      })
    }
    commit(); return row
  }],
  ['GET', /^\/participants\/([^/]+)$/, (_r, p) => {
    const row = scoped('participants').find((x) => x.id === p[0])
    if (!row) throw new DemoError(404, 'Participant not found')
    return row
  }],
  ['GET', /^\/participants\/([^/]+)\/consents$/, (_r, p) =>
    (db.consents || []).filter((c) => c.participant_id === p[0])],
  ['GET', /^\/participants\/([^/]+)\/timeline$/, (_r, p) => {
    const row = scoped('participants').find((x) => x.id === p[0])
    if (!row) throw new DemoError(404, 'Participant not found')
    const events: Row[] = []
    if (row.enrolled_on) {
      events.push({ at: row.enrolled_on, kind: 'enrolment', title: 'Enrolled', detail: `Code ${row.participant_code}` })
    }
    ;(db.visits || []).filter((v) => v.participant_id === p[0]).forEach((v) =>
      events.push({ at: v.completed_at || v.scheduled_for, kind: 'visit', title: v.visit_code, detail: v.status }))
    ;(db.submissions || []).filter((s) => s.participant_id === p[0]).forEach((s) =>
      events.push({ at: s.collected_at, kind: 'submission', title: 'Questionnaire completed',
        detail: `${Object.keys(s.data || {}).length} responses` }))
    ;(db.specimens || []).filter((s) => s.participant_id === p[0]).forEach((s) =>
      events.push({ at: s.collected_at, kind: 'specimen', title: `Specimen ${s.specimen_code}`,
        detail: `${s.specimen_type} · ${s.status}` }))
    ;(db.test_results || []).filter((x) => x.participant_id === p[0] && x.released_at).forEach((x) =>
      events.push({ at: x.released_at, kind: 'result', title: x.analyte,
        detail: x.value_text || `${x.value_numeric ?? ''} ${x.unit || ''}`.trim() }))
    return {
      participant: { id: row.id, code: row.participant_code, status: row.status },
      events: events.filter((e) => e.at).sort((a, b) => String(a.at).localeCompare(String(b.at))),
    }
  }],

  /* instruments */
  ['GET', /^\/instruments$/, (r) => {
    const study = r.query.get('study_id')
    return scoped('instruments').filter((i) => !study || i.study_id === study)
  }],
  ['POST', /^\/instruments$/, (r) => {
    const row = {
      id: uid(), organization_id: orgId(), version: 1, status: 'draft',
      sections: [], locales: ['en'], primary_locale: 'en', ...r.body,
    }
    delete (row as any).questions
    db.instruments.unshift(row)
    ;(r.body.questions || []).forEach((q: Row, i: number) =>
      db.questions.push({ id: uid(), instrument_id: row.id, order_index: i, ...q }))
    commit(); return { ...row, questions: questionsFor(row.id) }
  }],
  ['GET', /^\/instruments\/([^/]+)$/, (_r, p) => {
    const i = scoped('instruments').find((x) => x.id === p[0])
    if (!i) throw new DemoError(404, 'Instrument not found')
    return { ...i, questions: questionsFor(i.id) }
  }],
  ['POST', /^\/instruments\/([^/]+)\/questions$/, (r, p) => {
    const i = scoped('instruments').find((x) => x.id === p[0])
    if (!i) throw new DemoError(404, 'Instrument not found')
    const row = {
      id: uid(), instrument_id: i.id,
      order_index: r.body.order_index ?? questionsFor(i.id).length,
      section: null, hint: {}, options: [], required: false, validation: {},
      condition: null, calculation: null, researcher_note: null, ...r.body,
    }
    db.questions.push(row); commit(); return row
  }],
  ['DELETE', /^\/instruments\/([^/]+)\/questions\/([^/]+)$/, (_r, p) => {
    db.questions = db.questions.filter((q) => q.id !== p[1]); commit(); return undefined
  }],
  ['POST', /^\/instruments\/([^/]+)\/publish$/, (_r, p) => {
    const i = scoped('instruments').find((x) => x.id === p[0])
    if (!i) throw new DemoError(404, 'Instrument not found')
    // RULE: endpoints/instruments.py — every question needs a label in every locale.
    const missing = new Set<string>()
    for (const q of questionsFor(i.id)) {
      for (const loc of i.locales) if (!(q.label || {})[loc]) missing.add(q.code)
    }
    if (missing.size) {
      const list = [...missing].sort().slice(0, 5).join(', ')
      throw new DemoError(400, `${missing.size} question(s) missing a translation: ${list}`)
    }
    i.status = 'published'; commit(); return i
  }],
  ['GET', /^\/instruments\/([^/]+)\/dictionary$/, (_r, p) => {
    const i = scoped('instruments').find((x) => x.id === p[0])
    if (!i) throw new DemoError(404, 'Instrument not found')
    return {
      instrument: i.code, version: i.version,
      variables: questionsFor(i.id).map((q) => ({
        name: q.code,
        label: (q.label || {})[i.primary_locale] || Object.values(q.label || {})[0] || '',
        type: q.type, required: q.required,
        values: (q.options || []).map((o: Row) => ({
          code: o.value, label: (o.label || {})[i.primary_locale],
        })),
        validation: q.validation, derived_from: q.calculation, shown_when: q.condition,
      })),
    }
  }],

  /* submissions */
  ['GET', /^\/submissions$/, (r) => {
    let rows = scoped('submissions')
    for (const key of ['study_id', 'instrument_id', 'participant_id']) {
      const v = r.query.get(key)
      if (v) rows = rows.filter((x) => x[key] === v)
    }
    return rows.slice().sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
      .slice(0, Number(r.query.get('limit') || 200))
  }],
  ['POST', /^\/submissions$/, (r) => {
    const inst = scoped('instruments').find((i) => i.id === r.body.instrument_id)
    if (!inst) throw new DemoError(404, 'Instrument not found')
    // RULE: a replayed client_reference returns the original, so an offline
    // device that retries after a dropped connection cannot duplicate a record.
    if (r.body.client_reference) {
      const existing = scoped('submissions').find((s) => s.device_id === r.body.client_reference)
      if (existing) return existing
    }
    // RULE: required and range violations are flagged on write, not silently stored.
    const flags: Row[] = []
    for (const q of questionsFor(inst.id)) {
      const v = (r.body.data || {})[q.code]
      if (q.required && (v === undefined || v === '' || (Array.isArray(v) && !v.length))) {
        flags.push({ code: q.code, rule: 'required', message: 'Required answer missing' })
      }
      if (typeof v === 'number') {
        const rules = q.validation || {}
        if (rules.min !== undefined && v < rules.min) flags.push({ code: q.code, rule: 'min', message: `Below minimum ${rules.min}` })
        if (rules.max !== undefined && v > rules.max) flags.push({ code: q.code, rule: 'max', message: `Above maximum ${rules.max}` })
      }
    }
    const row = {
      id: uid(), organization_id: orgId(), study_id: r.body.study_id,
      participant_id: r.body.participant_id ?? null, visit_id: r.body.visit_id ?? null,
      instrument_id: inst.id, instrument_version: inst.version,
      collected_at: r.body.collected_at || nowIso(), received_at: nowIso(),
      device_id: r.body.client_reference || r.body.device_id || null,
      duration_seconds: r.body.duration_seconds ?? null,
      locale: r.body.locale || inst.primary_locale,
      status: flags.length ? 'flagged' : 'received',
      data: r.body.data || {}, flags, created_at: nowIso(),
    }
    db.submissions.unshift(row); commit(); return row
  }],

  /* qualitative */
  ['GET', /^\/qualitative\/sessions$/, (r) => {
    const kind = r.query.get('kind'); const study = r.query.get('study_id')
    return scoped('qual_sessions')
      .filter((s) => (!kind || s.kind === kind) && (!study || s.study_id === study))
      .slice().sort((a, b) => String(b.conducted_on || '').localeCompare(String(a.conducted_on || '')))
  }],
  ['POST', /^\/qualitative\/sessions$/, (r) => {
    const kind = r.body.kind
    const n = scoped('qual_sessions').filter((s) => s.kind === kind).length
    const row = {
      id: uid(), organization_id: orgId(),
      code: r.body.code || `${String(kind).toUpperCase()}-${String(n + 1).padStart(3, '0')}`,
      status: 'planned', conducted_on: r.body.conducted_on || today(),
      duration_seconds: null, site_id: r.body.site_id ?? null, summary: r.body.summary ?? null,
      locale: r.body.locale || 'en', ...r.body,
    }
    db.qual_sessions.unshift(row); commit(); return row
  }],
  ['GET', /^\/qualitative\/sessions\/([^/]+)$/, (_r, p) => {
    const s = scoped('qual_sessions').find((x) => x.id === p[0])
    if (!s) throw new DemoError(404, 'Session not found')
    return s
  }],
  ['GET', /^\/qualitative\/sessions\/([^/]+)\/transcript$/, (_r, p) => {
    const t = (db.transcripts || []).filter((x) => x.session_id === p[0])
      .sort((a, b) => a.version - b.version).pop()
    if (!t) return []
    return (db.transcript_turns || []).filter((x) => x.transcript_id === t.id)
      .sort((a, b) => a.order_index - b.order_index)
  }],
  ['GET', /^\/qualitative\/sessions\/([^/]+)\/photos$/, (_r, p) =>
    (db.photos || []).filter((x) => x.session_id === p[0]).sort((a, b) => a.sequence - b.sequence)],
  ['POST', /^\/qualitative\/photos$/, (r) => {
    const s = scoped('qual_sessions').find((x) => x.id === r.body.session_id)
    if (!s) throw new DemoError(404, 'Session not found')
    const seq = (db.photos || []).filter((x) => x.session_id === s.id).length + 1
    // RULE: an image showing identifiable people goes to review regardless of
    // what the client asked for.
    const row = {
      id: uid(), session_id: s.id, participant_id: r.body.participant_id ?? null,
      sequence: seq, prompts: {}, file_path: null, ...r.body,
      status: r.body.contains_people ? 'review' : 'submitted',
    }
    db.photos.push(row); commit(); return row
  }],
  ['POST', /^\/qualitative\/photos\/([^/]+)\/review$/, (r, p) => {
    const photo = (db.photos || []).find((x) => x.id === p[0])
    if (!photo) throw new DemoError(404, 'Photo not found')
    const approve = !!r.body?.approve
    // RULE: cannot approve a photo of people without recorded display consent.
    if (approve && photo.contains_people && !photo.consent_for_display) {
      throw new DemoError(400, 'Cannot approve: the photo shows people and display consent is absent')
    }
    photo.status = approve ? 'approved' : 'withheld'
    photo.review_notes = r.body?.notes ?? null
    commit(); return photo
  }],
  ['GET', /^\/qualitative\/codes$/, () => db.codes || []],

  /* lab */
  ['GET', /^\/lab\/specimens$/, (r) => {
    let rows = scoped('specimens')
    for (const key of ['study_id', 'participant_id', 'status']) {
      const v = r.query.get(key); if (v) rows = rows.filter((x) => x[key] === v)
    }
    return rows.slice().sort((a, b) => String(b.collected_at || '').localeCompare(String(a.collected_at || '')))
      .slice(0, Number(r.query.get('limit') || 200))
  }],
  ['POST', /^\/lab\/specimens$/, (r) => {
    const n = scoped('specimens').length
    const code = r.body.specimen_code || `SPC-26-${String(4000 + n + 1).padStart(5, '0')}`
    const at = r.body.collected_at || nowIso()
    const row = {
      id: uid(), organization_id: orgId(), specimen_code: code,
      participant_id: r.body.participant_id ?? null, study_id: r.body.study_id ?? null,
      specimen_type: r.body.specimen_type, container: r.body.container ?? null,
      volume_ml: r.body.volume_ml ?? null, collected_at: at, status: 'collected',
      storage_location: r.body.storage_location ?? null, integrity_flag: null,
    }
    db.specimens.unshift(row)
    db.custody_events.push({
      id: uid(), specimen_id: row.id, event_type: 'collected', occurred_at: at,
      location: row.storage_location, temperature_c: null, shipment_code: null, notes: null,
    })
    commit(); return row
  }],
  ['GET', /^\/lab\/specimens\/([^/]+)\/custody$/, (_r, p) =>
    (db.custody_events || []).filter((e) => e.specimen_id === p[0])
      .sort((a, b) => String(a.occurred_at).localeCompare(String(b.occurred_at)))],
  ['POST', /^\/lab\/specimens\/([^/]+)\/custody$/, (r, p) => {
    const s = scoped('specimens').find((x) => x.id === p[0])
    if (!s) throw new DemoError(404, 'Specimen not found')
    db.custody_events.push({
      id: uid(), specimen_id: s.id, event_type: r.body.event_type, occurred_at: nowIso(),
      location: r.body.location ?? null, temperature_c: r.body.temperature_c ?? null,
      shipment_code: r.body.shipment_code ?? null, notes: r.body.notes ?? null,
    })
    const map: Record<string, string> = {
      received: 'received', accessioned: 'received', processed: 'processed',
      stored: 'stored', added_to_run: 'in_analysis', held: 'held',
      discarded: 'discarded', shipped: 'in_transit',
    }
    if (map[r.body.event_type]) s.status = map[r.body.event_type]
    if (r.body.location) s.storage_location = r.body.location
    commit(); return { ok: true, status: s.status }
  }],
  ['GET', /^\/lab\/runs$/, () => scoped('assay_runs')],
  ['POST', /^\/lab\/runs$/, (r) => {
    const n = scoped('assay_runs').length
    const row = {
      id: uid(), organization_id: orgId(),
      run_code: r.body.run_code || `RUN-2611-${String(n + 1).padStart(3, '0')}`,
      assay_name: r.body.assay_name, status: 'in_progress', started_at: nowIso(),
      completed_at: null, specimen_count: 0, reagent_lot: r.body.reagent_lot ?? null,
      qc_passed: null,
    }
    db.assay_runs.unshift(row); commit(); return row
  }],
  ['GET', /^\/lab\/runs\/([^/]+)\/results$/, (_r, p) =>
    (db.test_results || []).filter((x) => x.run_id === p[0])],
  ['POST', /^\/lab\/results$/, (r) => {
    const run = scoped('assay_runs').find((x) => x.id === r.body.run_id)
    if (!run) throw new DemoError(404, 'Run not found')
    let participantId = r.body.participant_id ?? null
    if (!participantId && r.body.specimen_id) {
      participantId = (db.specimens || []).find((s) => s.id === r.body.specimen_id)?.participant_id ?? null
    }
    const row = {
      id: uid(), run_id: run.id, specimen_id: r.body.specimen_id ?? null,
      participant_id: participantId, analyte: r.body.analyte,
      value_numeric: r.body.value_numeric ?? null, value_text: r.body.value_text ?? null,
      unit: r.body.unit ?? null, interpretation: r.body.interpretation ?? null,
      is_critical: !!r.body.is_critical, status: 'entered',
      well_position: r.body.well_position ?? null,
      entered_by_id: currentUserId, verified_by_id: null, released_at: null,
    }
    db.test_results.push(row)
    run.specimen_count = (db.test_results || []).filter((x) => x.run_id === run.id).length
    commit(); return row
  }],
  ['POST', /^\/lab\/results\/([^/]+)\/release$/, (_r, p) => {
    const res = (db.test_results || []).find((x) => x.id === p[0])
    if (!res) throw new DemoError(404, 'Result not found')
    // RULE: whoever entered a result may not release it.
    if (res.entered_by_id === currentUserId) {
      throw new DemoError(400, 'A second person must verify and release a result')
    }
    res.status = 'released'; res.verified_by_id = currentUserId; res.released_at = nowIso()
    commit(); return res
  }],
  ['GET', /^\/lab\/inventory$/, () =>
    scoped('inventory_items').slice().sort((a, b) => a.name.localeCompare(b.name))],
  ['POST', /^\/lab\/inventory$/, (r) => {
    const row = { id: uid(), organization_id: orgId(), ...r.body }
    db.inventory_items.push(row); commit(); return row
  }],
  ['POST', /^\/lab\/inventory\/([^/]+)\/adjust$/, (r, p) => {
    const item = scoped('inventory_items').find((x) => x.id === p[0])
    if (!item) throw new DemoError(404, 'Item not found')
    // RULE: stock cannot be driven below zero.
    if (item.quantity + r.body.delta < 0) throw new DemoError(400, 'That would take stock below zero')
    item.quantity += r.body.delta
    db.stock_movements.push({
      id: uid(), item_id: item.id, delta: r.body.delta, reason: r.body.reason,
      reference: r.body.reference ?? null, occurred_at: nowIso(),
    })
    commit(); return item
  }],
  ['GET', /^\/lab\/inventory\/alerts$/, () => {
    const alerts: Row[] = []
    for (const item of scoped('inventory_items')) {
      const cover = daysCover(item)
      const lead = item.lead_time_days || 0
      const expiring = item.expiry_date &&
        (new Date(item.expiry_date).getTime() - Date.now()) / 86400_000 <= 90
      let level: string | null = null
      if (cover !== null && cover <= lead) level = 'critical'
      else if (item.quantity <= item.minimum_quantity) level = 'low'
      else if (expiring) level = 'expiring'
      if (!level) continue
      alerts.push({
        item_id: item.id, name: item.name, level, quantity: item.quantity,
        unit: item.unit, days_cover: cover, lead_time_days: item.lead_time_days,
        expiry_date: item.expiry_date,
      })
    }
    return alerts
  }],

  /* analysis */
  ['GET', /^\/analysis\/overview$/, () => {
    const studies = scoped('studies')
    const active = studies.filter((s) => s.status === 'active')
    const since = Date.now() - 30 * 86400_000
    const parts = scoped('participants')
    const subs = scoped('submissions')
    const grants = scoped('grants')
    const awarded = grants.filter((g) => ['active', 'closing'].includes(g.status))
      .reduce((t, g) => t + g.amount, 0)
    const spent = scoped('expenses').filter((e) => !e.is_committed).reduce((t, e) => t + e.amount, 0)
    const sessions = scoped('qual_sessions')
    const target = active.reduce((t, s) => t + (s.target_enrollment || 0), 0)
    const expiring = scoped('compliance_documents').filter((c) =>
      c.expires_on && (new Date(c.expires_on).getTime() - Date.now()) / 86400_000 <= 90).length
    return {
      generated_at: nowIso(),
      studies: { total: studies.length, active: active.length },
      participants: {
        enrolled: parts.length, target,
        percent: target ? Math.round((parts.length / target) * 1000) / 10 : null,
        new_30d: parts.filter((p) => new Date(p.created_at || 0).getTime() >= since).length,
      },
      data_collection: {
        submissions: subs.length,
        submissions_30d: subs.filter((s) => new Date(s.created_at || 0).getTime() >= since).length,
        instruments: scoped('instruments').length,
      },
      qualitative: {
        sessions: sessions.length,
        idi: sessions.filter((s) => s.kind === 'idi').length,
        fgd: sessions.filter((s) => s.kind === 'fgd').length,
        photovoice: sessions.filter((s) => s.kind === 'photovoice').length,
        photos: (db.photos || []).length,
      },
      lab: {
        specimens: scoped('specimens').length,
        in_analysis: scoped('specimens').filter((s) => s.status === 'in_analysis').length,
        runs: scoped('assay_runs').length,
        low_stock: scoped('inventory_items').filter((i) => i.quantity <= i.minimum_quantity).length,
      },
      operations: {
        grants: grants.length, awarded, spent,
        percent_spent: awarded ? Math.round((spent / awarded) * 1000) / 10 : null,
        staff: db.users.filter((u) => u.organization_id === orgId()).length,
        compliance_expiring_90d: expiring,
      },
    }
  }],
  ['GET', /^\/analysis\/enrollment$/, (r) => {
    const study = r.query.get('study_id')
    const buckets: Record<string, number> = {}
    scoped('participants')
      .filter((p) => p.enrolled_on && (!study || p.study_id === study))
      .forEach((p) => {
        const k = String(p.enrolled_on).slice(0, 7)
        buckets[k] = (buckets[k] || 0) + 1
      })
    let running = 0
    return Object.keys(buckets).sort().map((month) => {
      running += buckets[month]
      return { month, new: buckets[month], cumulative: running }
    })
  }],
  ['GET', /^\/analysis\/breakdown$/, (r) => {
    const field = r.query.get('field') || 'education'
    const minCell = Number(r.query.get('min_cell') || MIN_CELL)
    const study = r.query.get('study_id')
    const counts: Record<string, number> = {}
    scoped('participants').filter((p) => !study || p.study_id === study).forEach((p) => {
      const v = (p.demographics || {})[field]
      const k = v === undefined || v === null ? 'not recorded' : String(v)
      counts[k] = (counts[k] || 0) + 1
    })
    const total = Object.values(counts).reduce((a, b) => a + b, 0)
    const { values, suppressed } = suppress(counts, minCell)
    return { field, total, min_cell: minCell, values, suppressed_cells: suppressed }
  }],
  ['GET', /^\/analysis\/responses$/, (r) => {
    const instrumentId = r.query.get('instrument_id')!
    const code = r.query.get('question_code')!
    const minCell = Number(r.query.get('min_cell') || MIN_CELL)
    const counts: Record<string, number> = {}
    scoped('submissions').filter((s) => s.instrument_id === instrumentId).forEach((s) => {
      const v = (s.data || {})[code]
      if (v === undefined || v === null) return
      for (const one of Array.isArray(v) ? v : [v]) {
        counts[String(one)] = (counts[String(one)] || 0) + 1
      }
    })
    const { values } = suppress(counts, minCell)
    return {
      question_code: code,
      responses: Object.values(counts).reduce((a, b) => a + b, 0),
      min_cell: minCell, values,
    }
  }],
  ['GET', /^\/analysis\/export\/anonymised$/, (r) => {
    const study = r.query.get('study_id')!
    const drop = new Set((r.query.get('drop') || '').split(',').map((s) => s.trim()).filter(Boolean))
    const mapping = new Map<string, number>()
    const data = scoped('submissions').filter((s) => s.study_id === study).map((s) => {
      const pid = s.participant_id || 'unknown'
      if (!mapping.has(pid)) mapping.set(pid, mapping.size + 1)
      const row: Row = {
        record: mapping.get(pid),
        instrument_version: s.instrument_version,
        collected_month: s.collected_at ? String(s.collected_at).slice(0, 7) : null,
      }
      for (const [k, v] of Object.entries(s.data || {})) {
        if (drop.has(k)) continue
        // RULE: long free text can re-identify, so it never leaves in a row export.
        if (typeof v === 'string' && v.length > 60) continue
        row[k] = v
      }
      return row
    })
    return {
      study_id: study, rows: data.length,
      notes: [
        'Participant codes replaced with a per-export sequence number',
        'Free text longer than 60 characters removed',
        'Re-identification requires the key, which is not included',
      ],
      data,
    }
  }],
]

export async function demoRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  const [rawPath, qs] = path.split('?')
  const req: Req = { method, path: rawPath, query: new URLSearchParams(qs || ''), body }
  for (const [verb, pattern, handler] of routes) {
    if (verb !== method) continue
    const m = rawPath.match(pattern)
    if (!m) continue
    // a touch of latency so loading states are visible, as they would be for real
    await new Promise((r) => setTimeout(r, 60))
    return handler(req, m.slice(1)) as T
  }
  throw new DemoError(404, `No demo handler for ${method} ${rawPath}`)
}

/** Restore the session after a reload, since there is no server to ask. */
export function restoreDemoSession(token: string | null) {
  if (token?.startsWith('demo.')) currentUserId = token.slice(5)
}
