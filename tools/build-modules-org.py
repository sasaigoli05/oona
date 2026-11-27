#!/usr/bin/env python3
"""
Organisation and remaining-research module screens for the Oona prototype.

Shares the block helpers and page template with build-modules.py (which holds
the laboratory screens). Loaded by path because that file's name is hyphenated.

    python3 tools/build-modules-org.py
"""
import importlib.util, os

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('bm', os.path.join(HERE, 'build-modules.py'))
_bm = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_bm)          # __name__ != '__main__', so nothing regenerates
globals().update({k: v for k, v in vars(_bm).items() if not k.startswith('_')})


# ═══════════════════════════════════════════════════════════════════════════
#  ORGANISATION
# ═══════════════════════════════════════════════════════════════════════════

def org_grants():
    page('11-grants-funding.html', 'grants',
         'Kilifi Research Consortium|Organisation|Grants',
         'Grants &amp; funding',
         '<span class="chip chip-warn">4 reports due this quarter</span>'
         '<span>9 grants · 7 funders</span><span class="muted">·</span>'
         '<span>KES 121.1M awarded · KES 54.2M remaining</span><span class="muted">·</span>'
         '<span>2 awards close within 12 months</span>',
         eyebrow='Award register · terms · deliverables',
         actions='<button class="btn btn-sm">Funder contacts</button><button class="btn btn-sm btn-primary">Add award</button>',
         kpis=[
            kpi('Awarded', 'KES 121.1', 'M', 'Across 9 live grants'),
            kpi('Remaining', 'KES 54.2', 'M', '44.8% of the portfolio', barpct=45),
            kpi('Reports due', '4', '', 'Next: Wellcome interim, 15 Dec', vcolor='var(--warn)'),
            kpi('Deliverables overdue', '1', '', 'County cervical screening dataset', vcolor='var(--serious)'),
            kpi('Closing in 12 months', '2', '', 'KES 22.2M of annual income'),
            kpi('Funder concentration', '66', '%', 'Top two funders', 'trend-down'),
         ],
         left=[
            card('Award register', 'Every grant, its period, and what is still owed to the funder',
                 table([('Award', ''), ('Funder', ''), ('Value', 'num'), ('Period', ''), ('Drawn', ''), ('Next obligation', '')],
                   [['<div class="t-main">WT-2024-0918</div><div class="t-sub">HPV acceptance &amp; access</div>',
                     'Wellcome Trust', '48.2M', 'Oct 24 – Sep 27', bar(61, sub='61%'),
                     '<div class="t-main" style="color:var(--warn)">Interim report 15 Dec</div>'],
                    ['<div class="t-main">BMGF-INV-061142</div><div class="t-sub">Maternal anaemia cohort</div>',
                     'Gates Foundation', '32.6M', 'Mar 25 – Mar 28', bar(44, sub='44%'),
                     '<div class="t-main">Annual report 31 Dec</div>'],
                    ['<div class="t-main">D43-TW012204</div><div class="t-sub">CHW retention study</div>',
                     'NIH · Fogarty', '18.1M', 'Nov 25 – Nov 28', bar(23, sub='23%'),
                     '<div class="t-main">Progress report Mar 27</div>'],
                    ['<div class="t-main">KC-UNFPA-2025-11</div><div class="t-sub">Cervical screening</div>',
                     'Kilifi County · UNFPA', '12.8M', 'Jan 25 – Dec 26', bar(91, 'var(--warn)', '91%'),
                     '<div class="t-main" style="color:var(--serious)">Dataset overdue 12 days</div>'],
                    ['<div class="t-main">GCC-R4-0881</div><div class="t-sub">Adolescent mental health</div>',
                     'Grand Challenges Canada', '9.4M', 'Feb 25 – Feb 27', bar(78, sub='78%'),
                     '<div class="t-main">Final report Apr 27</div>']]),
                 foot='<span>Drawn is computed from the ledger. A grant cannot show spend the accounts do not have.</span>'),
            card('Award terms — WT-2024-0918',
                 'Parsed from the grant agreement into obligations the platform can actually track',
                 table([('Obligation', ''), ('Due', ''), ('State', '')],
                   [[main_cell('Interim narrative and financial report', 'Sections 4.1 and 4.2'), '15 Dec 2026', pip('warn', 'Drafting')],
                    [main_cell('Annual audited statement', 'Section 6.3'), '31 Mar 2027', pip('idle', 'Not started')],
                    [main_cell('Data management plan review', 'Section 9.1 · annual'), '1 Oct 2026', pip('good', 'Submitted')],
                    [main_cell('Open access publication', 'Section 11 · within 6 months of acceptance'), 'On publication', pip('idle', 'Not triggered')],
                    [main_cell('Notify of key personnel change', 'Section 7.4 · within 30 days'), 'Event-driven', pip('warn', '2 posts vacant since July')],
                    [main_cell('Final report and dataset deposit', 'Section 12'), '31 Dec 2027', pip('idle', 'Not started')]]),
                 foot='<span class="concept-flag">Concept</span>'
                      '<span>Document parsing is not implemented here. In production the agreement PDF would generate this list for a human to confirm.</span>'),
            card('Restricted fund balances', 'What is left, and what it may be spent on',
                 table([('Fund', ''), ('Balance', 'num'), ('Restriction', ''), ('Expires', '')],
                   [[main_cell('Wellcome · consumables'), 'KES 4.12M', 'Laboratory consumables only', 'Sep 2027'],
                    [main_cell('Wellcome · personnel'), 'KES 7.84M', 'Named posts only', 'Sep 2027'],
                    [main_cell('Gates · field operations'), 'KES 9.20M', 'Field costs and CHW stipends', 'Mar 2028'],
                    [main_cell('NIH · training'), 'KES 2.60M', 'Training and fellowships only', 'Nov 2028'],
                    [main_cell('Unrestricted'), 'KES 1.94M', 'Any purpose', '—']]),
                 foot='<span>A requisition against the wrong fund is refused at approval, not discovered at audit.</span>'),
         ],
         right=[
            card('Reports due', 'The calendar funders actually judge you on',
                 att('var(--serious-tint)', 'var(--serious)', 'Cervical screening dataset — 12 days overdue',
                     'Kilifi County · UNFPA · the deliverable is a de-identified export, now ready')
                 + att('var(--warn-tint)', 'var(--warn)', 'Wellcome interim report — 18 days',
                       'Narrative and financial · 62% auto-filled from indicators already')
                 + att('var(--warn-tint)', 'var(--warn)', 'Gates annual report — 34 days',
                       'Annual narrative, financial and indicator return')
                 + att('var(--surface-3)', 'var(--ink-2)', 'County quarterly returns × 2 — 41 days',
                       'Standard county template, exports from the indicator library'),
                 foot='<a href="14-reporting-studio.html" style="font-weight:500">Open reporting studio →</a>'),
            intel('Funding intelligence', 'Run weekly against the register and the pipeline',
                  pattern('Replacement risk on the Wellcome award',
                          'It ends September 2027 and is 40% of the portfolio. At the historic 31% success rate '
                          'and a 9-month decision cycle, a replacement concept note needs to go out by March 2027.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">Model the funding gap</button></div>')
                  + pattern('The county award is likely to underspend its final quarter',
                            'KES 1.15M remains with five weeks left and no open commitments. County awards '
                            'rarely permit carry-over.')
                  + '<div class="audit">'
                    '<div style="font-weight:550;color:var(--ink);margin-bottom:7px">Across 9 awards</div>'
                    '<div class="audit-row"><span class="audit-n">2</span><span>need action this quarter</span></div>'
                    '<div class="audit-row"><span class="audit-n">1</span><span>has an overdue deliverable</span></div>'
                    '<div class="audit-row"><span class="audit-n">6</span><span>on track</span></div></div>'),
            card('Funder relationships', 'Who to talk to, and when you last did',
                 table([('Funder', ''), ('Contact', ''), ('Last contact', '')],
                   [[main_cell('Wellcome Trust'), 'S. Okeyo, Programme Officer', '14 Nov · site visit'],
                    [main_cell('Gates Foundation'), 'R. Mehta, Senior Officer', '2 Oct · quarterly call'],
                    [main_cell('NIH · Fogarty'), 'D. Kimani, Programme Director', '18 Sep · award kickoff'],
                    [main_cell('Kilifi County'), 'Dr. J. Mwangi, CHMT', '21 Nov · county review']])),
         ],
         foot='<span>9 live awards · 7 funders</span>'
              '<span>Awarded <b>KES 121.1M</b> · remaining <b>KES 54.2M</b></span>'
              '<span>Register <b class="mono">FY2026</b></span>')


def org_finance():
    script = (
      '<script>\n'
      "const CATS = [\n"
      "  { label: 'Personnel',  values: [1.84,1.86,1.88,1.90,1.92,1.92,1.88,1.84,1.84,1.86,1.84] },\n"
      "  { label: 'Field ops',  values: [2.10,2.24,2.18,2.36,2.28,2.30,1.86,1.74,1.80,1.78,1.72] },\n"
      "  { label: 'Laboratory', values: [0.94,1.02,1.18,1.24,1.30,1.26,1.34,1.42,1.38,1.46,1.52] },\n"
      "  { label: 'Core',       values: [0.42,0.44,0.46,0.48,0.52,0.58,0.62,0.64,0.68,0.72,0.84] }\n"
      "];\n"
      "Oona.lineChart(document.getElementById('fin'), {\n"
      "  height: 270,\n"
      "  x: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov'],\n"
      "  series: CATS, yMax: 2.8, yTicks: 4,\n"
      "  yFmt: v => v.toFixed(1) + 'M', fmt: v => 'KES ' + v.toFixed(2) + 'M',\n"
      "  aria: 'Monthly spend by category. Field operations falls from July; laboratory rises steadily.'\n"
      "});\n"
      "document.getElementById('lg-fin').innerHTML = CATS\n"
      "  .map((c,i) => '<span><i style=\"background:var(--series-' + (i+1) + ')\"></i>' + c.label + '</span>').join('');\n"
      '</script>')
    page('12-budget-finance.html', 'finance',
         'Kilifi Research Consortium|Organisation|Finance',
         'Budget &amp; finance',
         '<span class="chip chip-warn">KES 1.5M behind plan</span>'
         '<span>Period 11 · closed through 31 October</span><span class="muted">·</span>'
         '<span>5 cost centres · 9 funds</span><span class="muted">·</span>'
         '<span>Reporting currency KES</span>',
         eyebrow='Budget versus actual · commitments · forecast',
         actions='<button class="btn btn-sm">Export to QuickBooks</button><button class="btn btn-sm btn-primary">Close period</button>',
         kpis=[
            kpi('Budget to date', 'KES 68.4', 'M', 'Phased across 11 periods'),
            kpi('Actual', 'KES 66.9', 'M', '97.8% of phased budget', barpct=98),
            kpi('Committed', 'KES 2.18', 'M', 'Ordered, not yet invoiced'),
            kpi('Variance', '−KES 1.5', 'M', 'Underspend, not saving', 'trend-down', vcolor='var(--warn)'),
            kpi('Monthly burn', 'KES 4.6', 'M', '8% below plan'),
            kpi('Unposted items', '14', '', '3 over 30 days old', vcolor='var(--warn)'),
         ],
         left=[
            card('Budget versus actual by cost centre', 'Period 11 · year to date · KES',
                 table([('Cost centre', ''), ('Budget', 'num'), ('Actual', 'num'), ('Committed', 'num'),
                        ('Variance', 'num'), ('Utilisation', '')],
                   [[main_cell('KRC-01 Field operations', 'Transport, per diem, CHW stipends'),
                     '24.60M', '22.94M', '0.31M', '<span style="color:var(--warn)">−1.66M</span>', bar(93, sub='93%')],
                    [main_cell('KRC-02 Personnel', '64 staff and CHWs'),
                     '21.80M', '20.42M', '0.00M', '<span style="color:var(--warn)">−1.38M</span>', bar(94, sub='94%')],
                    [main_cell('KRC-04 Laboratory', 'Reagents, consumables, equipment'),
                     '12.90M', '13.46M', '1.28M', '<span style="color:var(--serious)">+0.56M</span>', bar(104, 'var(--serious)', '104%')],
                    [main_cell('KRC-03 Qualitative', 'Transcription, translation, coding'),
                     '4.20M', '4.08M', '0.12M', '−0.12M', bar(97, sub='97%')],
                    [main_cell('KRC-05 Core and overhead', 'Administration, audit, insurance'),
                     '4.90M', '6.00M', '0.47M', '<span style="color:var(--serious)">+1.10M</span>', bar(122, 'var(--serious)', '122%')]]),
                 foot='<span class="chip chip-serious">Two centres over budget</span>'
                      '<span>Laboratory overspend is largely the CF-01 repair and an early reagent order.</span>'),
            card('Spend by month and category', 'All programmes · KES millions',
                 '<div class="viz" id="fin"></div>',
                 action='<div class="legend" id="lg-fin"></div>',
                 foot='<span>Personnel is stable; field operations fell away from July when two posts went vacant.</span>'),
            card('Variance explanations', 'Required above KES 500k — the funder will ask',
                 table([('Centre', ''), ('Variance', 'num'), ('Explanation', ''), ('By', '')],
                   [[main_cell('KRC-01 Field'), '−1.66M',
                     '<div class="t-main">Fewer field days than planned</div><div class="t-sub">Two researcher posts vacant since July; recruitment under way</div>', 'A. Wanjiru'],
                    [main_cell('KRC-02 Personnel'), '−1.38M',
                     '<div class="t-main">The same two vacancies</div><div class="t-sub">Offers out, expected start January</div>', 'A. Wanjiru'],
                    [main_cell('KRC-04 Laboratory'), '+0.56M',
                     '<div class="t-main">Unplanned centrifuge repair and early reagent purchase</div><div class="t-sub">Reagent order pulled forward to protect the HPV run</div>', 'M. Kazungu'],
                    [main_cell('KRC-05 Core'), '+1.10M',
                     '<div class="t-main" style="color:var(--serious)">No explanation recorded</div><div class="t-sub">Blocks the Wellcome interim report</div>', '—']]),
                 foot='<span class="chip chip-serious">1 explanation missing</span>'
                      '<span>The interim report cannot be submitted until KRC-05 is explained.</span>'),
         ],
         right=[
            intel('Financial intelligence', 'Thirty-one signals checked nightly',
                  pattern('Core and overhead is 22% over budget',
                          'KES 1.10M above plan, driven by audit fees KES 0.4M above quote and an insurance '
                          'renewal that rose 31%. Neither was re-forecast after the increase.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">Open the transactions</button></div>')
                  + pattern('Three unposted items are over 30 days old',
                            'KES 184,000 in total. Unposted items at period close are the most common '
                            'audit finding in this sector.')
                  + '<div class="audit">'
                    '<div style="font-weight:550;color:var(--ink);margin-bottom:7px">Oona checked 31 signals</div>'
                    '<div class="audit-row"><span class="audit-n">1</span><span>needs a decision this week</span></div>'
                    '<div class="audit-row"><span class="audit-n">3</span><span>worth watching</span></div>'
                    '<div class="audit-row"><span class="audit-n">27</span><span>within normal variance</span></div></div>'),
            card('Awaiting your approval', 'Finance Manager queue',
                 att('var(--serious-tint)', 'var(--serious)', 'REQ-2026-0233 · KES 289,200',
                     'HPV extraction kits · budget available · pending 4 hours')
                 + att('var(--warn-tint)', 'var(--warn)', 'REQ-2026-0232 · KES 64,800',
                       'Centrifuge rotor seal · CF-01 down 14 days')
                 + att('var(--warn-tint)', 'var(--warn)', 'Subaward disbursement · KES 1.84M',
                       'Pwani Community Organisation · blocked on expenditure return')
                 + att('var(--surface-3)', 'var(--ink-2)', '14 unposted journal items',
                       'KES 412,000 · 3 over 30 days'),
                 foot='<a href="23-procurement.html" style="font-weight:500">Open procurement →</a>'),
            card('Cost per participant', 'The figure only a connected platform can produce',
                 table([('Site', ''), ('Cost', 'num'), ('vs mean', '')],
                   [[main_cell('Kilifi North'), 'KES 4,180', '<span style="color:var(--serious)">+29%</span>'],
                    [main_cell('Kwale Town'), 'KES 3,410', '+5%'],
                    [main_cell('Mtwapa'), 'KES 3,190', '−2%'],
                    [main_cell('Msambweni'), 'KES 3,120', '−4%']])
                 + ev('hyp', 'Oona hypothesises',
                      'The Kilifi North difference is transport and specimen shipping, not staff time. '
                      'Consolidating to twice-weekly lab runs would recover roughly KES 240 per participant.'),
                 foot='<span>Built from finance, cohort, lab and logistics together.</span>'),
         ],
         foot='<span>Period <b class="mono">FY2026-P11</b></span>'
              '<span>Closed through <b>31 Oct 2026</b></span>'
              '<span>5 cost centres · 9 funds</span>',
         script=script)


def org_people():
    def alloc(parts):
        segs = ''.join('<span style="width:%s%%;background:%s"></span>' % (p, c) for p, c in parts)
        return '<div class="stackbar">%s</div>' % segs
    page('13-people-effort.html', 'people',
         'Kilifi Research Consortium|Organisation|People',
         'People &amp; effort',
         '<span class="chip chip-serious">3 certifications lapsed</span>'
         '<span>64 staff and CHWs · 52.4 FTE</span><span class="muted">·</span>'
         '<span>2 vacancies</span><span class="muted">·</span>'
         '<span>Timesheets 91% complete for October</span>',
         eyebrow='Staff · assignments · effort allocation across grants',
         actions='<button class="btn btn-sm">Org chart</button><button class="btn btn-sm btn-primary">Add person</button>',
         kpis=[
            kpi('Headcount', '64', '', '38 field · 12 lab · 14 core'),
            kpi('Total FTE', '52.4', '', 'CHWs are part-time by design'),
            kpi('Effort charged', '96.2', '%', 'Of FTE allocated to a grant', barpct=96),
            kpi('Timesheets outstanding', '6', '', 'October · due 5 November', vcolor='var(--warn)'),
            kpi('Certifications lapsed', '3', '', 'GCP — blocks consent-taking', vcolor='var(--serious)'),
            kpi('Vacancies', '2', '', 'Open since July · offers out'),
         ],
         left=[
            card('Effort allocation', 'Who is charged to which grant — the figure every funder audit tests',
                 table([('Person', ''), ('Role', ''), ('FTE', 'num'), ('Allocation across grants', ''), ('State', '')],
                   [[main_cell('Dr. A. Wanjiru', 'Executive Director · PI'), 'Leadership', '1.0',
                     alloc([(35, 'var(--series-1)'), (25, 'var(--series-2)'), (15, 'var(--series-3)'), (25, 'var(--ink-4)')]), pip('good', 'Complete')],
                    [main_cell('M. Kazungu', 'Laboratory Manager'), 'Laboratory', '1.0',
                     alloc([(55, 'var(--series-1)'), (35, 'var(--series-2)'), (10, 'var(--ink-4)')]), pip('good', 'Complete')],
                    [main_cell('J. Mwakio', 'Senior Field Researcher'), 'Field', '1.0',
                     alloc([(100, 'var(--series-1)')]), pip('good', 'Complete')],
                    [main_cell('J. Safari', 'Laboratory Technologist'), 'Laboratory', '1.0',
                     alloc([(40, 'var(--series-1)'), (60, 'var(--series-2)')]), pip('warn', 'Timesheet missing')],
                    [main_cell('A. Mwangome', 'Laboratory Technologist'), 'Laboratory', '1.0',
                     alloc([(45, 'var(--series-1)'), (40, 'var(--series-2)'), (15, 'var(--series-3)')]), pip('good', 'Complete')],
                    [main_cell('M. Achieng', 'CHW Coordinator'), 'Field', '0.8',
                     alloc([(60, 'var(--series-1)'), (40, 'var(--series-3)')]), pip('bad', 'GCP lapsed')],
                    [main_cell('Vacant', 'Field Researcher × 2'), 'Field', '2.0',
                     alloc([(100, 'var(--surface-4)')]), pip('idle', 'Vacant since July')]]),
                 action='<div class="legend">'
                        '<span><i style="background:var(--series-1)"></i>Wellcome</span>'
                        '<span><i style="background:var(--series-2)"></i>Gates</span>'
                        '<span><i style="background:var(--series-3)"></i>NIH</span>'
                        '<span><i style="background:var(--ink-4)"></i>Core</span></div>',
                 foot='<span>Allocation is charged from timesheets, not from an intention recorded at the start of the grant.</span>'),
            card('Certifications and training', 'What lapses, and what it blocks',
                 table([('Person', ''), ('Certification', ''), ('Expires', ''), ('Blocks', ''), ('State', '')],
                   [[main_cell('M. Achieng'), 'GCP', '<span style="color:var(--serious)">14 Oct 2026</span>',
                     'Consent-taking', pip('bad', 'Lapsed 44 days')],
                    [main_cell('P. Chengo'), 'GCP', '<span style="color:var(--serious)">2 Nov 2026</span>',
                     'Consent-taking', pip('bad', 'Lapsed 25 days')],
                    [main_cell('S. Mwarabu'), 'Biosafety level 2', '<span style="color:var(--serious)">18 Nov 2026</span>',
                     'Specimen handling', pip('bad', 'Lapsed 9 days')],
                    [main_cell('J. Safari'), 'GCP', '12 Feb 2027', 'Consent-taking', pip('warn', '77 days')],
                    [main_cell('M. Kazungu'), 'Biosafety level 2', '4 Jun 2027', 'Specimen handling', pip('good', 'Current')]]),
                 foot='<span>A lapsed GCP certificate removes the consent step from that person’s device until it is renewed.</span>'),
         ],
         right=[
            intel('Workforce intelligence', 'Checked against timesheets and grant terms',
                  pattern('Effort on the Gates award exceeds its budgeted FTE',
                          'Charged 4.2 FTE against a budgeted 3.8 since September, mostly laboratory time '
                          'absorbed after CF-01 went out of service. At this rate the personnel line is '
                          'exhausted two months early.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">Model a reallocation</button></div>')
                  + pattern('The two vacancies explain most of the underspend',
                            'KES 1.38M in personnel and KES 1.66M in field operations. Filling them in January '
                            'still leaves roughly KES 1.9M unspent at grant close.')),
            card('Vacancies', '2 open · both funded',
                 rows_list([
                    (chip('Open', 'chip-warn'), 'Field Researcher × 2 · Kilifi North',
                     'Funded by Wellcome to Sep 2027 · offers out, expected start January'),
                    (chip('Planned', 'chip-outline'), 'Data Manager',
                     'Proposed in the next Gates renewal · not yet funded'),
                 ])),
            card('Timesheet compliance', 'October · due 5 November',
                 '<div class="stack gap-10">'
                 + ''.join('<div><div class="row gap-8" style="margin-bottom:5px">'
                           '<span style="font-size:12.5px;font-weight:500">%s</span>'
                           '<span class="small muted mla num">%s</span></div>%s</div>' % (n, v, bar(p, c))
                           for n, v, p, c in [
                              ('Core team', '14 / 14', 100, 'var(--good)'),
                              ('Laboratory', '11 / 12', 92, 'var(--warn)'),
                              ('Field researchers', '33 / 38', 87, 'var(--warn)')])
                 + '</div>'
                 + '<p class="small muted" style="margin:10px 0 0">Six timesheets outstanding. Effort cannot be '
                   'charged to a grant without one, so these become unallocated cost.</p>'),
         ],
         foot='<span>64 people · 52.4 FTE</span>'
              '<span>Effort charged <b>96.2%</b></span>'
              '<span>Period <b class="mono">FY2026-P11</b></span>')


def org_reporting():
    page('14-reporting-studio.html', 'reporting',
         'Kilifi Research Consortium|Organisation|Reporting',
         'Reporting studio',
         '<span class="chip chip-warn">4 reports due</span>'
         '<span>Wellcome interim · due 15 December</span><span class="muted">·</span>'
         '<span>62% auto-filled</span><span class="muted">·</span>'
         '<span>41 indicators in the library</span>',
         eyebrow='Funder reports · indicators · exports',
         actions='<button class="btn btn-sm">Indicator library</button><button class="btn btn-sm btn-primary">Generate draft</button>',
         kpis=[
            kpi('Reports due', '4', '', 'Next in 18 days', vcolor='var(--warn)'),
            kpi('Auto-filled', '62', '%', 'Of this report’s figures', barpct=62),
            kpi('Indicators', '41', '', '28 shared across funders'),
            kpi('Blocking issues', '2', '', 'Variance explanation · 1 dataset', vcolor='var(--serious)'),
            kpi('Last submitted', '2 Oct', '', 'Gates quarterly · accepted'),
            kpi('Export formats', '5', '', 'DHIS2 · CSV · Word · PDF · API'),
         ],
         left=[
            card('Wellcome interim report — draft', 'Every figure carries its source; nothing is typed twice',
                 '<div style="font-family:var(--display);font-size:19px;color:var(--deep);margin-bottom:4px">'
                 '4.1 Progress against objectives</div>'
                 + ev('data', 'Auto-filled from the platform',
                      'As of 31 October 2026 the study had enrolled <b style="color:var(--ink)">1,842</b> participants '
                      'against a target of 2,400 (<b style="color:var(--ink)">76.8%</b>), across four sites in Kilifi '
                      'and Kwale Counties. Retention at the Month 6 visit is <b style="color:var(--ink)">84.8%</b> '
                      '(1,156 of 1,364 eligible). <b style="color:var(--ink)">38</b> of 46 planned qualitative '
                      'interviews have been transcribed and coded.'
                      '<div class="ask-src" style="margin-top:10px">Sources: '
                      '<span class="chip chip-outline">Cohort · dataset v2026-10-31.1</span>'
                      '<span class="chip chip-outline">Listen · 38 transcripts</span></div>')
                 + '<div style="font-family:var(--display);font-size:19px;color:var(--deep);margin:20px 0 4px">'
                   '4.2 Emerging findings</div>'
                 + ev('hyp', 'Oona drafted this — a researcher must accept it',
                      'Caregiver acceptance of HPV dose 1 is 67.1% overall, with substantial variation by site '
                      '(52.6% to 74.2%). An investigation (INV-0142) found the site difference largely attenuates '
                      'once provider recommendation is included (aOR 0.81, 95% CI 0.58–1.12), suggesting the gap '
                      'reflects differential offer rather than differential willingness.'
                      '<div style="margin-top:9px"><button class="btn btn-sm btn-primary">Accept</button> '
                      '<button class="btn btn-sm">Edit</button> '
                      '<button class="btn btn-sm btn-ghost">Reject</button></div>')
                 + '<div style="font-family:var(--display);font-size:19px;color:var(--deep);margin:20px 0 4px">'
                   '5.1 Financial summary</div>'
                 + ev('data', 'Auto-filled from the ledger',
                      'Expenditure to 31 October 2026 is <b style="color:var(--ink)">KES 29.4M</b> of the '
                      'KES 48.2M award (61%), against a phased budget of KES 30.6M.'
                      '<div style="margin-top:9px;color:var(--serious)"><b>Blocked:</b> the KRC-05 variance of '
                      'KES 1.10M has no recorded explanation. This section cannot be submitted until it does.</div>'),
                 foot='<span class="chip chip-warn">2 blocking issues</span>'
                      '<span>62% of the report is already filled from systems of record.</span>'),
            card('Indicator library', 'Define once, report to every funder in their own format',
                 table([('Indicator', ''), ('Definition', ''), ('Value', 'num'), ('Used by', '')],
                   [[main_cell('Participants enrolled'), 'Count of consented, eligible enrolments', '1,842',
                     '<span class="chip chip-outline">Wellcome</span> <span class="chip chip-outline">County</span>'],
                    [main_cell('Retention at Month 6'), 'Completed M6 / eligible cohort', '84.8%',
                     '<span class="chip chip-outline">Wellcome</span>'],
                    [main_cell('HPV dose 1 acceptance'), 'Accepted / eligible caregivers', '67.1%',
                     '<span class="chip chip-outline">Wellcome</span> <span class="chip chip-outline">DHIS2</span>'],
                    [main_cell('Specimens processed'), 'Accessioned and released', '4,972',
                     '<span class="chip chip-outline">Wellcome</span>'],
                    [main_cell('CHWs trained'), 'Completed the full module', '212',
                     '<span class="chip chip-outline">NIH</span> <span class="chip chip-outline">County</span>'],
                    [main_cell('Cost per participant'), 'Total programme cost / enrolled', 'KES 3,610',
                     '<span class="chip chip-outline">Gates</span>']]),
                 foot='<span>One definition per indicator means two funders cannot be given two different numbers for the same thing.</span>'),
         ],
         right=[
            intel('Narrative drafting', 'Drafts from your own data, never from memory',
                  pattern('62% of this report filled automatically',
                          'Enrolment, retention, qualitative progress, specimen counts and the financial summary '
                          'all come from systems of record with a citation attached to each figure.')
                  + pattern('Two sections still need a human',
                            'The emerging-findings narrative is machine-drafted and awaits researcher acceptance. '
                            'The financial section is blocked on a missing variance explanation.')
                  + '<div class="audit">'
                    '<div style="font-weight:550;color:var(--ink);margin-bottom:7px">Rules Oona follows when drafting</div>'
                    '<div class="audit-row"><span class="audit-n">1</span><span>every number carries its source and dataset version</span></div>'
                    '<div class="audit-row"><span class="audit-n">2</span><span>machine-written narrative is labelled, never passed off as yours</span></div>'
                    '<div class="audit-row"><span class="audit-n">3</span><span>if a figure cannot be sourced, it is left blank</span></div></div>'),
            card('Report calendar', 'Next six months',
                 '<div class="coc">'
                 + ''.join('<div class="coc-e%s"><div style="font-size:12.5px;color:var(--ink)">%s</div>'
                           '<div class="small muted">%s</div></div>' % (c, t, s)
                           for t, s, c in [
                             ('<b style="font-weight:500">Overdue</b> — County cervical screening dataset', 'UNFPA · 12 days late · export is ready', ' warn'),
                             ('<b style="font-weight:500">15 Dec</b> — Wellcome interim', 'Narrative, financial and indicators · drafting', ' warn'),
                             ('<b style="font-weight:500">31 Dec</b> — Gates annual', 'Annual narrative and indicator return', ''),
                             ('<b style="font-weight:500">31 Jan</b> — County quarterly × 2', 'Standard county template', ''),
                             ('<b style="font-weight:500">31 Mar</b> — Wellcome audited statement', 'External audit required', '')])
                 + '</div>'),
            card('Where reports go', 'Same indicators, different destinations',
                 rows_list([
                    (chip('DHIS2', 'chip-primary'), 'Kenya HIS · monthly aggregate',
                     'Approved indicators only · no identifiers ever leave'),
                    (chip('Word', 'chip-outline'), 'Funder narrative templates',
                     'Wellcome, Gates and NIH templates held in the platform'),
                    (chip('CSV', 'chip-outline'), 'De-identified dataset export',
                     'Runs the export de-identification profile and needs approval'),
                    (chip('API', 'chip-outline'), 'Partner dashboards',
                     'Scoped token, rate-limited, every call audited'),
                 ])),
         ],
         foot='<span>41 indicators · 28 shared</span>'
              '<span>4 reports due this quarter</span>'
              '<span>Dataset <b class="mono">v2026-10-31.1</b></span>')


def org_partners():
    page('15-partners-subawards.html', 'partners',
         'Kilifi Research Consortium|Organisation|Partners',
         'Partners &amp; subawards',
         '<span class="chip chip-serious">1 disbursement overdue</span>'
         '<span>6 implementing partners</span><span class="muted">·</span>'
         '<span>KES 18.6M in subawards</span><span class="muted">·</span>'
         '<span>3 counties</span>',
         eyebrow='Implementing partners · subawards · compliance',
         actions='<button class="btn btn-sm">Partner agreements</button><button class="btn btn-sm btn-primary">New subaward</button>',
         kpis=[
            kpi('Partners', '6', '', '4 CBOs · 1 university · 1 county'),
            kpi('Subaward value', 'KES 18.6', 'M', '15.4% of the portfolio'),
            kpi('Disbursed', 'KES 11.2', 'M', '60% of committed', barpct=60),
            kpi('Overdue returns', '2', '', 'Blocks further disbursement', vcolor='var(--serious)'),
            kpi('Compliance docs current', '22', '/ 26', '4 expired or missing', vcolor='var(--warn)'),
            kpi('Partner-collected records', '1,106', '', '26% of all enrolment'),
         ],
         left=[
            card('Subaward register', 'What each partner is contracted to do, and what they have been paid',
                 table([('Partner', ''), ('Role', ''), ('Award', 'num'), ('Disbursed', ''), ('Returns', ''), ('State', '')],
                   [[main_cell('Pwani Community Organisation', 'Kilifi North · CBO'), 'Community mobilisation, CHW supervision',
                     '4.80M', bar(62, sub='KES 2.98M'), '<span style="color:var(--serious)">Q3 overdue</span>', pip('bad', 'Payment held')],
                    [main_cell('Pwani University', 'Kilifi · academic'), 'Qualitative analysis, training',
                     '5.20M', bar(71, sub='KES 3.69M'), 'Current', pip('good', 'Active')],
                    [main_cell('Kwale Women’s Network', 'Kwale · CBO'), 'Participant recruitment, follow-up',
                     '3.40M', bar(58, sub='KES 1.97M'), 'Current', pip('good', 'Active')],
                    [main_cell('Msambweni Health Forum', 'Kwale · CBO'), 'Community advisory, dissemination',
                     '2.10M', bar(66, sub='KES 1.39M'), 'Current', pip('good', 'Active')],
                    [main_cell('Kilifi County Health', 'County government'), 'Facility access, CHW deployment',
                     '2.00M', bar(45, sub='KES 0.90M'), '<span style="color:var(--warn)">Q3 late</span>', pip('warn', 'Chasing')],
                    [main_cell('Coastal Data Collective', 'Mombasa · CBO'), 'Data entry support',
                     '1.10M', bar(25, sub='KES 0.28M'), 'Current', pip('good', 'Active')]]),
                 foot='<span>Disbursement is blocked automatically when an expenditure return is overdue — not by someone remembering.</span>'),
            card('Pwani Community Organisation — why payment is held', 'KES 1.84M · 38 days overdue',
                 '<div class="coc">'
                 '<div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Q3 tranche approved</b> KES 1.84M</div>'
                 '<div class="small muted">Finance Manager · 14 Oct</div></div>'
                 '<div class="coc-e warn"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Blocked</b> — Q2 expenditure return not received</div>'
                 '<div class="small muted">Automatic · subaward clause 7.2 · 20 Oct</div></div>'
                 '<div class="coc-e"><div style="font-size:12.5px;color:var(--ink)">Reminder sent · 3 Nov, 17 Nov</div>'
                 '<div class="small muted">Partner reports their bookkeeper left in September</div></div>'
                 '<div class="coc-e warn"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Escalated</b> to Executive Director</div>'
                 '<div class="small muted">25 Nov · still open</div></div></div>'
                 + ev('hyp', 'Oona hypothesises',
                      'This partner has filed every previous return on time for two years. A capacity problem '
                      'after staff turnover is more likely than a compliance problem. A template and two hours '
                      'of finance support would probably clear it faster than another reminder.'),
                 foot='<span>Partner CHWs are still working. Holding payment is a contractual control, not a judgement about the work.</span>'),
         ],
         right=[
            card('Compliance documents', '4 of 26 need attention',
                 table([('Partner', ''), ('Document', ''), ('State', '')],
                   [[main_cell('Pwani CBO'), 'Q2 expenditure return', pip('bad', 'Missing')],
                    [main_cell('Kilifi County'), 'Q3 expenditure return', pip('warn', 'Late')],
                    [main_cell('Coastal Data Collective'), 'Insurance certificate', pip('warn', 'Expires 31 Dec')],
                    [main_cell('Kwale Women’s Network'), 'Registration renewal', pip('warn', 'Expires 18 Jan')],
                    [main_cell('All others'), '22 documents', pip('good', 'Current')]]),
                 foot='<a href="16-compliance-documents.html" style="font-weight:500">Open the register →</a>'),
            intel('Partner intelligence', 'From disbursement, delivery and return history',
                  pattern('Partner-collected data is as complete as our own',
                          'Records from the four CBOs have a 1.1% data-quality flag rate against 1.2% for '
                          'directly employed teams. The usual assumption that partner data is weaker does not '
                          'hold here, and the funder report should say so.')
                  + pattern('Two partners depend on a single bookkeeper',
                            'Pwani CBO and Msambweni Health Forum both have one finance person and no deputy. '
                            'One departure has already cost 38 days.')),
            card('Why partners matter here', 'The numbers behind the model',
                 rows_list([
                    (chip('26%', 'chip-primary'), 'of all enrolment is partner-collected', '1,106 of 4,218 participants'),
                    (chip('6', 'chip-outline'), 'organisations across three counties',
                     'Four are community-based, with local language and trust'),
                    (chip('15%', 'chip-outline'), 'of the portfolio flows through subawards', 'KES 18.6M of KES 121.1M'),
                 ])),
         ],
         foot='<span>6 partners · KES 18.6M in subawards</span>'
              '<span>Disbursed <b>KES 11.2M</b></span>'
              '<span>2 returns overdue</span>')


def org_compliance():
    page('16-compliance-documents.html', 'compliance',
         'Kilifi Research Consortium|Organisation|Compliance',
         'Compliance &amp; documents',
         '<span class="chip chip-serious">2 approvals expiring</span>'
         '<span>148 controlled documents</span><span class="muted">·</span>'
         '<span>1 open audit finding</span><span class="muted">·</span>'
         '<span>Next external audit March 2027</span>',
         eyebrow='Ethics · policies · registrations · audit',
         actions='<button class="btn btn-sm">Audit pack</button><button class="btn btn-sm btn-primary">Upload document</button>',
         kpis=[
            kpi('Controlled documents', '148', '', 'Versioned, with owners'),
            kpi('Expiring in 90 days', '5', '', '2 are ethics approvals', vcolor='var(--warn)'),
            kpi('Open audit findings', '1', '', 'Procurement · single source', vcolor='var(--serious)'),
            kpi('Ethics approvals', '5', '', 'One per active study'),
            kpi('Policies current', '18', '/ 19', 'Data protection due for review'),
            kpi('Days to external audit', '124', '', 'March 2027'),
         ],
         left=[
            card('Ethics and regulatory approvals', 'The documents without which the research simply stops',
                 table([('Study', ''), ('Approval', ''), ('Reference', ''), ('Expires', ''), ('State', '')],
                   [[main_cell('Adolescent Mental Health Pilot'), 'KEMRI SERU', '<span class="mono-sm">SERU/4412/2025</span>',
                     '<span style="color:var(--serious)">14 Jan 2027</span>', pip('bad', '48 days · renewal not filed')],
                    [main_cell('Cervical Screening'), 'Kilifi County ethics', '<span class="mono-sm">KC-ERC-2025-08</span>',
                     '<span style="color:var(--warn)">28 Feb 2027</span>', pip('warn', '93 days')],
                    [main_cell('HPV Acceptance &amp; Access'), 'KEMRI SERU', '<span class="mono-sm">SERU/4188/2024</span>',
                     '30 Sep 2027', pip('good', 'Current')],
                    [main_cell('Maternal Anaemia Cohort'), 'KEMRI SERU', '<span class="mono-sm">SERU/4301/2025</span>',
                     '15 Mar 2028', pip('good', 'Current')],
                    [main_cell('CHW Retention Study'), 'KEMRI SERU + NIH IRB', '<span class="mono-sm">SERU/4466/2025</span>',
                     '2 Nov 2028', pip('good', 'Current')]]),
                 foot='<span class="chip chip-serious">Renewal lead time is typically 10 weeks</span>'
                      '<span>At 48 days, the Adolescent pilot is already inside the window where a gap is likely.</span>'),
            card('Audit findings', 'Open and closed, with the evidence attached',
                 table([('Finding', ''), ('Raised', ''), ('Owner', ''), ('State', '')],
                   [['<div class="t-main">Single-source procurement above threshold</div>'
                     '<div class="t-sub">PO-2026-0174 liquid nitrogen · KES 240,000 · sole regional supplier</div>',
                     'Internal · 12 Nov', 'Procurement', pip('bad', 'Open · justification requested')],
                    ['<div class="t-main">Unposted journal items over 30 days</div>'
                     '<div class="t-sub">Resolved by a monthly posting rule</div>',
                     'External · Mar 2026', 'Finance', pip('good', 'Closed 18 Jul')],
                    ['<div class="t-main">Consent forms stored with response data</div>'
                     '<div class="t-sub">Resolved by separating identifiers into the Vault</div>',
                     'External · Mar 2026', 'Data', pip('good', 'Closed 2 Sep')],
                    ['<div class="t-main">Subaward returns not consistently collected</div>'
                     '<div class="t-sub">Resolved by blocking disbursement on an overdue return</div>',
                     'Internal · Jun 2026', 'Finance', pip('good', 'Closed 14 Oct')]]),
                 foot='<span>Three of the four findings were closed by changing a rule in the platform, not by writing a memo.</span>'),
            card('Document register', 'Policies, agreements and registrations',
                 table([('Document', ''), ('Version', ''), ('Owner', ''), ('Review due', ''), ('State', '')],
                   [[main_cell('Data protection policy', 'Kenya DPA 2019 compliance'), 'v3',
                     'Data Manager', '<span style="color:var(--warn)">31 Dec 2026</span>', pip('warn', 'Review due')],
                    [main_cell('Procurement policy'), 'v3', 'Finance Manager', '14 Jun 2027', pip('good', 'Current')],
                    [main_cell('NGO registration certificate'), '—', 'Executive Director', '31 Mar 2027', pip('good', 'Current')],
                    [main_cell('Professional indemnity insurance'), '—', 'Finance Manager',
                     '<span style="color:var(--warn)">31 Dec 2026</span>', pip('warn', 'Renewal quote received')],
                    [main_cell('Standard subaward agreement'), 'v4', 'Executive Director', '1 Sep 2027', pip('good', 'Current')],
                    [main_cell('Laboratory SOP set'), 'v9 · 41 procedures', 'Lab Manager', '12 Apr 2027', pip('good', 'Current')]])),
         ],
         right=[
            card('Expiring soon', 'Ordered by how long the replacement takes, not by date',
                 att('var(--serious-tint)', 'var(--serious)', 'KEMRI SERU approval — 48 days',
                     'Adolescent Mental Health Pilot · renewal takes about 10 weeks · already tight')
                 + att('var(--warn-tint)', 'var(--warn)', 'Professional indemnity insurance — 34 days',
                       'Quote received, 31% higher than last year · not yet re-budgeted')
                 + att('var(--warn-tint)', 'var(--warn)', 'Data protection policy review — 34 days',
                       'Annual review · Kenya DPA 2019')
                 + att('var(--warn-tint)', 'var(--warn)', 'County ethics approval — 93 days',
                       'Cervical screening · study closes before this expires'),
                 foot='<span>Lead time, not the date, is what makes something urgent.</span>'),
            intel('Compliance intelligence', 'Checked nightly against the register',
                  pattern('The Adolescent pilot will likely have an approval gap',
                          'Renewal takes about 10 weeks here and nothing has been filed with 48 days left. '
                          'A gap means suspending enrolment, and the study already has only 148 participants.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">Start the renewal</button></div>')
                  + pattern('Three GCP certifications have lapsed',
                            'Two field researchers and one laboratory technologist. The platform has already '
                            'removed consent-taking from their devices, so the control is working — but three '
                            'people cannot do part of their job.')),
            card('Retention schedule', 'What is kept, for how long, and then deleted',
                 table([('Record type', ''), ('Retention', '')],
                   [[main_cell('Consent forms'), '10 years after study close'],
                    [main_cell('Research data'), '10 years after publication'],
                    [main_cell('Audio recordings'), '24 months after recording'],
                    [main_cell('Specimens'), 'Per participant consent · to Sep 2029'],
                    [main_cell('Financial records'), '7 years'],
                    [main_cell('Audit logs'), 'Indefinite']])
                 + '<p class="small muted" style="margin:10px 0 0">Deletion is scheduled and logged. '
                   'Keeping data longer than consent allows is as much a breach as losing it.</p>'),
         ],
         foot='<span>148 controlled documents</span>'
              '<span>1 open audit finding</span>'
              '<span>External audit <b>March 2027</b></span>')


def org_logistics():
    script = (
      '<script>\n'
      "Oona.lineChart(document.getElementById('fuel'), {\n"
      "  height: 240,\n"
      "  x: ['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov'],\n"
      "  series: [\n"
      "    { label: 'Fuel', values: [196,204,212,198,206,241,268,284], area: true },\n"
      "    { label: 'Vehicle service', values: [41,38,62,44,40,58,46,88], color: '--series-3' }\n"
      "  ],\n"
      "  yMax: 320, yTicks: 4, yFmt: v => Math.round(v) + 'k', fmt: v => 'KES ' + v + 'k',\n"
      "  aria: 'Fuel cost rising from 196 to 284 thousand shillings a month, with service costs spiking in November.'\n"
      "});\n"
      '</script>')
    page('17-field-logistics.html', 'logistics',
         'Kilifi Research Consortium|Organisation|Logistics',
         'Field logistics',
         '<span class="chip chip-good">6 teams deployed</span>'
         '<span>5 vehicles · 3 counties</span><span class="muted">·</span>'
         '<span>14 site visits this week</span><span class="muted">·</span>'
         '<span>31 specimen shipments this month</span>',
         eyebrow='Vehicles · travel · per diems · field assets',
         actions='<button class="btn btn-sm">Trip schedule</button><button class="btn btn-sm btn-primary">New travel request</button>',
         kpis=[
            kpi('Vehicles', '5', '', '4 available · 1 in service'),
            kpi('Fuel this month', 'KES 284', 'k', '11% above last month', 'trend-down'),
            kpi('Per diem claims', '38', '', '6 awaiting approval', vcolor='var(--warn)'),
            kpi('Distance this month', '11,240', 'km', 'Across 5 vehicles'),
            kpi('Field assets deployed', '41', '', '36 tablets · 5 cold boxes'),
            kpi('Cost per field day', 'KES 6,840', '', 'Including transport and per diem'),
         ],
         left=[
            card('Vehicle fleet', 'What is on the road, where, and what it costs',
                 table([('Vehicle', ''), ('Assigned', ''), ('Odometer', 'num'), ('Fuel / 100 km', 'num'), ('Service', ''), ('State', '')],
                   [[main_cell('KBZ 441J', 'Toyota Hilux 2021'), 'Team 3 · Kilifi North', '184,200', 'KES 1,640',
                     'Due 2,800 km', pip('good', 'On the road')],
                    [main_cell('KCA 118T', 'Toyota Land Cruiser 2019'), 'Team 6 · Msambweni', '241,800', 'KES 2,180',
                     '<span style="color:var(--warn)">Due 400 km</span>', pip('warn', 'Service due')],
                    [main_cell('KDD 902M', 'Toyota Hilux 2022'), 'Team 1 · Mtwapa', '96,400', 'KES 1,520',
                     'Due 6,100 km', pip('good', 'On the road')],
                    [main_cell('KBX 773P', 'Nissan NV350 2020'), 'Laboratory courier', '158,900', 'KES 1,710',
                     'Due 3,400 km', pip('good', 'On the road')],
                    [main_cell('KCF 205L', 'Toyota Hilux 2018'), 'Unassigned', '312,600', 'KES 2,440',
                     'In workshop', pip('bad', 'In service 6 days')]]),
                 foot='<span>Fuel per 100 km is computed from logged trips and fuel cards, not from a claim form.</span>'),
            card('Trip schedule', 'This week · 14 site visits',
                 table([('Date', ''), ('Team', ''), ('Destination', ''), ('Purpose', ''), ('Vehicle', '')],
                   [['Mon 24', 'Team 3', 'Kilifi North · Ganze', 'Month 6 visits × 12', 'KBZ 441J'],
                    ['Tue 25', 'Team 3', 'Kilifi North · Bamba', 'Month 6 visits × 9 · 2 referral follow-ups', 'KBZ 441J'],
                    ['Wed 26', 'Team 1', 'Mtwapa', 'Baseline × 14', 'KDD 902M'],
                    ['Wed 26', 'Courier', 'Kilifi North → lab', 'Specimen shipment SHP-0031', 'KBX 773P'],
                    ['Thu 27', 'Team 6', 'Msambweni coastal', 'Month 3 visits × 11', 'KCA 118T'],
                    ['Fri 28', 'Team 5', 'Msambweni', 'CHW supervision · 4 CHWs', 'KCA 118T']]),
                 foot='<span>A trip is generated from the visits due, so the schedule and the fieldwork cannot drift apart.</span>'),
            card('Fuel and transport cost', 'Last eight months · KES thousands',
                 '<div class="viz" id="fuel"></div>',
                 foot='<span>The rise from September tracks the extra lab courier runs from Kilifi North.</span>'),
         ],
         right=[
            intel('Logistics intelligence', 'From trips, shipments and fuel',
                  pattern('Specimen shipping from Kilifi North is inefficient',
                          '31 shipments this month, average 14 specimens each, on a 62 km round trip. '
                          'Consolidating to twice weekly would cut 11 trips and about KES 74,000 a month — '
                          'and would also help the HPV turnaround, because plates would fill faster.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">Model the consolidation</button></div>')
                  + pattern('KCF 205L costs more to run than it is worth',
                            'KES 2,440 per 100 km against a fleet average of KES 1,760, 312,600 km on the clock '
                            'and six days in the workshop this month.')),
            card('Per diem claims', '38 this month · 6 awaiting approval',
                 table([('Claimant', ''), ('Days', 'num'), ('Amount', 'num'), ('State', '')],
                   [[main_cell('J. Mwakio'), '5', 'KES 12,500', pip('warn', 'Awaiting approval')],
                    [main_cell('M. Achieng'), '4', 'KES 10,000', pip('warn', 'Awaiting approval')],
                    [main_cell('P. Chengo'), '5', 'KES 12,500', pip('good', 'Approved')],
                    [main_cell('S. Mwarabu'), '3', 'KES 7,500', pip('good', 'Paid')],
                    [main_cell('31 others'), '—', 'KES 268,000', pip('good', 'Processed')]]),
                 foot='<span>Claims are matched to logged trips automatically; a claim without a trip is flagged.</span>'),
            card('Field assets', '41 items deployed with teams',
                 rows_list([
                    (chip('36', 'chip-primary'), 'Android tablets', '33 synced · 3 offline · all encrypted and remotely wipeable'),
                    (chip('5', 'chip-outline'), 'Cold boxes with loggers', 'LG-218 to LG-222 · calibrated to Feb 2027'),
                    (chip('6', 'chip-outline'), 'Portable HemoCue units', 'Calibrated to Feb 2027'),
                    (chip('4', 'chip-outline'), 'Solar charging kits', 'Kilifi North and Msambweni, where mains power is unreliable'),
                 ])),
         ],
         foot='<span>5 vehicles · 11,240 km this month</span>'
              '<span>31 specimen shipments</span>'
              '<span>41 field assets deployed</span>',
         script=script)


def org_vault():
    page('18-vault-governance.html', 'vault',
         'Kilifi Research Consortium|Organisation|Vault',
         'Vault &amp; governance',
         '<span class="chip chip-good">All controls active</span>'
         '<span>64 users · 11 roles</span><span class="muted">·</span>'
         '<span>18 frozen dataset versions</span><span class="muted">·</span>'
         '<span>412,886 audit events this year</span>',
         eyebrow='Identity · consent · provenance · audit · export',
         actions='<button class="btn btn-sm">Export audit log</button><button class="btn btn-sm btn-primary">Review access</button>',
         kpis=[
            kpi('Users', '64', '', 'Across 11 roles and 6 organisations'),
            kpi('Identifier access', '4', 'people', 'Can re-identify a participant', vcolor='var(--warn)'),
            kpi('Frozen datasets', '18', '', 'Every analysis cites one'),
            kpi('Audit events', '412,886', '', 'This year · append-only'),
            kpi('Export requests', '2', 'pending', 'Both need approval', vcolor='var(--warn)'),
            kpi('Consent records', '4,218', '', 'Per purpose and per channel'),
         ],
         left=[
            card('Who can see what', 'Permissions derive from position in the organisation, not a list someone maintains',
                 table([('Role', ''), ('People', 'num'), ('Participant data', ''), ('Identifiers', ''), ('Finance', ''), ('Export', '')],
                   [[main_cell('Executive Director'), '1', 'All studies', pip('warn', 'Yes · logged'), 'Full', pip('good', 'Approve')],
                    [main_cell('Principal Investigator'), '3', 'Own studies', pip('warn', 'Yes · logged'), 'Own grants', pip('good', 'Request')],
                    [main_cell('Data Manager'), '2', 'All studies · de-identified', pip('warn', 'Yes · logged'), 'None', pip('good', 'Approve')],
                    [main_cell('Field Researcher'), '38', 'Assigned participants only', pip('idle', 'No'), 'None', pip('idle', 'No')],
                    [main_cell('Laboratory Technologist'), '12', 'Specimen records only', pip('idle', 'No'), 'None', pip('idle', 'No')],
                    [main_cell('Finance Manager'), '1', 'Aggregate only', pip('idle', 'No'), 'Full', pip('idle', 'No')],
                    [main_cell('Partner staff'), '7', 'Own site only', pip('idle', 'No'), 'None', pip('idle', 'No')]]),
                 foot='<span>A field researcher at Mtwapa cannot open a Kilifi North participant. That is derived from the org hierarchy, not configured per person.</span>'),
            card('Dataset versions', 'Frozen, immutable, and cited by every analysis',
                 table([('Version', ''), ('Frozen', ''), ('Records', 'num'), ('Cited by', ''), ('State', '')],
                   [['<span class="mono-sm">v2026-10-31.1</span>', '31 Oct 2026', '1,842',
                     'Wellcome interim report', pip('good', 'Current')],
                    ['<span class="mono-sm">v2026-09-21.3</span>', '21 Sep 2026', '1,839',
                     'INV-0142 · 6 model runs', pip('good', 'Retained')],
                    ['<span class="mono-sm">v2026-09-21.2</span>', '21 Sep 2026', '1,839',
                     '—', pip('idle', 'Superseded same day')],
                    ['<span class="mono-sm">v2026-06-30.1</span>', '30 Jun 2026', '1,204',
                     'Gates quarterly report', pip('good', 'Retained')],
                    ['<span class="mono-sm">v2026-03-31.1</span>', '31 Mar 2026', '684',
                     'Baseline paper · under review', pip('good', 'Retained')]]),
                 foot='<span>Re-running an analysis on a newer version produces a new result, never a quietly updated old one.</span>'),
            card('Audit log', 'Human and automated actions recorded identically',
                 table([('When', ''), ('Actor', ''), ('Action', ''), ('Subject', '')],
                   [['27 Nov 10:22', 'M. Kazungu', main_cell('Raised requisition REQ-2026-0233'), 'KES 289,200'],
                    ['27 Nov 09:41', 'M. Kazungu', main_cell('Stored specimen aliquots'), 'SPC-26-04412 × 3'],
                    ['27 Nov 08:42', 'J. Safari', main_cell('Accessioned specimen'), 'SPC-26-04412'],
                    ['27 Nov 03:14', '<span class="chip chip-intel">Oona</span>', main_cell('Opened investigation'), 'INV-0142'],
                    ['24 Nov 23:14', '<span class="chip chip-intel">Oona</span>',
                     main_cell('Held 118 specimens for integrity review'), 'FRZ-02 excursion'],
                    ['24 Nov 16:20', 'A. Mwangome', main_cell('Released result to participant record'), 'OONA-KFN-0418'],
                    ['21 Nov 11:08', 'A. Wanjiru', main_cell('Re-identified participant'),
                     '<span style="color:var(--warn)">OONA-KFN-0380 · reason: referral follow-up</span>']]),
                 foot='<span class="chip chip-warn">Re-identification is reason-coded</span>'
                      '<span>Four people can do it; every instance is logged with a reason and reviewed monthly.</span>'),
         ],
         right=[
            card('Export requests', 'Nothing leaves without approval',
                 att('var(--warn-tint)', 'var(--warn)', 'De-identified dataset → Pwani University',
                     'Qualitative analysis collaboration · 1,842 records · de-identification profile applied · awaiting Data Manager')
                 + att('var(--warn-tint)', 'var(--warn)', 'Aggregate indicators → UNFPA',
                       'Cervical screening deliverable · 11 indicators · no record-level data')
                 + att('var(--good-tint)', 'var(--good)', 'Monthly aggregate → DHIS2',
                       'Standing approval · approved indicators only · last run 1 Nov'),
                 foot='<span>Every export records who approved it, what profile was applied, and exactly which records left.</span>'),
            intel('Governance intelligence', 'Access patterns reviewed nightly',
                  pattern('No unusual access this month',
                          'Four re-identification events, all reason-coded and all by people whose role permits it. '
                          'No access outside assigned sites. No bulk reads.',
                          '<div class="row gap-6" style="margin-top:9px">' + chip('Clean', 'chip-good') + '</div>')
                  + pattern('Two users have more access than their work requires',
                            'A field supervisor who moved teams in August retains access to their former site, '
                            'and a partner account has not been used in 94 days.',
                            '<div class="row gap-6" style="margin-top:10px">'
                            '<button class="btn btn-sm">Review these two</button></div>')),
            card('Consent at a glance', 'Enforced at point of use, not at enrolment',
                 '<div class="stack gap-10">'
                 + ''.join('<div><div class="row gap-8" style="margin-bottom:5px">'
                           '<span style="font-size:12.5px;font-weight:500">%s</span>'
                           '<span class="small muted mla num">%s</span></div>%s</div>' % (n, v, bar(p, c))
                           for n, v, p, c in [
                              ('Study participation', '4,218 / 4,218', 100, 'var(--good)'),
                              ('Longitudinal follow-up', '4,102 / 4,218', 97, 'var(--good)'),
                              ('Specimen storage', '3,884 / 4,218', 92, 'var(--primary)'),
                              ('WhatsApp contact', '3,370 / 4,218', 80, 'var(--clay)'),
                              ('Quotation in publications', '1,964 / 4,218', 47, 'var(--ink-4)'),
                              ('Future studies', '1,102 / 4,218', 26, 'var(--ink-4)')])
                 + '</div>'
                 + '<p class="small muted" style="margin:10px 0 0">848 participants declined WhatsApp contact. '
                   'The platform will not send to them even if a rule asks it to.</p>'),
         ],
         foot='<span>64 users · 11 roles</span>'
              '<span>18 frozen datasets</span>'
              '<span>412,886 audit events this year</span>')


# ═══════════════════════════════════════════════════════════════════════════
#  RESEARCH (remaining)
# ═══════════════════════════════════════════════════════════════════════════

def res_rules():
    page('07-rules-engine.html', 'rules',
         'HPV Vaccine Acceptance &amp; Access|Act|Rules',
         'Rules',
         '<span class="chip chip-good">23 active rules</span>'
         '<span>1,842 executions this month</span><span class="muted">·</span>'
         '<span>412 tasks generated</span><span class="muted">·</span>'
         '<span>Every execution is an audit event</span>',
         eyebrow='WHEN → IF → THEN',
         actions='<button class="btn btn-sm">Rule library</button><button class="btn btn-sm btn-primary">New rule</button>',
         kpis=[
            kpi('Active rules', '23', '', 'Across 5 programmes'),
            kpi('Executions this month', '1,842', '', 'All logged'),
            kpi('Tasks generated', '412', '', '27 CHW · 385 field'),
            kpi('Messages sent', '994', '', 'Consent checked on every one'),
            kpi('Actions blocked', '47', '', 'Consent or certification missing', vcolor='var(--warn)'),
            kpi('Rules in draft', '3', '', 'Awaiting researcher approval'),
         ],
         left=[
            card('Active rules', 'Plain triggers over study events — no code',
                 table([('Rule', ''), ('Trigger', ''), ('Fired', 'num'), ('State', '')],
                   [['<div class="t-main">Non-acceptance pathway</div><div class="t-sub"><span class="mono-sm">RULE-HPV-07</span></div>',
                     'Dose 1 not accepted and reason is not refusal', '406', pip('good', 'Active')],
                    ['<div class="t-main">Visit window breach</div><div class="t-sub"><span class="mono-sm">RULE-VISIT-02</span></div>',
                     'Visit passes its window without a submission', '385', pip('good', 'Active')],
                    ['<div class="t-main">Consent confirmation missing</div><div class="t-sub"><span class="mono-sm">RULE-CONSENT-01</span></div>',
                     'Form syncs without a consent record', '6', pip('good', 'Active')],
                    ['<div class="t-main">High-risk HPV result</div><div class="t-sub"><span class="mono-sm">RULE-LAB-11</span></div>',
                     'Result released with a high-risk genotype', '38', pip('good', 'Active')],
                    ['<div class="t-main">Cold chain excursion</div><div class="t-sub"><span class="mono-sm">RULE-LAB-04</span></div>',
                     'Freezer passes its alarm threshold', '1', pip('good', 'Active')],
                    ['<div class="t-main">Stock-out projection</div><div class="t-sub"><span class="mono-sm">RULE-INV-03</span></div>',
                     'Days of cover falls below supplier lead time', '3', pip('good', 'Active')],
                    ['<div class="t-main">Subaward return overdue</div><div class="t-sub"><span class="mono-sm">RULE-FIN-09</span></div>',
                     'Expenditure return passes its due date', '2', pip('good', 'Active')],
                    ['<div class="t-main">Pregnancy pathway</div><div class="t-sub"><span class="mono-sm">RULE-MAT-01</span></div>',
                     'Pregnancy recorded on a participant record', '0', pip('warn', 'Draft')]]),
                 foot='<span>A rule can read the study, the lab and the ledger, because they are the same platform.</span>'),
            card('RULE-HPV-07 — non-acceptance pathway', 'The rule that produced the CHW visit in the participant journey',
                 '<div class="stack gap-10">'
                 '<div><div class="prop-l">When</div>'
                 '<div class="mono-sm" style="background:var(--surface-2);border-radius:8px;padding:10px 12px;margin-top:5px">'
                 'submission.instrument = HPV-CG AND submission.q_accept = 0</div></div>'
                 '<div><div class="prop-l">If</div>'
                 '<div class="mono-sm" style="background:var(--surface-2);border-radius:8px;padding:10px 12px;margin-top:5px">'
                 'q_reason != "refusal" AND participant.consent.follow_up = true</div></div>'
                 '<div><div class="prop-l">Then</div>'
                 '<div class="mono-sm" style="background:var(--primary-tint);border-radius:8px;padding:10px 12px;margin-top:5px;color:var(--primary)">'
                 'add_to_list(chw_conversation)<br>schedule_visit(+6 weeks, type: chw_followup)<br>'
                 'if consent.whatsapp = true: queue_message(TEMPLATE-REMIND-02, +4 weeks)</div></div>'
                 '</div>'
                 + ev('data', 'Our data show',
                      'Fired 406 times. 231 of those participants later accepted dose 1 — a 56.9% conversion. '
                      'Among participants where the rule could not fire because follow-up consent was absent, '
                      'conversion was 31.2%.'),
                 foot='<span>Changing a rule creates a new version. Executions always record the version that ran.</span>'),
            card('Execution log', 'Last 24 hours',
                 table([('When', ''), ('Rule', ''), ('Subject', ''), ('Outcome', '')],
                   [['27 Nov 10:18', '<span class="mono-sm">RULE-INV-03</span>',
                     main_cell('HPV extraction kit'), 'Alert raised · requisition suggested'],
                    ['27 Nov 09:02', '<span class="mono-sm">RULE-VISIT-02</span>',
                     main_cell('8 participants'), '8 field tasks created'],
                    ['27 Nov 08:44', '<span class="mono-sm">RULE-CONSENT-01</span>',
                     main_cell('OONA-KFN-0421'), 'Record held from the analysis dataset'],
                    ['26 Nov 16:30', '<span class="mono-sm">RULE-LAB-11</span>',
                     main_cell('OONA-KFN-0377'), 'Referral created · CHW task created'],
                    ['26 Nov 11:12', '<span class="mono-sm">RULE-HPV-07</span>',
                     main_cell('OONA-KFN-0444'),
                     '<span style="color:var(--warn)">Partially blocked — no WhatsApp consent, task created only</span>']]),
                 foot='<span>The blocked message is the control working: 848 participants never receive one.</span>'),
         ],
         right=[
            intel('Rule intelligence', 'From 1,842 executions',
                  pattern('RULE-VISIT-02 is generating tasks faster than teams clear them',
                          '385 tasks created, 341 closed. The backlog is concentrated in Kilifi North, where '
                          'two posts are vacant. A rule cannot fix a staffing gap.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">See the backlog</button></div>')
                  + pattern('A proposed rule would have caught the FRZ-02 excursion sooner',
                            'RULE-LAB-04 fires at the alarm threshold. A trend rule firing on rate of change '
                            'would have alerted 41 minutes earlier, likely saving some of the 118 held specimens.',
                            '<div class="row gap-6" style="margin-top:10px">'
                            '<button class="btn btn-sm btn-intel">Review the draft rule</button></div>')),
            card('What rules may never do', 'Limits built into the engine',
                 '<div class="stack gap-9" style="font-size:12.5px">'
                 + ''.join('<div class="row gap-8" style="align-items:flex-start">%s'
                           '<span style="flex:1;color:var(--ink-2)">%s</span></div>' % (chip('Never', 'chip'), t)
                           for t in [
                             'Send a message to a participant who has not consented to that channel',
                             'Release a laboratory result that has not been verified by a second person',
                             'Alter a submitted response — it can only flag it',
                             'Disburse money without the approval chain',
                             'Delete anything'])
                 + '</div>'
                 + '<p class="small muted" style="margin:10px 0 0">These are not settings. They cannot be '
                   'configured away by an administrator in a hurry.</p>'),
            card('Rule templates', 'Starting points, not a blank page',
                 rows_list([
                    (chip('Cohort', 'chip-outline'), 'Visit window breach → task', 'Used by 4 of 5 programmes'),
                    (chip('Consent', 'chip-outline'), 'Missing consent → hold record', 'Used by all programmes'),
                    (chip('Lab', 'chip-outline'), 'Critical result → referral', 'Used by 2 programmes'),
                    (chip('Supply', 'chip-outline'), 'Cover below lead time → requisition', 'Used by the laboratory'),
                    (chip('Finance', 'chip-outline'), 'Return overdue → hold disbursement', 'Used by 6 subawards'),
                 ])),
         ],
         foot='<span>23 active rules · 3 drafts</span>'
              '<span>1,842 executions this month</span>'
              '<span>Every execution is an audit event</span>')


def res_connect():
    page('08-connect-integrations.html', 'connect',
         'Kilifi Research Consortium|Foundation|Connect',
         'Connect',
         '<span class="chip chip-good">2 live integrations</span>'
         '<span>1 in mapping review</span><span class="muted">·</span>'
         '<span>No identifiers leave the platform</span><span class="muted">·</span>'
         '<span>Every transfer audited</span>',
         eyebrow='Integrations · field mapping · transfers',
         actions='<button class="btn btn-sm">Transfer log</button><button class="btn btn-sm btn-primary">Add integration</button>',
         kpis=[
            kpi('Connected systems', '3', '', '2 live · 1 in review'),
            kpi('Records received', '1,204', '', 'This year · facility and REDCap'),
            kpi('Indicators sent', '11', '', 'Monthly to DHIS2'),
            kpi('Identifiers sent', '0', '', 'By design, not by policy', vcolor='var(--good)'),
            kpi('Failed transfers', '2', '', 'Both retried and resolved'),
            kpi('Mappings', '48', 'fields', 'Versioned and testable'),
         ],
         left=[
            card('Connected systems', 'Oona coexists with what a programme already runs',
                 table([('System', ''), ('Direction', ''), ('Frequency', ''), ('Last run', ''), ('State', '')],
                   [[main_cell('DHIS2 · Kenya HIS', 'National health information system'),
                     'Aggregate out', 'Monthly', '1 Nov 2026 · 11 indicators', pip('good', 'Live')],
                    [main_cell('REDCap · Pwani University', 'Partner qualitative sub-study'),
                     'Import', 'Weekly', '24 Nov 2026 · 38 records', pip('good', 'Live')],
                    [main_cell('OpenMRS · Kilifi facility', 'Facility clinical records'),
                     'Read', 'Daily', '—', pip('warn', 'Mapping in review')],
                    [main_cell('KoboToolbox', 'Legacy instrument archive'),
                     'One-off import', '—', '14 Mar 2026 · 684 records', pip('idle', 'Migration complete')]]),
                 foot='<span>Most programmes cannot replace their national HIS. Oona is not asking them to.</span>'),
            card('Field mapping — OpenMRS → Oona', 'Mappings are data: versioned, testable against sample records, and reviewable',
                 table([('Source field', ''), ('Transform', ''), ('Oona concept', ''), ('State', '')],
                   [['<span class="mono-sm">patient.identifier</span>', 'Match on national ID hash',
                     main_cell('Participant', 'Human approval required per match'), pip('warn', 'Needs review')],
                    ['<span class="mono-sm">obs.HPV_DOSE1_DATE</span>', 'Parse date, validate within study period',
                     main_cell('ParticipantEvent · vaccination'), pip('good', 'Mapped')],
                    ['<span class="mono-sm">obs.PROVIDER_REC</span>', 'Map coded value 1/2/3 → yes/brief/no',
                     main_cell('prov_rec_facility'), pip('good', 'Mapped')],
                    ['<span class="mono-sm">obs.HB_GDL</span>', 'Convert g/dL, range check 4–20',
                     main_cell('Haemoglobin result'), pip('good', 'Mapped')],
                    ['<span class="mono-sm">encounter.location</span>', 'Lookup against the site register',
                     main_cell('Site'), pip('good', 'Mapped')],
                    ['<span class="mono-sm">patient.name</span>', '—',
                     '<div class="t-main" style="color:var(--ink-3)">Not imported</div>'
                     '<div class="t-sub">Identifiers stay in the source system</div>', pip('idle', 'Excluded')]]),
                 foot='<span class="chip chip-warn">1 mapping needs human review</span>'
                      '<span>Matching a clinical record to a participant is a privacy event, so it is approved by a person and logged.</span>'),
            card('Transfer log', 'What moved, when, and whether it arrived',
                 table([('When', ''), ('System', ''), ('Direction', ''), ('Volume', 'num'), ('Result', '')],
                   [['1 Nov 09:00', 'DHIS2', 'Out · aggregate', '11 indicators', pip('good', 'Accepted')],
                    ['24 Nov 02:00', 'REDCap', 'In', '38 records', pip('good', 'Imported')],
                    ['17 Nov 02:00', 'REDCap', 'In', '34 records', pip('good', 'Imported')],
                    ['10 Nov 02:00', 'REDCap', 'In', '0 records', pip('warn', 'Failed · auth expired')],
                    ['10 Nov 02:14', 'REDCap', 'In', '31 records', pip('good', 'Retried and imported')],
                    ['1 Oct 09:00', 'DHIS2', 'Out · aggregate', '11 indicators', pip('good', 'Accepted')]]),
                 foot='<span>A failed transfer is a visible, resolvable item — never a silent gap in the data.</span>'),
         ],
         right=[
            card('What leaves Oona', 'The question every ethics committee asks',
                 '<div class="stack gap-9" style="font-size:12.5px">'
                 + ''.join('<div class="row gap-8" style="align-items:flex-start">%s'
                           '<span style="flex:1;color:var(--ink-2)">%s</span></div>' % (c, t)
                           for c, t in [
                             (chip('Yes', 'chip-good'), 'Approved aggregate indicators, monthly, to DHIS2'),
                             (chip('Yes', 'chip-good'), 'De-identified datasets, on an approved export request'),
                             (chip('No', 'chip'), 'Participant names, contact details or national IDs'),
                             (chip('No', 'chip'), 'GPS coordinates at household resolution'),
                             (chip('No', 'chip'), 'Audio recordings or untranscribed qualitative data'),
                             (chip('No', 'chip'), 'Anything at all without an audit entry')])
                 + '</div>',
                 foot='<a href="18-vault-governance.html" style="font-weight:500">Open the Vault →</a>'),
            intel('Integration intelligence', 'From 1,204 received records',
                  pattern('The OpenMRS match rate would be about 71%',
                          'Tested against 200 sample records: 142 matched confidently on the identifier hash, '
                          '44 were ambiguous and need a human, 14 had no counterpart. Below the 85% threshold '
                          'the data team set for going live.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-intel">See the ambiguous matches</button></div>')
                  + pattern('REDCap authentication expires again in 23 days',
                            'The 10 November failure was an expired token. The same token expires again on '
                            '20 December, on a Sunday.')),
            card('Integration model', 'The same five steps for every system',
                 '<div class="stack gap-7" style="font-size:12.5px;color:var(--ink-2)">'
                 + ''.join('<div class="row gap-8"><span class="chip chip-outline" '
                           'style="min-width:26px;justify-content:center">%d</span><span>%s</span></div>' % (i + 1, t)
                           for i, t in enumerate([
                             'Source field, as the other system names it',
                             'Mapping, held as versioned data',
                             'Transformation, with units and codes made explicit',
                             'Validation, against the Oona concept it targets',
                             'Destination, with a transfer record either way']))
                 + '</div>'
                 + '<p class="small muted" style="margin:11px 0 0">The goal is that a data manager can configure '
                   'and understand a mapping without every integration becoming a bespoke engineering project.</p>'),
         ],
         foot='<span>3 connected systems · 48 mapped fields</span>'
              '<span>0 identifiers sent</span>'
              '<span>Every transfer audited</span>')


if __name__ == '__main__':
    for fn in (org_grants, org_finance, org_people, org_reporting, org_partners,
               org_compliance, org_logistics, org_vault, res_rules, res_connect):
        fn()
        print('  wrote', fn.__name__)
