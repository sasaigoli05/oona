/* ===========================================================================
   OONA — prototype interaction & chart layer
   Concept prototype code. Renders inline SVG charts with a hover layer.
   No backend, no build step. All data is synthetic.
   =========================================================================== */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const css = (v, el) => getComputedStyle(el || document.body).getPropertyValue(v).trim();
  const el = (t, a) => { const n = document.createElementNS(NS, t); for (const k in (a || {})) n.setAttribute(k, a[k]); return n; };

  /* -------------------------------------------------------------- tooltip */
  function mountTip(host) {
    let tip = host.querySelector('.tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; host.appendChild(tip); }
    return {
      show(html, x, y) {
        tip.innerHTML = html; tip.style.opacity = '1';
        const w = tip.offsetWidth, hw = host.clientWidth;
        tip.style.left = Math.max(w / 2 + 4, Math.min(hw - w / 2 - 4, x)) + 'px';
        tip.style.top = (y - 10) + 'px';
      },
      hide() { tip.style.opacity = '0'; }
    };
  }
  const swatch = c => `<i style="background:${c}"></i>`;

  /* ------------------------------------------------------- multi-series line
     One y-axis only. 2px strokes, ≥8px markers, direct end-labels for ≤4
     series, legend always present, crosshair tooltip.                        */
  function lineChart(host, cfg) {
    host.setAttribute('data-oona-viz', '');
    const tip = mountTip(host);

    host.__render = function () {
      host.querySelectorAll('svg').forEach(s => s.remove());
      const W = 1000, H = cfg.height || 300;
      const m = Object.assign({ t: 22, r: 74, b: 34, l: 44 }, cfg.margin);
      const iw = W - m.l - m.r, ih = H - m.t - m.b;
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || cfg.title || 'chart' });
      const g = el('g', { transform: `translate(${m.l},${m.t})` });

      const xs = cfg.x, n = xs.length;
      const all = cfg.series.flatMap(s => s.values.filter(v => v != null));
      const y0 = cfg.yMin != null ? cfg.yMin : 0;
      const y1 = cfg.yMax != null ? cfg.yMax : Math.max(...all) * 1.08;
      const X = i => (n === 1 ? iw / 2 : (i / (n - 1)) * iw);
      const Y = v => ih - ((v - y0) / (y1 - y0)) * ih;

      // grid + y axis
      const ticks = cfg.yTicks || 4;
      for (let k = 0; k <= ticks; k++) {
        const v = y0 + ((y1 - y0) * k) / ticks, y = Y(v);
        g.appendChild(el('line', { x1: 0, x2: iw, y1: y, y2: y, class: 'grid-line' }));
        const tx = el('text', { x: -10, y: y + 3.5, 'text-anchor': 'end', class: 'ax-label' });
        tx.textContent = cfg.yFmt ? cfg.yFmt(v) : Math.round(v);
        g.appendChild(tx);
      }
      // x labels
      xs.forEach((lab, i) => {
        if (cfg.xEvery && i % cfg.xEvery !== 0 && i !== n - 1) return;
        const tx = el('text', { x: X(i), y: ih + 19, 'text-anchor': 'middle', class: 'ax-label' });
        tx.textContent = lab; g.appendChild(tx);
      });
      // reference line (e.g. enrolment target)
      if (cfg.ref != null) {
        const y = Y(cfg.ref);
        g.appendChild(el('line', { x1: 0, x2: iw, y1: y, y2: y, class: 'ref-line' }));
        const rl = el('text', { x: iw - 2, y: y - 7, 'text-anchor': 'end', class: 'ax-label' });
        rl.textContent = cfg.refLabel || ''; rl.setAttribute('font-weight', '600');
        g.appendChild(rl);
      }
      // series
      const ends = [];
      cfg.series.forEach((s, si) => {
        const color = css(s.color || `--series-${si + 1}`);
        const pts = s.values.map((v, i) => (v == null ? null : [X(i), Y(v)])).filter(Boolean);
        if (s.area) {
          const d = 'M' + pts.map(p => p.join(',')).join('L') + `L${pts[pts.length - 1][0]},${ih}L${pts[0][0]},${ih}Z`;
          g.appendChild(el('path', { d, fill: color, opacity: .07 }));
        }
        g.appendChild(el('path', {
          d: 'M' + pts.map(p => p.join(',')).join('L'),
          class: 'series-line', stroke: color,
          'stroke-dasharray': s.dashed ? '5 4' : 'none'
        }));
        const last = pts[pts.length - 1];
        g.appendChild(el('circle', { cx: last[0], cy: last[1], r: 4.5, fill: color, class: 'series-dot' }));
        ends.push({ x: last[0], y: last[1], oy: last[1], color, label: s.label });
      });

      /* Direct end-labels are required secondary encoding, so they must never
         collide: nudge them apart vertically, then draw a leader line back to
         the data point for any label that had to move. */
      const GAP = 19;
      ends.sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) {
        if (ends[i].y - ends[i - 1].y < GAP) ends[i].y = ends[i - 1].y + GAP;
      }
      const overflow = ends.length ? ends[ends.length - 1].y - ih : 0;
      if (overflow > 0) ends.forEach(e => { e.y -= overflow; });
      ends.forEach(e => {
        if (Math.abs(e.y - e.oy) > 1.5) {
          g.appendChild(el('path', {
            d: `M${e.x + 5},${e.oy}L${e.x + 8},${e.y}`,
            stroke: e.color, 'stroke-width': 1, fill: 'none', opacity: .55
          }));
        }
        const dl = el('text', { x: e.x + 12, y: e.y + 4.8, class: 'dlabel', fill: e.color });
        dl.textContent = e.label; g.appendChild(dl);
      });

      // hover layer
      const cross = el('line', { y1: 0, y2: ih, stroke: css('--ink-4'), 'stroke-width': 1, opacity: 0 });
      g.appendChild(cross);
      const dots = el('g', { opacity: 0 }); g.appendChild(dots);
      const hit = el('rect', { x: 0, y: 0, width: iw, height: ih, fill: 'transparent', style: 'cursor:crosshair' });
      g.appendChild(hit);

      hit.addEventListener('mousemove', ev => {
        const r = svg.getBoundingClientRect(), sc = W / r.width;
        const px = (ev.clientX - r.left) * sc - m.l;
        const i = Math.max(0, Math.min(n - 1, Math.round((px / iw) * (n - 1))));
        cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', .35);
        dots.innerHTML = ''; dots.setAttribute('opacity', 1);
        let rows = '';
        cfg.series.forEach((s, si) => {
          const v = s.values[i]; if (v == null) return;
          const c = css(s.color || `--series-${si + 1}`);
          dots.appendChild(el('circle', { cx: X(i), cy: Y(v), r: 5, fill: c, class: 'series-dot' }));
          rows += `<div class="tr">${swatch(c)}<span>${s.label}</span><b style="margin-left:auto">${cfg.fmt ? cfg.fmt(v) : v}</b></div>`;
        });
        tip.show(`<div class="tip-hd">${xs[i]}</div>${rows}`, (X(i) + m.l) / sc, (Y(Math.max(...cfg.series.map(s => s.values[i] ?? y0))) + m.t) / sc);
      });
      hit.addEventListener('mouseleave', () => { cross.setAttribute('opacity', 0); dots.setAttribute('opacity', 0); tip.hide(); });

      svg.appendChild(g); host.insertBefore(svg, host.firstChild);
    };
    host.__render();
  }

  /* --------------------------------------------------- horizontal bar chart
     4px rounded data-end, anchored to baseline, 2px surface gap.            */
  function barChart(host, cfg) {
    host.setAttribute('data-oona-viz', '');
    const tip = mountTip(host);

    host.__render = function () {
      host.querySelectorAll('svg').forEach(s => s.remove());
      const rows = cfg.rows, rh = cfg.rowHeight || 30, bh = cfg.barHeight || 13;
      const W = 1000, lw = cfg.labelWidth || 150, vw = 62;
      const H = rows.length * rh + 8;
      const iw = W - lw - vw;
      const max = cfg.max != null ? cfg.max : Math.max(...rows.map(r => r.value)) * 1.05;
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || 'chart' });

      if (cfg.ref != null) {
        const x = lw + (cfg.ref / max) * iw;
        svg.appendChild(el('line', { x1: x, x2: x, y1: 2, y2: H - 6, class: 'ref-line' }));
      }

      rows.forEach((r, i) => {
        const y = i * rh + 6;
        const color = css(r.color || cfg.color || '--series-1');
        const lab = el('text', { x: lw - 12, y: y + bh - 1, 'text-anchor': 'end', 'font-size': 15.5, fill: css(r.emphasis ? '--ink' : '--ink-2') });
        lab.textContent = r.label;
        if (r.emphasis) lab.setAttribute('font-weight', '600');
        svg.appendChild(lab);

        svg.appendChild(el('rect', { x: lw, y, width: iw, height: bh, rx: 4, fill: css('--surface-3') }));
        const w = Math.max(4, (r.value / max) * iw);
        const bar = el('rect', { x: lw, y, width: w, height: bh, rx: 4, fill: color });
        svg.appendChild(bar);
        if (r.emphasis) {
          svg.appendChild(el('rect', { x: lw - 2, y: y - 2, width: w + 4, height: bh + 4, rx: 6, fill: 'none', stroke: color, 'stroke-width': 1.5, opacity: .45 }));
        }
        // direct value label — always visible (relief rule)
        const vt = el('text', { x: lw + iw + 10, y: y + bh - 1, 'font-size': 15.5, fill: css('--ink'), 'font-weight': r.emphasis ? 600 : 450 });
        vt.setAttribute('style', 'font-variant-numeric:tabular-nums');
        vt.textContent = cfg.fmt ? cfg.fmt(r.value) : r.value;
        svg.appendChild(vt);

        const hit = el('rect', { x: lw, y: y - 6, width: iw, height: rh, fill: 'transparent', style: 'cursor:default' });
        hit.addEventListener('mouseenter', () => {
          const r2 = svg.getBoundingClientRect(), sc = W / r2.width;
          tip.show(`<div class="tip-hd">${r.label}</div><div class="tr">${swatch(color)}<b>${cfg.fmt ? cfg.fmt(r.value) : r.value}</b></div>${r.note ? `<div style="opacity:.7;margin-top:3px">${r.note}</div>` : ''}`,
            (lw + w) / sc, (y + bh) / sc);
        });
        hit.addEventListener('mouseleave', tip.hide);
        svg.appendChild(hit);
      });

      host.insertBefore(svg, host.firstChild);
    };
    host.__render();
  }

  /* ------------------------------------------------------------ mini bars
     Compact weekly activity sparkbars (identity via single hue).            */
  function sparkBars(host, cfg) {
    host.setAttribute('data-oona-viz', '');
    const tip = mountTip(host);
    host.__render = function () {
      host.querySelectorAll('svg').forEach(s => s.remove());
      const v = cfg.values, W = 1000, H = cfg.height || 66, gap = 3;
      const bw = (W - gap * (v.length - 1)) / v.length;
      const max = Math.max(...v) * 1.05;
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || 'weekly activity' });
      v.forEach((d, i) => {
        const h = Math.max(3, (d / max) * H), x = i * (bw + gap);
        const c = css(cfg.colorFor ? cfg.colorFor(i, d) : '--seq-500');
        svg.appendChild(el('rect', { x, y: H - h, width: bw, height: h, rx: 3, fill: c }));
        const hit = el('rect', { x, y: 0, width: bw, height: H, fill: 'transparent' });
        hit.addEventListener('mouseenter', () => {
          const r = svg.getBoundingClientRect(), sc = W / r.width;
          tip.show(`<div class="tip-hd">${cfg.labels ? cfg.labels[i] : 'Day ' + (i + 1)}</div><div class="tr">${swatch(c)}<b>${d}</b> ${cfg.unit || ''}</div>`, (x + bw / 2) / sc, (H - h) / sc);
        });
        hit.addEventListener('mouseleave', tip.hide);
        svg.appendChild(hit);
      });
      host.insertBefore(svg, host.firstChild);
    };
    host.__render();
  }

  /* ------------------------------------------------------ retention funnel
     Ordinal teal ramp; steps never lighter than --seq-300 on light surface. */
  function funnel(host, cfg) {
    host.setAttribute('data-oona-viz', '');
    const tip = mountTip(host);
    host.__render = function () {
      host.querySelectorAll('svg').forEach(s => s.remove());
      const st = cfg.stages, W = 1000, H = 200, gap = 10;
      const bw = (W - gap * (st.length - 1)) / st.length;
      const base = st[0].value;
      const TOP = 34, BASE = 152;                 // plot band
      const ramp = ['--seq-300', '--seq-400', '--seq-500', '--seq-600', '--seq-700'];
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || 'cohort retention' });

      /* Retention values sit close together, so the band is zoomed to the
         observed range: a full 0–100% axis would flatten the drop into four
         near-identical bars. The floor is labelled so the zoom is explicit. */
      const floor = cfg.floor != null ? cfg.floor : 0.75;
      const h4 = pct => Math.max(6, ((pct - floor) / (1 - floor)) * (BASE - TOP));

      svg.appendChild(el('line', { x1: 0, x2: W, y1: BASE, y2: BASE, stroke: css('--axis'), 'stroke-width': 1 }));
      const fl = el('text', { x: 0, y: BASE + 15, 'font-size': 13, fill: css('--ink-4') });
      fl.textContent = 'axis starts at ' + Math.round(floor * 100) + '%';
      svg.appendChild(fl);

      st.forEach((s, i) => {
        const x = i * (bw + gap), pct = s.value / base, h = h4(pct);
        const c = css(ramp[Math.min(i, ramp.length - 1)]);
        svg.appendChild(el('rect', { x, y: BASE - h, width: bw, height: h, rx: 4, fill: c }));

        const pv = el('text', { x: x + bw / 2, y: BASE - h - 11, 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 600, fill: css('--ink') });
        pv.setAttribute('style', 'font-variant-numeric:tabular-nums');
        pv.textContent = (pct * 100).toFixed(pct === 1 ? 0 : 1) + '%';
        svg.appendChild(pv);

        const lb = el('text', { x: x + bw / 2, y: BASE + 32, 'text-anchor': 'middle', 'font-size': 15.5, fill: css('--ink-2') });
        lb.textContent = s.label; svg.appendChild(lb);
        const nb = el('text', { x: x + bw / 2, y: BASE + 52, 'text-anchor': 'middle', 'font-size': 14, fill: css('--ink-4') });
        nb.setAttribute('style', 'font-variant-numeric:tabular-nums');
        nb.textContent = 'n = ' + s.value.toLocaleString(); svg.appendChild(nb);

        // loss between stages, annotated in the gap
        if (i > 0) {
          const lost = st[i - 1].value - s.value;
          const lx = x - gap / 2;
          const lt = el('text', { x: lx, y: 21, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600, fill: css('--serious') });
          lt.setAttribute('style', 'font-variant-numeric:tabular-nums');
          lt.textContent = '−' + lost; svg.appendChild(lt);
          svg.appendChild(el('path', {
            d: `M${lx - 28},28L${lx + 28},28`, stroke: css('--serious'), 'stroke-width': 1, opacity: .3
          }));
        }

        const hit = el('rect', { x, y: 0, width: bw, height: H, fill: 'transparent' });
        hit.addEventListener('mouseenter', () => {
          const r = svg.getBoundingClientRect(), sc = W / r.width;
          tip.show(`<div class="tip-hd">${s.label}</div><div class="tr">${swatch(c)}<b>${s.value.toLocaleString()}</b> participants</div><div style="opacity:.7;margin-top:3px">${(pct * 100).toFixed(1)}% of the enrolled cohort${s.note ? ' · ' + s.note : ''}</div>`, (x + bw / 2) / sc, (BASE - h) / sc);
        });
        hit.addEventListener('mouseleave', tip.hide);
        svg.appendChild(hit);
      });
      host.insertBefore(svg, host.firstChild);
    };
    host.__render();
  }

  /* ------------------------------------------------- dot plot with CI bars
     Model-comparison forest plot for the Investigate screen.                */
  function forest(host, cfg) {
    host.setAttribute('data-oona-viz', '');
    const tip = mountTip(host);
    host.__render = function () {
      host.querySelectorAll('svg').forEach(s => s.remove());
      const rows = cfg.rows, rh = 34, W = 1000, lw = cfg.labelWidth || 250, rw = 118;
      const H = rows.length * rh + 26, iw = W - lw - rw;
      const lo = cfg.min, hi = cfg.max;
      const X = v => lw + ((v - lo) / (hi - lo)) * iw;
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || 'model comparison' });

      // null line
      svg.appendChild(el('line', { x1: X(cfg.nullAt), x2: X(cfg.nullAt), y1: 4, y2: rows.length * rh + 2, stroke: css('--ink-4'), 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
      const nl = el('text', { x: X(cfg.nullAt), y: H - 6, 'text-anchor': 'middle', class: 'ax-label' });
      nl.textContent = cfg.nullLabel || 'no difference'; svg.appendChild(nl);

      [lo, hi].forEach(v => {
        const t = el('text', { x: X(v), y: H - 6, 'text-anchor': 'middle', class: 'ax-label' });
        t.textContent = v; svg.appendChild(t);
      });

      rows.forEach((r, i) => {
        const y = i * rh + 20;
        const sig = !(r.lo <= cfg.nullAt && r.hi >= cfg.nullAt);
        const c = css(sig ? '--series-1' : '--ink-4');
        const lab = el('text', { x: lw - 14, y: y + 4, 'text-anchor': 'end', 'font-size': 15, fill: css('--ink-2') });
        lab.textContent = r.label; svg.appendChild(lab);
        svg.appendChild(el('line', { x1: X(r.lo), x2: X(r.hi), y1: y, y2: y, stroke: c, 'stroke-width': 2, 'stroke-linecap': 'round' }));
        svg.appendChild(el('circle', { cx: X(r.est), cy: y, r: 5, fill: c, stroke: css('--surface'), 'stroke-width': 2 }));
        const vt = el('text', { x: W - rw + 12, y: y + 5, 'font-size': 14.5, fill: css('--ink-2') });
        vt.setAttribute('style', 'font-variant-numeric:tabular-nums');
        vt.textContent = `${r.est} (${r.lo}, ${r.hi})`; svg.appendChild(vt);
        const hit = el('rect', { x: lw, y: y - rh / 2, width: iw, height: rh, fill: 'transparent' });
        hit.addEventListener('mouseenter', () => {
          const rr = svg.getBoundingClientRect(), sc = W / rr.width;
          tip.show(`<div class="tip-hd">${r.label}</div><div class="tr">${swatch(c)}<b>${r.est}</b> (95% CI ${r.lo} to ${r.hi})</div><div style="opacity:.7;margin-top:3px">${sig ? 'CI excludes null' : 'CI includes null — not distinguishable'}${r.note ? ' · ' + r.note : ''}</div>`, X(r.est) / sc, y / sc);
        });
        hit.addEventListener('mouseleave', tip.hide);
        svg.appendChild(hit);
      });
      host.insertBefore(svg, host.firstChild);
    };
    host.__render();
  }

  /* ------------------------------------------------- Levey-Jennings QC chart
     Mean with 1, 2 and 3 SD bands. Points beyond 2 SD get a printed SD value,
     so a rule violation never rests on colour alone.                        */
  function qcChart(host, cfg) {
    host.setAttribute('data-oona-viz', '');
    const tip = mountTip(host);
    host.__render = function () {
      host.querySelectorAll('svg').forEach(s => s.remove());
      const v = cfg.values, mean = cfg.mean, sd = cfg.sd;
      const W = 1000, H = cfg.height || 210, m = { t: 16, r: 58, b: 28, l: 46 };
      const iw = W - m.l - m.r, ih = H - m.t - m.b;
      const lo = mean - 3.6 * sd, hi = mean + 3.6 * sd;
      const X = i => (v.length === 1 ? iw / 2 : (i / (v.length - 1)) * iw);
      const Y = y => ih - ((y - lo) / (hi - lo)) * ih;
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': cfg.aria || 'quality control chart' });
      const g = el('g', { transform: `translate(${m.l},${m.t})` });

      [[3, '--serious-tint'], [2, '--warn-tint'], [1, '--good-tint']].forEach(function (b) {
        g.appendChild(el('rect', { x: 0, y: Y(mean + b[0] * sd), width: iw,
          height: Y(mean - b[0] * sd) - Y(mean + b[0] * sd), fill: css(b[1]) }));
      });
      [-3, -2, -1, 1, 2, 3].forEach(function (n) {
        g.appendChild(el('line', { x1: 0, x2: iw, y1: Y(mean + n * sd), y2: Y(mean + n * sd),
          stroke: css('--line-strong'), 'stroke-width': 1, 'stroke-dasharray': '3 3' }));
        const t = el('text', { x: iw + 8, y: Y(mean + n * sd) + 4, class: 'ax-label' });
        t.textContent = (n > 0 ? '+' : '') + n + ' SD'; g.appendChild(t);
      });
      g.appendChild(el('line', { x1: 0, x2: iw, y1: Y(mean), y2: Y(mean),
        stroke: css('--ink-3'), 'stroke-width': 1.5 }));
      const mt = el('text', { x: iw + 8, y: Y(mean) + 4, class: 'ax-label' });
      mt.setAttribute('font-weight', '600'); mt.textContent = 'mean'; g.appendChild(mt);

      const pts = v.map(function (d, i) { return [X(i), Y(d)]; });
      g.appendChild(el('path', { d: 'M' + pts.map(function (p) { return p.join(','); }).join('L'),
        class: 'series-line', stroke: css('--ink-2') }));

      v.forEach(function (d, i) {
        const z = Math.abs(d - mean) / sd, out = z >= 2;
        const c = css(out ? '--serious' : '--series-2');
        g.appendChild(el('circle', { cx: X(i), cy: Y(d), r: out ? 6 : 4.5, fill: c, class: 'series-dot' }));
        if (out) {
          const lb = el('text', { x: X(i), y: Y(d) - 14, 'text-anchor': 'middle',
            'font-size': 13, fill: c });
          lb.setAttribute('font-weight', '600');
          lb.textContent = z.toFixed(1) + ' SD'; g.appendChild(lb);
        }
        const hit = el('rect', { x: X(i) - iw / (v.length * 2), y: 0,
          width: iw / v.length, height: ih, fill: 'transparent' });
        hit.addEventListener('mouseenter', function () {
          const r = svg.getBoundingClientRect(), sc = W / r.width;
          tip.show('<div class="tip-hd">' + (cfg.labels ? cfg.labels[i] : 'Run ' + (i + 1)) + '</div>' +
            '<div class="tr">' + swatch(c) + '<b>' + d + '</b> ' + (cfg.unit || '') + '</div>' +
            '<div style="opacity:.7;margin-top:3px">' + z.toFixed(2) + ' SD from mean' +
            (out ? ' — rule violation' : '') + '</div>',
            (X(i) + m.l) / sc, (Y(d) + m.t) / sc);
        });
        hit.addEventListener('mouseleave', tip.hide);
        g.appendChild(hit);
      });

      (cfg.labels || []).forEach(function (lab, i) {
        if (i % (cfg.xEvery || 2) !== 0 && i !== v.length - 1) return;
        const t = el('text', { x: X(i), y: ih + 19, 'text-anchor': 'middle', class: 'ax-label' });
        t.textContent = lab; g.appendChild(t);
      });

      svg.appendChild(g); host.insertBefore(svg, host.firstChild);
    };
    host.__render();
  }

  /* ------------------------------------------------------ simulated typing */
  function typeOut(node, text, speed) {
    node.textContent = ''; let i = 0;
    (function tick() { if (i > text.length) return; node.textContent = text.slice(0, i++); setTimeout(tick, speed || 18); })();
  }

  window.Oona = { lineChart, barChart, sparkBars, funnel, forest, qcChart, typeOut, mountTip };
})();
