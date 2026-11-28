# Oona — architecture

Oona is a **base platform**. AIMCorp deploys one codebase per client and
switches modules on per organisation; nothing in the code names a particular
client. This document is the map you need before adding a feature.

```
oona/
  backend/            FastAPI + SQLAlchemy  (the API and the data model)
  frontend/           React + TypeScript + Vite  (the client)
  prototypes/         static HTML design reference — not the product
  docs/               scope document and this file
  deck/               pitch deck
  tools/              generators for the static prototypes
```

---

## The one rule: tenancy is a column

Every table carries `organization_id`. One install serves several
organisations, so **every query filters on it**. That is why list endpoints
depend on `get_current_org` rather than reading an id from the request:

```python
@router.get("", response_model=list[StudyOut])
def list_studies(org: Organization = Depends(get_current_org), db: Session = Depends(get_db)):
    return db.query(Study).filter(Study.organization_id == org.id).all()
```

An endpoint that forgets this leaks one client's data to another. There is no
second safety net, so it is the first thing to check in review.

### Per-tenant customisation

`Organization` holds everything that differs between clients — name, country,
timezone, currency, locales, colour, and `enabled_modules`. A module a tenant
has not enabled is hidden from navigation and refused by the API
(`require_module("lab")`). That is the mechanism for "same platform,
different organisations".

---

## Backend layout

```
backend/app/
  core/
    config.py       settings, all env-overridable
    database.py     engine, session, get_db
    security.py     password hashing, JWT issue/verify
    deps.py         get_current_user, get_current_org, require_module
  models/           SQLAlchemy — one file per domain
    base.py         Base, TimestampMixin, OrgScopedMixin
    tenancy.py      Organization, User, Role, AVAILABLE_MODULES
    research.py     Study, Site, Participant, Consent, Visit
    instruments.py  Instrument, Question, Submission
    qualitative.py  QualSession (IDI/FGD/photovoice), Transcript, Photo, codes
    lab.py          Specimen, Aliquot, CustodyEvent, AssayRun, TestResult, Inventory
    operations.py   Grant, Deliverable, BudgetLine, Expense, Partner, Compliance
  schemas/          Pydantic request and response shapes
  api/v1/
    router.py       mounts every endpoint module
    endpoints/      one file per domain
  services/
    aggregate.py    small-cell suppression, anonymised export
    dashboard.py    the aggregates the front page is built from
  seed/demo.py      two tenants: an empty one and a populated demo
```

### Design decisions worth knowing

**Answers are JSON, not columns.** `Submission.data` is a dict keyed by
question code. Instruments are user-defined, so a column per question is
impossible. Validation happens against the `Question` definition on write.

**Append-only where it matters.** `CustodyEvent` has no update path — a
correction is a new event with a reason. The same principle applies to consent
and to released results.

**Consent is per purpose and per channel**, with a validity window, and is
checked at the point an action happens rather than once at enrolment.

**Second-person release.** `POST /lab/results/{id}/release` refuses if the
releasing user is the one who entered the result. Controls like this live in
the endpoint, not in the UI, so they cannot be clicked past.

---

## Frontend layout

```
frontend/src/
  lib/
    api.ts          typed fetch client — the only place that knows about auth
    session.tsx     SessionProvider, useSession, moduleEnabled
    offline.ts      the device queue
  components/ui/    Card, Kpi, Field, Modal, Pip, useAsync, formatters
  layouts/AppShell  navigation, online/offline banner, sync button
  modules/          one file per feature screen
  styles/tokens.css design system, ported from the prototypes
```

`useAsync` is a deliberately small data loader. If this grows, replace it with
TanStack Query rather than adding to it.

### Offline data entry

`lib/offline.ts` is the important file. A completed form is written to
`localStorage` **before** any network call, and only removed once the server
confirms receipt. `client_reference` makes the POST idempotent, so a retry
after a dropped connection returns the original record instead of creating a
duplicate — verified behaviour, not an intention.

`navigator.onLine` drives the banner and an automatic flush on reconnect.

---

## Adding a feature

A feature is a vertical slice. Doing it in this order keeps each step testable.

1. **Model** — add or extend a class in `backend/app/models/<domain>.py`.
   Inherit `OrgScopedMixin` unless it hangs off something that already does.
   Export it from `models/__init__.py`.

2. **Schema** — request and response models in `backend/app/schemas/__init__.py`.
   Response models inherit `ORMModel` so they read from SQLAlchemy objects.

3. **Endpoint** — a router in `backend/app/api/v1/endpoints/`, mounted in
   `router.py`. Depend on `get_current_org`. Put business rules here, not in
   the client.

4. **Seed** — add realistic rows to `backend/app/seed/demo.py` so the feature
   has something to show. Re-run with `--reset`.

5. **Client types** — add the interface to `frontend/src/lib/api.ts`.

6. **Module** — a new file in `frontend/src/modules/`, a route in `App.tsx`,
   a nav entry in `AppShell.tsx`. Gate it with a module key if it is optional
   per tenant.

7. **Verify** — hit the endpoint with `curl`, then click the screen. The API
   docs at `/docs` are generated, so they are free.

### Schema changes

The schema is currently created with `Base.metadata.create_all` on startup,
which is fine while the shape is still moving. Introduce Alembic before the
first real deployment — after that, every model change needs a migration.

---

## What is deliberately not built

Honest list, so nobody demos something that does not exist:

- No audio upload, transcription or translation — the qualitative data model
  supports them, the pipeline does not exist
- No image upload for photovoice; captions, narrative and consent are recorded
- No AI anywhere — the prototypes show the intended behaviour, the app has none
- No Alembic migrations, no background jobs, no email or messaging
- Password hashing is stdlib PBKDF2; move to argon2 before real users
- `SECRET_KEY` defaults to a development value and must be set in deployment
- No file storage backend, no rate limiting, no audit log table yet

---

## Running it

```bash
# API — http://localhost:8000  (docs at /docs)
cd backend && python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt
./.venv/bin/python -m app.seed.demo --reset
./.venv/bin/uvicorn app.main:app --reload --port 8000

# client — http://localhost:5173
cd frontend && npm install && npm run dev
```

The client proxies `/api` to port 8000, so both must be running.

Default database is SQLite at `backend/oona.db`. Point `OONA_DATABASE_URL` at
Postgres for anything shared.
