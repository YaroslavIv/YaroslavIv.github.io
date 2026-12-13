/* ==========================================================================
   Pre-Retrieval Routing Diagnosis — Interactive Visualizers (Zero External Deps)
   100% verbatim values from v4/author.pdf & paper/data/*.csv
   ========================================================================== */
(() => {
  'use strict';

  const C = {
    ink: '#0f172a',
    body: '#334155',
    muted: '#64748b',
    rule: '#e2e8f0',
    soft: '#f8fafc',
    green: '#059669',
    greenFill: '#10b981',
    greenLight: '#a7f3d0',
    red: '#dc2626',
    redFill: '#ef4444',
    redLight: '#fca5a5',
    blue: '#2563eb',
    blueSoft: '#eff6ff',
    amber: '#b45309',
    amberFill: '#d97706',
  };

  // KaTeX auto-render
  function initMath() {
    if (typeof window.renderMathInElement === 'function') {
      window.renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
        ],
        throwOnError: false,
      });
    }
  }

  // Scroll progress bar
  function initProgress() {
    const bar = document.getElementById('progressBar');
    if (!bar) return;
    const onScroll = () => {
      const h = document.documentElement;
      const denom = Math.max(1, h.scrollHeight - h.clientHeight);
      bar.style.width = `${Math.min(100, (h.scrollTop / denom) * 100)}%`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function setupHiDPI(canvas) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(240, Math.round(rect.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function fmtSigned(v, dec = 2) {
    if (v === null || v === undefined || Number.isNaN(v)) return 'n/a';
    const sign = v > 0 ? '+' : (v < 0 ? '−' : '+');
    return `${sign}${Math.abs(v).toFixed(dec)}`;
  }

  // ========================================================================
  // DATA 1: Exact 2x2 Kitagawa-Shapley Decomposition (Table 2 & Table B.3)
  // ========================================================================
  const DECOMP_PAIRS = [
    {
      id: 'qwen3-nq', model: 'Qwen3-8B', ds: 'NQ', tag: 'Replication · H3*', N: 1500,
      n: [1276, 56, 168], qH: [703, 38, 9], qR: [667, 28, 55],
      cells: { qHrH: 26.67, qHrR: 32.27, qRrH: 24.93, qRrR: 30.20 },
      total: 3.73, totalCI: [2.00, 5.27],
      alloc: -1.90, allocCI: [-2.67, -1.13], aSig: true,
      rank: 5.43, rankCI: [3.90, 6.70], rSig: true,
      I: -0.33, reuse: 0.20,
    },
    {
      id: 'qwen3-hp', model: 'Qwen3-8B', ds: 'HotpotQA', tag: 'Replication · H3*', N: 1000,
      n: [837, 27, 136], qH: [475, 21, 4], qR: [463, 10, 27],
      cells: { qHrH: 24.00, qHrR: 24.60, qRrH: 23.50, qRrR: 23.20 },
      total: -1.20, totalCI: [-2.70, 0.50],
      alloc: -0.95, allocCI: [-1.65, -0.10], aSig: true,
      rank: 0.15, rankCI: [-1.25, 1.65], rSig: false,
      I: -0.90, reuse: -0.40,
    },
    {
      id: 'qwen3-tq', model: 'Qwen3-8B', ds: 'TriviaQA', tag: 'Replication · H3*', N: 2000,
      n: [1197, 121, 682], qH: [786, 116, 98], qR: [709, 65, 226],
      cells: { qHrH: 53.55, qHrR: 55.55, qRrH: 50.30, qRrR: 52.30 },
      total: -1.15, totalCI: [-2.80, 0.30],
      alloc: -3.25, allocCI: [-4.33, -2.27], aSig: true,
      rank: 2.00, rankCI: [0.78, 3.15], rSig: true,
      I: 0.00, reuse: 0.10,
    },
    {
      id: 'mistral-nq', model: 'Mistral-7B-v0.3', ds: 'NQ', tag: 'Replication · H3*', N: 1500,
      n: [1232, 75, 193], qH: [680, 40, 30], qR: [620, 45, 85],
      cells: { qHrH: 22.80, qHrR: 27.20, qRrH: 20.93, qRrR: 26.20 },
      total: 3.00, totalCI: [1.33, 4.67],
      alloc: -1.43, allocCI: [-2.20, -0.83], aSig: true,
      rank: 4.83, rankCI: [3.40, 6.37], rSig: true,
      I: 0.87, reuse: -0.40,
    },
    {
      id: 'mistral-hp', model: 'Mistral-7B-v0.3', ds: 'HotpotQA', tag: 'Replication · H3*', N: 1000,
      n: [799, 58, 143], qH: [434, 35, 31], qR: [425, 25, 50],
      cells: { qHrH: 22.70, qHrR: 25.10, qRrH: 22.10, qRrR: 24.20 },
      total: 1.60, totalCI: [-0.20, 3.40],
      alloc: -0.75, allocCI: [-1.55, 0.15], aSig: false,
      rank: 2.25, rankCI: [0.65, 3.75], rSig: true,
      I: -0.30, reuse: 0.10,
    },
    {
      id: 'mistral-tq', model: 'Mistral-7B-v0.3', ds: 'TriviaQA', tag: 'Replication · H3*', N: 2000,
      n: [947, 160, 893], qH: [613, 128, 259], qR: [549, 91, 360],
      cells: { qHrH: 54.70, qHrR: 55.35, qRrH: 52.65, qRrR: 53.40 },
      total: -1.20, totalCI: [-2.75, 0.35],
      alloc: -2.00, allocCI: [-2.88, -1.23], aSig: true,
      rank: 0.70, rankCI: [-0.57, 1.95], rSig: false,
      I: 0.10, reuse: 0.10,
    },
    {
      id: 'zero-nq', model: 'ZeroSearch-7B', ds: 'NQ', tag: 'Discovery · tag-stripped H3', N: 1500,
      n: [1200, 69, 231], qH: [654, 50, 46], qR: [640, 29, 81],
      cells: { qHrH: 30.47, qHrR: 33.27, qRrH: 29.93, qRrR: 32.53 },
      total: 1.80, totalCI: [0.13, 3.40],
      alloc: -0.63, allocCI: [-1.23, 0.07], aSig: false,
      rank: 2.70, rankCI: [1.20, 4.17], rSig: true,
      I: -0.20, reuse: -0.27,
    },
    {
      id: 'zero-hp', model: 'ZeroSearch-7B', ds: 'HotpotQA', tag: 'Discovery · tag-stripped H3', N: 1000,
      n: [804, 42, 154], qH: [443, 28, 29], qR: [440, 17, 43],
      cells: { qHrH: 23.40, qHrR: 25.70, qRrH: 22.60, qRrR: 25.40 },
      total: 2.00, totalCI: [0.20, 3.40],
      alloc: -0.55, allocCI: [-1.20, 0.15], aSig: false,
      rank: 2.55, rankCI: [0.80, 3.70], rSig: true,
      I: 0.50, reuse: 0.00,
    },
    {
      id: 'zero-tq', model: 'ZeroSearch-7B', ds: 'TriviaQA', tag: 'Discovery · tag-stripped H3', N: 2000,
      n: [1038, 165, 797], qH: [673, 142, 185], qR: [594, 90, 316],
      cells: { qHrH: 56.60, qHrR: 56.90, qRrH: 53.95, qRrR: 54.65 },
      total: -2.10, totalCI: [-3.60, -0.80],
      alloc: -2.45, allocCI: [-3.48, -1.70], aSig: true,
      rank: 0.50, rankCI: [-0.60, 1.68], rSig: false,
      I: 0.40, reuse: -0.15,
    },
  ];

  // ========================================================================
  // INTERACTIVE 1: 2x2 Decomposition Explorer + Analytical Tug-of-War
  // ========================================================================
  function initDecompExplorer() {
    const modeTabs = document.getElementById('decompModeTabs');
    const presetWrap = document.getElementById('decompPresetWrap');
    const rightCol = document.getElementById('decompRightCol');
    const canvas = document.getElementById('decompCanvas');
    if (!modeTabs || !canvas || !rightCol) return;

    let mode = 'empirical'; // 'empirical' | 'tug'
    let activeId = 'qwen3-tq';

    // Analytical tug-of-war state (illustrative model matching paper mechanism)
    const tugState = {
      knownShare: 34,   // % of dataset in stratum 3/3 (11% NQ -> 45% TQ)
      leakRate: 19,     // extra % of 3/3 leaked by zero-decode probe
      rankLift: 5.0,    // within-0/3 retrievability ranking lift (pp inside searched 0/3)
    };

    function renderPresets() {
      if (mode !== 'empirical') {
        presetWrap.style.display = 'none';
        return;
      }
      presetWrap.style.display = 'flex';
      presetWrap.innerHTML = DECOMP_PAIRS.map(p => `
        <button class="preset-btn ${p.id === activeId ? 'active' : ''}" data-id="${p.id}">
          ${p.model.replace('-Instruct', '')} · ${p.ds}
        </button>
      `).join('');
      presetWrap.querySelectorAll('.preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          activeId = btn.dataset.id;
          renderPresets();
          renderRightCol();
          drawDecompCanvas();
        });
      });
    }

    function renderRightCol() {
      if (mode === 'empirical') {
        const p = DECOMP_PAIRS.find(x => x.id === activeId) || DECOMP_PAIRS[0];
        const totalColor = p.total >= 0 ? 'num-green' : 'num-red';
        const verdict = p.total >= 0
          ? 'Within-stratum ranking outweighs quota leakage'
          : 'Between-stratum quota leakage dominates';
        const leakDelta = p.qR[2] - p.qH[2];
        const leakPct = ((leakDelta / p.n[2]) * 100).toFixed(1);

        rightCol.innerHTML = `
          <div class="readout-box">
            <div class="readout-label">${p.model} · ${p.ds} (${p.tag})</div>
            <div class="readout-big mono ${totalColor}">${fmtSigned(p.total)} pp</div>
            <div class="readout-status ${totalColor}">${verdict}</div>
          </div>

          <div class="matrix-2x2" aria-label="Exact 2x2 counterfactual EM grid">
            <div></div>
            <div class="m2-head">r_H (Conf.)</div>
            <div class="m2-head">r_R (Ridge)</div>

            <div class="m2-rowlabel">q_H</div>
            <div class="m2-cell c-blue"><strong>${p.cells.qHrH.toFixed(2)}%</strong><span>H3/H3* actual</span></div>
            <div class="m2-cell c-green"><strong>${p.cells.qHrR.toFixed(2)}%</strong><span>Counterfactual</span></div>

            <div class="m2-rowlabel">q_R</div>
            <div class="m2-cell c-red"><strong>${p.cells.qRrH.toFixed(2)}%</strong><span>Counterfactual</span></div>
            <div class="m2-cell c-ink"><strong>${p.cells.qRrR.toFixed(2)}%</strong><span>Ridge(g) actual</span></div>
          </div>

          <div class="kv-list">
            <div class="kv-row">
              <span>Δ<sub>alloc</sub> (quota swap)</span>
              <strong class="mono num-red">${fmtSigned(p.alloc)} pp <span class="muted" style="font-weight:400;">[${fmtSigned(p.allocCI[0])}, ${fmtSigned(p.allocCI[1])}]</span></strong>
            </div>
            <div class="kv-row">
              <span>Δ<sub>rank</sub> (ranking swap)</span>
              <strong class="mono num-green">${fmtSigned(p.rank)} pp <span class="muted" style="font-weight:400;">[${fmtSigned(p.rankCI[0])}, ${fmtSigned(p.rankCI[1])}]</span></strong>
            </div>
            <div class="kv-row">
              <span>3/3 searches (H3 &rarr; Ridge)</span>
              <strong class="mono">${p.qH[2]} &rarr; ${p.qR[2]} <span class="num-red">(+${leakDelta}, +${leakPct}% of 3/3)</span></strong>
            </div>
            <div class="kv-row" style="border-bottom:none;padding-bottom:0;">
              <span>Interaction <em>I</em> / Reuse Δ<sub>sub</sub></span>
              <span class="mono muted">${fmtSigned(p.I)} / ${fmtSigned(p.reuse)} pp</span>
            </div>
          </div>

          <div class="audit-note">
            Strata sizes (N=${p.N.toLocaleString()}): 0/3 = ${p.n[0]}, 1–2/3 = ${p.n[1]}, 3/3 = ${p.n[2]}. Strata use gold answers strictly for retrospective diagnosis.
          </div>
        `;
      } else {
        const calc = computeTug(tugState);
        const col = calc.net >= 0 ? 'num-green' : 'num-red';
        const status = calc.net >= 0
          ? 'Regime: Retrievability ranking wins (NQ-like)'
          : 'Regime: Quota leakage reverses outcome (TriviaQA-like)';
        rightCol.innerHTML = `
          <div class="readout-box">
            <div class="readout-label">Illustrative net routing delta (b = 50%)</div>
            <div class="readout-big mono ${col}" id="tugNetVal">${fmtSigned(calc.net)} pp</div>
            <div class="readout-status ${col}" id="tugStatus">${status}</div>
          </div>

          <div class="slider-row">
            <label><span>Known 3/3 dataset share</span><strong class="mono" id="lblKnown">${tugState.knownShare}%</strong></label>
            <input type="range" id="slKnown" min="5" max="50" step="1" value="${tugState.knownShare}" />
          </div>

          <div class="slider-row">
            <label><span>Extra 3/3 leakage by prefill probe</span><strong class="mono" id="lblLeak">+${tugState.leakRate} pp</strong></label>
            <input type="range" id="slLeak" min="0" max="35" step="1" value="${tugState.leakRate}" />
          </div>

          <div class="slider-row">
            <label><span>Within-0/3 retrievability lift</span><strong class="mono" id="lblLift">+${tugState.rankLift.toFixed(1)} pp</strong></label>
            <input type="range" id="slLift" min="0" max="10" step="0.2" value="${tugState.rankLift}" />
          </div>

          <div class="legend-inline">
            <span><i class="sw sw-red"></i><strong>Δ<sub>alloc</sub> &approx; <span class="mono" id="tugAlloc">${fmtSigned(calc.alloc)} pp</span></strong> (lost rescues from starved 0/3 quota)</span>
            <span><i class="sw sw-green"></i><strong>Δ<sub>rank</sub> &approx; <span class="mono" id="tugRank">${fmtSigned(calc.rank)} pp</span></strong> (extra rescues inside 0/3)</span>
          </div>

          <div class="audit-note">
            Toy analytical illustration of Eq. (2)&ndash;(3): as known 3/3 share rises from NQ (~11&ndash;15%) to TriviaQA (~34&ndash;45%), the same leakage rate triggers a steep quota penalty.
          </div>
        `;

        const bindSlider = (id, key, lblId, fmt) => {
          const el = document.getElementById(id);
          el.addEventListener('input', () => {
            tugState[key] = parseFloat(el.value);
            document.getElementById(lblId).textContent = fmt(tugState[key]);
            const c = computeTug(tugState);
            const netEl = document.getElementById('tugNetVal');
            const stEl = document.getElementById('tugStatus');
            netEl.textContent = `${fmtSigned(c.net)} pp`;
            netEl.className = `readout-big mono ${c.net >= 0 ? 'num-green' : 'num-red'}`;
            stEl.textContent = c.net >= 0
              ? 'Regime: Retrievability ranking wins (NQ-like)'
              : 'Regime: Quota leakage reverses outcome (TriviaQA-like)';
            stEl.className = `readout-status ${c.net >= 0 ? 'num-green' : 'num-red'}`;
            document.getElementById('tugAlloc').textContent = `${fmtSigned(c.alloc)} pp`;
            document.getElementById('tugRank').textContent = `${fmtSigned(c.rank)} pp`;
            drawDecompCanvas();
          });
        };
        bindSlider('slKnown', 'knownShare', 'lblKnown', v => `${Math.round(v)}%`);
        bindSlider('slLeak', 'leakRate', 'lblLeak', v => `+${Math.round(v)} pp`);
        bindSlider('slLift', 'rankLift', 'lblLift', v => `+${v.toFixed(1)} pp`);
      }
    }

    function computeTug(s) {
      // Exact intuition: fraction of dataset leaked into 3/3 = (knownShare/100) * (leakRate/100)
      // Each leaked slot loses ~0.50 marginal salvage probability (0/3 vs 3/3 ~0 gain) => -50 * leaked_frac pp
      const leakedFrac = (s.knownShare / 100) * (s.leakRate / 100);
      const alloc = -50 * leakedFrac;
      // Within-0/3 ranking acts on the searched share of unknown items (~min(0.5, 1 - knownShare/100))
      const unknownSearchedFrac = Math.max(0.08, Math.min(0.47, (1 - s.knownShare / 100) * 0.62 - leakedFrac));
      const rank = s.rankLift * unknownSearchedFrac * 1.45;
      return { alloc, rank, net: alloc + rank };
    }

    function drawDecompCanvas() {
      const { ctx, w, h } = setupHiDPI(canvas);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);

      if (mode === 'empirical') {
        const p = DECOMP_PAIRS.find(x => x.id === activeId) || DECOMP_PAIRS[0];
        // Left half: Stratum quota bars (H3* vs Ridge(g)) across 0/3, 1-2/3, 3/3
        // Right half: Diverging Shapley components with 95% CIs
        const pad = 22;
        const midX = Math.round(w * 0.54);

        // Divider
        ctx.strokeStyle = C.rule;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(midX, 18);
        ctx.lineTo(midX, h - 18);
        ctx.stroke();

        // Title left
        ctx.fillStyle = C.ink;
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Stratum search share (% of stratum searched)', pad, 30);

        const strata = ['0/3 Unknown', '1–2/3 Borderline', '3/3 Known'];
        const barAreaW = midX - pad * 2 - 120;
        const rowH = (h - 92) / 3;

        strata.forEach((lab, i) => {
          const y0 = 56 + i * rowH;
          const pctH = (p.qH[i] / p.n[i]) * 100;
          const pctR = (p.qR[i] / p.n[i]) * 100;

          ctx.fillStyle = C.ink;
          ctx.font = '600 12px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(`${lab} (n=${p.n[i]})`, pad, y0 + 10);

          // H3 bar + right-aligned label in dedicated column (zero overlap!)
          const wH = Math.max(2, (pctH / 100) * barAreaW);
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(pad, y0 + 18, barAreaW, 13);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(pad, y0 + 18, wH, 13);
          ctx.fillStyle = C.muted;
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(`H3 ${pctH.toFixed(1)}% (${p.qH[i]})`, pad + barAreaW + 8, y0 + 28);

          // Ridge bar + right-aligned label in dedicated column
          const wR = Math.max(2, (pctR / 100) * barAreaW);
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(pad, y0 + 37, barAreaW, 13);
          ctx.fillStyle = i === 2 ? C.redFill : (i === 0 ? C.greenFill : C.blue);
          ctx.fillRect(pad, y0 + 37, wR, 13);
          ctx.fillStyle = i === 2 ? C.red : C.ink;
          ctx.fillText(`Rg ${pctR.toFixed(1)}% (${p.qR[i]})`, pad + barAreaW + 8, y0 + 47);
        });

        // Legend bottom left (strictly inside left half)
        ctx.fillStyle = C.muted;
        ctx.font = '500 11px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Grey = H3/H3* · Color = Ridge(g) (red = 3/3)', pad, h - 14);

        // Right half: Shapley decomposition diverging bars with exact 95% CIs
        const rx0 = midX + 20;
        const rw = w - rx0 - 20;
        ctx.fillStyle = C.ink;
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('Exact Shapley components (pp, 95% CI)', rx0, 30);

        const minV = -5, maxV = 7.5;
        const mapX = v => rx0 + ((v - minV) / (maxV - minV)) * rw;
        const zx = mapX(0);

        // Gridlines
        [-4, -2, 0, 2, 4, 6].forEach(v => {
          const gx = mapX(v);
          ctx.strokeStyle = v === 0 ? '#64748b' : '#f1f5f9';
          ctx.lineWidth = v === 0 ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(gx, 52);
          ctx.lineTo(gx, h - 46);
          ctx.stroke();
          ctx.fillStyle = C.muted;
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(v === 0 ? '0' : (v > 0 ? `+${v}` : `−${Math.abs(v)}`), gx, h - 28);
        });

        const comps = [
          { label: 'Δ_alloc (quota)', val: p.alloc, ci: p.allocCI, col: p.aSig ? C.redFill : C.redLight, textCol: C.red },
          { label: 'Δ_rank (ranking)', val: p.rank, ci: p.rankCI, col: p.rSig ? C.greenFill : C.greenLight, textCol: C.green },
          { label: 'Net total', val: p.total, ci: p.totalCI, col: C.ink, textCol: p.total >= 0 ? C.green : C.red },
        ];
        comps.forEach((c, idx) => {
          const cy = 96 + idx * 78;
          ctx.fillStyle = C.ink;
          ctx.font = '600 12px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(c.label, rx0, cy - 12);

          ctx.fillStyle = c.textCol;
          ctx.textAlign = 'right';
          ctx.fillText(`${fmtSigned(c.val)} pp`, rx0 + rw, cy - 12);

          const x1 = Math.min(zx, mapX(c.val));
          const bw = Math.max(2, Math.abs(mapX(c.val) - zx));
          ctx.fillStyle = c.col;
          ctx.fillRect(x1, cy, bw, 20);

          // 95% CI whisker
          const loX = mapX(Math.max(minV, c.ci[0]));
          const hiX = mapX(Math.min(maxV, c.ci[1]));
          ctx.strokeStyle = C.ink;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(loX, cy + 10);
          ctx.lineTo(hiX, cy + 10);
          ctx.moveTo(loX, cy + 5);
          ctx.lineTo(loX, cy + 15);
          ctx.moveTo(hiX, cy + 5);
          ctx.lineTo(hiX, cy + 15);
          ctx.stroke();
        });
      } else {
        // Analytical Tug-of-War sweep curve: Net delta vs Known 3/3 share (5%..50%)
        const padL = 58, padR = 26, padT = 36, padB = 46;
        const pw = w - padL - padR;
        const ph = h - padT - padB;
        const xMin = 5, xMax = 50;
        const yMin = -5.5, yMax = 5.5;
        const mx = x => padL + ((x - xMin) / (xMax - xMin)) * pw;
        const my = y => padT + ((yMax - y) / (yMax - yMin)) * ph;

        ctx.fillStyle = C.ink;
        ctx.font = '600 13px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('How Known 3/3 Share Flips the Net Routing Outcome (Analytical Model)', padL, 22);

        // Positive / negative background tint
        ctx.fillStyle = 'rgba(16, 185, 129, 0.05)';
        ctx.fillRect(padL, padT, pw, my(0) - padT);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.05)';
        ctx.fillRect(padL, my(0), pw, padT + ph - my(0));

        // Grid
        [-4, -2, 0, 2, 4].forEach(yv => {
          const y = my(yv);
          ctx.strokeStyle = yv === 0 ? '#64748b' : '#e2e8f0';
          ctx.lineWidth = yv === 0 ? 1.5 : 1;
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pw, y);
          ctx.stroke();
          ctx.fillStyle = C.muted;
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'right';
          ctx.fillText(yv === 0 ? '0' : `${yv > 0 ? '+' : '−'}${Math.abs(yv)}`, padL - 8, y + 4);
        });
        [10, 20, 30, 40, 50].forEach(xv => {
          const x = mx(xv);
          ctx.fillStyle = C.muted;
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${xv}%`, x, padT + ph + 18);
        });
        ctx.fillStyle = C.muted;
        ctx.font = '500 11px Inter, sans-serif';
        ctx.fillText('Known 3/3 stratum share of test set', padL + pw / 2, h - 8);

        // Empirical benchmark reference bands (NQ ~11-15%, TQ ~34-45%)
        const drawBand = (a, b, label) => {
          ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
          ctx.fillRect(mx(a), padT, mx(b) - mx(a), ph);
          ctx.fillStyle = C.blue;
          ctx.font = '600 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(label, (mx(a) + mx(b)) / 2, padT + 14);
        };
        drawBand(11, 15.5, 'NQ / HP');
        drawBand(34, 44.6, 'TriviaQA');

        // Draw Δ_alloc (red dashed), Δ_rank (green dashed), Net (solid dark)
        const drawCurve = (fn, stroke, dash, width) => {
          ctx.save();
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width;
          ctx.setLineDash(dash);
          ctx.beginPath();
          for (let x = xMin; x <= xMax; x += 0.5) {
            const c = computeTug({ ...tugState, knownShare: x });
            const val = Math.max(yMin, Math.min(yMax, fn(c)));
            const px = mx(x), py = my(val);
            if (x === xMin) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
          ctx.restore();
        };
        drawCurve(c => c.alloc, C.redFill, [5, 4], 2);
        drawCurve(c => c.rank, C.greenFill, [5, 4], 2);
        drawCurve(c => c.net, C.ink, [], 3);

        // Current slider marker
        const cur = computeTug(tugState);
        const cx = mx(tugState.knownShare);
        const cy = my(Math.max(yMin, Math.min(yMax, cur.net)));
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + ph);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.fillStyle = cur.net >= 0 ? C.greenFill : C.redFill;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    modeTabs.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modeTabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        mode = btn.dataset.mode;
        renderPresets();
        renderRightCol();
        drawDecompCanvas();
      });
    });

    window.addEventListener('resize', drawDecompCanvas);
    renderPresets();
    renderRightCol();
    drawDecompCanvas();
  }

  // ========================================================================
  // INTERACTIVE 2: 4-Tab Results Explorer (Tables 1, 3, B.6, B.7)
  // ========================================================================
  function initResultsExplorer() {
    const tabs = document.getElementById('resultsTabs');
    const mount = document.getElementById('resultsMount');
    if (!tabs || !mount) return;

    function divBarHtml(label, est, lo, hi, scaleMax, note, isBold) {
      const pct = v => ((v + scaleMax) / (2 * scaleMax)) * 100;
      const z = 50;
      const left = Math.min(z, pct(est));
      const width = Math.max(0.8, Math.abs(pct(est) - z));
      const ciL = Math.max(0, pct(lo));
      const ciR = Math.min(100, pct(hi));
      const sig = (lo > 0 || hi < 0);
      const col = est >= 0 ? (sig ? C.greenFill : C.greenLight) : (sig ? C.redFill : C.redLight);
      const valCls = est >= 0 ? 'num-green' : 'num-red';
      return `
        <div class="div-row">
          <div class="div-meta">
            <span>${isBold ? `<strong>${label}</strong>` : label}</span>
            <span class="mono ${valCls}"><strong>${fmtSigned(est)}</strong> <span class="muted" style="font-weight:400;">[${fmtSigned(lo)}, ${fmtSigned(hi)}]${note ? ` · ${note}` : ''}</span></span>
          </div>
          <div class="div-track">
            <div class="div-zero" style="left:50%;"></div>
            <div class="div-bar" style="left:${left}%;width:${width}%;background:${col};"></div>
            <div class="div-ci" style="left:${ciL}%;width:${Math.max(0.5, ciR - ciL)}%;"></div>
          </div>
        </div>
      `;
    }

    function renderPrimary() {
      const cols = [
        {
          title: 'Qwen3-8B', tag: 'Pre-specified replication · H3*',
          rows: [
            ['C1 · Ridge(g) − H3* (NQ+HP)', 1.27, 0.17, 2.43, 'p_Holm=0.0504†', true],
            ['C2 · Ridge(g) − Ridge(err) (NQ+HP)', 1.95, 1.00, 3.03, 'p_Holm=0.0012', true],
            ['C3 · Ridge(g) − H3* (TriviaQA)', -1.15, -2.75, 0.30, 'p_Holm=0.1236', false],
            ['C4 · Ridge(g) − H3* (0/3 diag.)', 2.67, 1.71, 3.68, 'p_Holm=0.0008', true],
          ],
          foot: 'Partial on C1 (p_Holm=0.0504); Full on C2 & C4. 3/3 leakage on TQ: +18.7 pp.'
        },
        {
          title: 'Mistral-7B-Instruct-v0.3', tag: 'Pre-specified fallback · H3*',
          rows: [
            ['C1 · Ridge(g) − H3* (NQ+HP)', 2.30, 1.07, 3.52, 'p_Holm=0.0008', true],
            ['C2 · Ridge(g) − Ridge(err) (NQ+HP)', 2.83, 1.82, 4.07, 'p_Holm=0.0008', true],
            ['C3 · Ridge(g) − H3* (TriviaQA)', -1.20, -2.75, 0.35, 'p_Holm=0.1414', false],
            ['C4 · Ridge(g) − H3* (0/3 diag.)', 3.26, 2.21, 4.33, 'p_Holm=0.0008', true],
          ],
          foot: 'Full replication on C1, C2, and C4. 3/3 leakage on TQ: +11.3 pp.'
        },
        {
          title: 'ZeroSearch-7B', tag: 'Discovery reference · tag-stripped H3',
          rows: [
            ['NQ · Ridge(g) − H3_reuse', 1.80, 0.13, 3.40, 'discovery', true],
            ['HP · Ridge(g) − H3_reuse', 2.00, 0.20, 3.40, 'discovery', true],
            ['TQ · Ridge(g) − H3_reuse', -2.10, -3.60, -0.80, 'discovery', true],
            ['NQ / HP · Ridge(g) − Ridge(err)', 2.10, 1.03, 3.08, 'pooled ref.', true],
          ],
          foot: 'Discovery phase on Qwen2.5-7B-Instruct; per-source NQ/HP/TQ contrasts (Table 1).'
        },
      ];
      mount.innerHTML = `<div class="pair-grid">${cols.map(c => `
        <div class="data-col">
          <div class="data-head"><span class="data-title">${c.title}</span><span class="data-tag">${c.tag}</span></div>
          ${c.rows.map(r => divBarHtml(r[0], r[1], r[2], r[3], 5.0, r[4], r[5])).join('')}
          <div class="meta-foot"><span>${c.foot}</span></div>
        </div>
      `).join('')}</div>`;
    }

    function renderControls() {
      const blocks = [
        {
          title: 'Target isolation (matched layer, pooling, α)', tag: 'Table 3(a) · 0.5·NQ + 0.5·HP',
          rows: [
            ['ZeroSearch · cfg_g', 2.15, 1.05, 3.13, 'CI > 0', true],
            ['ZeroSearch · cfg_err', 1.73, 0.65, 2.70, 'CI > 0', true],
            ['Qwen3-8B · cfg_g', 2.30, 1.27, 3.43, 'CI > 0', true],
            ['Qwen3-8B · cfg_err', 2.02, 0.97, 3.07, 'CI > 0', true],
            ['Mistral-7B · cfg_g', 2.45, 1.37, 3.55, 'CI > 0', true],
            ['Mistral-7B · cfg_err', 1.77, 0.75, 2.88, 'CI > 0', true],
          ],
          foot: '6/6 matched-config checks strictly > 0; gain is from target g, not hyperparameter tuning.'
        },
        {
          title: 'Hidden state vs. 48-feature text surface', tag: 'Table 3(b) · Ridge(g) − Surf-Ridge(g)',
          rows: [
            ['ZeroSearch · NQ / HP / TQ', 1.60, 0.07, 3.07, 'NQ (HP +1.90, TQ +4.20)', true],
            ['Qwen3-8B · NQ', 2.53, 1.00, 3.80, 'CI > 0', true],
            ['Qwen3-8B · HotpotQA', 1.40, -0.20, 3.20, 'crosses 0', false],
            ['Qwen3-8B · TriviaQA', 5.65, 4.15, 7.35, 'CI > 0', true],
            ['Mistral-7B · HotpotQA', 3.70, 2.00, 5.50, 'NQ +1.47, TQ +2.25', true],
          ],
          foot: '9/9 positive (+1.40 to +5.65 pp), 7/9 CIs > 0. Text form alone trails H3* by −3.45 to −6.80 on TQ.'
        },
        {
          title: 'Excluding "when" questions on NQ', tag: 'Table 3(c) · n = 1,213',
          rows: [
            ['ZeroSearch · all strata (no when)', 1.07, -0.49, 2.88, 'crosses 0', false],
            ['Qwen3-8B · all strata (no when)', 3.88, 2.06, 5.44, 'CI > 0', true],
            ['Mistral-7B · all strata (no when)', 2.39, 0.49, 4.29, 'CI > 0', true],
            ['ZeroSearch · 0/3 type×length cells', 2.23, 0.11, 3.93, 'CI > 0', true],
            ['Qwen3-8B · 0/3 type×length cells', 4.46, 2.38, 5.85, 'CI > 0', true],
            ['Mistral-7B · 0/3 type×length cells', 2.99, 1.24, 4.84, 'CI > 0', true],
          ],
          foot: 'Removing 19.1% "when" questions preserves replication wins; 3/3 models > 0 inside matched 0/3 cells.'
        },
      ];
      mount.innerHTML = `<div class="pair-grid">${blocks.map(b => `
        <div class="data-col">
          <div class="data-head"><span class="data-title">${b.title}</span><span class="data-tag">${b.tag}</span></div>
          ${b.rows.map(r => divBarHtml(r[0], r[1], r[2], r[3], 7.5, r[4], r[5])).join('')}
          <div class="meta-foot"><span>${b.foot}</span></div>
        </div>
      `).join('')}</div>`;
    }

    function renderEM50() {
      const datasets = [
        {
          title: 'Natural Questions (n = 1,500)', tag: '50% search quota · EM (%)',
          qwen: [
            ['Never search', 12.67, 'fill-base'], ['Random 50%', 24.74, 'fill-base'],
            ['TARG-Margin', 26.27, 'fill-amber'], ['H3*_reuse', 26.47, 'fill-blue'],
            ['TARG-Entropy', 27.13, 'fill-amber'], ['Ridge(err)', 27.80, 'fill-red'],
            ['Ridge(g)', 30.20, 'fill-green'], ['Always search', 36.87, 'fill-base'],
            ['Oracle 50%', 40.60, 'fill-ink'],
          ],
          mistral: [
            ['Never search', 14.67, 'fill-base'], ['Random 50%', 21.98, 'fill-base'],
            ['Ridge(err)', 22.33, 'fill-red'], ['TARG-Margin', 23.13, 'fill-amber'],
            ['H3*_reuse', 23.20, 'fill-blue'], ['TARG-Entropy', 23.27, 'fill-amber'],
            ['Ridge(g)', 26.20, 'fill-green'], ['Always search', 29.27, 'fill-base'],
            ['Oracle 50%', 34.40, 'fill-ink'],
          ],
        },
        {
          title: 'HotpotQA (n = 1,000)', tag: '50% search quota · EM (%)',
          qwen: [
            ['Never search', 14.60, 'fill-base'], ['Random 50%', 21.08, 'fill-base'],
            ['Ridge(err)', 21.70, 'fill-red'], ['Ridge(g)', 23.20, 'fill-green'],
            ['TARG-Margin', 23.20, 'fill-amber'], ['TARG-Entropy', 23.60, 'fill-amber'],
            ['H3*_reuse', 24.40, 'fill-blue'], ['Always search', 27.40, 'fill-base'],
            ['Oracle 50%', 31.50, 'fill-ink'],
          ],
          mistral: [
            ['Never search', 17.30, 'fill-base'], ['Random 50%', 20.70, 'fill-base'],
            ['TARG-Margin', 21.30, 'fill-amber'], ['Ridge(err)', 22.40, 'fill-red'],
            ['H3*_reuse', 22.60, 'fill-blue'], ['TARG-Entropy', 23.30, 'fill-amber'],
            ['Ridge(g)', 24.20, 'fill-green'], ['Always search', 24.00, 'fill-base'],
            ['Oracle 50%', 30.70, 'fill-ink'],
          ],
        },
        {
          title: 'TriviaQA (n = 2,000)', tag: '50% search quota · EM (%)',
          qwen: [
            ['Never search', 37.35, 'fill-base'], ['Random 50%', 46.96, 'fill-base'],
            ['Ridge(err)', 50.85, 'fill-red'], ['Ridge(g)', 52.30, 'fill-green'],
            ['TARG-Margin', 52.50, 'fill-amber'], ['TARG-Entropy', 53.40, 'fill-amber'],
            ['H3*_reuse', 53.45, 'fill-blue'], ['Always search', 56.60, 'fill-base'],
            ['Oracle 50%', 63.20, 'fill-ink'],
          ],
          mistral: [
            ['Never search', 48.65, 'fill-base'], ['Random 50%', 50.40, 'fill-base'],
            ['Always search', 52.10, 'fill-base'], ['TARG-Margin', 53.05, 'fill-amber'],
            ['Ridge(g)', 53.40, 'fill-green'], ['Ridge(err)', 53.90, 'fill-red'],
            ['H3*_reuse', 54.60, 'fill-blue'], ['TARG-Entropy', 55.15, 'fill-amber'],
            ['Oracle 50%', 63.70, 'fill-ink'],
          ],
        },
      ];

      let subModel = 'qwen';
      const drawEM = () => {
        mount.innerHTML = `
          <div class="preset-row" style="margin-bottom:1rem;">
            <button class="preset-btn ${subModel === 'qwen' ? 'active' : ''}" data-em="qwen">Qwen3-8B (Table B.7)</button>
            <button class="preset-btn ${subModel === 'mistral' ? 'active' : ''}" data-em="mistral">Mistral-7B-Instruct-v0.3 (Table B.7)</button>
          </div>
          <div class="pair-grid">
            ${datasets.map(d => {
              const rows = subModel === 'qwen' ? d.qwen : d.mistral;
              const maxV = 66;
              return `
                <div class="data-col">
                  <div class="data-head"><span class="data-title">${d.title}</span><span class="data-tag">${d.tag}</span></div>
                  ${rows.map(([name, val, cls]) => `
                    <div class="bar-row">
                      <div class="bar-meta">
                        <span>${name === 'Ridge(g)' || name === 'H3*_reuse' ? `<strong>${name}</strong>` : name}</span>
                        <span class="mono">${val.toFixed(2)}%</span>
                      </div>
                      <div class="bar-track"><div class="bar-fill ${cls}" style="width:${(val / maxV) * 100}%;"></div></div>
                    </div>
                  `).join('')}
                </div>
              `;
            }).join('')}
          </div>
        `;
        mount.querySelectorAll('[data-em]').forEach(b => {
          b.addEventListener('click', () => { subModel = b.dataset.em; drawEM(); });
        });
      };
      drawEM();
    }

    function renderSensitivity() {
      mount.innerHTML = `
        <div class="pair-grid-2">
          <div class="data-col">
            <div class="data-head">
              <span class="data-title">Closing-token sensitivity (Table B.6(a))</span>
              <span class="data-tag">H3* saved vs. H3_noclose</span>
            </div>
            <div class="table-wrap">
              <table class="ledger-table">
                <thead>
                  <tr><th>Contrast</th><th>Baseline</th><th>Qwen3-8B</th><th>Mistral-7B-v0.3</th></tr>
                </thead>
                <tbody>
                  <tr><td><strong>C1 (NQ+HP)</strong></td><td class="mono">H3*_reuse</td><td class="mono num-green">+1.27 [+0.17, +2.43]</td><td class="mono num-green">+2.30 [+1.07, +3.52]</td></tr>
                  <tr><td><strong>C1 (NQ+HP)</strong></td><td class="mono">H3_noclose</td><td class="mono num-green"><strong>+1.50 [+0.42, +2.70]</strong></td><td class="mono num-green"><strong>+2.48 [+1.22, +3.73]</strong></td></tr>
                  <tr><td><strong>C3 (TQ)</strong></td><td class="mono">H3*_reuse</td><td class="mono num-red">−1.15 [−2.75, +0.30]</td><td class="mono num-red">−1.20 [−2.75, +0.35]</td></tr>
                  <tr><td><strong>C3 (TQ)</strong></td><td class="mono">H3_noclose</td><td class="mono">−0.75 [−2.25, +0.75]</td><td class="mono">−1.10 [−2.75, +0.50]</td></tr>
                  <tr><td><strong>C4 (0/3)</strong></td><td class="mono">H3_noclose</td><td class="mono num-green"><strong>+2.20 [+1.29, +3.18]</strong></td><td class="mono num-green"><strong>+2.41 [+1.36, +3.46]</strong></td></tr>
                </tbody>
              </table>
            </div>
            <div class="meta-foot"><span>Rank corr. H3*_regen vs H3_noclose: ρ ∈ [0.89, 0.98]; top-20 tail mass ≤ 0.74% (ρ ≥ 0.994).</span></div>
          </div>

          <div class="data-col">
            <div class="data-head">
              <span class="data-title">Quota &amp; reuse robustness (Table B.6(b–c))</span>
              <span class="data-tag">25% / 75% quotas &amp; 18 reuse checks</span>
            </div>
            <div class="table-wrap">
              <table class="ledger-table">
                <thead>
                  <tr><th>Model · Data</th><th>Δ at 25%</th><th>Δ at 75%</th><th>Reuse residual (50%)</th></tr>
                </thead>
                <tbody>
                  <tr><td>Qwen3 · NQ</td><td class="mono num-green">+2.27 [+0.67, +3.47]</td><td class="mono num-green">+1.67 [+0.27, +3.27]</td><td class="mono">−0.20 [−0.53, +0.07]</td></tr>
                  <tr><td>Qwen3 · HP</td><td class="mono num-green">+2.00 [+0.00, +3.40]</td><td class="mono">+0.50 [−0.90, +1.80]</td><td class="mono">+0.40 [−0.10, +0.90]</td></tr>
                  <tr><td>Qwen3 · TQ</td><td class="mono">−0.60 [−2.20, +0.70]</td><td class="mono">−1.00 [−2.10, +0.30]</td><td class="mono">−0.10 [−0.25, +0.00]</td></tr>
                  <tr><td>Mistral · NQ</td><td class="mono num-green">+2.80 [+1.13, +4.33]</td><td class="mono num-green">+1.67 [+0.07, +3.13]</td><td class="mono">+0.40 [−0.13, +0.93]</td></tr>
                  <tr><td>Mistral · HP</td><td class="mono">+0.10 [−1.50, +2.10]</td><td class="mono num-green">+2.00 [+0.40, +3.60]</td><td class="mono">−0.10 [−0.80, +0.60]</td></tr>
                  <tr><td>Mistral · TQ</td><td class="mono">+0.00 [−1.40, +1.60]</td><td class="mono num-red">−1.35 [−2.70, −0.05]</td><td class="mono">−0.10 [−0.45, +0.20]</td></tr>
                </tbody>
              </table>
            </div>
            <div class="meta-foot"><span>All 18 reuse residuals (25/50/75%) within ±0.60 pp; 0/18 CIs exclude zero.</span></div>
          </div>
        </div>
      `;
    }

    const renderers = { primary: renderPrimary, controls: renderControls, em50: renderEM50, sensitivity: renderSensitivity };
    tabs.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        tabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderers[btn.dataset.tab]();
      });
    });
    renderPrimary();
  }

  // ========================================================================
  // INTERACTIVE 3: Equal-Latency Explorer (Figure 2 & Table B.1 / latency.csv)
  // ========================================================================
  const LATENCY_DATA = {
    'Qwen3-8B': {
      p0: '18.8 ms',
      headroom: { NQ: '+24.20 pp', HotpotQA: '+12.80 pp', TriviaQA: '+19.25 pp' },
      note: 'Wide Always−Never headroom (+12.8 to +24.2 pp): under simulated fast ANN (50/25/10 ms), skipping closed-book decode buys enough extra searches to flip HotpotQA (+3.54 pp) and TriviaQA (+3.10 pp) positive. NQ @ 25/10 ms is out-of-domain (n/a).',
      series: {
        NQ:       { 867: [4.24, 2.68, 5.78], 50: [10.22, 8.35, 12.04], 25: null, 10: null },
        HotpotQA: { 867: [-1.03, -2.39, 0.70], 50: [0.80, -0.70, 2.41], 25: [1.78, 0.19, 3.66], 10: [3.54, 1.54, 5.11] },
        TriviaQA: { 867: [-1.02, -2.67, 0.42], 50: [1.08, -0.53, 2.49], 25: [1.70, 0.06, 3.14], 10: [3.10, 1.27, 4.45] },
      },
    },
    'Mistral-7B-Instruct-v0.3': {
      p0: '13.5 ms',
      headroom: { NQ: '+14.60 pp', HotpotQA: '+6.70 pp', TriviaQA: '+3.45 pp' },
      note: 'Narrow TriviaQA headroom (+3.45 pp: Always 52.10% vs Never 48.65%): extra searches under simulated 50/25 ms worsen Ridge(g) − H3*_reuse to −1.97 / −2.35 pp (both CIs < 0). Fast NQ/HP/TQ-10 ms points exceed 100% coverage (n/a).',
      series: {
        NQ:       { 867: [3.00, 1.41, 4.84], 50: null, 25: null, 10: null },
        HotpotQA: { 867: [1.88, 0.01, 3.59], 50: [1.92, -0.12, 3.57], 25: null, 10: null },
        TriviaQA: { 867: [-1.38, -2.93, 0.12], 50: [-1.97, -3.32, -0.38], 25: [-2.35, -3.78, -0.78], 10: null },
      },
    },
    'ZeroSearch-7B': {
      p0: '12.5 ms',
      headroom: { NQ: 'Discovery', HotpotQA: 'Discovery', TriviaQA: 'Discovery' },
      note: 'Discovery checkpoint (vs tag-stripped H3_reuse): faster simulated ANN monotonically widens NQ (+1.94 → +4.07 pp) and HotpotQA (+2.05 → +2.61 pp) gains while narrowing (but not reversing) TriviaQA (−2.08 → −1.56 pp).',
      series: {
        NQ:       { 867: [1.94, 0.29, 3.50], 50: [3.29, 1.61, 4.90], 25: [3.76, 2.02, 5.32], 10: [4.07, 2.30, 5.60] },
        HotpotQA: { 867: [2.05, 0.18, 3.46], 50: [2.40, 0.59, 3.91], 25: [2.51, 0.72, 4.00], 10: [2.61, 0.80, 4.10] },
        TriviaQA: { 867: [-2.08, -3.50, -0.79], 50: [-1.91, -3.24, -0.52], 25: [-1.75, -3.09, -0.37], 10: [-1.56, -2.92, -0.13] },
      },
    },
  };

  function initLatencyExplorer() {
    const modelTabs = document.getElementById('latencyModelTabs');
    const stepBtns = document.getElementById('latencyStepBtns');
    const canvas = document.getElementById('latencyCanvas');
    const titleEl = document.getElementById('latReadoutTitle');
    const subEl = document.getElementById('latReadoutSub');
    const kvEl = document.getElementById('latencyKvList');
    const noteEl = document.getElementById('latencyNote');
    if (!modelTabs || !canvas) return;

    let activeModel = 'Qwen3-8B';
    let activeMs = 867;
    const msOrder = [867, 50, 25, 10];
    const dsStyles = [
      { name: 'NQ', col: C.green, fill: C.greenFill, dx: -10 },
      { name: 'HotpotQA', col: C.blue, fill: C.blue, dx: 0 },
      { name: 'TriviaQA', col: C.red, fill: C.redFill, dx: 10 },
    ];

    function updateReadout() {
      const m = LATENCY_DATA[activeModel];
      titleEl.textContent = activeMs === 867 ? '867 ms (Measured E5)' : `${activeMs} ms (Simulated ANN)`;
      subEl.textContent = activeMs === 867
        ? `Measured dense E5 retrieval · median P0 prefill ${m.p0}`
        : `Simulated fast retrieval holding token counts fixed · P0 ${m.p0}`;

      kvEl.innerHTML = dsStyles.map(d => {
        const pt = m.series[d.name][activeMs];
        const valHtml = pt
          ? `<strong class="mono ${pt[0] >= 0 ? 'num-green' : 'num-red'}">${fmtSigned(pt[0])} pp <span class="muted" style="font-weight:400;">[${fmtSigned(pt[1])}, ${fmtSigned(pt[2])}]</span></strong>`
          : `<span class="badge st-partial">n/a (out-of-domain)</span>`;
        return `<div class="kv-row"><span><strong>${d.name}</strong> <span class="muted" style="font-size:0.76rem;">(Always−Never: ${m.headroom[d.name]})</span></span>${valHtml}</div>`;
      }).join('');
      noteEl.textContent = m.note;
    }

    function drawLatency() {
      const { ctx, w, h } = setupHiDPI(canvas);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);

      const m = LATENCY_DATA[activeModel];
      const padL = 56, padR = 26, padT = 44, padB = 54;
      const pw = w - padL - padR;
      const ph = h - padT - padB;
      const yMin = -4.5, yMax = 12.5;
      const my = y => padT + ((yMax - y) / (yMax - yMin)) * ph;
      const xs = msOrder.map((_, i) => padL + pw * (0.12 + i * 0.253));

      // Header + legend inside canvas
      ctx.fillStyle = C.ink;
      ctx.font = '600 13px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`Equal-Latency ΔEM: Ridge(g) − H3/H3*_reuse (${activeModel})`, padL, 22);

      // Highlight selected latency column
      const selIdx = msOrder.indexOf(activeMs);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.04)';
      ctx.fillRect(xs[selIdx] - 34, padT, 68, ph);

      // Separator between Measured (867) and Simulated (50/25/10)
      const sepX = (xs[0] + xs[1]) / 2;
      ctx.strokeStyle = C.rule;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sepX, padT);
      ctx.lineTo(sepX, padT + ph);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = C.muted;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MEASURED', xs[0], padT - 8);
      ctx.fillText('SIMULATED FAST ANN (FIXED PASSAGES)', (xs[1] + xs[3]) / 2, padT - 8);

      // Horizontal gridlines
      [-4, -2, 0, 2, 4, 6, 8, 10, 12].forEach(yv => {
        const y = my(yv);
        ctx.strokeStyle = yv === 0 ? '#64748b' : '#f1f5f9';
        ctx.lineWidth = yv === 0 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + pw, y);
        ctx.stroke();
        ctx.fillStyle = C.muted;
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(yv === 0 ? '0' : `${yv > 0 ? '+' : '−'}${Math.abs(yv)}`, padL - 8, y + 4);
      });

      // X-axis tick labels
      msOrder.forEach((ms, i) => {
        ctx.fillStyle = ms === activeMs ? C.ink : C.muted;
        ctx.font = `${ms === activeMs ? '700' : '500'} 11px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`${ms} ms`, xs[i], padT + ph + 18);
      });

      // Plot each dataset
      dsStyles.forEach(d => {
        const s = m.series[d.name];
        // Connecting line across valid points
        ctx.strokeStyle = d.col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        let started = false;
        msOrder.forEach((ms, i) => {
          const pt = s[ms];
          if (!pt) { started = false; return; }
          const px = xs[i] + d.dx, py = my(pt[0]);
          if (!started) { ctx.moveTo(px, py); started = true; } else { ctx.lineTo(px, py); }
        });
        ctx.stroke();

        // CI whiskers + markers (filled for 867ms measured, hollow for simulated)
        msOrder.forEach((ms, i) => {
          const pt = s[ms];
          const px = xs[i] + d.dx;
          if (!pt) {
            // Subtle n/a marker at bottom
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '600 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('n/a', px, padT + ph - 6);
            return;
          }
          const py = my(pt[0]);
          const yLo = my(Math.max(yMin, pt[1]));
          const yHi = my(Math.min(yMax, pt[2]));
          ctx.strokeStyle = d.col;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(px, yLo);
          ctx.lineTo(px, yHi);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, py, ms === activeMs ? 6 : 4.8, 0, Math.PI * 2);
          ctx.fillStyle = ms === 867 ? d.fill : '#ffffff';
          ctx.fill();
          ctx.strokeStyle = d.col;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        });
      });

      // Legend bottom
      let lx = padL;
      dsStyles.forEach(d => {
        ctx.fillStyle = d.fill;
        ctx.fillRect(lx, h - 18, 10, 10);
        ctx.fillStyle = C.body;
        ctx.font = '500 11px Inter, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(d.name, lx + 14, h - 9);
        lx += ctx.measureText(d.name).width + 32;
      });
      ctx.fillStyle = C.muted;
      ctx.fillText('● filled = measured (867 ms)   ○ hollow = simulated', lx + 6, h - 9);
    }

    modelTabs.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        modelTabs.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeModel = btn.dataset.model;
        updateReadout();
        drawLatency();
      });
    });

    stepBtns.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        stepBtns.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeMs = parseInt(btn.dataset.ms, 10);
        updateReadout();
        drawLatency();
      });
    });

    window.addEventListener('resize', drawLatency);
    updateReadout();
    drawLatency();
  }

  // ========================================================================
  // INTERACTIVE 4: Filterable Claim Ledger
  // ========================================================================
  const CLAIMS = [
    {
      cat: 'supported',
      status: 'Supported (Full)',
      cls: 'st-supported',
      claim: 'Counterfactual gain target g beats error target err (C2)',
      evidence: 'Qwen3-8B: +1.95 [+1.00, +3.03] (p_Holm = 0.0012); Mistral-7B-v0.3: +2.83 [+1.82, +4.07] (p_Holm = 0.0008). 6/6 matched-config checks > 0 (+1.73 to +2.45 pp).',
      scope: 'Pooled 0.5·NQ + 0.5·HP at 50% quota; globally 0/6 on TriviaQA.',
    },
    {
      cat: 'partial',
      status: 'Mixed / Partial',
      cls: 'st-partial',
      claim: 'Zero-decode Ridge(g) beats closed-book confidence H3* on pooled NQ+HP (C1)',
      evidence: 'Mistral-7B-v0.3: +2.30 [+1.07, +3.52] (p_Holm = 0.0008, Full). Qwen3-8B: +1.27 [+0.17, +2.43] (p_Holm = 0.0504, Partial; +3.73 NQ vs −1.20 HP).',
      scope: 'Post-hoc H3_noclose yields +1.50 (p=0.0082) on Qwen3 and +2.48 (p=0.0002) on Mistral.',
    },
    {
      cat: 'supported',
      status: 'Supported (9/9 signs)',
      cls: 'st-supported',
      claim: 'Exact 2×2 decomposition separates opposing Δ_alloc and Δ_rank forces',
      evidence: 'Δ_alloc ≤ 0 in 9/9 pairs (−0.55 to −3.25 pp, 6/9 CIs < 0); Δ_rank ≥ 0 in 9/9 pairs (+0.15 to +5.43 pp, 6/9 CIs > 0); |I| ≤ 0.90, reuse ∈ [−0.40, +0.20].',
      scope: 'Diagnostic strata (0/3, 1–2/3, 3/3) use gold answers and are unavailable at inference.',
    },
    {
      cat: 'supported',
      status: 'Supported (Full)',
      cls: 'st-supported',
      claim: 'Inside unknown 0/3 questions, Ridge(g) reliably outranks confidence (C4)',
      evidence: 'Qwen3-8B: +2.67 [+1.71, +3.68] (p_Holm = 0.0008); Mistral-7B-v0.3: +3.26 [+2.21, +4.33] (p_Holm = 0.0008).',
      scope: 'Equal 1/3 weight across NQ/HP/TQ inside diagnostic stratum 0/3 (analysis only).',
    },
    {
      cat: 'supported',
      status: 'Supported (Controls)',
      cls: 'st-supported',
      claim: 'Signal goes beyond 48 surface text features and NQ "when" questions',
      evidence: 'Ridge(g) − Surf-Ridge(g) > 0 in 9/9 pairs (+1.40 to +5.65 pp, 7/9 CIs > 0). Removing "when" preserves Qwen3 (+3.88) & Mistral (+2.39); 3/3 models > 0 in 0/3 type×length cells.',
      scope: 'Within full NQ 0/3, Ridge(g) − Surf-Ridge(g) is +0.08 to +1.42 pp (CIs cross 0).',
    },
    {
      cat: 'partial',
      status: 'Reversal / Bounded',
      cls: 'st-partial',
      claim: 'High-knowledge TriviaQA reverses the global comparison (C3)',
      evidence: 'ZeroSearch −2.10 [−3.60, −0.80]; Qwen3 −1.15 [−2.75, +0.30]; Mistral −1.20 [−2.75, +0.35]. 3/3 leakage +11.3 to +18.7 pp.',
      scope: 'In-domain TriviaQA training (ZeroSearch-7B only, 20 seeds) still loses 0/20 (−1.27 pp).',
    },
    {
      cat: 'diagnostic',
      status: 'Measured vs. Simulated',
      cls: 'st-diagnostic',
      claim: 'Equal-latency advantage depends on retriever speed and Always−Never headroom',
      evidence: 'Measured 867 ms E5 mirrors 50%-quota ranks. Simulated 50/25/10 ms flips Qwen3 TQ to +3.10 pp, yet worsens Mistral TQ to −2.35 pp (25 ms).',
      scope: 'Only 867 ms is measured; 50/25/10 ms is simulated on fixed passages; out-of-domain = n/a.',
    },
    {
      cat: 'diagnostic',
      status: 'Explicit Non-Claim',
      cls: 'st-unestablished',
      claim: 'No new deployable routing algorithm and no causal claim about RL',
      evidence: 'Linear stacking P1 adds ≤0.35 pp on replications; BM25 transfer tested on ZeroSearch-7B only (+1.00/+0.90 pp, CIs cross 0); step-1 check is descriptive only.',
      scope: 'Static Wikipedia 2018 corpus, exact-match QA, open-weight 7B–8B models.',
    },
  ];

  function initLedger() {
    const filters = document.getElementById('ledgerFilters');
    const body = document.getElementById('ledgerBody');
    if (!filters || !body) return;

    function render(filter) {
      const items = filter === 'all' ? CLAIMS : CLAIMS.filter(c => c.cat === filter);
      body.innerHTML = items.map(c => `
        <tr>
          <td><strong>${c.claim}</strong></td>
          <td><span class="badge ${c.cls}">${c.status}</span></td>
          <td>${c.evidence}</td>
          <td class="muted">${c.scope}</td>
        </tr>
      `).join('');
    }

    filters.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        filters.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        render(btn.dataset.filter);
      });
    });
    render('all');
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMath();
    initProgress();
    initDecompExplorer();
    initResultsExplorer();
    initLatencyExplorer();
    initLedger();
  });
})();
