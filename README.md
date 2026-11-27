# Oona by AIMCorp — Phase 0 deliverables

Concept prototypes, product architecture and pitch material for **Oona**, a research
technology platform for women's health, community health and global health research.

> **Nothing here is production software.** There is no backend, database, encrypted local
> store, messaging provider, literature retrieval or AI agent behind these screens. All
> research data is synthetic. Where a screen shows something that does not exist yet, it
> says so on the screen.

---

## What this is

**One platform, three workspaces** — because a research organisation runs a study, a laboratory
and an institution, and today those live in a survey tool, a spreadsheet and an accounting package.
The thesis: *the one place where a participant, their specimen, and the grant that funded both are
the same record.*

| | What | Where |
|---|---|---|
| **A** | 23 prototype screens across 3 workspaces | [`prototypes/index.html`](prototypes/index.html) |
| **B** | Technical and product scope document | [`docs/Oona-Technical-Scope.docx`](docs/Oona-Technical-Scope.docx) |
| **C** | Pitch deck — *covers the research layer only; predates the lab and org workspaces* | [`deck/Oona-Pitch-Deck.pptx`](deck/Oona-Pitch-Deck.pptx) |

### Organisation — 9 screens
The nonprofit management layer: portfolio, grants, budget and finance, people and effort
allocation, reporting studio, partners and subawards, compliance, field logistics, vault.

### Research — 8 screens
Study command center, Intelligence & Investigate, instrument builder, Listen, Collect & Field,
participant journey, rules engine, Connect.

### Laboratory — 6 screens
A full LIMS: lab home, specimen tracking with chain of custody, inventory with stock-out
forecasting, procurement, testing and results, equipment and calibration.

**Nine screens are interactive** (tabs, selection, view switching, chart hover). **Fourteen are
single realistic states** — right in a screenshot, nothing clicks. No backend, database,
encrypted store, messaging provider, literature retrieval or AI model behind any of it.

Press `/` on any screen for **Ask Oona** — a scripted cross-workspace answer showing true cost
per participant drawn from finance, lab, cohort and logistics at once.

---

## Running the prototypes

The screens share `assets/oona.css`, `assets/oona.js` and `assets/shell.js`, so serve them over
HTTP rather than opening from the filesystem:

```bash
python3 -m http.server 4173 --directory prototypes
```

Then open <http://localhost:4173>. In Claude Code, `.claude/launch.json` defines the same server
as `oona-prototypes`.

---

## How the screens are built

- **Hand-written and interactive:** `10-org-home`, `20-lab-home`, `06-instrument-builder`, plus the
  five original research screens.
- **Generated:** the 15 single-state modules come from `tools/build-modules.py` (laboratory) and
  `tools/build-modules-org.py` (organisation and remaining research), which share one page template
  and block helpers. A design-system change is a one-line edit rather than fifteen.

```bash
python3 tools/build-modules.py        # laboratory modules
python3 tools/build-modules-org.py    # organisation + research modules
```

Edit the generator, not the generated HTML — regenerating overwrites it.

---

## Design system

Defined once in [`prototypes/assets/oona.css`](prototypes/assets/oona.css) as CSS custom
properties. Light mode only.

Anchored on the supplied mark (`prototypes/Oona-Logo/MAIN.png`), cropped to
`assets/oona-mark.png` with the page white made transparent:

| Token | Value | Role |
|---|---|---|
| `--salmon` | `#F1A9AB` | the disc in the mark |
| `--blush` | `#FFE6EA` | the monogram in the mark |
| `--canvas` | `#FCF4F2` | page ground |
| `--primary` | `#B8455A` | anything a researcher can act on |
| `--deep` | `#7A2A3C` | display headings, wordmark |
| `--clay` | `#C46A3D` | qualitative evidence, community, WhatsApp |
| `--intel` | `#7E4AA0` | Oona Intelligence |

Type: **Newsreader** (display) · **Inter** (interface) · **IBM Plex Mono** (data and provenance).

### The chart palette is validated, not chosen by eye

`--series-1` … `--series-6` and the sequential rose ramp were run through the `dataviz`
skill's validator for lightness band, chroma floor, colour-vision separation and contrast
against the page. Both the categorical set and the ordinal ramp pass every check.

The worst adjacent pair sits in the ΔE 6–8 band, which is only permissible **with a second
encoding** — which is why every chart carries direct labels and a legend. Remove the labels
and the palette stops being accessible. Re-run before changing any series colour:

```bash
node scripts/validate_palette.js "#D6536B,#0F8F80,#C9821A,#6C6FD8,#5C9128,#A254B5" --mode light --surface "#FFFFFF"
```

---

## Evidence typing — the one rule that must not be relaxed

Four voices, four visual treatments, never merged (`.ev-data`, `.ev-qual`, `.ev-lit`,
`.ev-hyp` in the stylesheet):

- **Our data show** — an observed result in this dataset
- **Qualitative evidence** — coded from transcripts, researcher-confirmed
- **Published literature suggests** — external evidence, cited
- **Oona hypothesises** — a machine-generated explanation, not a result

The characteristic failure of AI analysis tools is a fluent paragraph that blends all four
into one confident voice. A researcher cannot audit, cite or defend that paragraph.

---

## What prototyping changed in the architecture

Recorded in §12 of the scope document, because these came out of drawing the screens rather
than out of a feature list:

- **Site is frequently the wrong unit of analysis.** The Ganze sub-location result in
  prototype 02 forced sub-location into the data model and made hierarchy depth a study
  configuration rather than three fixed levels.
- **"Sent" and "received" had to become distinct states.** Drawing the sync queue made a
  single "synced" state look dishonest for research data.
- **Consent had to be per purpose *and* per channel.** The WhatsApp follow-up in prototype
  05 cannot be modelled correctly with a single flag.
- **Evidence typing had to be a design-system primitive**, not a prose convention — it
  appears in four places across two screens.
- **Insights stopped being a separate product** and became the study front page.

---

## Regenerating the document and deck

Both are generated from scripts rather than hand-edited, so the brand lives in one place.
The generators are in the session scratchpad; copy them into `tools/` to keep them:

- `scope.js` — builds the .docx with `docx` (npm)
- `deck.js` — builds the .pptx with `pptxgenjs`, embedding real screenshots of the
  prototypes captured with headless Chrome

The deck's screenshots are captured at 2× device scale from the running prototype server,
so re-running the capture after a design change keeps the deck in sync with the product.

---

## Open questions carried into the next phase

From §13.2 of the scope document — these are the ones that change what gets built:

1. Who is the first buyer: a research institution, an implementing NGO, a funder-mandated
   programme, or a ministry? Each implies a different MVP.
2. Is the wedge *mixed methods in one place*, or *offline longitudinal cohort management*?
3. Does Oona host participant data, or can it operate against a partner's store?
4. What is the minimum instrument builder a real pilot study needs? (Largest estimation
   uncertainty in Phase 1.)
5. Which literature sources can be licensed with citation preservation, and at what cost?
