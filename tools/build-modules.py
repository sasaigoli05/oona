#!/usr/bin/env python3
"""
Generate the single-state module screens for the Oona concept prototype.

The three spine screens (10-org-home, 20-lab-home, 06-instrument-builder) are
hand-written and fully interactive. Everything else is one realistic state:
enough to screenshot, demo and talk over, with no interaction behind it.

Keeping them in one generator keeps 15 screens visually consistent and makes a
design-system change a one-line edit rather than fifteen.

    python3 tools/build-modules.py          # writes into prototypes/
"""
import os, html, textwrap

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'prototypes')

# ── block helpers ──────────────────────────────────────────────────────────
def card(title, sub='', body='', foot='', action='', cls='card'):
    head = f'''<div class="card-head">
          <div><div class="ch-t">{title}</div>{f'<div class="ch-s">{sub}</div>' if sub else ''}</div>
          {f'<div class="ch-a">{action}</div>' if action else ''}
        </div>'''
    return f'''<section class="{cls}">
        {head}
        <div class="card-pad" style="padding-top:14px">{body}</div>
        {f'<div class="card-foot">{foot}</div>' if foot else ''}
      </section>'''

def table(cols, rows, widths=None):
    """cols: list of (label, align). rows: list of list of cell html."""
    th = ''.join(f'<th{" class=\'num\'" if a=="num" else ""}'
                 f'{f" style=\'width:{widths[i]}\'" if widths and widths[i] else ""}>{c}</th>'
                 for i, (c, a) in enumerate(cols))
    body = ''
    for r in rows:
        tds = ''.join(f'<td{" class=\'num\'" if cols[i][1]=="num" else ""}>{c}</td>'
                      for i, c in enumerate(r))
        body += f'<tr>{tds}</tr>'
    return f'<div class="scroll-x"><table class="dt"><thead><tr>{th}</tr></thead><tbody>{body}</tbody></table></div>'

def main_cell(t, s=''):
    return f'<div class="t-main">{t}</div>' + (f'<div class="t-sub">{s}</div>' if s else '')

def bar(pct, color='var(--primary)', sub=''):
    return (f'<div class="bar"><span style="width:{pct}%;background:{color}"></span></div>'
            + (f'<div class="t-sub">{sub}</div>' if sub else ''))

def pip(kind, label):
    return f'<span class="pip pip-{kind}">{label}</span>'

def chip(label, kind=''):
    return f'<span class="chip {kind}">{label}</span>'

def kpi(label, value, small='', delta='', dcls='trend-flat', barpct=None, barcolor='var(--primary)', vcolor=None):
    v = f'<div class="kpi-v"{f" style=\'color:{vcolor}\'" if vcolor else ""}>{value}' \
        + (f' <small>{small}</small>' if small else '') + '</div>'
    b = f'<div class="bar" style="margin-top:9px"><span style="width:{barpct}%;background:{barcolor}"></span></div>' if barpct is not None else ''
    return f'''<div class="kpi-c"><div class="kpi-l">{label}</div>{v}{b}
        {f'<div class="kpi-d {dcls}">{delta}</div>' if delta else ''}</div>'''

def ev(kind, label, text):
    return f'''<div class="ev ev-{kind}"><div class="ev-label">{label}</div>{text}</div>'''

def att(icon_bg, icon_col, title, sub):
    return f'''<div class="att">
        <span class="att-i" style="background:{icon_bg};color:{icon_col}">
          <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M10 5v6M10 14.4h.01"/></svg>
        </span>
        <div style="flex:1"><div class="att-t">{title}</div><div class="att-s">{sub}</div></div>
      </div>'''

def rows_list(items):
    """items: list of (chip_html, main, sub)"""
    out = ''
    for c, m, s in items:
        out += f'''<div class="row gap-10" style="align-items:flex-start">
          <span style="flex:none;min-width:100px">{c}</span>
          <div style="flex:1"><b style="font-weight:500;font-size:12.5px">{m}</b>
            <div class="small muted" style="line-height:1.45">{s}</div></div></div>'''
    return f'<div class="stack gap-11">{out}</div>'

def intel(title, sub, body, foot=''):
    return f'''<section class="intel-card">
        <div class="intel-head">
          <svg class="intel-mark" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <circle cx="16" cy="16" r="5"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M24.5 7.5l-2.8 2.8M10.3 21.7l-2.8 2.8"/>
          </svg>
          <div class="stack"><span class="intel-t">{title}</span><span class="intel-s">{sub}</span></div>
        </div>
        <div class="card-pad stack gap-10">{body}</div>
        {f'<div class="card-foot">{foot}</div>' if foot else ''}
      </section>'''

def pattern(title, sub, extra=''):
    return f'''<div class="pattern" style="cursor:default">
        <div class="pattern-t">{title}</div>
        <div class="pattern-s" style="margin-top:5px">{sub}</div>
        {extra}</div>'''

def kv(pairs):
    return '<dl class="kv">' + ''.join(f'<dt>{k}</dt><dd>{v}</dd>' for k, v in pairs) + '</dl>'

# ── page shell ─────────────────────────────────────────────────────────────
TPL = '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} — Oona</title>
<meta name="description" content="{desc}">
<link rel="stylesheet" href="assets/oona.css">
{extracss}
</head>
<body>
<div class="app">
  <main class="main" data-shell="{shell}"
        data-crumbs="{crumbs}"
        data-actions='{actions}'>
    <div class="page">
      <div class="page-head">
        <div>
          {eyebrow}
          <h1 class="page-title">{h1}</h1>
          <div class="page-sub">{sub}</div>
        </div>
        {aside}
      </div>
      {kpis}
      <div class="{grid}">
        <div class="col">{left}</div>
        <div class="col">{right}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px 18px;font-size:11.5px;color:var(--ink-3);border-top:1px solid var(--line);margin-top:22px;padding-top:14px">
        {foot}
        <span class="concept-flag">Concept prototype · single-state mock</span>
      </div>
    </div>
  </main>
</div>
<script src="assets/shell.js"></script>
<script src="assets/oona.js"></script>
{script}
</body>
</html>
'''

def page(fid, shell, crumbs, h1, sub, left, right, foot,
         eyebrow='', actions='', aside='', kpis=None, title=None, desc=None,
         grid='g-main', extracss='', script=''):
    kp = ('<div class="kpi" style="margin-bottom:16px">' + ''.join(kpis) + '</div>') if kpis else ''
    doc = TPL.format(
        title=title or h1, desc=desc or f'Oona concept prototype: {h1}.',
        shell=shell, crumbs=crumbs, actions=actions,
        eyebrow=f'<div class="eyebrow" style="margin-bottom:6px">{eyebrow}</div>' if eyebrow else '',
        h1=h1, sub=sub, aside=aside, kpis=kp,
        left=''.join(left), right=''.join(right), foot=foot,
        grid=grid, extracss=extracss, script=script)
    path = os.path.join(OUT, fid)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(doc)
    return fid


# ═══════════════════════════════════════════════════════════════════════════
#  LABORATORY
# ═══════════════════════════════════════════════════════════════════════════

def lab_specimen():
    rack = ''.join(
        f'<i class="{c}"></i>' for c in
        (['f3']*9 + ['f3']*9 + ['f2']*7 + ['','']  + ['f2']*5 + ['hot']*4 + ['']*0
         + ['f1']*6 + ['']*3 + ['f1']*4 + ['']*5 + ['']*9)
    )
    page('21-specimen-tracking.html', 'specimen',
         'Kilifi Research Consortium|Laboratory|Specimens',
         'SPC-26-04412',
         '<span class="chip chip-good">In process</span>'
         '<span>Whole blood · EDTA 4 mL</span><span class="muted">·</span>'
         '<span>Collected 27 Nov 08:04 · Kilifi North</span><span class="muted">·</span>'
         '<span>Participant <span class="mono">OONA-KFN-0418</span></span>',
         eyebrow='Specimen record',
         actions='<button class="btn btn-sm">Print label</button><button class="btn btn-sm btn-primary">Add to run</button>',
         aside='<div class="page-head-aside"><div class="stack" style="text-align:right">'
               '<span class="eyebrow">Current location</span>'
               '<span style="font-size:13px;font-weight:500">FRZ-01 · B4 · pos 22</span></div></div>',
         kpis=[
            kpi('Aliquots', '3', 'vials', 'Serum · plasma · buffy coat'),
            kpi('Time since collection', '6.4', 'hours', 'Within the 24-hour processing window', 'trend-up'),
            kpi('Freeze–thaw cycles', '0', '', 'Integrity intact'),
            kpi('Cold chain', 'Intact', '', '2.4–6.1 °C in transit', 'trend-up', vcolor='var(--good)'),
            kpi('Assays ordered', '2', '', 'HPV DNA · ferritin'),
            kpi('Consent for storage', 'Yes', '', 'Retention to Sep 2029', vcolor='var(--good)'),
         ],
         left=[
            card('Chain of custody', 'Every handover signed and timestamped — this is the record an auditor reads',
                 '''<div class="coc">
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Collected</b> at household 214</div>
                     <div class="small muted">J. Mwakio · Team 3 · 27 Nov 08:04 · GPS recorded · offline</div></div>
                   <div class="coc-e cold"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Placed in cold box</b> CB-07</div>
                     <div class="small muted">Logger LG-221 started · 27 Nov 08:09</div></div>
                   <div class="coc-e cold"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Shipped</b> in SHP-0031</div>
                     <div class="small muted">46 specimens · Kilifi North → Kilifi Central · 27 Nov 08:20</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Received and accessioned</b></div>
                     <div class="small muted">J. Safari · barcode scanned · cold chain verified 2.4–6.1 °C · 27 Nov 08:42</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Centrifuged and aliquoted</b> into 3 vials</div>
                     <div class="small muted">M. Kazungu · CF-02 · 3,000 rpm 10 min · 27 Nov 09:28</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Stored</b> FRZ-01 rack B4 positions 22–24</div>
                     <div class="small muted">M. Kazungu · 27 Nov 09:41</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Added to run</b> RUN-2411-07</div>
                     <div class="small muted">HPV DNA genotyping · plate 3 well D7 · 27 Nov 10:15</div></div>
                 </div>''',
                 foot='<span>Nothing in this list can be edited — a correction is a new entry with a reason.</span>'),
            card('Aliquots', 'One specimen becomes several, and each is tracked separately',
                 table([('Vial', ''), ('Type', ''), ('Volume', 'num'), ('Location', ''), ('State', '')],
                       [['<span class="mono-sm">SPC-26-04412-A</span>', main_cell('Serum'), '1.8 mL',
                         'FRZ-01 · B4 · 22', pip('intel', 'In run 2411-07')],
                        ['<span class="mono-sm">SPC-26-04412-B</span>', main_cell('Plasma'), '1.6 mL',
                         'FRZ-01 · B4 · 23', pip('good', 'Stored')],
                        ['<span class="mono-sm">SPC-26-04412-C</span>', main_cell('Buffy coat'), '0.4 mL',
                         'FRZ-01 · B4 · 24', pip('good', 'Stored — reserved for repeat')]]),
                 foot='<span>The reserved aliquot is why a failed assay does not mean a lost participant.</span>'),
            card('Freezer map — FRZ-01, rack B4',
                 'Nine by nine box · darker means longer in storage · red is the FRZ-02 excursion cohort held for review',
                 f'<div class="rack" style="max-width:300px">{rack}</div>'
                 '<div class="row gap-16 wrap" style="margin-top:14px;font-size:11.5px;color:var(--ink-2)">'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--seq-300);display:block"></i>under 30 days</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--seq-500);display:block"></i>1–6 months</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--seq-700);display:block"></i>over 6 months</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--serious);display:block"></i>held for review</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--surface-3);display:block"></i>empty</span>'
                 '</div>',
                 foot='<span>72% of FRZ-01 is full. At the current rate it reaches capacity in March 2027.</span>'),
         ],
         right=[
            card('Linked records', 'The reason this is one platform and not three',
                 rows_list([
                    (chip('Participant', 'chip-primary'), 'OONA-KFN-0418',
                     'Adolescent girl, 13 · Kilifi North · <a href="05-participant-journey.html">open record</a>'),
                    (chip('Study', 'chip-outline'), 'HPV Vaccine Acceptance &amp; Access',
                     'Month 6 visit · <a href="01-study-command-center.html">open study</a>'),
                    (chip('Visit', 'chip-outline'), 'Month 6 · 27 Nov 2026',
                     'Collected during the visit shown on the device screen'),
                    (chip('Grant', 'chip-clay'), 'Wellcome Trust · WT-2024-0918',
                     'Assay cost charged to cost centre KRC-04'),
                    (chip('Cost', 'chip-outline'), 'KES 1,540',
                     'Assay, consumables and cold chain for this specimen'),
                 ])),
            card('Consent governing this specimen', 'Checked before any assay is run',
                 '<div class="stack gap-8" style="font-size:12.5px">'
                 + ''.join(f'<div class="row gap-8">{chip(y, "chip-good" if y=="Yes" else "chip")}<span>{t}</span></div>'
                           for y, t in [('Yes', 'Specimen collection'), ('Yes', 'Storage to September 2029'),
                                        ('Yes', 'HPV and anaemia assays'), ('No', 'Genomic sequencing'),
                                        ('No', 'Sharing with external researchers'), ('No', 'Use in future studies')])
                 + '</div>'
                 + '<p class="small muted" style="margin:10px 0 0">A sequencing request against this specimen '
                   'would be refused by the platform, not by a person remembering.</p>'),
            intel('Integrity check', 'Run on every storage event',
                  pattern('No integrity concerns on this specimen',
                          'Zero freeze–thaw cycles, cold chain intact end to end, inside the 24-hour '
                          'processing window, and not in FRZ-02 during the 24 November excursion.',
                          '<div class="row gap-6" style="margin-top:10px">'
                          + chip('Cleared for analysis', 'chip-good') + '</div>')
                  + '''<div class="audit">
                      <div style="font-weight:550;color:var(--ink);margin-bottom:7px">Across the 412 specimens in process</div>
                      <div class="audit-row"><span class="audit-n">118</span><span>held for integrity review after the FRZ-02 excursion</span></div>
                      <div class="audit-row"><span class="audit-n">6</span><span>outside the processing window — flagged, not discarded</span></div>
                      <div class="audit-row"><span class="audit-n">288</span><span>clear</span></div>
                    </div>'''),
            card('Shipment SHP-0031', 'Kilifi North → Kilifi Central · 27 Nov',
                 kv([('Specimens', '46'), ('Courier', 'Team 3 vehicle KBZ 441J'),
                     ('Departed', '08:20'), ('Arrived', '08:36'),
                     ('Logger', 'LG-221 · 5-minute interval'),
                     ('Temperature', '2.4 – 6.1 °C'), ('Excursions', 'None'),
                     ('Manifest', 'Signed on both ends')])
                 + '<p class="small muted" style="margin:10px 0 0">A manifest mismatch between the two ends '
                   'opens a discrepancy automatically.</p>'),
         ],
         foot='<span>Specimen <b class="mono">SPC-26-04412</b></span>'
              '<span>7 custody events · 3 aliquots</span>'
              '<span>Retention to <b>Sep 2029</b></span>')


def lab_inventory():
    page('22-inventory.html', 'inventory',
         'Kilifi Research Consortium|Laboratory|Inventory',
         'Inventory',
         '<span class="chip chip-serious">3 stock alerts</span>'
         '<span>214 line items · 4 storage locations</span><span class="muted">·</span>'
         '<span>Last cycle count 14 November</span><span class="muted">·</span>'
         '<span>Stock value KES 6.84M</span>',
         eyebrow='Laboratory · consumables and reagents',
         actions='<button class="btn btn-sm">Cycle count</button><button class="btn btn-sm btn-primary">Raise requisition</button>',
         kpis=[
            kpi('Stock value', 'KES 6.84', 'M', '214 active line items'),
            kpi('Below reorder point', '7', '', '3 are critical', 'trend-down', vcolor='var(--warn)'),
            kpi('Expiring in 90 days', '4', 'lots', 'KES 214k at risk', 'trend-down', vcolor='var(--warn)'),
            kpi('Wastage this quarter', '2.1', '%', 'Target under 3%', 'trend-up'),
            kpi('Stock turns', '4.2', '/ year', 'Up from 3.6 last year', 'trend-up'),
            kpi('Open requisitions', '6', '', '2 awaiting approval'),
         ],
         left=[
            card('Stock on hand', 'Ordered by urgency — days of cover is computed from actual consumption, not a fixed reorder point',
                 table([('Item', ''), ('Lot', ''), ('On hand', 'num'), ('Days cover', 'num'),
                        ('Expiry', ''), ('Status', '')],
                       [['<div class="t-main">HPV extraction kit</div><div class="t-sub">96-prep · Qiagen · KES 48,200 each</div>',
                         '<span class="mono-sm">4471</span>', '3', '11',
                         'Aug 2027', pip('bad', 'Reorder now')],
                        ['<div class="t-main">Ferritin ELISA plates</div><div class="t-sub">96-well · KES 22,400 each</div>',
                         '<span class="mono-sm">8830</span>', '2', '6',
                         'Mar 2027', pip('warn', 'PO raised')],
                        ['<div class="t-main">Pipette tips 200 µL</div><div class="t-sub">Filtered · rack of 960</div>',
                         '<span class="mono-sm">1192</span>', '14', '19',
                         'n/a', pip('warn', 'Below minimum')],
                        ['<div class="t-main">Cryovials 2 mL</div><div class="t-sub">Externally threaded · box of 100</div>',
                         '<span class="mono-sm">7708</span>', '1,400', '186',
                         '<span style="color:var(--serious)">14 Jan 2027</span>', pip('warn', 'Expires before use')],
                        ['<div class="t-main">EDTA tubes 4 mL</div><div class="t-sub">Vacutainer · box of 100</div>',
                         '<span class="mono-sm">5521</span>', '3,100', '74',
                         'Nov 2027', pip('good', 'Healthy')],
                        ['<div class="t-main">HIV rapid test kit</div><div class="t-sub">Determine · box of 100</div>',
                         '<span class="mono-sm">6640</span>', '1,800', '92',
                         'Jun 2027', pip('good', 'Healthy')],
                        ['<div class="t-main">Malaria RDT</div><div class="t-sub">SD Bioline · box of 25</div>',
                         '<span class="mono-sm">3317</span>', '2,250', '140',
                         'Sep 2027', pip('good', 'Healthy')]]),
                 foot='<span>Consumption is read from runs on the bench — issuing a plate to RUN-2411-09 decrements stock automatically.</span>'),
            card('Consumption and cover — HPV extraction kit',
                 'Weekly consumption against stock on hand · the forecast is the dashed projection',
                 '<div class="viz" id="cons"></div>',
                 foot='<span class="chip chip-serious">Zero on 8 December</span>'
                      '<span>Supplier lead time 21 days — the order needed to be placed on 2 December.</span>'),
            card('Storage locations', 'Where stock physically is',
                 table([('Location', ''), ('Condition', ''), ('Items', 'num'), ('Utilisation', ''), ('Status', '')],
                       [[main_cell('Cold room A', 'Reagent storage'), '2–8 °C', '68', bar(61, sub='61%'), pip('good', 'Normal')],
                        [main_cell('FRZ-01', 'Specimen and reagent'), '−80 °C', '41', bar(72, sub='72%'), pip('good', 'Normal')],
                        [main_cell('FRZ-02', 'Specimen'), '−80 °C', '38', bar(91, 'var(--warn)', '91%'), pip('warn', 'Near capacity')],
                        [main_cell('Dry store', 'Consumables'), 'Ambient', '67', bar(44, sub='44%'), pip('good', 'Normal')]]),
                 foot='<span>FRZ-02 reaches capacity in about six weeks at the current accession rate.</span>'),
         ],
         right=[
            intel('Stock-out forecast', 'From consumption, not a fixed reorder point',
                  pattern('HPV extraction kit runs out on 8 December',
                          'Three kits left, consuming 1.3 per week since the HPV run moved to four plates. '
                          'Supplier lead time is 21 days, so the window to order without stopping the run '
                          'has already closed.',
                          '<div class="row gap-6 wrap" style="margin-top:10px">'
                          '<button class="btn btn-sm btn-primary">Raise urgent requisition</button>'
                          '<button class="btn btn-sm">Find alternate supplier</button></div>')
                  + pattern('Cryovials will expire before they are used',
                            '1,400 units expire 14 January. At 180 per month, roughly 1,100 will be wasted — '
                            'about KES 96,000. Two partner labs in the consortium could absorb them.',
                            '<div class="row gap-6" style="margin-top:10px">'
                            '<button class="btn btn-sm">Offer to partners</button></div>')
                  + '''<div class="audit">
                      <div style="font-weight:550;color:var(--ink);margin-bottom:7px">Oona checked 214 line items overnight</div>
                      <div class="audit-row"><span class="audit-n">3</span><span>need an order this week</span></div>
                      <div class="audit-row"><span class="audit-n">4</span><span>will expire before they are consumed</span></div>
                      <div class="audit-row"><span class="audit-n">207</span><span>adequately covered</span></div>
                    </div>''',
                  foot='<a href="23-procurement.html" style="font-weight:500;color:var(--intel)">Open procurement →</a>'),
            card('Charged to', 'Consumables are a real grant cost, so they are allocated like one',
                 '<div class="stack gap-10">'
                 + ''.join(f'''<div><div class="row gap-8" style="margin-bottom:5px">
                       <span style="font-size:12.5px;font-weight:500">{n}</span>
                       <span class="small muted mla num">{v}</span></div>{bar(p, c)}</div>'''
                           for n, v, p, c in [
                              ('Wellcome · HPV study', 'KES 3.41M', 50, 'var(--series-1)'),
                              ('Gates · maternal anaemia', 'KES 2.26M', 33, 'var(--series-2)'),
                              ('NIH · CHW retention', 'KES 0.82M', 12, 'var(--series-3)'),
                              ('Core / unallocated', 'KES 0.35M', 5, 'var(--ink-4)')])
                 + '</div>'
                 + '<p class="small muted" style="margin:10px 0 0">Unallocated stock is the figure auditors ask '
                   'about. Oona keeps it visible rather than absorbing it into overhead.</p>'),
            card('Recent movements', 'Last 24 hours',
                 '<div class="coc">'
                 + ''.join(f'''<div class="coc-e"><div style="font-size:12.5px;color:var(--ink)">{t}</div>
                      <div class="small muted">{s}</div></div>'''
                           for t, s in [
                             ('<b style="font-weight:500">−1</b> HPV extraction kit', 'Issued to RUN-2411-07 · M. Kazungu · 10:12'),
                             ('<b style="font-weight:500">−2</b> Ferritin ELISA plates', 'Issued to RUN-2411-09 · M. Kazungu · 09:50'),
                             ('<b style="font-weight:500">+48</b> EDTA tubes 4 mL', 'Returned unused from Team 3 · 09:05'),
                             ('<b style="font-weight:500">−140</b> HemoCue cuvettes', 'Issued to RUN-2411-08 · J. Safari · 08:30'),
                             ('<b style="font-weight:500">+600</b> Pipette tips 200 µL', 'Goods receipt GRN-0214 against PO-2026-0181 · 08:02')])
                 + '</div>'),
         ],
         foot='<span>214 line items · 4 locations</span>'
              '<span>Stock value <b>KES 6.84M</b></span>'
              '<span>Last cycle count <b>14 Nov 2026</b></span>',
         script='''<script>
Oona.lineChart(document.getElementById('cons'), {
  height: 250,
  x: ['W41','W42','W43','W44','W45','W46','W47','W48','W49'],
  series: [
    { label: 'On hand', values: [11, 10, 8, 7, 6, 4, 3, null, null], area: true },
    { label: 'Forecast', values: [null, null, null, null, null, null, 3, 1.7, 0.4], dashed: true, color: '--series-3' }
  ],
  yMax: 13, yTicks: 4, fmt: v => v + ' kits',
  aria: 'Stock of HPV extraction kits falling from 11 to 3 over seven weeks, with a forecast reaching zero in week 49.'
});
</script>''')


def lab_procurement():
    page('23-procurement.html', 'procure',
         'Kilifi Research Consortium|Laboratory|Procurement',
         'Procurement',
         '<span class="chip chip-warn">2 awaiting approval</span>'
         '<span>6 open requisitions · 4 open purchase orders</span><span class="muted">·</span>'
         '<span>Committed KES 2.18M</span><span class="muted">·</span>'
         '<span>Policy threshold KES 500k requires 3 quotes</span>',
         eyebrow='Requisition → approval → order → receipt',
         actions='<button class="btn btn-sm">Supplier list</button><button class="btn btn-sm btn-primary">New requisition</button>',
         kpis=[
            kpi('Open requisitions', '6', '', '2 awaiting approval', vcolor='var(--warn)'),
            kpi('Committed spend', 'KES 2.18', 'M', 'Not yet invoiced'),
            kpi('Median approval time', '2.4', 'days', '0.9 days faster than Q3', 'trend-up'),
            kpi('On-time delivery', '81', '%', 'Across 9 suppliers', 'trend-flat'),
            kpi('Three-way match rate', '94', '%', '2 exceptions open', 'trend-flat'),
            kpi('Single-source orders', '3', '', '1 above threshold — audit finding', vcolor='var(--serious)'),
         ],
         left=[
            card('Requisitions and orders', 'One list, from request to goods received',
                 table([('Reference', ''), ('Item', ''), ('Value', 'num'), ('Stage', ''), ('Owner', '')],
                       [['<span class="mono-sm">REQ-2026-0233</span>',
                         main_cell('HPV extraction kit × 6', 'Urgent — stock reaches zero 8 Dec'),
                         'KES 289,200', pip('bad', 'Awaiting approval'), 'M. Kazungu'],
                        ['<span class="mono-sm">REQ-2026-0232</span>',
                         main_cell('Centrifuge rotor seal', 'CF-01 out of service 14 days'),
                         'KES 64,800', pip('bad', 'Awaiting approval'), 'M. Kazungu'],
                        ['<span class="mono-sm">PO-2026-0188</span>',
                         main_cell('Ferritin ELISA plates × 8', 'Confirmed, in transit'),
                         'KES 179,200', pip('intel', 'Goods expected 3 Dec'), 'Procurement'],
                        ['<span class="mono-sm">PO-2026-0186</span>',
                         main_cell('Field tablets × 4', 'Replacement devices for Team 6'),
                         'KES 196,000', pip('intel', 'In transit'), 'Operations'],
                        ['<span class="mono-sm">PO-2026-0181</span>',
                         main_cell('Pipette tips 200 µL × 20 racks', 'Received 27 Nov'),
                         'KES 84,000', pip('warn', 'Match exception'), 'Procurement'],
                        ['<span class="mono-sm">PO-2026-0179</span>',
                         main_cell('Cold boxes × 3', 'Received and matched'),
                         'KES 112,500', pip('good', 'Closed'), 'Operations'],
                        ['<span class="mono-sm">PO-2026-0174</span>',
                         main_cell('Liquid nitrogen · quarterly', 'Received and matched'),
                         'KES 240,000', pip('good', 'Closed'), 'Laboratory']]),
                 foot='<span>A requisition raised from the stock-out forecast arrives pre-filled with the item, quantity and the run it protects.</span>'),
            card('Approval chain — REQ-2026-0233',
                 'Thresholds come from the organisation’s own policy, not from a hard-coded ladder',
                 '''<div class="coc">
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Raised</b> by M. Kazungu, Laboratory Manager</div>
                     <div class="small muted">27 Nov 10:22 · justification: stock-out forecast, HPV run stops 8 Dec</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Budget check passed</b></div>
                     <div class="small muted">Automatic · KES 289,200 available in Wellcome consumables line · 27 Nov 10:22</div></div>
                   <div class="coc-e warn"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Awaiting</b> Finance Manager</div>
                     <div class="small muted">Required above KES 250,000 · pending 4 hours</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink-3)">Then: Executive Director</div>
                     <div class="small muted">Not required — below the KES 500,000 threshold</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink-3)">Then: purchase order issued to supplier</div>
                     <div class="small muted">Quotes already attached — 3 on file, policy satisfied</div></div>
                 </div>''',
                 foot='<span>Every approval records who, when, and on what budget position — which is exactly what an audit asks for.</span>'),
            card('Quote comparison — HPV extraction kit',
                 'Three quotes on file, as the procurement policy requires above KES 250,000',
                 table([('Supplier', ''), ('Unit price', 'num'), ('Lead time', 'num'),
                        ('On-time record', ''), ('Recommendation', '')],
                       [[main_cell('Scientific Supplies EA', 'Nairobi · prior orders 14'), 'KES 48,200', '21 days',
                         bar(92, 'var(--good)', '92% on time'), chip('Selected', 'chip-good')],
                        [main_cell('Lab Logistics Kenya', 'Mombasa · prior orders 6'), 'KES 46,900', '34 days',
                         bar(67, 'var(--warn)', '67% on time'),
                         '<span class="small muted">Cheaper but too slow for this need</span>'],
                        [main_cell('BioEquip International', 'Import · prior orders 2'), 'KES 51,400', '45 days',
                         bar(100, 'var(--good)', '100% on time'),
                         '<span class="small muted">Import duty and clearance not included</span>']]),
                 foot='<span>The cheapest quote is not the selected one, and the reason is recorded against the order.</span>'),
         ],
         right=[
            card('Needs a decision', 'Yours, today',
                 att('var(--serious-tint)', 'var(--serious)', 'REQ-2026-0233 — approve or the HPV run stops',
                     'KES 289,200 · budget available · 3 quotes on file · pending 4 hours')
                 + att('var(--serious-tint)', 'var(--serious)', 'REQ-2026-0232 — centrifuge rotor seal',
                       'KES 64,800 · CF-01 has been out of service 14 days')
                 + att('var(--warn-tint)', 'var(--warn)', 'PO-2026-0181 three-way match exception',
                       'Invoice KES 84,000 · goods received 18 of 20 racks · 2 short-delivered')
                 + att('var(--warn-tint)', 'var(--warn)', 'Audit finding — single-source above threshold',
                       'PO-2026-0174 liquid nitrogen · sole regional supplier · justification requested'),
                 foot='<a href="16-compliance-documents.html" style="font-weight:500">Open audit findings →</a>'),
            card('Supplier performance', 'Nine active suppliers',
                 table([('Supplier', ''), ('Orders', 'num'), ('On time', '')],
                       [[main_cell('Scientific Supplies EA'), '14', bar(92, 'var(--good)', '92%')],
                        [main_cell('Vacutainer Distributors'), '11', bar(88, 'var(--good)', '88%')],
                        [main_cell('Coastal Medical Supplies'), '9', bar(78, 'var(--warn)', '78%')],
                        [main_cell('Lab Logistics Kenya'), '6', bar(67, 'var(--warn)', '67%')],
                        [main_cell('BioEquip International'), '2', bar(100, 'var(--good)', '100%')]]),
                 foot='<span>On-time is measured against the promised date on the order, not the date someone hoped for.</span>'),
            intel('Procurement intelligence', 'Patterns across 63 orders this year',
                  pattern('Consolidating three orders would save KES 74,000',
                          'REQ-0233, REQ-0232 and the December cryovial order all go to Scientific Supplies EA. '
                          'Combining them clears the free-shipping threshold and removes two clearance fees.')
                  + pattern('Lead times from Lab Logistics Kenya have drifted',
                            'Promised 21 days, delivering 34 on average across the last four orders. '
                            'Their quoted lead time is no longer a reliable planning input.')),
            card('Spend by category', 'Year to date · KES 9.42M',
                 '<div class="stack gap-10">'
                 + ''.join(f'''<div><div class="row gap-8" style="margin-bottom:5px">
                       <span style="font-size:12.5px;font-weight:500">{n}</span>
                       <span class="small muted mla num">{v}</span></div>{bar(p, c)}</div>'''
                           for n, v, p, c in [
                              ('Laboratory reagents', 'KES 4.18M', 44, 'var(--series-1)'),
                              ('Consumables', 'KES 2.04M', 22, 'var(--series-2)'),
                              ('Equipment and repair', 'KES 1.46M', 15, 'var(--series-3)'),
                              ('Field and transport', 'KES 1.12M', 12, 'var(--series-4)'),
                              ('Office and other', 'KES 0.62M', 7, 'var(--ink-4)')])
                 + '</div>'),
         ],
         foot='<span>63 orders year to date</span>'
              '<span>Committed <b>KES 2.18M</b></span>'
              '<span>Policy <b class="mono">PROC-v3</b> · 3 quotes above KES 250k</span>')


def lab_testing():
    page('24-testing-results.html', 'testing',
         'Kilifi Research Consortium|Laboratory|Testing',
         'RUN-2411-07 · HPV DNA genotyping',
         '<span class="chip chip-intel">Amplifying · 62%</span>'
         '<span>94 specimens · plate 3 of 4</span><span class="muted">·</span>'
         '<span>Analyst M. Kazungu</span><span class="muted">·</span>'
         '<span>Started 27 Nov 10:15 · due 29 Nov</span>',
         eyebrow='Assay run',
         actions='<button class="btn btn-sm">Run sheet</button><button class="btn btn-sm btn-primary">Enter results</button>',
         kpis=[
            kpi('Specimens', '94', '', '88 study · 6 controls'),
            kpi('Controls', '6', '', '2 positive · 2 negative · 2 blank', vcolor='var(--good)'),
            kpi('Invalid so far', '2', '', '2.1% — within the 5% tolerance', vcolor='var(--warn)'),
            kpi('Elapsed', '4.2', 'hours', 'Of an expected 6.5'),
            kpi('Reagent lot', '4471', '', 'HPV extraction kit'),
            kpi('Verification', '2', 'required', 'Second reviewer before release'),
         ],
         left=[
            card('Plate layout — plate 3', 'Click a well on a real run; controls are fixed positions',
                 '<div class="rack" style="grid-template-columns:repeat(12,1fr);max-width:460px">'
                 + ''.join('<i class="' + c + '"></i>' for c in
                     (['f2']*8 + ['f2']*8 + ['f2']*8 + ['hot'] + ['f2']*7 + ['f2']*8
                      + ['f1']*8 + ['f1']*8 + ['f1']*4 + ['']*4 + ['']*8 + ['']*8 + ['']*8 + ['']*8))
                 + '</div>'
                 '<div class="row gap-16 wrap" style="margin-top:14px;font-size:11.5px;color:var(--ink-2)">'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--seq-500);display:block"></i>amplified</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--seq-300);display:block"></i>in progress</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--serious);display:block"></i>invalid — repeat</span>'
                 '<span class="row gap-6"><i style="width:10px;height:10px;border-radius:3px;background:var(--surface-3);display:block"></i>empty</span>'
                 '</div>',
                 foot='<span>Well D7 holds SPC-26-04412-A. <a href="21-specimen-tracking.html">Open that specimen →</a></span>'),
            card('Results entered so far', '58 of 94 · nothing is released until a second reviewer verifies',
                 table([('Well', ''), ('Specimen', ''), ('Participant', ''), ('Result', ''), ('State', '')],
                       [['<span class="mono-sm">A1</span>', '<span class="mono-sm">CTRL-POS</span>',
                         '<span class="muted">control</span>', main_cell('Positive — HPV16'), pip('good', 'Valid')],
                        ['<span class="mono-sm">A2</span>', '<span class="mono-sm">CTRL-NEG</span>',
                         '<span class="muted">control</span>', main_cell('Negative'), pip('good', 'Valid')],
                        ['<span class="mono-sm">C4</span>', '<span class="mono-sm">SPC-26-04380-A</span>',
                         '<span class="mono-sm">OONA-KFN-0392</span>', main_cell('Negative'), pip('warn', 'Awaiting verification')],
                        ['<span class="mono-sm">D7</span>', '<span class="mono-sm">SPC-26-04412-A</span>',
                         '<span class="mono-sm">OONA-KFN-0418</span>', main_cell('Negative'), pip('warn', 'Awaiting verification')],
                        ['<span class="mono-sm">D9</span>', '<span class="mono-sm">SPC-26-04401-A</span>',
                         '<span class="mono-sm">OONA-KFN-0404</span>',
                         '<div class="t-main" style="color:var(--serious)">Invalid — insufficient amplification</div>'
                         '<div class="t-sub">Repeat from aliquot C</div>', pip('bad', 'Repeat queued')],
                        ['<span class="mono-sm">E2</span>', '<span class="mono-sm">SPC-26-04388-A</span>',
                         '<span class="mono-sm">OONA-KFN-0377</span>',
                         main_cell('Positive — HPV52', 'High-risk type'), pip('warn', 'Awaiting verification')]]),
                 foot='<span>A positive high-risk result fires a rule: the participant is added to the referral pathway on release.</span>'),
            card('Controls on this run', 'All six must pass before any result can be released',
                 table([('Control', ''), ('Expected', ''), ('Observed', ''), ('Result', '')],
                       [[main_cell('Positive control A1', 'HPV16 plasmid'), 'Ct 24–28', 'Ct 25.8', pip('good', 'Pass')],
                        [main_cell('Positive control A2', 'HPV18 plasmid'), 'Ct 24–28', 'Ct 26.4', pip('good', 'Pass')],
                        [main_cell('Negative control B1', 'Nuclease-free water'), 'No amplification', 'None', pip('good', 'Pass')],
                        [main_cell('Negative control B2', 'Nuclease-free water'), 'No amplification', 'None', pip('good', 'Pass')],
                        [main_cell('Extraction blank C1', 'Reagent only'), 'No amplification', 'None', pip('good', 'Pass')],
                        [main_cell('Internal control', 'Per-well beta-globin'), 'Ct under 32', '2 wells over', pip('warn', '2 invalid')]]),
                 foot='<span class="chip chip-good">Controls passing</span><span>The two invalid wells are specimen failures, not a run failure.</span>'),
         ],
         right=[
            card('Release gate', 'Four conditions, all enforced by the platform',
                 '<div class="stack gap-10" style="font-size:12.5px">'
                 + ''.join(f'<div class="row gap-8">{pip(k, "")}<span style="flex:1">{t}</span></div>'
                           for k, t in [('good', 'All controls pass'),
                                        ('good', 'Reagent lot within expiry'),
                                        ('good', 'Equipment calibration current'),
                                        ('warn', 'Second verification — 0 of 58 done')])
                 + '</div>'
                 + '<p class="small muted" style="margin:11px 0 0">Until the fourth condition is met, no result '
                   'reaches a participant record, a dashboard or an analysis dataset.</p>',
                 foot='<button class="btn btn-sm btn-primary">Start verification</button>'),
            card('What a released result does', 'Automatically, in four places',
                 rows_list([
                    (chip('Participant', 'chip-primary'), 'Writes onto the longitudinal record',
                     'Appears as a Month 6 event with its source and specimen · <a href="05-participant-journey.html">example</a>'),
                    (chip('Study', 'chip-outline'), 'Updates the analysis dataset',
                     'Flows to the next frozen dataset version, never silently into the current one'),
                    (chip('Rule', 'chip-intel'), 'Fires the referral pathway',
                     'A high-risk positive creates a CHW task and a facility referral'),
                    (chip('Finance', 'chip-clay'), 'Books the assay cost',
                     'KES 1,540 to cost centre KRC-04 against the Wellcome award'),
                 ])),
            intel('Run intelligence', 'Comparing this run with 46 before it',
                  pattern('Invalid rate is normal for this lot',
                          '2.1% on lot 4471, against a 2.4% average across the last twelve runs. '
                          'No action needed.',
                          '<div class="row gap-6" style="margin-top:9px">' + chip('Within tolerance', 'chip-good') + '</div>')
                  + pattern('Both invalid wells came from the same shipment',
                            'SHP-0029, which spent 41 minutes above 8 °C on 24 November. Eleven more specimens '
                            'from that shipment are queued for later plates.',
                            '<div class="row gap-6" style="margin-top:9px">'
                            '<button class="btn btn-sm">Flag the shipment cohort</button></div>')),
            card('Run metadata', 'Recorded for every run, not typed into a notebook',
                 kv([('Protocol', 'SOP-LAB-014 v6'), ('Instrument', 'Thermocycler TC-01'),
                     ('Calibration', 'Current to 14 Mar 2027'), ('Reagent lot', '4471 · expires Aug 2027'),
                     ('Ambient', '22.4 °C · 54% RH'), ('Operator', 'M. Kazungu · GCP current'),
                     ('Started', '27 Nov 10:15'), ('Expected release', '29 Nov')])),
         ],
         foot='<span>Run <b class="mono">RUN-2411-07</b></span>'
              '<span>94 specimens · 6 controls</span>'
              '<span>SOP <b class="mono">SOP-LAB-014 v6</b></span>')


def lab_equipment():
    page('25-equipment.html', 'equipment',
         'Kilifi Research Consortium|Laboratory|Equipment',
         'Equipment &amp; assets',
         '<span class="chip chip-warn">1 out of service</span>'
         '<span>12 laboratory assets · 41 organisation-wide</span><span class="muted">·</span>'
         '<span>Replacement value KES 18.4M</span><span class="muted">·</span>'
         '<span>Next calibration 6 December</span>',
         eyebrow='Asset register · calibration · maintenance',
         actions='<button class="btn btn-sm">Log service</button><button class="btn btn-sm btn-primary">Add asset</button>',
         kpis=[
            kpi('Assets in service', '11', '/ 12', 'Centrifuge CF-01 down 14 days'),
            kpi('Calibrations current', '11', '/ 12', '1 due in 9 days', vcolor='var(--warn)'),
            kpi('Unplanned downtime', '4.1', '%', 'Target under 5%', 'trend-flat'),
            kpi('Replacement value', 'KES 18.4', 'M', 'Laboratory assets only'),
            kpi('Under warranty', '7', '/ 12', '2 expire within 6 months'),
            kpi('Open work orders', '2', '', '1 awaiting a part'),
         ],
         left=[
            card('Asset register', 'Laboratory equipment · calibration and service state',
                 table([('Asset', ''), ('Serial', ''), ('Calibration', ''), ('Last service', ''), ('State', '')],
                       [[main_cell('Centrifuge CF-01', 'Eppendorf 5810R · 2021'), '<span class="mono-sm">58102-4471</span>',
                         'Current to Jun 2027', '14 Nov 2026', pip('bad', 'Out of service')],
                        [main_cell('Thermocycler TC-02', 'Bio-Rad CFX96 · 2022'), '<span class="mono-sm">CFX-99120</span>',
                         '<span style="color:var(--warn)">Due 6 Dec 2026</span>', '6 Dec 2025', pip('warn', 'Calibration due')],
                        [main_cell('Freezer FRZ-02', 'Thermo TSX −80 · 2020'), '<span class="mono-sm">TSX-40086A</span>',
                         'Current to Apr 2027', '25 Nov 2026', pip('warn', 'Under observation')],
                        [main_cell('Thermocycler TC-01', 'Bio-Rad CFX96 · 2022'), '<span class="mono-sm">CFX-99118</span>',
                         'Current to Mar 2027', '14 Mar 2026', pip('good', 'In service')],
                        [main_cell('Freezer FRZ-01', 'Thermo TSX −80 · 2021'), '<span class="mono-sm">TSX-40082B</span>',
                         'Current to Apr 2027', '12 Oct 2026', pip('good', 'In service')],
                        [main_cell('Centrifuge CF-02', 'Eppendorf 5702 · 2023'), '<span class="mono-sm">57021-8830</span>',
                         'Current to Sep 2027', '2 Sep 2026', pip('good', 'In service')],
                        [main_cell('ELISA reader', 'BioTek 800TS · 2022'), '<span class="mono-sm">800TS-2214</span>',
                         'Current to Jan 2027', '18 Jan 2026', pip('good', 'In service')],
                        [main_cell('HemoCue Hb 801 × 4', 'Field units'), '<span class="mono-sm">various</span>',
                         'Current to Feb 2027', '4 Feb 2026', pip('good', 'In service')]]),
                 foot='<span>A lapsed calibration blocks the runs that depend on that instrument — the platform refuses, it does not warn.</span>'),
            card('Work order WO-0044 — Centrifuge CF-01',
                 'Rotor seal failure · opened 14 November',
                 '''<div class="coc">
                   <div class="coc-e warn"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Fault reported</b> — abnormal vibration and seal leak</div>
                     <div class="small muted">J. Safari · 14 Nov 09:12 · instrument taken out of service immediately</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Diagnosed</b> by supplier engineer, remote</div>
                     <div class="small muted">Rotor seal assembly · part 5810-R-SEAL · 16 Nov</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink)"><b style="font-weight:500">Requisition raised</b> REQ-2026-0232</div>
                     <div class="small muted">KES 64,800 · awaiting Finance Manager approval · 27 Nov</div></div>
                   <div class="coc-e"><div style="font-size:12.5px;color:var(--ink-3)">Then: part shipped, 14-day lead time</div>
                     <div class="small muted">Estimated return to service 15 December</div></div>
                 </div>'''
                 + ev('data', 'Our data show',
                      'CF-02 has absorbed the load for 13 days. Processing time per batch is up 22 minutes, '
                      'which is a measurable part of why HPV turnaround sits at 8.9 days against a 7-day target.'),
                 foot='<a href="23-procurement.html" style="font-weight:500">Open the requisition →</a>'),
            card('Temperature monitoring', 'FRZ-02 · last 7 days · 5-minute interval',
                 '<div class="viz" id="temps"></div>',
                 foot='<span class="chip chip-serious">Excursion 24 Nov</span>'
                      '<span>Reached −64 °C for 22 minutes. 118 specimens flagged for integrity review.</span>'),
         ],
         right=[
            card('Calibration calendar', 'Next 12 months',
                 '<div class="coc">'
                 + ''.join(f'''<div class="coc-e{c}"><div style="font-size:12.5px;color:var(--ink)">{t}</div>
                      <div class="small muted">{s}</div></div>'''
                           for t, s, c in [
                             ('<b style="font-weight:500">6 Dec 2026</b> — Thermocycler TC-02', 'Annual · blocks HPV runs if lapsed · <b style="color:var(--warn)">9 days</b>', ' warn'),
                             ('<b style="font-weight:500">18 Jan 2027</b> — ELISA reader', 'Annual · blocks ferritin runs', ''),
                             ('<b style="font-weight:500">4 Feb 2027</b> — HemoCue × 4', 'Annual · field units, calibrate in rotation', ''),
                             ('<b style="font-weight:500">14 Mar 2027</b> — Thermocycler TC-01', 'Annual', ''),
                             ('<b style="font-weight:500">12 Apr 2027</b> — FRZ-01 and FRZ-02', 'Annual probe verification', '')])
                 + '</div>'),
            intel('Maintenance intelligence', 'From service history across 41 assets',
                  pattern('CF-01 seal failures are becoming more frequent',
                          'Third seal replacement in 26 months, against a 36-month expected interval. '
                          'Cumulative repair cost is now 41% of replacement cost.',
                          '<div class="row gap-6" style="margin-top:9px">'
                          '<button class="btn btn-sm btn-intel">Model replace vs repair</button></div>')
                  + pattern('FRZ-02 compressor is drawing more current',
                            'Up 9% over six months, and it now holds −78.1 °C rather than −79.4 °C. '
                            'Often an early sign of compressor wear. Worth a service visit before failure.')
                  + '''<div class="audit">
                      <div style="font-weight:550;color:var(--ink);margin-bottom:7px">A failed −80 freezer is the single largest research risk here</div>
                      <div class="audit-row"><span class="audit-n">2,840</span><span>specimens in FRZ-01</span></div>
                      <div class="audit-row"><span class="audit-n">1</span><span>backup freezer, at 91% capacity</span></div>
                      <div class="audit-row"><span class="audit-n">0</span><span>spare capacity if both fill</span></div>
                    </div>'''),
            card('Asset cost allocation', 'Depreciation charged to the grants that use the instrument',
                 '<div class="stack gap-10">'
                 + ''.join(f'''<div><div class="row gap-8" style="margin-bottom:5px">
                       <span style="font-size:12.5px;font-weight:500">{n}</span>
                       <span class="small muted mla num">{v}</span></div>{bar(p, c)}</div>'''
                           for n, v, p, c in [
                              ('Wellcome · HPV study', 'KES 1.42M', 48, 'var(--series-1)'),
                              ('Gates · maternal anaemia', 'KES 0.98M', 33, 'var(--series-2)'),
                              ('NIH · CHW retention', 'KES 0.34M', 11, 'var(--series-3)'),
                              ('Core', 'KES 0.24M', 8, 'var(--ink-4)')])
                 + '</div>'
                 + '<p class="small muted" style="margin:10px 0 0">Usage is drawn from run records, so allocation '
                   'reflects which study actually used the instrument.</p>'),
         ],
         foot='<span>12 laboratory assets · 41 organisation-wide</span>'
              '<span>Replacement value <b>KES 18.4M</b></span>'
              '<span>2 open work orders</span>',
         script='''<script>
Oona.lineChart(document.getElementById('temps'), {
  height: 240,
  x: ['21 Nov','22 Nov','23 Nov','24 Nov','25 Nov','26 Nov','27 Nov'],
  series: [{ label: 'FRZ-02', values: [-79.2, -79.0, -78.8, -64.0, -78.4, -78.2, -78.1] }],
  yMin: -84, yMax: -58, yTicks: 4,
  ref: -70, refLabel: 'alarm threshold −70 °C',
  yFmt: v => Math.round(v) + '°',
  fmt: v => v.toFixed(1) + ' °C',
  aria: 'Freezer FRZ-02 temperature over seven days, normally about minus 79 degrees, with an excursion to minus 64 on 24 November.'
});
</script>''')


# ═══════════════════════════════════════════════════════════════════════════
if __name__ == '__main__':
    for fn in (lab_specimen, lab_inventory, lab_procurement, lab_testing, lab_equipment):
        fn()
        print('  wrote', fn.__name__)
