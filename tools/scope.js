const fs = require('fs');
const d = require('docx');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, PageOrientation,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle, PageBreak,
  ImageRun, TableOfContents, LevelFormat, Footer, PageNumber, convertInchesToTwip
} = d;

/* ── brand ───────────────────────────────────────────────────────────────── */
const DEEP = '7A2A3C', PRIMARY = 'B8455A', SALMON = 'F1A9AB', BLUSH = 'FFE6EA';
const CANVAS = 'FCF4F2', INK = '2B1E23', INK2 = '5A4A50', INK3 = '8A777E';
const LINE = 'F2E2E2', SURF2 = 'FFF7F6', CLAY = 'C46A3D', INTEL = '7E4AA0';

const CW = 9360;                                    // content width, US Letter, 1" margins
const NONE = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NOBORDER = { top: NONE, bottom: NONE, left: NONE, right: NONE };
const hair = c => ({ style: BorderStyle.SINGLE, size: 2, color: c || LINE });

/* ── text helpers ────────────────────────────────────────────────────────── */
const P = (text, o = {}) => new Paragraph({
  spacing: { before: o.before ?? 0, after: o.after ?? 120, line: o.line ?? 276 },
  alignment: o.align, indent: o.indent, border: o.border, shading: o.shading,
  keepNext: o.keepNext, pageBreakBefore: o.pageBreakBefore,
  children: (Array.isArray(text) ? text : [text]).map(t =>
    typeof t === 'string'
      ? new TextRun({ text: t, size: o.size ?? 20, color: o.color ?? INK2, font: o.font ?? 'Calibri',
                      bold: o.bold, italics: o.italics, allCaps: o.caps, characterSpacing: o.tracking })
      : t)
});
const R = (text, o = {}) => new TextRun({
  text, size: o.size ?? 20, color: o.color ?? INK2, font: o.font ?? 'Calibri',
  bold: o.bold, italics: o.italics, allCaps: o.caps, characterSpacing: o.tracking
});

const H1 = t => new Paragraph({
  heading: HeadingLevel.HEADING_1, spacing: { before: 400, after: 160 },
  children: [R(t, { size: 30, color: DEEP, bold: false, font: 'Georgia' })]
});
const H2 = t => new Paragraph({
  heading: HeadingLevel.HEADING_2, spacing: { before: 300, after: 110 }, keepNext: true,
  children: [R(t, { size: 23, color: DEEP, font: 'Georgia' })]
});
const H3 = t => new Paragraph({
  heading: HeadingLevel.HEADING_3, spacing: { before: 220, after: 80 }, keepNext: true,
  children: [R(t, { size: 20, color: PRIMARY, bold: true })]
});
const EYEBROW = t => P([R(t, { size: 15, color: INK3, bold: true, caps: true, tracking: 22 })], { after: 70 });
const LEAD = t => P([R(t, { size: 22, color: INK2, font: 'Georgia' })], { after: 180, line: 300 });
const BULLET = (t, lvl = 0) => new Paragraph({
  numbering: { reference: 'oona-bullets', level: lvl },
  spacing: { after: 70, line: 264 },
  children: (Array.isArray(t) ? t : [t]).map(x => typeof x === 'string' ? R(x) : x)
});
const RULE = () => new Paragraph({
  spacing: { before: 60, after: 160 },
  border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: SALMON } }, children: []
});

/* ── table helpers ───────────────────────────────────────────────────────── */
function cell(children, o = {}) {
  return new TableCell({
    width: { size: o.w, type: WidthType.DXA },
    margins: { top: 90, bottom: 90, left: 120, right: 120 },
    shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: 'auto' } : undefined,
    columnSpan: o.span,
    verticalAlign: 'top',
    borders: {
      top: o.head ? hair(SALMON) : hair(),
      bottom: o.head ? hair(SALMON) : hair(),
      left: NONE, right: NONE
    },
    children: Array.isArray(children) ? children : [children]
  });
}
function table(cols, headers, rows, o = {}) {
  const trs = [];
  if (headers) trs.push(new TableRow({
    tableHeader: true,
    children: headers.map((h, i) =>
      cell(P([R(h, { size: 15, color: DEEP, bold: true, caps: true, tracking: 14 })], { after: 0 }),
           { w: cols[i], head: true, fill: BLUSH }))
  }));
  rows.forEach((r, ri) => trs.push(new TableRow({
    children: r.map((c, i) => {
      const bold = i === 0 && o.boldFirst !== false;
      const kids = Array.isArray(c) ? c
        : [P([R(String(c), { size: 17, color: bold ? INK : INK2, bold })], { after: 0, line: 240 })];
      return cell(kids, { w: cols[i], fill: ri % 2 ? SURF2 : undefined });
    })
  })));
  return new Table({ columnWidths: cols, width: { size: cols.reduce((a, b) => a + b, 0), type: WidthType.DXA }, rows: trs });
}
/* two-column spec table used for each detailed capability */
function spec(pairs) {
  return table([2400, 6960], null, pairs.map(([k, v]) => [k, v]));
}
function calloutBox(label, body, accent) {
  return new Table({
    columnWidths: [CW], width: { size: CW, type: WidthType.DXA },
    rows: [new TableRow({ children: [new TableCell({
      width: { size: CW, type: WidthType.DXA },
      margins: { top: 140, bottom: 140, left: 180, right: 180 },
      shading: { type: ShadingType.CLEAR, fill: SURF2, color: 'auto' },
      borders: { top: NONE, bottom: NONE, right: NONE,
                 left: { style: BorderStyle.SINGLE, size: 18, color: accent || CLAY } },
      children: [
        P([R(label, { size: 15, color: accent || CLAY, bold: true, caps: true, tracking: 18 })], { after: 60 }),
        ...(Array.isArray(body) ? body : [P([R(body, { size: 18 })], { after: 0, line: 252 })])
      ]
    })] })]
  });
}
const SP = (h = 140) => new Paragraph({ spacing: { after: h }, children: [] });

/* ══════════════════════════════════════════════════════════════════════════
   CONTENT
   ══════════════════════════════════════════════════════════════════════════ */
const logo = fs.readFileSync('/Users/suhanasaigoli/Desktop/Projects/AIMCORP/Oona/prototypes/assets/oona-mark-512.png');

const cover = [
  new Paragraph({ spacing: { before: 1200, after: 420 }, children: [
    new ImageRun({ data: logo, type: 'png', transformation: { width: 104, height: 104 } })
  ]}),
  P([R('Oona', { size: 72, color: DEEP, font: 'Georgia' })], { after: 40 }),
  P([R('by AIMCorp', { size: 18, color: INK3, caps: true, tracking: 60, bold: true })], { after: 340 }),
  P([R('Technical and Product Scope', { size: 40, color: INK, font: 'Georgia' })], { after: 80 }),
  P([R('A research operating system for women’s and community health', { size: 24, color: INK2, font: 'Georgia', italics: true })], { after: 420 }),
  new Paragraph({ spacing: { after: 260 },
    border: { top: { style: BorderStyle.SINGLE, size: 8, color: SALMON } }, children: [] }),
  table([2200, 7160], null, [
    ['Version', 'v0.2 — living document'],
    ['Date', '22 September 2026'],
    ['Phase', 'Phase 0 — product definition'],
    ['Status', 'Concept scope. Not an engineering commitment.'],
    ['Companions', 'Five HTML concept prototypes; Oona pitch deck'],
  ]),
  SP(300),
  calloutBox('Read this first', [
    P([R('This document describes a platform that does not exist yet. ', { size: 18, bold: true, color: INK }),
       R('It is a scope and architecture document for a product in definition, written alongside five concept prototypes. Every capability is classified by the phase in which it could plausibly be built, and every section distinguishes what is prototyped, what is near-term product scope, and what is long-term vision.', { size: 18 })], { after: 80, line: 252 }),
    P([R('Where a capability is described in the present tense, read it as "the design intent is". Nothing here should be presented to a funder, partner or participant as built.', { size: 18, italics: true })], { after: 0, line: 252 })
  ], PRIMARY),
  new Paragraph({ children: [new PageBreak()] })
];

const toc = [
  H1('Contents'),
  new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }),
  new Paragraph({ children: [new PageBreak()] })
];

/* ── 1 ──────────────────────────────────────────────────────────────────── */
const s1 = [
  H1('1 · Purpose and scope'),
  LEAD('Research teams working in women’s and community health assemble their own toolchain: a survey platform, spreadsheets, a messaging app, a transcription service, statistical software, a dashboard tool, a participant tracker, a national health information system, and paper. Each tool is defensible. The assembly is not.'),
  P('Oona’s opportunity is not to replace any single one of those tools. It is to connect the research lifecycle that currently runs across all of them:'),
  SP(60),
  P([R('Design → Collect → Connect → Understand → Act', { size: 26, color: DEEP, font: 'Georgia' })], { align: AlignmentType.CENTER, after: 200 }),
  P('This document has three jobs:'),
  BULLET([R('Define the architectural domains ', { bold: true, color: INK }), R('that the platform needs, independent of feature naming, so that early engineering decisions do not foreclose later capability.')]),
  BULLET([R('Classify every capability by phase ', { bold: true, color: INK }), R('so that the ambition of the long-term vision is never mistaken for the scope of a first release.')]),
  BULLET([R('Record the decisions the prototypes forced, ', { bold: true, color: INK }), R('because designing the five concept screens surfaced architectural requirements that a feature list would not have.')]),
  SP(),
  H2('1.1 What this document deliberately does not do'),
  BULLET('It does not specify APIs, schemas, infrastructure or vendors. Those follow from the domain model, not the other way round.'),
  BULLET('It does not estimate cost or duration. Complexity is rated relatively so that sequencing conversations can happen before estimation does.'),
  BULLET('It does not claim a proprietary model. The women’s health specialisation described in §8 is a retrieval, ontology and workflow layer — not a foundation model, and it should not be described as one until one exists.'),
  SP(),
  H2('1.2 How to read the phase labels'),
  table([1500, 7860], ['Phase', 'What it means'], [
    ['Foundation', 'Architecture that cannot be retrofitted. If it is not designed in at the start, it cannot be added later without rebuilding. Offline semantics, the identity model, provenance and consent all sit here.'],
    ['MVP', 'The smallest set of capabilities that lets a real research team run a real study end to end and get value. If it is not needed for that, it is not MVP.'],
    ['Expansion', 'Added once a first study has validated the core. Broadens channels, integrations and operational tooling.'],
    ['Advanced', 'Sophisticated analytics, workflow and interoperability for teams already running multiple studies.'],
    ['Long-term', 'Agentic research intelligence and the broader ecosystem. Directionally committed, not scheduled.']
  ]),
  SP(200),
  calloutBox('The load-bearing distinction', 'Foundation is not "phase one". It is the set of properties the system must have on day one in order to be capable of everything after it. Offline-first storage, an append-only event model for participant timelines, separation of identifiers from response data, and a provenance chain that reaches from a finding back to a source record — each of these is cheap to design in and extremely expensive to add.', PRIMARY)
];

/* ── 2 ──────────────────────────────────────────────────────────────────── */
const s2 = [
  H1('2 · Product thesis'),
  LEAD('Most research software solves one segment of the workflow well. Oona’s bet is that the value is in the seams.'),
  H2('2.1 What the system must understand'),
  P('A platform that only understands "forms" and "responses" cannot support longitudinal community research. Oona’s domain model needs first-class concepts for:'),
  table([2340, 2340, 2340, 2340], null, [
    ['Studies', 'Participants', 'Households', 'Communities'],
    ['Sites', 'Visits', 'Instruments', 'Longitudinal events'],
    ['Field teams', 'CHWs', 'Qualitative interviews', 'Codes and themes'],
    ['Organisations', 'Implementing partners', 'Indicators', 'Outcomes'],
    ['Referrals', 'Interventions', 'Consent', 'External systems']
  ], { boldFirst: false }),
  SP(200),
  H2('2.2 The environments it must survive'),
  P('These are constraints, not features. They determine the architecture.'),
  table([2800, 6560], null, [
    ['Intermittent connectivity', 'Days offline is normal, not exceptional. Sync is a first-class subsystem with its own conflict semantics.'],
    ['Inexpensive devices', 'Low storage, low memory, old Android. The field application must be small and must not assume a modern runtime.'],
    ['Multiple languages', 'Instruments are authored and administered in one language and analysed in another. Original-language content is never discarded.'],
    ['Sensitive health data', 'Identifier separation, de-identified working views and per-purpose consent are structural, not configuration.'],
    ['Distributed teams', 'Multi-organisation, multi-country, overlapping permissions. The org model shapes every data-access decision.'],
    ['Longitudinal follow-up', 'A participant is a timeline, not a row. Events arrive out of order, from different channels, months apart.'],
    ['Mixed methods', 'Qualitative and quantitative evidence must be analysable together, not exported to separate worlds.']
  ]),
  SP(200),
  H2('2.3 Product principles'),
  table([2700, 6660], null, [
    ['Researcher in control', 'Oona assists; it does not adjudicate. No machine-generated claim becomes a study finding until a named person accepts it against a recorded dataset version.'],
    ['Evidence over answers', 'Surface competing explanations, failed models, contradictory evidence and limitations. A system that only reports what worked is not a research tool.'],
    ['Offline is foundational', 'Reliability in the field is architecture, not a checkbox on a comparison table.'],
    ['Mixed methods together', 'A theme from an interview and a coefficient from a model belong in the same investigation.'],
    ['Connect rather than replace', 'DHIS2, EHRs, REDCap and Kobo stay. Oona’s job is to make data movement legible and configurable.'],
    ['Communities are participants', 'Long-term workflows must support feedback and action back into the community, not only extraction from it.'],
    ['Four voices, never merged', 'Observed result, qualitative evidence, published literature and machine-generated hypothesis each carry a distinct treatment everywhere they appear.'],
    ['Simple surface, sophisticated system', 'The platform will become complex. The interface must not.']
  ])
];

/* ── 3 ──────────────────────────────────────────────────────────────────── */
const s3 = [
  H1('3 · Architecture at a glance'),
  LEAD('Oona is best understood as four lifecycle surfaces over a shared trust layer, joined by a workflow engine, an organisation model and an integration layer.'),
  SP(60),
  new Table({
    columnWidths: [CW], width: { size: CW, type: WidthType.DXA },
    rows: [
      new TableRow({ children: [new TableCell({
        width: { size: CW, type: WidthType.DXA }, margins: { top: 160, bottom: 160, left: 160, right: 160 },
        shading: { type: ShadingType.CLEAR, fill: CANVAS, color: 'auto' }, borders: NOBORDER,
        children: [
          P([R('DESIGN', { size: 15, bold: true, caps: true, color: PRIMARY, tracking: 20 }),
             R('   Study  ·  Instruments', { size: 19, color: INK })], { align: AlignmentType.CENTER, after: 90 }),
          P([R('COLLECT', { size: 15, bold: true, caps: true, color: PRIMARY, tracking: 20 }),
             R('   Collect  ·  Listen  ·  Cohort  ·  Field', { size: 19, color: INK })], { align: AlignmentType.CENTER, after: 90 }),
          P([R('UNDERSTAND', { size: 15, bold: true, caps: true, color: PRIMARY, tracking: 20 }),
             R('   Insights  ·  Intelligence', { size: 19, color: INK })], { align: AlignmentType.CENTER, after: 90 }),
          P([R('ACT', { size: 15, bold: true, caps: true, color: PRIMARY, tracking: 20 }),
             R('   Rules  ·  Community', { size: 19, color: INK })], { align: AlignmentType.CENTER, after: 140 }),
          P([R('↕', { size: 24, color: SALMON })], { align: AlignmentType.CENTER, after: 60 }),
          P([R('Rules engine  ·  Organisation & network model', { size: 19, color: INK2 })], { align: AlignmentType.CENTER, after: 90 }),
          P([R('↕', { size: 24, color: SALMON })], { align: AlignmentType.CENTER, after: 60 }),
          P([R('Connect — integration & mapping layer', { size: 19, color: INK2 })], { align: AlignmentType.CENTER, after: 90 }),
          P([R('DHIS2  ·  EHR / FHIR  ·  REDCap  ·  KoboToolbox  ·  OpenMRS  ·  Labs  ·  APIs', { size: 17, color: INK3 })], { align: AlignmentType.CENTER, after: 140 }),
          new Paragraph({ spacing: { after: 120 }, border: { top: { style: BorderStyle.SINGLE, size: 6, color: SALMON } }, children: [] }),
          P([R('VAULT  —  identity, consent, provenance, audit, retention, export control', { size: 18, bold: true, color: DEEP, caps: false })], { align: AlignmentType.CENTER, after: 0 })
        ]
      })] })
    ]
  }),
  SP(240),
  H2('3.1 Simplifications made to the original capability map'),
  P('Prototyping the five screens exposed three places where the conceptual map was more fragmented than the product needs to be. These are recommendations, not decisions taken.'),
  table([2500, 6860], ['Change', 'Rationale'], [
    ['Fold Insights into Study, not a separate product', 'The Command Center prototype showed that a "dashboard" is not a destination — it is the front page of a study. Making Insights a separate surface would force researchers to context-switch to see their own study’s state.'],
    ['Treat Collect and Field as one domain with two surfaces', 'They share the same assignment, sync and device model. The distinction is the audience — field researcher versus supervisor — not the subsystem. One domain, two views.'],
    ['Make Cohort the primary participant surface, absorbing visit scheduling', 'Visit windows, arms and schedules were split across Study and Cohort in the original map. The Participant Journey prototype only works if one domain owns the timeline.'],
    ['Keep Library separate from Intelligence', 'Tempting to merge, but they have different trust properties: Library is curated reference content, Intelligence generates claims. Merging them would blur the boundary the product depends on.']
  ])
];

/* ── 4 ── capability map ────────────────────────────────────────────────── */
const capRows = [
  ['Oona Study', 'Study creation, protocols, sites, eligibility, timelines', 'Foundation', 'Study, Site, Protocol, Arm', 'Med'],
  ['', 'Instrument / questionnaire builder, skip logic, calculated variables', 'MVP', 'Instrument, Item, Logic', 'High'],
  ['', 'Multilingual instruments, original-language preservation', 'MVP', 'Instrument, Translation', 'Med'],
  ['', 'Consent workflow authoring, per-purpose consent items', 'Foundation', 'ConsentDefinition', 'Med'],
  ['', 'Instrument versioning and data dictionary generation', 'MVP', 'InstrumentVersion, Variable', 'Med'],
  ['', 'Reusable study templates, validated measure library', 'Expansion', 'Template, Measure', 'Low'],
  ['Oona Collect', 'Offline-first mobile collection, encrypted local store', 'Foundation', 'Submission, Device', 'High'],
  ['', 'Background sync, queues, receipt confirmation, conflict surfacing', 'Foundation', 'SyncJob, Conflict', 'High'],
  ['', 'Branching, validation and calculations executed on device', 'MVP', 'Logic, Submission', 'High'],
  ['', 'Interviewer-administered and self-report modes', 'MVP', 'Submission mode', 'Low'],
  ['', 'Household surveys, QR participant IDs, longitudinal visits', 'MVP', 'Household, Visit', 'Med'],
  ['', 'Media capture, voice notes, field notes, signatures', 'MVP', 'Attachment, Signature', 'Med'],
  ['', 'Optional geospatial capture and boundary validation', 'Expansion', 'GeoPoint', 'Low'],
  ['', 'Web collection surface', 'Expansion', 'Submission', 'Med'],
  ['', 'WhatsApp and SMS collection channels', 'Expansion', 'Channel, Conversation', 'High'],
  ['Oona Cohort', 'Participant registry, research IDs, identifier separation', 'Foundation', 'Participant, Identity', 'Med'],
  ['', 'Longitudinal timeline as an append-only event log', 'Foundation', 'ParticipantEvent', 'Med'],
  ['', 'Consent status tracking per purpose and per channel', 'Foundation', 'ConsentRecord', 'Med'],
  ['', 'Visit schedules, windows, arms, eligibility state', 'MVP', 'VisitSchedule, Arm', 'Med'],
  ['', 'Missed visits, withdrawal, completion, retention reporting', 'MVP', 'VisitStatus', 'Med'],
  ['', 'Referrals and referral outcome tracking', 'Expansion', 'Referral', 'Med'],
  ['', 'Modelled retention risk signals', 'Advanced', 'RetentionSignal', 'Med'],
  ['Oona Listen', 'Recording upload, multilingual transcription, diarisation', 'Expansion', 'Recording, Transcript', 'High'],
  ['', 'Translation with original preserved side by side', 'Expansion', 'Translation', 'Med'],
  ['', 'Automatic identifier redaction with human confirmation', 'Expansion', 'Redaction', 'Med'],
  ['', 'Transcript editing, annotation, codebook, manual coding', 'Expansion', 'Code, Excerpt', 'Med'],
  ['', 'AI-assisted coding proposals requiring researcher acceptance', 'Advanced', 'CodeSuggestion', 'High'],
  ['', 'Thematic analysis, quote extraction, cross-interview comparison', 'Advanced', 'Theme, Evidence', 'High'],
  ['Oona Field', 'Team and CHW management, assignments, workload', 'MVP', 'Team, Assignment', 'Med'],
  ['', 'Daily field plans, due and overdue work, device status', 'MVP', 'Task, DeviceState', 'Med'],
  ['', 'Supervisor dashboards, site performance', 'MVP', 'Site metrics', 'Low'],
  ['', 'Lightweight CHW task flows outside the research app', 'Expansion', 'Task, Channel', 'Med'],
  ['Oona Insights', 'Study progress, data quality, retention, field activity views', 'MVP', 'Derived metrics', 'Med'],
  ['', 'Population characteristics and outcome reporting', 'MVP', 'Indicator', 'Med'],
  ['', 'Emerging-pattern surfacing on the study front page', 'Advanced', 'Pattern', 'High'],
  ['', 'Configurable indicator definitions and reporting periods', 'Advanced', 'IndicatorDef', 'Med'],
  ['Oona Rules', 'WHEN / IF / THEN workflow engine over study events', 'Expansion', 'Rule, Trigger, Action', 'High'],
  ['', 'Data-quality rules raised on sync', 'MVP', 'Flag', 'Med'],
  ['', 'Task generation, reminders, pathway activation', 'Expansion', 'Task, Pathway', 'Med'],
  ['', 'Indicator calculation on period close', 'Advanced', 'IndicatorRun', 'Med'],
  ['Oona Network', 'Organisation hierarchy, configurable per programme', 'Foundation', 'Org, OrgType', 'High'],
  ['', 'Hierarchy-derived permissions, visibility and aggregation', 'Foundation', 'Role, Grant', 'High'],
  ['', 'Multi-tenant, multi-partner programme support', 'Foundation', 'Tenant', 'High'],
  ['Oona Connect', 'CSV / Excel import and export', 'MVP', 'ImportJob, ExportJob', 'Low'],
  ['', 'Field mapping, transformation and validation pipeline', 'Expansion', 'Mapping, Transform', 'High'],
  ['', 'DHIS2 aggregate push', 'Expansion', 'Adapter', 'Med'],
  ['', 'FHIR / EHR and OpenMRS read integration', 'Advanced', 'Adapter', 'High'],
  ['', 'REDCap and KoboToolbox migration and sync', 'Advanced', 'Adapter', 'Med'],
  ['', 'Public API with scoped tokens', 'Expansion', 'ApiToken', 'Med'],
  ['Oona Intelligence', 'Natural-language querying of a study dataset', 'Advanced', 'Query, Answer', 'High'],
  ['', 'Automated data-quality and missingness inspection', 'Advanced', 'Audit', 'High'],
  ['', 'Agentic multi-step investigation with an analysis trace', 'Long-term', 'Investigation, Step', 'Very high'],
  ['', 'Model comparison, sensitivity and robustness checks', 'Long-term', 'ModelRun', 'Very high'],
  ['', 'Quantitative / qualitative / geographic triangulation', 'Long-term', 'Triangulation', 'Very high'],
  ['', 'Literature retrieval with preserved citations', 'Long-term', 'Citation', 'High'],
  ['', 'Deliberate search for contradictory evidence', 'Long-term', 'Counterevidence', 'Very high'],
  ['', 'Investigation briefs with full provenance and researcher decision', 'Long-term', 'Brief, Decision', 'High'],
  ['Oona Library', 'Curated constructs, validated measures, methods guidance', 'Long-term', 'Construct, Measure', 'Med'],
  ['', 'Women’s and community health research ontology', 'Long-term', 'Ontology', 'High'],
  ['Oona Community', 'Community advisory board input and feedback capture', 'Long-term', 'Feedback', 'Med'],
  ['', 'Community-facing findings and dissemination', 'Long-term', 'Publication', 'Med'],
  ['Oona Vault', 'Role- and organisation-based access control', 'Foundation', 'Role, Policy', 'High'],
  ['', 'Identifier separation and de-identified working views', 'Foundation', 'Identity, View', 'High'],
  ['', 'Consent management and enforcement at point of use', 'Foundation', 'ConsentRecord', 'High'],
  ['', 'Audit trail over human and automated actions', 'Foundation', 'AuditEvent', 'Med'],
  ['', 'Dataset versioning and freezing', 'MVP', 'DatasetVersion', 'Med'],
  ['', 'Retention policy and scheduled deletion', 'Expansion', 'RetentionRule', 'Med'],
  ['', 'Export controls and API governance', 'Expansion', 'ExportPolicy', 'Med']
];
const s4 = [
  new Paragraph({ children: [new PageBreak()] }),
  H1('4 · Capability map and phasing'),
  LEAD('Every capability discussed anywhere in the Oona concept, classified. The purpose of this table is to make the size of the ambition legible without letting it leak into the definition of a first release.'),
  P([R('Complexity is relative engineering difficulty, not duration. ', { italics: true }),
     R('Sixteen capabilities are Foundation. Those are the ones that constrain the others.', { italics: true })], { after: 160 }),
  table([1560, 3760, 1300, 1740, 1000], ['Domain', 'Capability', 'Phase', 'Key entities', 'Cplx'], capRows),
  SP(200),
  table([2340, 2340, 2340, 2340], ['Foundation', 'MVP', 'Expansion', 'Advanced / Long-term'], [
    ['16 capabilities', '18 capabilities', '16 capabilities', '20 capabilities']
  ], { boldFirst: false })
];

/* ── 5 ── domains ───────────────────────────────────────────────────────── */
const s5 = [
  new Paragraph({ children: [new PageBreak()] }),
  H1('5 · Architectural domains'),
  LEAD('Twenty domains, defined by the concern they own rather than by the product surface they appear on. A domain is the unit at which a team can be given ownership.'),
  table([1780, 3300, 1560, 1360, 1360],
    ['Domain', 'Owns', 'Offline', 'Privacy', 'Phase'], [
    ['Study management', 'Studies, protocols, sites, arms, eligibility, timelines, versioning', 'Read cached', 'Low', 'Foundation'],
    ['Instrument authoring', 'Items, logic, calculations, translations, data dictionaries', 'Read cached', 'Low', 'MVP'],
    ['Data collection', 'Submissions, attachments, on-device logic execution', 'Full write', 'High', 'Foundation'],
    ['Offline sync', 'Local store, queues, receipts, conflict detection and resolution', 'Is the domain', 'High', 'Foundation'],
    ['Cohort management', 'Participants, households, timelines, visits, withdrawal, referrals', 'Read + queued write', 'High', 'Foundation'],
    ['Qualitative research', 'Recordings, transcripts, translations, codes, themes, excerpts', 'Record offline', 'Very high', 'Expansion'],
    ['Messaging', 'Channel adapters, templates, conversations, delivery state', 'Queued', 'High', 'Expansion'],
    ['Workflow engine', 'Triggers, conditions, actions, pathways, scheduled jobs', 'Server only', 'Med', 'Expansion'],
    ['Organisation model', 'Tenants, hierarchies, membership, delegation', 'Read cached', 'Med', 'Foundation'],
    ['Identity & access', 'Users, roles, policies, grants, session and device trust', 'Read cached', 'Very high', 'Foundation'],
    ['Consent', 'Consent definitions, records per purpose and channel, enforcement', 'Read + write', 'Very high', 'Foundation'],
    ['Audit & provenance', 'Append-only action log, provenance chains, decision records', 'Queued', 'High', 'Foundation'],
    ['Data storage', 'Canonical store, dataset versions, freezing, derived tables', 'n/a', 'Very high', 'Foundation'],
    ['Analytics', 'Metric definitions, indicator computation, aggregation, caching', 'n/a', 'Med', 'MVP'],
    ['Research intelligence', 'Agent orchestration, analysis planning, model execution, synthesis', 'n/a', 'High', 'Long-term'],
    ['Literature retrieval', 'Source registry, retrieval, citation resolution and preservation', 'n/a', 'Low', 'Long-term'],
    ['Interoperability', 'Adapters, mappings, transformations, scheduling, reconciliation', 'n/a', 'High', 'Expansion'],
    ['API layer', 'Public and internal APIs, tokens, scopes, rate and export limits', 'n/a', 'High', 'Expansion'],
    ['Export', 'Dataset exports, de-identification profiles, approval, delivery', 'n/a', 'Very high', 'MVP'],
    ['Localisation', 'Locales, translation catalogues, RTL, number and date formats', 'Bundled', 'Low', 'MVP']
  ]),
  SP(200),
  calloutBox('Why offline sync is its own domain', 'It is tempting to treat synchronisation as a feature of data collection. It is not. Sync owns conflict semantics for every domain that writes on a device — submissions, participant events, consent records, referral outcomes and CHW task completions. Each of those has different correctness requirements, and a single last-write-wins rule is wrong for all of them. Giving sync its own domain forces those requirements to be stated once, explicitly.', PRIMARY)
];

/* ── 6 ── detailed specs ────────────────────────────────────────────────── */
function capSpec(title, sub, rows) {
  return [H2(title), P([R(sub, { size: 19, italics: true, color: INK3 })], { after: 120 }), spec(rows), SP(220)];
}
const s6 = [
  new Paragraph({ children: [new PageBreak()] }),
  H1('6 · Capability specifications'),
  LEAD('Six capabilities specified in full. They were chosen because each one, if got wrong early, constrains everything after it — and because between them they cover every architectural risk in the platform.'),

  ...capSpec('6.1 Oona Collect — offline data collection', 'The capability that determines whether the platform is usable in its target environment at all.', [
    ['Purpose', 'Let a field researcher conduct a structured interview with no connectivity, and guarantee that nothing collected can be lost.'],
    ['Target users', 'Field researchers, interviewers, community health workers, and participants in self-report mode.'],
    ['Primary workflows', 'Receive assignments and instruments while connected; conduct interviews offline with branching and validation; capture consent, media and voice notes; queue everything locally; synchronise opportunistically and confirm receipt; resolve conflicts with a human.'],
    ['Core functionality', 'Encrypted local store written on every field change; on-device logic and calculation engine; bilingual item rendering; attachment handling with size-aware upload policy; explicit connectivity and queue state in the interface.'],
    ['Dependencies', 'Offline sync; Instrument authoring (compiled instrument bundle); Consent; Identity & access (device trust); Cohort (participant and visit context).'],
    ['Data entities', 'Submission, SubmissionItem, Attachment, Signature, Device, SyncJob, Conflict, LocalKey.'],
    ['Integrations', 'None required at MVP. Later: facility records arriving for the same participant create reconciliation work, not conflicts.'],
    ['Privacy & security', 'Local store encrypted at rest with a device-bound key; consent signatures encrypted separately from response data; remote wipe on device revocation; no identifiers cached beyond what the assigned work requires; nothing deleted locally until the server confirms receipt.'],
    ['Offline behaviour', 'This is the domain’s reason to exist. Full read and write offline for days. Sync is resumable, chunked and interruption-safe. "Sent" and "received" are distinct states shown separately.'],
    ['AI considerations', 'None on device at MVP. Speech capture is stored for later processing rather than transcribed locally.'],
    ['Complexity', 'High. The correctness requirements are unusual and the testing burden — degraded networks, clock skew, storage exhaustion, force-quit mid-write — is substantial.'],
    ['Implementation approach', 'Local-first architecture with an append-only local event log and a monotonic per-device sequence; server assigns canonical order and returns receipts; conflicts detected per field, never per record; instrument logic compiled to a portable, testable representation so the same logic runs on device, on web and server-side for validation.'],
    ['Prototype vs production', 'Prototype 04 shows the four states a field researcher must be able to see, the autosave affordance, a branching question and an auditable sync queue. There is no local store, no crypto, no sync worker and no conflict engine behind it. All of that is Foundation engineering.']
  ]),

  ...capSpec('6.2 Oona Cohort — longitudinal participant management', 'The domain that makes Oona a research platform rather than a survey tool.', [
    ['Purpose', 'Represent a research participant as a person moving through a study over time, across channels and sources, with consent and eligibility state that changes.'],
    ['Target users', 'Researchers, study coordinators, field supervisors, CHWs, data managers.'],
    ['Primary workflows', 'Screen and enrol; issue a research ID; record consent per purpose; place the participant on a visit schedule and arm; accumulate events from any channel; handle missed windows, withdrawal, referral and completion; report retention.'],
    ['Core functionality', 'Append-only participant timeline; visit windows with configurable tolerance; study arms; household linkage; consent state machine; referral tracking with outcome; derived retention and completion metrics.'],
    ['Dependencies', 'Identity & access; Consent; Vault (identifier separation); Study management (schedule definitions); Workflow engine (task generation on window breach).'],
    ['Data entities', 'Participant, Identity, Household, Enrolment, ConsentRecord, VisitSchedule, Visit, ParticipantEvent, Referral, Withdrawal, Arm.'],
    ['Integrations', 'Facility and EHR records matched onto an existing participant; DHIS2 aggregates derived from cohort state.'],
    ['Privacy & security', 'Research ID is the only identifier in the working dataset. Direct identifiers live in Vault behind a separate access policy and a separate audit trail. Matching an external record to a participant is a privileged, logged, human-approved action.'],
    ['Offline behaviour', 'Assigned participants and their recent timeline are cached on device. New events are queued. Timeline ordering is by event time, not arrival time, so out-of-order arrival is normal rather than exceptional.'],
    ['AI considerations', 'Retention risk signals are modelled and surfaced to prompt earlier contact. They are advisory, never used to exclude a participant, and never shown to the participant.'],
    ['Complexity', 'Medium, with one hard part: reconciling events that arrive from different channels and describe the same real-world occurrence.'],
    ['Implementation approach', 'Event-sourced participant timeline with projections for the schedule and retention views. Consent modelled as a set of per-purpose, per-channel records with validity periods, checked at point of use rather than at enrolment.'],
    ['Prototype vs production', 'Prototype 05 shows a full 192-day journey across four channels with consent, a rule firing, an unresolved referral and an audit trail. It is static HTML. There is no event store, no matching logic and no consent enforcement.']
  ]),

  ...capSpec('6.3 Oona Listen — qualitative research', 'Treating qualitative data as research data rather than as attachments.', [
    ['Purpose', 'Take an interview from recording to traceable evidence, without losing the original language or the human judgement in between.'],
    ['Target users', 'Qualitative researchers, research assistants, translators, principal investigators.'],
    ['Primary workflows', 'Record or upload; transcribe; separate speakers; translate while preserving the original; redact identifiers; human review; code; derive themes; compare across interviews and sites; cite an excerpt in an analysis.'],
    ['Core functionality', 'Waveform-linked transcript; speaker diarisation with confidence; parallel original and translation views; automatic identifier redaction with human confirmation; codebook and code application; theme construction with evidence links back to timestamps.'],
    ['Dependencies', 'Data collection (recording capture); Consent (recording and quotation permissions); Vault (retention, access); Research intelligence (coding proposals, cross-interview analysis).'],
    ['Data entities', 'Recording, Transcript, TranscriptTurn, Speaker, Translation, Redaction, Code, Codebook, Excerpt, Theme, ThemeEvidence.'],
    ['Integrations', 'Transcription and translation providers, selected per language. Export to qualitative analysis tools for teams with an existing workflow.'],
    ['Privacy & security', 'Audio is the most re-identifying artefact the platform holds. Separate retention policy, separate access grant, quotation permission enforced per participant, and redaction applied before any AI processing of transcript text.'],
    ['Offline behaviour', 'Recording and field notes work fully offline. Large audio files wait for Wi-Fi by default and never consume mobile data without explicit action.'],
    ['AI considerations', 'Transcription, diarisation, translation and code proposals are all machine-generated and all explicitly provisional. Nothing is applied to the codebook without researcher acceptance. Translation drift is flagged for review rather than silently accepted, because a mistranslated excerpt can become a published quotation.'],
    ['Complexity', 'High. Multilingual transcription quality in the target languages is the main technical risk, and it varies enormously by language and dialect.'],
    ['Implementation approach', 'Pipeline of independent, re-runnable stages, each writing a versioned artefact rather than mutating the last. Every code application stores a character range against a transcript version, so an excerpt still resolves after the transcript is edited.'],
    ['Prototype vs production', 'Prototype 03 shows the pipeline, parallel languages, redaction, coding, AI proposals awaiting validation, and theme prevalence by site. The transcript is written by hand; no audio, transcription, translation or coding engine exists.']
  ]),

  ...capSpec('6.4 Oona Intelligence — agentic research analysis', 'The long-term differentiator, and the capability most in need of discipline.', [
    ['Purpose', 'Help a researcher investigate their data rather than merely display it — and make every step of that investigation inspectable.'],
    ['Target users', 'Researchers, data scientists, principal investigators, methodologists.'],
    ['Primary workflows', 'Surface a candidate pattern; open an investigation; plan a sequence of analyses; execute and compare models; read the relevant qualitative data; compare against literature; search for contradictory evidence; synthesise a brief; present it for a researcher’s decision.'],
    ['Core functionality', 'Specialised agent roles (data scientist, data steward, qualitative researcher, literature researcher, methods advisor, synthesiser); an analysis trace that records every step and its verdict; model comparison with confidence intervals; explicit evidence typing; a record of analyses run and discarded.'],
    ['Dependencies', 'Everything. Analytics, data storage and dataset versioning, qualitative research, literature retrieval, audit and provenance, and the study’s own data dictionary and protocol.'],
    ['Data entities', 'Investigation, AnalysisStep, ModelRun, Finding, Hypothesis, EvidenceLink, Citation, Counterevidence, Brief, ResearcherDecision.'],
    ['Integrations', 'Statistical execution environment; literature sources under appropriate licence.'],
    ['Privacy & security', 'Operates on de-identified, frozen dataset versions. No free-text identifier content reaches a model before redaction. Every model invocation is logged with its inputs, and a study’s data never trains a shared model.'],
    ['Offline behaviour', 'None. This is a server-side capability.'],
    ['AI considerations', 'The whole capability is AI, which is exactly why the constraints matter most here. Four evidence types are never merged: observed result, qualitative evidence, published literature, machine hypothesis. Limitations are generated with the finding rather than on request. Discarded analyses are reported, so a surviving result is read in context rather than as the one result that reached significance. A finding is a candidate until a named researcher accepts it.'],
    ['Complexity', 'Very high, and the difficulty is scientific rather than engineering. Choosing analyses appropriate to a study design, and knowing when not to answer, is the hard part.'],
    ['Implementation approach', 'Do not start with a chat interface. Start with the provenance chain and the evidence-typing model, because they are what makes any generated claim auditable. Then add narrow, well-specified analyses — a site comparison, a missingness audit — each with a fixed method and a machine-readable trace. Only then compose them into planned investigations.'],
    ['Prototype vs production', 'Prototype 02 shows the finished shape: eleven steps, six models, triangulated evidence, contradictory findings, stated limitations, a provenance chain and a researcher decision. None of it runs. It exists to fix the contract that a real implementation would have to honour.']
  ]),

  ...capSpec('6.5 Oona Network — organisation and access model', 'The domain most often deferred, and most expensive to defer.', [
    ['Purpose', 'Model the real organisational structure of a research programme, and derive permissions, visibility and aggregation from it.'],
    ['Target users', 'Programme leads, partner organisation administrators, data governance officers.'],
    ['Primary workflows', 'Define a hierarchy appropriate to the programme; place organisations, sites, teams and people within it; grant access by position rather than by enumeration; aggregate and report along the hierarchy.'],
    ['Core functionality', 'Configurable hierarchy types (programme / country / partner / site / facility / community / team, or consortium / university / country partner / site / team); membership and delegation; derived visibility; scoped aggregation.'],
    ['Dependencies', 'Identity & access; Vault. Everything downstream of it depends on it.'],
    ['Data entities', 'Tenant, Organisation, OrganisationType, HierarchyEdge, Membership, Role, Grant, Delegation.'],
    ['Integrations', 'Institutional SSO per organisation; national administrative hierarchies where they must be mirrored.'],
    ['Privacy & security', 'This domain decides who can see which participant. Getting it wrong is the platform’s single largest disclosure risk, which is why it is Foundation and not Expansion.'],
    ['Offline behaviour', 'Resolved grants are cached on device so that permission checks work offline. Cached grants expire and cannot be extended offline.'],
    ['AI considerations', 'Intelligence must operate within the requesting user’s visibility, not the study’s. An investigation run by a partner-site user must not aggregate across participants that user cannot see.'],
    ['Complexity', 'High. Configurable hierarchies with derived permissions are genuinely difficult, and multi-tenancy cannot be added later.'],
    ['Implementation approach', 'Single configurable hierarchy model rather than a fixed org chart. Permissions computed from position plus role, evaluated at query time against an explicit policy, with the resolved decision written to the audit log.'],
    ['Prototype vs production', 'Not prototyped. It appears only as the "visible to Kilifi Research Consortium (11 members)" line in the provenance strip. It is nonetheless one of the two or three most consequential decisions in the platform.']
  ]),

  ...capSpec('6.6 Oona Vault — governance, consent and provenance', 'The layer that lets everything above it be trusted.', [
    ['Purpose', 'Hold the platform’s trust guarantees in one place: who may see what, what was consented to, what happened, and how any claim traces back to a record.'],
    ['Target users', 'Data governance officers, principal investigators, ethics committees, auditors, data managers.'],
    ['Primary workflows', 'Separate identifiers from research data; enforce consent at point of use; version and freeze datasets; record every action; trace a finding back to source records; govern export; apply retention and deletion.'],
    ['Core functionality', 'Identifier vault with independent access policy; per-purpose, per-channel consent records; append-only audit log covering human and automated actions; dataset versioning and freezing; provenance chain; export approval; retention scheduling.'],
    ['Dependencies', 'Identity & access; Organisation model. Every other domain writes to it.'],
    ['Data entities', 'Identity, IdentifierRecord, ConsentDefinition, ConsentRecord, AuditEvent, DatasetVersion, ProvenanceNode, ExportRequest, RetentionRule.'],
    ['Integrations', 'Key management; institutional audit and archival requirements.'],
    ['Privacy & security', 'This is the privacy domain. De-identified working views are the default; re-identification is a privileged, logged, reason-coded action.'],
    ['Offline behaviour', 'Consent records and resolved grants are cached read-only. Audit events generated offline are queued and never discarded, even if the submission they describe is later voided.'],
    ['AI considerations', 'Provenance is what separates a research finding from an opinion. The chain must run finding → interpretation → analysis → model specification → variables → transformations → dataset version → instrument → source records; and for qualitative claims, theme → code → excerpt → transcript version → recording.'],
    ['Complexity', 'High, but front-loaded. Retrofitting provenance onto an analytics pipeline that was not built for it means rebuilding the pipeline.'],
    ['Implementation approach', 'Append-only event log as the system of record for actions. Provenance as a directed graph written by the producing domain at the time the artefact is created, never reconstructed afterwards.'],
    ['Prototype vs production', 'Prototype 02’s provenance panel and the four evidence labels are the visible surface of this domain. Prototype 05 shows per-purpose consent and an audit trail. Nothing is enforced.']
  ])
];

/* ── 7 ── data model ───────────────────────────────────────────────────── */
const s7 = [
  new Paragraph({ children: [new PageBreak()] }),
  H1('7 · Core data model'),
  LEAD('The entities that the whole platform agrees on. Domains may hold their own concepts; these are the ones they share.'),
  table([1900, 3860, 3600], ['Entity', 'Definition', 'Notes that matter'], [
    ['Tenant', 'An organisation or programme with its own isolated data boundary', 'Multi-tenancy is Foundation; it cannot be introduced later'],
    ['Organisation', 'A node in a configurable programme hierarchy', 'Type is data, not code — a consortium and a ministry use the same model'],
    ['Study', 'A research investigation with a protocol and a lifecycle', 'Owns arms, schedules and instrument versions'],
    ['Site', 'A place where a study is conducted', 'Prototype 02 showed site is often the wrong unit of analysis — sub-location matters'],
    ['Instrument / Version', 'A data collection definition and its immutable versions', 'A submission always references the version it was collected with'],
    ['Variable', 'A named, typed element of a dataset, with derivation', 'The data dictionary is generated, not maintained by hand'],
    ['Participant', 'A person enrolled in a study, identified by research ID only', 'Direct identifiers live in Vault, not here'],
    ['Household', 'A residential unit linking participants', 'Needed for household surveys and for cluster-aware analysis'],
    ['ParticipantEvent', 'Anything that happened to a participant, from any channel', 'Append-only; ordered by event time, not arrival time'],
    ['Visit', 'A scheduled protocol contact with a window and a status', 'Missed windows generate tasks rather than silent missing data'],
    ['ConsentRecord', 'Consent for a specific purpose on a specific channel', 'Checked at point of use, with validity periods'],
    ['Submission', 'A completed instrument response', 'Carries device, collector, timing, instrument version and sync state'],
    ['Recording / Transcript', 'Qualitative source material and its versioned derivations', 'Excerpts reference a transcript version and a character range'],
    ['Code / Theme', 'Qualitative analytical constructs with evidence links', 'A theme must resolve to excerpts, and excerpts to timestamps'],
    ['Task', 'A unit of work assigned to a person or a CHW', 'Generated by rules, completed through any surface'],
    ['Referral', 'A participant directed to care outside the study, and its outcome', 'An unresolved referral is an operational failure, and is reported as one'],
    ['Rule', 'A WHEN / IF / THEN definition over study events', 'Rule executions are audit events'],
    ['DatasetVersion', 'An immutable, frozen view of a study’s data', 'Every analysis and every finding cites one'],
    ['Investigation', 'A planned, traced sequence of analyses and its brief', 'Holds steps, model runs, evidence and the researcher’s decision'],
    ['AuditEvent', 'An attributable record of a human or automated action', 'Append-only; automated actions are logged identically to human ones']
  ])
];

/* ── 8 ── intelligence architecture ────────────────────────────────────── */
const s8 = [
  new Paragraph({ children: [new PageBreak()] }),
  H1('8 · Research intelligence architecture'),
  LEAD('Oona Intelligence is not a chatbot over a database. It is an analysis orchestration layer whose output is designed to be auditable by a methodologist.'),
  H2('8.1 The progression'),
  P([R('Raw data → Understand → Validate → Explore → Model → Triangulate → Interpret → Explain', { size: 21, color: DEEP, font: 'Georgia' })], { align: AlignmentType.CENTER, after: 200 }),
  P('Each arrow is a stage that can fail, and failing is informative. "Validate" can conclude that the data cannot support the question, and that conclusion is a valid output.'),
  H2('8.2 Agent roles'),
  table([2100, 4160, 3100], ['Role', 'Responsibility', 'Failure it prevents'], [
    ['Data Steward', 'Data quality, missingness, anomalies, provenance, plausible bias', 'Analysing an artefact of collection as if it were a finding'],
    ['Data Scientist', 'Quantitative relationships, model specification and comparison', 'A single confident model presented as the answer'],
    ['Qualitative Researcher', 'Themes, differences, supporting and disconfirming excerpts', 'Numbers without mechanism'],
    ['Literature Researcher', 'Retrieval, comparison of populations and methods, citation', 'Reporting as novel what is already established, or vice versa'],
    ['Methods Advisor', 'Appropriateness to design, assumptions, limitations', 'Causal language over observational data'],
    ['Research Synthesizer', 'Integration across the above into a brief', 'Six disconnected outputs a researcher must reconcile alone']
  ]),
  SP(180),
  P([R('These roles need not surface as separate assistants. The interface can simply say ', { }),
     R('"Oona is investigating this pattern."', { italics: true, color: INK }),
     R(' The separation exists so that each concern has an owner and a testable output.', {})], { after: 160 }),
  H2('8.3 Evidence typing — the non-negotiable'),
  table([2340, 3860, 3160], ['Label', 'Means', 'Must carry'], [
    ['Our data show', 'An observed result in this dataset', 'Dataset version, n, interval, model if any'],
    ['Qualitative evidence', 'Coded from transcripts, researcher-confirmed', 'Interview IDs, code, excerpt, timestamp'],
    ['Published literature suggests', 'External evidence', 'Resolvable citation, population, method, agreement'],
    ['Oona hypothesises', 'A machine-generated explanation, not a result', 'What would confirm or refute it']
  ]),
  SP(180),
  calloutBox('The failure mode this prevents', 'The characteristic failure of AI analysis tools is a fluent paragraph that blends an observed proportion, a literature finding and a plausible mechanism into one confident voice. A researcher cannot audit that paragraph, cannot cite it, and cannot defend it in review. Keeping the four voices visually and structurally distinct is the single most important design decision in Oona Intelligence — more important than which models it can run.', PRIMARY),
  SP(180),
  H2('8.4 Reporting what was discarded'),
  P('An investigation reports the analyses it ran and rejected, with the reason: weak, unstable, or plausibly confounded. Prototype 01 states this as "Oona explored 14 candidate relationships overnight: 3 warrant review, 2 differ from the literature, 9 were weak, unstable or plausibly explained by confounding." This is not a transparency flourish. Without the denominator, a surfaced pattern is an unqualified multiple-comparisons result.'),
  H2('8.5 Domain specialisation'),
  P('The women’s health specialisation should be built as a retrieval, ontology and workflow layer: curated literature, research ontologies, validated constructs, public health terminology, and study templates that encode methodological norms. This is achievable, valuable and honest. It should not be described as a proprietary foundation model, and the term should not appear in external material unless such a model is actually developed.')
];

/* ── 9 ── interoperability ─────────────────────────────────────────────── */
const s9 = [
  H1('9 · Interoperability'),
  LEAD('Oona should coexist with existing health and research infrastructure. Most research programmes cannot replace their national health information system, and should not be asked to.'),
  H2('9.1 The integration model'),
  P([R('Source field → mapping → transformation → validation → Oona concept → destination', { size: 20, color: DEEP, font: 'Georgia' })], { align: AlignmentType.CENTER, after: 180 }),
  P('The goal is that a data manager can configure and understand a mapping without every integration becoming a bespoke engineering project. That means mappings are data, they are versioned, they are testable against sample records, and a failed transformation is a visible, resolvable item rather than a silent drop.'),
  H2('9.2 Targets and direction'),
  table([2000, 1500, 1500, 4360], ['System', 'Direction', 'Phase', 'Notes'], [
    ['CSV / Excel', 'Both', 'MVP', 'The realistic first integration for most teams, and the export path reviewers ask for'],
    ['DHIS2', 'Push', 'Expansion', 'Approved aggregate indicators only. No identifiers leave Oona.'],
    ['REDCap', 'Import', 'Advanced', 'Usually migration of an existing study rather than ongoing sync'],
    ['KoboToolbox', 'Import', 'Advanced', 'Form and submission import; the closest comparator product'],
    ['OpenMRS', 'Read', 'Advanced', 'Facility-level clinical records matched onto participants'],
    ['FHIR / EHR', 'Read', 'Advanced', 'Standards-based where available; mapping is still study-specific'],
    ['Laboratory systems', 'Read', 'Advanced', 'Result linkage, typically by specimen identifier'],
    ['Public API', 'Both', 'Expansion', 'Scoped tokens, export limits, and every call audited']
  ]),
  SP(180),
  calloutBox('A constraint to state early', 'Matching an external clinical record to a research participant is a privacy event, not a data engineering task. It requires identifiers, it must be logged, and in most governance regimes it must be approved by a person. Prototype 05 shows a facility record arriving via Oona Connect with a separate audit line for the human who approved the match — that is the intended behaviour, not an embellishment.', CLAY)
];

/* ── 10 ── NFRs ────────────────────────────────────────────────────────── */
const s10 = [
  H1('10 · Non-functional requirements'),
  table([2300, 7060], null, [
    ['Offline duration', 'A device must function for at least seven days offline with a full day’s assigned work, and must degrade predictably when storage runs low.'],
    ['Device floor', 'Target low-cost Android at the low end of current field deployments, not current flagships. Application size and memory footprint are product requirements.'],
    ['Data loss', 'Zero tolerance for acknowledged-and-lost. A record is only removed from a device after server receipt is confirmed.'],
    ['Conflict handling', 'No silent resolution of research data. Field-level detection, both versions preserved, human decision recorded.'],
    ['Localisation', 'Full interface and instrument localisation, including right-to-left. Original-language qualitative content is never replaced by its translation.'],
    ['Accessibility', 'Interface contrast and structure to WCAG AA. Chart palettes validated for colour-vision deficiency, with identity never conveyed by colour alone.'],
    ['Auditability', 'Every read of identifiers, every export, every automated action and every accepted finding is attributable and queryable.'],
    ['Dataset immutability', 'Analyses cite a frozen dataset version. Re-running an analysis on a later version is a new analysis, not an update.'],
    ['Data residency', 'Configurable per tenant. Some partners cannot store participant data outside their jurisdiction, and this must not require a separate deployment.'],
    ['Performance', 'Study front page under two seconds on a mid-range connection. Analytics precomputed rather than queried live.']
  ])
];

/* ── 11 ── roadmap ─────────────────────────────────────────────────────── */
const s11 = [
  new Paragraph({ children: [new PageBreak()] }),
  H1('11 · Roadmap'),
  LEAD('Six phases. The sequencing principle is that each phase must leave a research team better off than the last, and must not require the next phase to be worth using.'),
  table([1700, 2600, 2900, 2160], ['Phase', 'Theme', 'Delivers', 'Exit criterion'], [
    ['Phase 0\nNow', 'Product definition', 'Workflows, design language, five concept prototypes, this scope document, architecture', 'Researchers recognise their own work in the prototypes'],
    ['Phase 1', 'Research foundation', 'Study and instrument authoring, offline collection, participants, basic cohort management, basic study dashboard, exports', 'One real study runs end to end on Oona'],
    ['Phase 2', 'Connected field research', 'Field operations, CHW workflows, WhatsApp, longitudinal follow-up, organisation hierarchy, rules engine, qualitative transcription', 'A multi-site study runs with distributed teams and mixed methods'],
    ['Phase 3', 'Connected ecosystem', 'DHIS2, FHIR and EHR read, external research platforms, data mapping, advanced governance and dashboards', 'Oona is part of a programme’s data architecture, not a silo in it'],
    ['Phase 4', 'Research intelligence', 'Agentic analysis, triangulation, literature intelligence, methods checking, automated investigations, synthesis', 'A methodologist accepts an Oona investigation brief as defensible'],
    ['Phase 5', 'Learning research platform', 'Research-to-action, community feedback loops, implementation monitoring, cross-study learning, domain intelligence', 'Findings reach the communities that produced them'],
  ]),
  SP(200),
  H2('11.1 Sequencing risks'),
  BULLET([R('Building Intelligence before provenance. ', { bold: true, color: INK }), R('The temptation is strong because Intelligence demonstrates well. Without the provenance chain and evidence typing underneath it, the output is unciteable and the work has to be redone.')]),
  BULLET([R('Deferring the organisation model. ', { bold: true, color: INK }), R('It looks like administrative plumbing and it is the platform’s largest disclosure risk. Retrofitting multi-tenancy and derived permissions means touching every query.')]),
  BULLET([R('Treating offline as a Phase 2 concern. ', { bold: true, color: INK }), R('A platform that assumes connectivity cannot be made offline-capable later. The local-first decision is Phase 1 or never.')]),
  BULLET([R('Adding channels before consent is modelled per channel. ', { bold: true, color: INK }), R('WhatsApp follow-up without per-channel consent is a compliance incident, not a feature.')]),
  BULLET([R('Building the questionnaire builder too early and too generally. ', { bold: true, color: INK }), R('Form builders absorb unlimited engineering effort. Constrain the first version to what the pilot study actually needs.')])
];

/* ── 12 ── prototype vs production ─────────────────────────────────────── */
const s12 = [
  H1('12 · What the prototypes do and do not demonstrate'),
  LEAD('The five concept prototypes exist to make the product tangible and to test information architecture. Read honestly, they also make a claim about what is hard.'),
  table([1900, 3860, 3600], ['Prototype', 'Demonstrates', 'Does not exist behind it'], [
    ['01 Study Command Center', 'That a study’s state can be answered in a glance, and that intelligence belongs on the front page rather than in a separate tab', 'No metric pipeline, no rules engine, no sync telemetry, no dataset versioning'],
    ['02 Intelligence & Investigate', 'The contract an agentic analysis must honour: trace, model comparison, triangulation, contradictory evidence, limitations, provenance, human decision', 'No agents, no statistical execution, no literature retrieval. The numbers are hand-authored.'],
    ['03 Oona Listen', 'That qualitative data can be first-class: parallel languages, redaction, human-validated coding, themes that trace to timestamps', 'No audio, transcription, diarisation, translation or coding engine'],
    ['04 Collect & Field', 'The four questions a field researcher must always be able to answer, and that sync can be auditable', 'No device, no encrypted store, no sync worker, no conflict engine, no messaging'],
    ['05 Participant Journey', 'That a participant is a timeline across channels, with consent, referrals, rules and an audit trail on one record', 'No event store, no record matching, no consent enforcement, no messaging provider']
  ]),
  SP(200),
  calloutBox('What prototyping changed in this document', [
    BULLET('Site is frequently the wrong unit of analysis. Prototype 02’s Ganze sub-location result forced sub-location into the data model and made hierarchy depth a study configuration rather than a fixed three levels.'),
    BULLET('"Sent" and "received" had to become distinct states. Drawing the sync queue made it obvious that a single "synced" state is not honest enough for research data.'),
    BULLET('Consent needed to be per purpose and per channel, not a single flag. The WhatsApp follow-up in Prototype 05 is impossible to model correctly otherwise.'),
    BULLET('Evidence typing needed to be a design system primitive, not prose convention. It appears in four places across two screens, and it only works if it is structural.'),
    BULLET('Insights stopped being a separate product. It became the study front page.')
  ], PRIMARY)
];

/* ── 13 ── risks ───────────────────────────────────────────────────────── */
const s13 = [
  H1('13 · Risks and open questions'),
  H2('13.1 Risks'),
  table([2500, 3700, 3160], ['Risk', 'Why it matters', 'Mitigation to decide now'], [
    ['Scope breadth', 'The capability map is larger than most funded platforms ever deliver. Attempting breadth produces a shallow product that loses to focused tools.', 'Commit publicly only to Foundation and MVP. Treat the rest as direction.'],
    ['Comparator strength', 'KoboToolbox, REDCap and CommCare are mature, free or cheap, and trusted. "Connected" must be demonstrably worth a migration.', 'Pick one workflow Oona does that no assembly of those tools can, and lead with it.'],
    ['AI credibility', 'A single overconfident generated finding in front of a methodologist can end the product’s credibility with an entire research community.', 'Ship evidence typing, limitations and discarded-analysis reporting before any generative surface.'],
    ['Transcription quality', 'Qualitative value depends on transcription and translation quality in languages where models are weakest.', 'Validate quality in two target languages before committing Listen to a roadmap date.'],
    ['Governance variation', 'Ethics, residency and data-sharing requirements differ by country, institution and funder.', 'Make residency and retention tenant configuration, not deployment variants.'],
    ['Offline engineering cost', 'Local-first correctness is consistently underestimated and is not visible in a demo.', 'Budget it as Foundation engineering with its own test strategy, not as a feature of collection.']
  ]),
  SP(200),
  H2('13.2 Open questions'),
  BULLET('Who is the first buyer — a research institution, an implementing NGO, a funder-mandated programme, or a ministry? Each implies a different MVP.'),
  BULLET('Is the wedge qualitative-plus-quantitative in one place, or offline longitudinal cohort management? They lead to different Phase 1 scopes.'),
  BULLET('Does Oona host participant data, or can it operate against a partner’s store? This changes the security model fundamentally.'),
  BULLET('What is the minimum instrument builder that a real pilot study needs? This is the largest single estimation uncertainty in Phase 1.'),
  BULLET('Which literature sources can be licensed for retrieval with citation preservation, and at what cost?'),
  BULLET('Does the pilot study need WhatsApp in Phase 1, or does per-channel consent modelling suffice until Phase 2?'),
  SP(240),
  RULE(),
  P([R('End of document. ', { bold: true, color: INK }),
     R('Oona technical and product scope, v0.2 — a living document. Companion deliverables: five HTML concept prototypes and the Oona pitch deck.', { italics: true })], { size: 18 })
];

/* ══════════════════════════════════════════════════════════════════════════ */
const doc = new Document({
  creator: 'AIMCorp', title: 'Oona — Technical and Product Scope',
  description: 'Scope and architecture document for Oona by AIMCorp',
  numbering: { config: [{
    reference: 'oona-bullets',
    levels: [
      { level: 0, format: LevelFormat.BULLET, text: '—', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 360, hanging: 240 } },
                 run: { color: SALMON, size: 20 } } },
      { level: 1, format: LevelFormat.BULLET, text: '·', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 720, hanging: 240 } }, run: { color: SALMON } } }
    ]
  }]},
  styles: { default: {
    document: { run: { font: 'Calibri', size: 20, color: INK2 } },
    heading1: { run: { font: 'Georgia', size: 30, color: DEEP, bold: false } },
    heading2: { run: { font: 'Georgia', size: 23, color: DEEP, bold: false } },
    heading3: { run: { font: 'Calibri', size: 20, color: PRIMARY, bold: true } }
  }},
  sections: [{
    properties: {
      page: { size: { width: 12240, height: 15840 },
              margin: { top: 1440, bottom: 1300, left: 1440, right: 1440 } }
    },
    footers: { default: new Footer({ children: [
      new Paragraph({ alignment: AlignmentType.RIGHT,
        border: { top: { style: BorderStyle.SINGLE, size: 4, color: LINE } },
        spacing: { before: 120 },
        children: [
          R('Oona by AIMCorp  ·  Technical and Product Scope v0.2  ·  ', { size: 15, color: INK3 }),
          new TextRun({ children: [PageNumber.CURRENT], size: 15, color: INK3 })
        ] })
    ]}) },
    children: [
      ...cover, ...toc,
      ...s1, ...s2, ...s3, ...s4, ...s5, ...s6, ...s7, ...s8, ...s9, ...s10, ...s11, ...s12, ...s13
    ]
  }]
});

Packer.toBuffer(doc).then(b => {
  fs.writeFileSync('/Users/suhanasaigoli/Desktop/Projects/AIMCORP/Oona/docs/Oona-Technical-Scope.docx', b);
  console.log('written', b.length, 'bytes');
});
