/* ===========================================================================
   OONA — shared app shell
   Three workspaces over one data model:
     ORGANISATION  the institution — grants, money, people, partners, reporting
     RESEARCH      the study — design, collect, cohort, qualitative, analysis
     LAB           the bench — specimens, testing, inventory, procurement, kit
   A participant, their specimen and the grant that funded both are one record.
   Concept prototype only.
   =========================================================================== */
(function () {
  'use strict';

  /* The Oona mark, as supplied: a salmon disc carrying the "oona" monogram. */
  const wordmark = (size = 28) => `
    <span class="wordmark">
      <img src="assets/oona-mark.png" width="${size}" height="${size}" alt="Oona">
      <span class="stack">
        <span class="wordmark-text">oona</span>
        <span class="wordmark-sub">by AIMCorp</span>
      </span>
    </span>`;

  const I = {
    /* organisation */
    home:     '<path d="M3 8.5 10 3l7 5.5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M8 17v-5h4v5"/>',
    grants:   '<path d="M10 2.5 12.2 7l5 .7-3.6 3.5.85 5-4.45-2.35L5.55 16.2l.85-5L2.8 7.7 7.8 7z"/>',
    finance:  '<path d="M10 2.6v14.8M13.4 5.6H8.3a2.2 2.2 0 0 0 0 4.4h3.4a2.2 2.2 0 0 1 0 4.4H6.3"/>',
    people:   '<circle cx="7.4" cy="6.6" r="2.6"/><circle cx="14" cy="8" r="2.1"/><path d="M2.6 16c0-2.6 2.1-4.4 4.8-4.4s4.8 1.8 4.8 4.4M12.6 16c0-1.9 1-3.3 2.6-3.3S17.8 14 17.8 16"/>',
    partners: '<circle cx="5.6" cy="10" r="2.6"/><circle cx="14.4" cy="10" r="2.6"/><path d="M8.2 10h3.6"/>',
    docs:     '<path d="M4.5 2.8h6.3l4.7 4.7v9.7h-11z"/><path d="M10.6 2.8v4.9h4.9M7 11h6M7 14h4"/>',
    report:   '<path d="M4.5 2.8h11v14.4h-11z"/><path d="M7.4 13.4V9.8M10 13.4V6.6M12.6 13.4v-2.2"/>',
    logistics:'<path d="M2.6 6.2h8.2v7.6H2.6z"/><path d="M10.8 8.6h3.3l2.3 2.4v2.8h-5.6z"/><circle cx="6" cy="15.4" r="1.5"/><circle cx="13.6" cy="15.4" r="1.5"/>',
    /* research */
    study:   '<path d="M4 3h8l4 4v10H4z"/><path d="M12 3v4h4"/>',
    form:    '<rect x="3.5" y="2.5" width="13" height="15" rx="2"/><path d="M6.5 7h7M6.5 10.5h7M6.5 14h4"/>',
    collect: '<rect x="5.5" y="1.8" width="9" height="16.4" rx="2"/><path d="M8.5 15.6h3"/>',
    listen:  '<path d="M3 10v-.5a7 7 0 0 1 14 0V10"/><rect x="2.4" y="10" width="3.4" height="6" rx="1.7"/><rect x="14.2" y="10" width="3.4" height="6" rx="1.7"/>',
    cohort:  '<circle cx="7" cy="6.5" r="2.6"/><circle cx="14" cy="8" r="2.1"/><path d="M2.6 16c0-2.6 2-4.4 4.4-4.4s4.4 1.8 4.4 4.4M12 16c0-1.9 1-3.3 2.6-3.3S17.4 14 17.4 16"/>',
    field:   '<path d="M10 2.2 17 6v8l-7 3.8L3 14V6z"/><path d="M10 9.4 17 6M10 9.4v8.4M10 9.4 3 6"/>',
    insight: '<path d="M3 15.5V9M7.6 15.5V4.5M12.3 15.5v-4.6M17 15.5V7"/>',
    intel:   '<circle cx="10" cy="10" r="3"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3M4.6 4.6l2.1 2.1M13.3 13.3l2.1 2.1M15.4 4.6l-2.1 2.1M6.7 13.3l-2.1 2.1"/>',
    /* lab */
    lab:      '<path d="M8.2 2.6v5L3.6 15a1.6 1.6 0 0 0 1.4 2.4h10a1.6 1.6 0 0 0 1.4-2.4l-4.6-7.4v-5"/><path d="M7 2.6h6M6.2 12h7.6"/>',
    specimen: '<path d="M7 2.6h6v3.2l-1.1 1.3v8.3a2.1 2.1 0 0 1-3.8 0V7.1L7 5.8z"/><path d="M8.1 11.6h3.8"/>',
    testing:  '<rect x="3" y="3.2" width="14" height="13.6" rx="2"/><path d="M6.2 8.4h2.2M6.2 12h2.2M11 8.4h2.8M11 12h2.8"/>',
    inventory:'<path d="M2.8 6.4 10 3l7.2 3.4v7.2L10 17l-7.2-3.4z"/><path d="M2.8 6.4 10 9.9l7.2-3.5M10 9.9V17"/>',
    procure:  '<path d="M2.6 3.4h2.2l2 9.4h8.4"/><path d="M6.4 6.2h10.4l-1.4 5.2H7.2"/><circle cx="8.4" cy="16" r="1.3"/><circle cx="14.6" cy="16" r="1.3"/>',
    equip:    '<rect x="3" y="3" width="14" height="10" rx="1.6"/><path d="M7 16.8h6M10 13v3.8M6 6.4h3.4M6 9.4h5.4"/>',
    quality:  '<path d="M10 2.4 16.6 5v5.4c0 3.6-2.7 6.2-6.6 7.2-3.9-1-6.6-3.6-6.6-7.2V5z"/><path d="M7.4 10 9.4 12l3.4-3.8"/>',
    /* foundation */
    rules:   '<path d="M3 5h5M12 5h5M3 15h5M12 15h5"/><circle cx="10" cy="5" r="2.2"/><circle cx="10" cy="15" r="2.2"/>',
    network: '<circle cx="10" cy="4" r="2"/><circle cx="4.5" cy="15" r="2"/><circle cx="15.5" cy="15" r="2"/><path d="M10 6v4M10 10 4.5 13M10 10l5.5 3"/>',
    connect: '<path d="M8.4 11.6 5.6 14.4a2.7 2.7 0 0 1-3.8-3.8l2.8-2.8"/><path d="M11.6 8.4l2.8-2.8a2.7 2.7 0 0 1 3.8 3.8l-2.8 2.8"/><path d="M7.6 12.4l4.8-4.8"/>',
    vault:   '<rect x="3.5" y="8" width="13" height="9.5" rx="2"/><path d="M6.8 8V5.8a3.2 3.2 0 0 1 6.4 0V8"/>',
    library: '<path d="M4 3.5h4.6v13H4zM11.4 3.5H16v13h-4.6z"/>',
    community:'<path d="M10 17s6-3.6 6-8a6 6 0 0 0-12 0c0 4.4 6 8 6 8z"/><circle cx="10" cy="9" r="2.2"/>'
  };

  const ico = k => `<svg class="ni-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor"
      stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${I[k] || ''}</svg>`;

  /* ── the three workspaces ────────────────────────────────────────────── */
  const WS = {
    org: {
      label: 'Organisation', short: 'Org', ico: 'home',
      blurb: 'Kilifi Research Consortium',
      groups: [
        { group: 'Overview', items: [
          { k: 'orghome',  t: 'Portfolio',    ico: 'home' },
          { k: 'reporting',t: 'Reporting',    ico: 'report', count: '4' }
        ]},
        { group: 'Money', items: [
          { k: 'grants',   t: 'Grants',       ico: 'grants', count: '9' },
          { k: 'finance',  t: 'Finance',      ico: 'finance' },
          { k: 'procure2', t: 'Procurement',  ico: 'procure' }
        ]},
        { group: 'People & partners', items: [
          { k: 'people',   t: 'People',       ico: 'people' },
          { k: 'partners', t: 'Partners',     ico: 'partners' },
          { k: 'logistics',t: 'Logistics',    ico: 'logistics' }
        ]},
        { group: 'Assurance', items: [
          { k: 'compliance', t: 'Compliance', ico: 'docs', dot: true },
          { k: 'vault',      t: 'Vault',      ico: 'vault' }
        ]}
      ]
    },
    research: {
      label: 'Research', short: 'Research', ico: 'study',
      blurb: 'HPV Vaccine Acceptance & Access',
      groups: [
        { group: 'Design', items: [
          { k: 'study',  t: 'Study',        ico: 'study' },
          { k: 'instr',  t: 'Instruments',  ico: 'form', count: '14' }
        ]},
        { group: 'Collect', items: [
          { k: 'collect', t: 'Collect',     ico: 'collect' },
          { k: 'listen',  t: 'Listen',      ico: 'listen', count: '38' },
          { k: 'cohort',  t: 'Cohort',      ico: 'cohort' },
          { k: 'field',   t: 'Field',       ico: 'field', dot: true }
        ]},
        { group: 'Understand', items: [
          { k: 'insights', t: 'Insights',     ico: 'insight' },
          { k: 'intel',    t: 'Intelligence', ico: 'intel', count: '3' }
        ]},
        { group: 'Act', items: [
          { k: 'rules',     t: 'Rules',     ico: 'rules' },
          { k: 'community', t: 'Community', ico: 'community' }
        ]},
        { group: 'Foundation', items: [
          { k: 'network', t: 'Network', ico: 'network' },
          { k: 'connect', t: 'Connect', ico: 'connect' },
          { k: 'library', t: 'Library', ico: 'library' }
        ]}
      ]
    },
    lab: {
      label: 'Laboratory', short: 'Lab', ico: 'lab',
      blurb: 'Kilifi Central Laboratory',
      groups: [
        { group: 'Bench', items: [
          { k: 'labhome',  t: 'Lab home',   ico: 'lab' },
          { k: 'specimen', t: 'Specimens',  ico: 'specimen', count: '412' },
          { k: 'testing',  t: 'Testing',    ico: 'testing', dot: true }
        ]},
        { group: 'Supply', items: [
          { k: 'inventory', t: 'Inventory',   ico: 'inventory', dot: true },
          { k: 'procure',   t: 'Procurement', ico: 'procure', count: '6' }
        ]},
        { group: 'Assets & quality', items: [
          { k: 'equipment', t: 'Equipment', ico: 'equip' },
          { k: 'quality',   t: 'Quality',   ico: 'quality' }
        ]}
      ]
    }
  };

  const HREF = {
    /* organisation */
    orghome:    '10-org-home.html',
    grants:     '11-grants-funding.html',
    finance:    '12-budget-finance.html',
    people:     '13-people-effort.html',
    reporting:  '14-reporting-studio.html',
    partners:   '15-partners-subawards.html',
    compliance: '16-compliance-documents.html',
    logistics:  '17-field-logistics.html',
    vault:      '18-vault-governance.html',
    procure2:   '23-procurement.html',
    /* research */
    study:    '01-study-command-center.html',
    intel:    '02-oona-intelligence-investigate.html',
    insights: '01-study-command-center.html',
    listen:   '03-oona-listen.html',
    collect:  '04-oona-collect-field.html',
    field:    '04-oona-collect-field.html',
    cohort:   '05-participant-journey.html',
    instr:    '06-instrument-builder.html',
    rules:    '07-rules-engine.html',
    connect:  '08-connect-integrations.html',
    /* lab */
    labhome:   '20-lab-home.html',
    specimen:  '21-specimen-tracking.html',
    inventory: '22-inventory.html',
    procure:   '23-procurement.html',
    testing:   '24-testing-results.html',
    equipment: '25-equipment.html'
  };

  /* which workspace owns a given nav key */
  const OWNER = {};
  Object.keys(WS).forEach(w => WS[w].groups.forEach(g => g.items.forEach(i => { OWNER[i.k] = w; })));

  function workspaceSwitch(active) {
    return `
      <div class="ws-switch" role="tablist" aria-label="Workspace">
        ${Object.keys(WS).map(w => {
          const on = w === active;
          const href = HREF[WS[w].groups[0].items[0].k] || '#';
          return `<a class="ws-tab${on ? ' on' : ''}" href="${href}" role="tab"
                     aria-selected="${on}" title="${WS[w].label}">
                    ${ico(WS[w].ico)}<span>${WS[w].short}</span>
                  </a>`;
        }).join('')}
      </div>`;
  }

  function nav(current) {
    const ws = OWNER[current] || 'research';
    const def = WS[ws];
    const groups = def.groups.map(g => `
      <div class="nav-group">
        <div class="nav-group-label">${g.group}</div>
        ${g.items.map(it => `
          <a class="nav-item" href="${HREF[it.k] || '#'}"
             ${it.k === current ? 'aria-current="page"' : ''}
             ${HREF[it.k] ? '' : 'title="Concept — not prototyped in this phase"'}>
            ${ico(it.ico)}<span>${it.t}</span>
            ${it.count ? `<span class="ni-count num">${it.count}</span>` : ''}
            ${it.dot ? '<span class="ni-dot" title="needs attention"></span>' : ''}
          </a>`).join('')}
      </div>`).join('');

    return `
      <nav class="nav">
        <div class="nav-head">
          <a href="index.html" style="display:block;margin-bottom:14px">${wordmark(26)}</a>
          ${workspaceSwitch(ws)}
          <button class="study-switch" style="margin-top:10px">
            <span class="stack">
              <span class="sw-label">${ws === 'org' ? 'Organisation' : ws === 'lab' ? 'Facility' : 'Active study'}</span>
              <span class="sw-name">${def.blurb}</span>
            </span>
            <svg class="sw-chev" width="13" height="13" viewBox="0 0 20 20" fill="none"
                 stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
              <path d="M6 8l4 4 4-4"/></svg>
          </button>
        </div>
        <div style="flex:1">${groups}</div>
        <div class="nav-foot">
          <button class="sync-chip" title="33 of 36 field devices have synchronised">
            <span class="pulse"></span>
            <span class="stack" style="text-align:left">
              <span style="font-weight:500;color:var(--ink)">33 / 36 devices synced</span>
              <span style="font-size:10.5px;color:var(--ink-3)">Last sync 6 min ago</span>
            </span>
          </button>
        </div>
      </nav>`;
  }

  /* Ask Oona — the one AI surface that appears in every workspace */
  const askBar = () => `
    <button class="ask-bar" onclick="oonaAsk()">
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
        <circle cx="10" cy="10" r="2.6"/><path d="M10 3v2.2M10 14.8V17M3 10h2.2M14.8 10H17M5.1 5.1l1.6 1.6M13.3 13.3l1.6 1.6M14.9 5.1l-1.6 1.6M6.7 13.3l-1.6 1.6"/>
      </svg>
      <span>Ask Oona about this study, the lab or the books…</span>
      <kbd>/</kbd>
    </button>`;

  function topbar(crumbs, actions) {
    return `
      <header class="topbar">
        <div class="crumbs">
          ${crumbs.map((c, i) => (i ? '<span class="sep">/</span>' : '') + (i === crumbs.length - 1 ? `<b>${c}</b>` : `<span>${c}</span>`)).join('')}
        </div>
        ${askBar()}
        <div class="topbar-actions">
          ${actions || ''}
          <span class="chip chip-outline" title="These screens are concept prototypes, not production software">Prototype</span>
        </div>
      </header>`;
  }

  window.OonaShell = { nav, topbar, wordmark, ico, HREF, WS };

  /* Auto-mount: <main data-shell="study" data-crumbs="A|B|C" data-actions="..."> */
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-shell]').forEach(host => {
      const cur = host.getAttribute('data-shell');
      const cr = (host.getAttribute('data-crumbs') || '').split('|').filter(Boolean);
      host.insertAdjacentHTML('beforebegin', nav(cur));
      if (cr.length) host.insertAdjacentHTML('afterbegin', topbar(cr, host.getAttribute('data-actions') || ''));
    });
  });

  /* The Ask Oona panel is a scripted demo: a fixed question and a fixed answer
     that shows the shape of a cross-workspace response, including its sources. */
  window.oonaAsk = function () {
    let el = document.getElementById('ask-panel');
    if (el) { el.remove(); return; }
    el = document.createElement('div');
    el.id = 'ask-panel';
    el.className = 'ask-panel';
    el.innerHTML = `
      <div class="ask-head">
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="var(--intel)" stroke-width="1.7" stroke-linecap="round">
          <circle cx="10" cy="10" r="2.6"/><path d="M10 3v2.2M10 14.8V17M3 10h2.2M14.8 10H17M5.1 5.1l1.6 1.6M13.3 13.3l1.6 1.6M14.9 5.1l-1.6 1.6M6.7 13.3l-1.6 1.6"/>
        </svg>
        <span>Ask Oona</span>
        <button class="btn btn-sm btn-ghost mla" onclick="oonaAsk()">Close</button>
      </div>
      <div class="ask-q">“What is the true cost per participant at Kilifi North, including lab?”</div>
      <div class="ask-body">
        <div class="ev ev-data" style="margin-bottom:10px">
          <div class="ev-label">Our data show</div>
          <b style="color:var(--ink)">KES 4,180 per enrolled participant</b> at Kilifi North, against
          KES 3,240 across the other three sites — a 29% difference.
        </div>
        <div class="ask-break">
          <div class="ask-row"><span>Field collection (staff, per diem, transport)</span><b>KES 1,910</b></div>
          <div class="ask-row"><span>Laboratory (assay, consumables, cold chain)</span><b>KES 1,540</b></div>
          <div class="ask-row"><span>Qualitative (interview, transcription, coding)</span><b>KES 410</b></div>
          <div class="ask-row"><span>Allocated overhead</span><b>KES 320</b></div>
        </div>
        <div class="ev ev-hyp" style="margin-top:10px">
          <div class="ev-label">Oona hypothesises</div>
          Most of the gap is transport and per diem — the site is a median 8.4 km from a
          vaccinating facility and 62 km from the lab, so specimens ship in smaller, more
          frequent batches. Consolidating to twice-weekly runs would recover about KES 240
          per participant.
        </div>
        <div class="ask-src">
          Answered from <b>4 sources</b>:
          <span class="chip chip-outline">Finance · cost centre KRC-04</span>
          <span class="chip chip-outline">Lab · 412 specimens</span>
          <span class="chip chip-outline">Cohort · 358 enrolled</span>
          <span class="chip chip-outline">Logistics · 31 shipments</span>
        </div>
      </div>`;
    document.body.appendChild(el);
  };

  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault(); window.oonaAsk();
    }
    if (e.key === 'Escape') { const p = document.getElementById('ask-panel'); if (p) p.remove(); }
  });
})();
