# Oona by AIMCorp — Phase 0 deliverables

Concept prototypes, product architecture and pitch material for **Oona**, a research
technology platform for women's health, community health and global health research.

> **Nothing here is production software.** There is no backend, database, encrypted local
> store, messaging provider, literature retrieval or AI agent behind these screens. All
> research data is synthetic. Where a screen shows something that does not exist yet, it
> says so on the screen.

---

## The three deliverables

| | What | Where |
|---|---|---|
| **A** | Five HTML concept prototypes + design system | [`prototypes/index.html`](prototypes/index.html) |
| **B** | Technical and product scope document | [`docs/Oona-Technical-Scope.docx`](docs/Oona-Technical-Scope.docx) |
| **C** | Pitch deck (19 slides) | [`deck/Oona-Pitch-Deck.pptx`](deck/Oona-Pitch-Deck.pptx) |

They are three representations of one product vision, built in that order —
the prototypes informed the scope document, and the deck uses screenshots of the
prototypes rather than mockups of them.

---

## Running the prototypes

The screens share `assets/oona.css`, `assets/oona.js` and `assets/shell.js`, so they need
to be served over HTTP rather than opened from the filesystem:

```bash
python3 -m http.server 4173 --directory prototypes
```

Then open <http://localhost:4173>. In Claude Code, `.claude/launch.json` defines the same
server as `oona-prototypes`.

### The five screens

| # | Screen | What it argues |
|---|---|---|
| 01 | [Study Command Center](prototypes/01-study-command-center.html) | A study's state answered at a glance, with intelligence on the front page rather than in a separate tab |
| 02 | [Intelligence & Investigate](prototypes/02-oona-intelligence-investigate.html) | The contract an agentic analysis must honour: trace, model comparison, triangulation, contradictory evidence, limitations, provenance, human decision |
| 03 | [Oona Listen](prototypes/03-oona-listen.html) | Qualitative data as research data — parallel languages, redaction, human-validated coding, themes that trace to timestamps |
| 04 | [Collect & Field](prototypes/04-oona-collect-field.html) | The four questions a field researcher always has, and synchronisation you can audit |
| 05 | [Participant Journey](prototypes/05-participant-journey.html) | A participant as a timeline across four channels, with consent, referrals, rules and an audit trail on one record |

`Rules`, `Network`, `Connect`, `Vault`, `Library` and `Community` appear in the navigation
and in the scope document, and are referenced from the screens above where they do real
work — but they are deliberately not prototyped, so the five screens stay sharp.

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
