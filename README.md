# Oona by AIMCorp

A research platform for health research organisations — studies, participants,
questionnaires, qualitative work, laboratory and operations in one system.

Oona is the **base platform**. AIMCorp deploys it per organisation, enables the
modules that client needs, and builds custom features on top. Nothing in the
codebase names a particular client.

> **Work in progress.** Enough is built to be genuinely useful and to demo
> honestly; a lot is not. See *What works* and *What does not* below, and
> [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full list.

---

## Live demo

**https://sasaigoli05.github.io/oona/** — sign in with `demo@oona.health` / `oona-demo`

The published demo is the same React client built in demo mode: the whole data
layer runs in your browser against a snapshot of the seed, because GitHub Pages
serves files and cannot run the FastAPI backend. Everything is editable and
changes persist in your browser only, with a **Reset demo data** button in the
banner. The server-side rules are re-implemented in `frontend/src/demo/localApi.ts`
and marked `RULE:` so the demo refuses exactly what the real API refuses.

Regenerate the snapshot after changing the seed:

```bash
cd backend && ./.venv/bin/python -m app.seed.export_static
```

---

## Run it

Two processes. Both must be running.

```bash
# 1. API — http://localhost:8000  (interactive docs at /docs)
cd backend
python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt
./.venv/bin/python -m app.seed.demo --reset
./.venv/bin/uvicorn app.main:app --reload --port 8000
```

```bash
# 2. Client — http://localhost:5173
cd frontend
npm install && npm run dev
```

In Claude Code, `.claude/launch.json` defines `oona-api` and `oona-app`.

### Test logins

| Email | Password | What you get |
|---|---|---|
| `demo@oona.health` | `oona-demo` | A populated example tenant — Public Health Research Institute of India |
| `admin@oona.health` | `oona-admin` | An empty organisation — the blank slate a new client starts from |

The demo tenant is seeded with three studies, 180 participants, two
questionnaires, an IDI, a focus group, a photovoice project with five images,
48 specimens with chain of custody, assay results, inventory with real stock
movements, four funding sources, partners and compliance documents. All of it
synthetic.

**Naming.** Every proper noun in the seed is deliberately `Example …` — Example
Study 1, Example Investigator, Example Site 3, Example Funder A, `SAMPLE-0001`.
There are no invented people, villages, funders or partner organisations, so
nothing here can be mistaken for a real person, place or award. Clinical and
technical terms are real (hrHPV, cervical swab, haemoglobin, ASHA worker),
because the indicators computed from them have to mean something.

To re-brand the demo tenant, change `DEMO_ORG` at the top of
`backend/app/seed/demo.py`. That is the only place an organisation is named.

---

## What works today

Real features, backed by a database, not mockups.

| Area | What you can actually do |
|---|---|
| **Studies** | Create a study with a visit schedule, arms, ethics reference and target enrolment |
| **Participants** | Enrol with an auto-generated research code, record consent per purpose, view a cross-module timeline |
| **Questionnaires** | Build a form question by question — choice, number, text, date, scale, calculated — with options, ranges, skip logic and per-language labels; publishing is blocked until every question is translated; the data dictionary is generated |
| **Data entry** | Fill a questionnaire rendered from its definition, with live skip logic and range validation. **Works offline**: the response is saved to the device first, queued, and sent automatically when the connection returns. Retries are idempotent, so a dropped connection cannot create duplicates |
| **Interviews & groups** | Record IDI, FGD and key-informant sessions; read a speaker-separated transcript with the original language beside the translation |
| **Photovoice** | Run a project, record participant images with their own captions, narrative and SHOWeD prompts. An image showing identifiable people is forced into review and **cannot** be approved for display without recorded consent |
| **Laboratory** | Log specimens linked to participants, append chain-of-custody events, start assay runs, enter results, and release them — release is refused if the same person entered the result |
| **Inventory** | Track stock with lot numbers and expiry, record movements, and get days-of-cover computed from the last 60 days of real consumption against supplier lead time |
| **Analysis** | Participant breakdowns and answer distributions with **small-cell suppression** applied server-side, plus an anonymised CSV export |
| **Indicators** | Manuscript figures: STROBE-style participant flow, prevalence with **95% Wilson confidence intervals**, a stratified comparison with risk difference and prevalence ratio, item completeness that respects skip logic, laboratory turnaround and recruitment rate — plus a generated results paragraph |
| **Field app** | A phone emulator in a side pane that runs the real questionnaire definitions, skip logic and offline queue. Aeroplane mode holds a response on the device; turning it off syncs, and the dashboard moves while you watch |
| **Organisation** | Projects, funding sources, partners and subawards, people and roles, compliance documents with expiry |
| **Dashboard** | Live aggregates across every module from one source of truth |

### Four things worth demoing specifically

**Offline data entry.** Open *Data entry*, fill a form, turn off the network,
save. It reports *Saved on this device*. Reconnect and it syncs on its own.
A field researcher can work for days without coverage.

**Indicators for a manuscript.** Open *Indicators*. Every binary question in a
published questionnaire becomes a prevalence estimate with a Wilson interval
automatically — build a new form and it joins the list with no code change. The
results paragraph is generated from the same computation as the tables, so the
prose cannot drift from the numbers.

**The field app.** Click *Field app* in the sidebar. Turn on aeroplane mode,
fill a questionnaire, and watch it held on the device; turn it off and the
dashboard totals and confidence intervals move without a reload.

**Disclosure control.** Open *Analysis* and drop the suppression threshold.
Groups smaller than the threshold are withheld, not rounded — and if only one
group would be suppressed, a second is withheld too, because otherwise the
first is recoverable by subtraction. That is what makes a summary safe to hand
to a community.

---

## What does not work yet

- **No AI.** Transcription, translation, coding suggestions and investigation
  are designed and shown in `prototypes/`, but the application has none.
- **No file upload** — photovoice records captions and consent, not images.
  Audio is not uploaded either.
- **No migrations.** The schema is created on startup. Alembic goes in before
  any real deployment.
- **No background jobs, email or messaging.**
- **Security is development-grade.** PBKDF2 hashing, a default `SECRET_KEY`,
  no rate limiting. Not ready for real participant data.

---

## Layout

```
backend/     FastAPI + SQLAlchemy — the API and the data model
frontend/    React + TypeScript + Vite — the client
docs/        ARCHITECTURE.md (read this before building) + scope document
prototypes/  static HTML design reference, including screens not yet built
deck/        pitch deck
tools/       generators for the static prototypes
```

`prototypes/` is **design reference, not the product**. It shows where the
platform is going — agentic analysis, specimen tracking at full fidelity,
grant and finance screens — and is useful for showing a client the direction.
The running application is `backend/` + `frontend/`.

---

## Adding a feature

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) has the full walkthrough. Short
version — a feature is a vertical slice:

1. Model in `backend/app/models/<domain>.py`
2. Schema in `backend/app/schemas/__init__.py`
3. Endpoint in `backend/app/api/v1/endpoints/`, mounted in `router.py`
4. Seed rows in `backend/app/seed/demo.py`
5. Types in `frontend/src/lib/api.ts`
6. Screen in `frontend/src/modules/`, routed in `App.tsx`, linked in `AppShell.tsx`

**The one rule:** every query filters on `organization_id`. Tenancy is a
column, not a deployment boundary, and there is no second safety net.
