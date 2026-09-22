/* ===========================================================================
   OONA — shared app shell (wordmark, lifecycle navigation, topbar chrome)
   Injected so every prototype screen stays focused on its own content and the
   navigation model can be revised in one place. Concept prototype only.
   =========================================================================== */
(function () {
  'use strict';

  /* The Oona mark, as supplied: a salmon disc carrying the "oona" monogram.
     Cropped from Oona-Logo/MAIN.png with the page white made transparent. */
  const wordmark = (size = 28) => `
    <span class="wordmark">
      <img src="assets/oona-mark.png" width="${size}" height="${size}" alt="Oona">
      <span class="stack">
        <span class="wordmark-text">oona</span>
        <span class="wordmark-sub">by AIMCorp</span>
      </span>
    </span>`;

  const I = {
    study:   '<path d="M4 3h8l4 4v10H4z"/><path d="M12 3v4h4"/>',
    form:    '<rect x="3.5" y="2.5" width="13" height="15" rx="2"/><path d="M6.5 7h7M6.5 10.5h7M6.5 14h4"/>',
    collect: '<rect x="5.5" y="1.8" width="9" height="16.4" rx="2"/><path d="M8.5 15.6h3"/>',
    listen:  '<path d="M3 10v-.5a7 7 0 0 1 14 0V10"/><rect x="2.4" y="10" width="3.4" height="6" rx="1.7"/><rect x="14.2" y="10" width="3.4" height="6" rx="1.7"/>',
    cohort:  '<circle cx="7" cy="6.5" r="2.6"/><circle cx="14" cy="8" r="2.1"/><path d="M2.6 16c0-2.6 2-4.4 4.4-4.4s4.4 1.8 4.4 4.4M12 16c0-1.9 1-3.3 2.6-3.3S17.4 14 17.4 16"/>',
    field:   '<path d="M10 2.2 17 6v8l-7 3.8L3 14V6z"/><path d="M10 9.4 17 6M10 9.4v8.4M10 9.4 3 6"/>',
    insight: '<path d="M3 15.5V9M7.6 15.5V4.5M12.3 15.5v-4.6M17 15.5V7"/>',
    intel:   '<circle cx="10" cy="10" r="3"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3M4.6 4.6l2.1 2.1M13.3 13.3l2.1 2.1M15.4 4.6l-2.1 2.1M6.7 13.3l-2.1 2.1"/>',
    rules:   '<path d="M3 5h5M12 5h5M3 15h5M12 15h5"/><circle cx="10" cy="5" r="2.2"/><circle cx="10" cy="15" r="2.2"/>',
    network: '<circle cx="10" cy="4" r="2"/><circle cx="4.5" cy="15" r="2"/><circle cx="15.5" cy="15" r="2"/><path d="M10 6v4M10 10 4.5 13M10 10l5.5 3"/>',
    connect: '<path d="M7.8 12.2 4.6 15.4a2.9 2.9 0 0 1-4.1-4.1L3.7 8.1"/><path d="M12.2 7.8l3.2-3.2a2.9 2.9 0 0 1 4.1 4.1l-3.2 3.2" transform="translate(-2,0)"/><path d="M7.4 12.6l5.2-5.2"/>',
    vault:   '<rect x="3.5" y="8" width="13" height="9.5" rx="2"/><path d="M6.8 8V5.8a3.2 3.2 0 0 1 6.4 0V8"/>',
    library: '<path d="M4 3.5h4.6v13H4zM11.4 3.5H16v13h-4.6z"/>',
    community:'<path d="M10 17s6-3.6 6-8a6 6 0 0 0-12 0c0 4.4 6 8 6 8z"/><circle cx="10" cy="9" r="2.2"/>'
  };

  const ico = k => `<svg class="ni-ico" viewBox="0 0 20 20" fill="none" stroke="currentColor"
      stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${I[k] || ''}</svg>`;

  /* Navigation is grouped by the research lifecycle, not by feature area.
     DESIGN → COLLECT → UNDERSTAND → ACT, with the trust layer underneath. */
  const NAV = [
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
      { k: 'insights', t: 'Insights',   ico: 'insight' },
      { k: 'intel',    t: 'Intelligence', ico: 'intel', count: '3' }
    ]},
    { group: 'Act', items: [
      { k: 'rules',     t: 'Rules',     ico: 'rules' },
      { k: 'community', t: 'Community', ico: 'community' }
    ]},
    { group: 'Foundation', items: [
      { k: 'network', t: 'Network',     ico: 'network' },
      { k: 'connect', t: 'Connect',     ico: 'connect' },
      { k: 'vault',   t: 'Vault',       ico: 'vault' },
      { k: 'library', t: 'Library',     ico: 'library' }
    ]}
  ];

  const HREF = {
    study: '01-study-command-center.html',
    intel: '02-oona-intelligence-investigate.html',
    insights: '01-study-command-center.html',
    listen: '03-oona-listen.html',
    collect: '04-oona-collect-field.html',
    field: '04-oona-collect-field.html',
    cohort: '05-participant-journey.html'
  };

  function nav(current) {
    const groups = NAV.map(g => `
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
          <a href="index.html" style="display:block;margin-bottom:16px">${wordmark(26)}</a>
          <button class="study-switch">
            <span class="stack">
              <span class="sw-label">Active study</span>
              <span class="sw-name">HPV Vaccine Acceptance &amp; Access</span>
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

  function topbar(crumbs, actions) {
    return `
      <header class="topbar">
        <div class="crumbs">
          ${crumbs.map((c, i) => (i ? '<span class="sep">/</span>' : '') + (i === crumbs.length - 1 ? `<b>${c}</b>` : `<span>${c}</span>`)).join('')}
        </div>
        <div class="topbar-actions">
          ${actions || ''}
          <span class="chip chip-outline" title="These screens are concept prototypes, not production software">Prototype</span>
        </div>
      </header>`;
  }

  window.OonaShell = { nav, topbar, wordmark, ico };

  /* Auto-mount: <div data-shell="study" data-crumbs="Kenya|HPV Study|Command Center"> */
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-shell]').forEach(host => {
      const cur = host.getAttribute('data-shell');
      const cr = (host.getAttribute('data-crumbs') || '').split('|').filter(Boolean);
      host.insertAdjacentHTML('beforebegin', nav(cur));
      if (cr.length) host.insertAdjacentHTML('afterbegin', topbar(cr, host.getAttribute('data-actions') || ''));
    });
  });
})();
