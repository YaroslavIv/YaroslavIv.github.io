/* ==========================================================================
   When Does Fine-Tuning Transfer Across Diffusion Model Scales?
   Interactive Visualizations & Data Explorer (Zero Dependencies)
   ========================================================================== */

window.addEventListener('scroll', () => {
  const doc = document.documentElement;
  const scrollTop = doc.scrollTop || document.body.scrollTop;
  const scrollHeight = doc.scrollHeight - doc.clientHeight;
  const pct = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;
  const bar = document.getElementById('progress-bar');
  if (bar) bar.style.width = `${pct}%`;
});

function setupHiDPICanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(rect.height * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: rect.width, h: rect.height };
}

// ==========================================================================
// 1. INTERACTIVE FLOW-MATCHING POSTERIOR MISMATCH PLAYGROUND (APPENDIX A)
// ==========================================================================
function initFlowSimulator() {
  const canvas = document.getElementById('flow-canvas');
  if (!canvas) return;

  let qS = 0.20;
  let qL = 0.95;
  let alpha = 1.0;
  const beta = 1.0;
  let animPhase = 0;

  const qsSlider = document.getElementById('qs-slider');
  const qlSlider = document.getElementById('ql-slider');
  const alphaSlider = document.getElementById('flow-alpha-slider');
  const qsVal = document.getElementById('qs-value');
  const qlVal = document.getElementById('ql-value');
  const alphaVal = document.getElementById('flow-alpha-value');
  const ratioVal = document.getElementById('ratio-value');
  const ratioStatus = document.getElementById('ratio-status');
  const presetBtns = document.querySelectorAll('#flow-presets .tab-btn');

  function qBeta(q, b) {
    const eb = Math.exp(b);
    return (eb * q) / (1 - q + eb * q);
  }

  function updateMetrics() {
    qsVal.textContent = qS.toFixed(2);
    qlVal.textContent = qL.toFixed(2);
    alphaVal.textContent = alpha.toFixed(2);

    const deltaS = qBeta(qS, beta) - qS;
    const deltaL = qBeta(qL, beta) - qL;
    const ratio = (alpha * deltaS) / Math.max(1e-4, deltaL);

    ratioVal.textContent = `${ratio.toFixed(1)}×`;
    if (ratio > 2.2) {
      ratioVal.style.color = '#dc2626';
      ratioStatus.style.color = '#dc2626';
      ratioStatus.textContent = '⚠ Severe oversteering risk';
    } else if (ratio > 1.35 || ratio < 0.65) {
      ratioVal.style.color = '#b45309';
      ratioStatus.style.color = '#b45309';
      ratioStatus.textContent = ratio > 1 ? '▲ Moderate overshoot' : '▼ Understeering';
    } else {
      ratioVal.style.color = '#059669';
      ratioStatus.style.color = '#059669';
      ratioStatus.textContent = '✓ Well-aligned transfer';
    }
  }

  qsSlider.addEventListener('input', (e) => { qS = parseFloat(e.target.value); updateMetrics(); });
  qlSlider.addEventListener('input', (e) => { qL = parseFloat(e.target.value); updateMetrics(); });
  alphaSlider.addEventListener('input', (e) => { alpha = parseFloat(e.target.value); updateMetrics(); });

  const PRESETS = {
    oversteer: { qS: 0.20, qL: 0.95, alpha: 1.0 },
    style: { qS: 0.05, qL: 0.05, alpha: 1.0 },
    balanced: { qS: 0.50, qL: 0.50, alpha: 1.0 }
  };

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      presetBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const p = PRESETS[btn.dataset.preset];
      qS = p.qS; qL = p.qL; alpha = p.alpha;
      qsSlider.value = qS;
      qlSlider.value = qL;
      alphaSlider.value = alpha;
      updateMetrics();
    });
  });

  updateMetrics();

  function draw() {
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    const padL = 62, padR = 30, padT = 28, padB = 46;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const maxY = 0.32;
    const mapX = (q) => padL + q * plotW;
    const mapY = (v) => padT + plotH * (1 - Math.min(maxY, Math.max(0, v)) / maxY);

    // Subtle horizontal gridlines
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 1;
    [0, 0.05, 0.10, 0.15, 0.20, 0.25, 0.30].forEach((val) => {
      const py = mapY(val);
      ctx.beginPath(); ctx.moveTo(padL, py); ctx.lineTo(w - padR, py); ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(val.toFixed(2), padL - 8, py + 3);
    });

    // Axes lines
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    // X ticks
    [0, 0.2, 0.4, 0.6, 0.8, 1.0].forEach((q) => {
      const px = mapX(q);
      ctx.fillStyle = '#64748b';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(q.toFixed(1), px, h - padB + 16);
    });
    ctx.fillStyle = '#475569';
    ctx.font = '600 11px Inter, -apple-system, sans-serif';
    ctx.fillText('Conditional success probability q', padL + plotW / 2, h - 8);

    // Y axis label
    ctx.save();
    ctx.translate(15, padT + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.fillText('Response coefficient (q^β − q)', 0, 0);
    ctx.restore();

    // 1. First-order dashed curve q(1-q)
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const q = i / 100;
      const v = q * (1 - q);
      if (i === 0) ctx.moveTo(mapX(q), mapY(v));
      else ctx.lineTo(mapX(q), mapY(v));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Exact reward-tilt curve q^beta - q (bold emerald)
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const q = i / 100;
      const v = qBeta(q, beta) - q;
      if (i === 0) ctx.moveTo(mapX(q), mapY(v));
      else ctx.lineTo(mapX(q), mapY(v));
    }
    ctx.stroke();

    // Compute Source & Target points + Applied Proxy push
    const rS = qBeta(qS, beta) - qS;
    const rL = qBeta(qL, beta) - qL;
    const applied = alpha * rS;

    const sx = mapX(qS), sy = mapY(rS);
    const lx = mapX(qL), ly = mapY(rL);
    const ay = mapY(applied);

    // 3. Horizontal dashed line showing Applied Proxy Push carried to Target q_L
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, ay);
    ctx.lineTo(lx, ay);
    ctx.stroke();
    ctx.setLineDash([]);

    function drawHaloText(text, x, y, color, align) {
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = align;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }

    // 4. Vertical mismatch bar at Target q_L (shows exact excess / shortfall without any clutter!)
    if (Math.abs(applied - rL) > 0.008) {
      const isOver = applied > rL;
      const col = isOver ? '#dc2626' : '#b45309';
      ctx.strokeStyle = col;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ay);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(lx, ay, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();

      const align = qL > 0.65 ? 'right' : 'left';
      const labelX = qL > 0.65 ? lx - 12 : lx + 12;
      const midY = (ly + ay) / 2 + 4;
      drawHaloText(isOver ? `Oversteer (+${(applied - rL).toFixed(3)})` : `Understeer`, labelX, midY, col, align);
    }

    // 5. Vertical drop lines for Source and Target
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(sx, sy); ctx.lineTo(sx, h - padB);
    ctx.moveTo(lx, ly); ctx.lineTo(lx, h - padB);
    ctx.stroke();
    ctx.setLineDash([]);

    // 6. Source dot & crisp non-overlapping label
    ctx.beginPath();
    ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawHaloText(`Source q_S=${qS.toFixed(2)} (${rS.toFixed(3)})`, sx + (qS < 0.5 ? 10 : -10), Math.max(padT + 14, sy - 16), '#0f172a', qS < 0.5 ? 'left' : 'right');

    // 7. Target dot & crisp non-overlapping label
    ctx.beginPath();
    ctx.arc(lx, ly, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#059669';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    const close = Math.abs(qS - qL) < 0.16;
    const tLabelY = close ? Math.min(h - padB - 10, ly + 22) : Math.max(padT + 14, ly - 12);
    drawHaloText(`Target q_L=${qL.toFixed(2)} (${rL.toFixed(3)})`, lx + (qL > 0.6 ? -12 : 12), tLabelY, '#059669', qL > 0.6 ? 'right' : 'left');
  }

  // Trigger redraw on any slider/preset/resize
  const origUpdate = updateMetrics;
  updateMetrics = function() {
    origUpdate();
    draw();
  };
  qsSlider.addEventListener('input', draw);
  qlSlider.addEventListener('input', draw);
  alphaSlider.addEventListener('input', draw);
  presetBtns.forEach((btn) => btn.addEventListener('click', draw));
  window.addEventListener('resize', draw);
  draw();
}

// ==========================================================================
// 2. EMPIRICAL RESULTS EXPLORER (HONEST 0-100% BASELINE + EXPLICIT n & CIs)
// ==========================================================================
const RESULTS_DATA = {
  style: [
    { pair: 'SANA 0.6B → 1.6B', scale: '2.67× · n=200 prompts', base: 1.5, control: 1.6, proxy: 68.4, direct: 62.5, clip: '26.47 → 26.47' },
    { pair: 'SANA 0.6B → 4.8B', scale: '8× · n=200 prompts', base: 2.8, control: 1.5, proxy: 74.0, direct: 94.5, clip: '26.46 → 26.48' },
    { pair: 'FLUX.2 4B → 32B', scale: '8× · n=200 prompts', base: 2.5, control: 3.0, proxy: 82.0, direct: 91.8, clip: '26.65 → 26.82' }
  ],
  counting: [
    { pair: 'SANA 0.6B → 1.6B', scale: 'n=406 prompts (812 imgs)', base: 57.0, control: 67.3, proxy: 71.3, direct: 69.7, gTotal: 14.2, gControl: 10.3, gSelect: 4.0, ci: '[+2.1, +5.8]', sig: true, note: 'correct − incorrect teachers' },
    { pair: 'SANA 0.6B → 4.8B', scale: 'n=406 prompts (812 imgs)', base: 68.0, control: 77.8, proxy: 79.7, direct: 79.2, gTotal: 11.7, gControl: 9.8, gSelect: 1.9, ci: '[−0.3, +4.2] with training seeds', sig: false },
    { pair: 'FLUX.2 4B → 32B', scale: 'n=320 prompts (640 imgs)', base: 43.1, control: 44.7, proxy: 45.1, direct: 48.3, gTotal: 2.0, gControl: 1.6, gSelect: 0.4, ci: '[−1.7, +2.5]', sig: false }
  ],
  retention: [
    {
      pair: 'SANA 0.6B → 1.6B', scale: 'Aggregate: 60.6% → 64.6%',
      cats: [
        { name: 'Single object', base: 97.5, proxy: 100.0 },
        { name: 'Two objects', base: 66.7, proxy: 75.8 },
        { name: 'Counting', base: 68.8, proxy: 81.2 },
        { name: 'Color', base: 90.4, proxy: 91.5 },
        { name: 'Position', base: 20.0, proxy: 26.0 },
        { name: 'Color binding', base: 31.0, proxy: 25.0 }
      ]
    },
    {
      pair: 'SANA 0.6B → 4.8B', scale: 'Aggregate: 76.1% → 74.7%',
      cats: [
        { name: 'Single object', base: 100.0, proxy: 100.0 },
        { name: 'Two objects', base: 85.9, proxy: 92.9 },
        { name: 'Counting', base: 82.5, proxy: 80.0 },
        { name: 'Color', base: 88.3, proxy: 89.4 },
        { name: 'Position', base: 63.0, proxy: 54.0 },
        { name: 'Color binding', base: 44.0, proxy: 39.0 }
      ]
    },
    {
      pair: 'FLUX.2 4B → 32B', scale: 'Aggregate: 78.8% → 78.8%',
      cats: [
        { name: 'Single object', base: 100.0, proxy: 98.8 },
        { name: 'Two objects', base: 96.0, proxy: 92.9 },
        { name: 'Counting', base: 76.2, proxy: 77.5 },
        { name: 'Color', base: 94.7, proxy: 94.7 },
        { name: 'Position', base: 69.0, proxy: 69.0 },
        { name: 'Color binding', base: 42.0, proxy: 45.0 }
      ]
    }
  ]
};

function initResultsExplorer() {
  const container = document.getElementById('results-viz');
  const titleEl = document.getElementById('results-title');
  const metaEl = document.getElementById('results-meta');
  const captionEl = document.getElementById('results-caption');
  const tabs = document.querySelectorAll('#results-tabs .tab-btn');
  if (!container) return;

  function renderStyle() {
    titleEl.textContent = 'Grayscale transfer across scale';
    metaEl.textContent = 'Held-out prompts: n = 200 per pair · Metric: mean saturation < 0.10 · Zero baseline (0–100%)';
    captionEl.innerHTML = '<strong>Figure 3a.</strong> RGB controls remain near baseline (1.5–3.0%) on every pair while proxy transfer reaches 68.4–82.0% with stable CLIP scores. Direct target LoRA on the same prompts and noise reaches 62.5%, 94.5% and 91.8%.';
    container.innerHTML = `<div class="pair-grid">${RESULTS_DATA.style.map((d) => `
      <div class="data-col">
        <div class="data-head">
          <span class="data-title">${d.pair}</span>
          <span class="data-tag">${d.scale}</span>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>Base target L₀</span><strong class="mono">${d.base.toFixed(1)}%</strong></div>
          <div class="bar-track"><div class="bar-fill fill-base" style="width:${d.base}%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>RGB control</span><strong class="mono">${d.control.toFixed(1)}%</strong></div>
          <div class="bar-track"><div class="bar-fill fill-amber" style="width:${d.control}%"></div></div>
        </div>
        <div class="bar-row">
          <div class="bar-meta"><span>✓ Proxy transfer</span><strong class="mono num-green">${d.proxy.toFixed(1)}%</strong></div>
          <div class="bar-track"><div class="bar-fill fill-green" style="width:${d.proxy}%"></div></div>
        </div>
        ${d.direct !== null ? `
        <div class="bar-row">
          <div class="bar-meta"><span>Direct target LoRA</span><strong class="mono">${d.direct.toFixed(1)}%</strong></div>
          <div class="bar-track"><div class="bar-fill fill-blue" style="width:${d.direct}%"></div></div>
        </div>` : ''}
        <div class="meta-foot"><span>CLIP similarity</span><span class="mono">${d.clip}</span></div>
      </div>
    `).join('')}</div>`;
  }

  function renderSpatial() {
    titleEl.textContent = 'Left/Right object positioning on SANA 1.6B';
    metaEl.textContent = 'Final GPU evaluation · 3-seed direct LoRA mean · Zero baseline (0–100%)';
    captionEl.innerHTML = '<strong>Figure 3b.</strong> Proxy transfer exceeds 3-seed direct LoRA by +15.8 pp [11.4, 20.1] and ordinary teachers by +4.8 pp [1.9, 7.8] at matched strength — <strong>strictly for Left/Right relations</strong>. Above/Below shows no gain over random teachers; direct LoRA tested 4 settings (best at boundary); same-prompt diversity drops similarly to random teachers.';
    container.innerHTML = `
      <div class="pair-grid-2">
        <div class="data-col">
          <div class="data-head">
            <span class="data-title">SANA 0.6B → 1.6B (Left/Right)</span>
            <span class="data-tag">2.67× scale</span>
          </div>
          <div class="bar-row">
            <div class="bar-meta"><span>Base target L₀</span><strong class="mono">24.4%</strong></div>
            <div class="bar-track"><div class="bar-fill fill-base" style="width:24.4%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-meta"><span>Direct LoRA (3-seed mean)</span><strong class="mono">36.1%</strong></div>
            <div class="bar-track"><div class="bar-fill fill-base" style="width:36.1%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-meta"><span>Random teachers control</span><strong class="mono">36.9%</strong></div>
            <div class="bar-track"><div class="bar-fill fill-amber" style="width:36.9%"></div></div>
          </div>
          <div class="bar-row">
            <div class="bar-meta"><span>✓ Best proxy transfer</span><strong class="mono num-blue">51.9%</strong></div>
            <div class="bar-track"><div class="bar-fill fill-blue" style="width:51.9%"></div></div>
          </div>
        </div>
        <div class="data-col">
          <div class="data-head">
            <span class="data-title">Controls &amp; scope boundaries</span>
            <span class="data-tag">Audit</span>
          </div>
          <div class="kv-list">
            <div class="kv-row"><span>Transfer vs direct LoRA</span><strong class="mono num-blue">+15.8 pp [11.4, 20.1]</strong></div>
            <div class="kv-row"><span>Matched-strength vs ordinary</span><strong class="mono num-green">+4.8 pp [1.9, 7.8]</strong></div>
            <div class="kv-row"><span>Above / Below relations</span><strong class="mono num-red">⚠ No gain over random</strong></div>
            <div class="kv-row"><span>SANA 1.6B compute cost</span><strong class="mono num-red">⚠ More expensive</strong></div>
            <div class="kv-row"><span>Same-prompt diversity</span><strong class="mono">Decreases (like random)</strong></div>
          </div>
          <div class="meta-foot"><span>Final test, RT-DETRv2</span><span class="mono">320 prompts × 2 images</span></div>
        </div>
      </div>`;
  }

  function renderCounting() {
    titleEl.textContent = 'Exact object counting: control vs. selection-specific gain';
    metaEl.textContent = 'Evaluator: RT-DETRv2 · 3 source training seeds · 95% prompt-bootstrap CI';
    captionEl.innerHTML = '<strong>Figure 3c.</strong> Total gain over frozen target decomposes into random-data control (amber) plus selection-specific gain (blue). Grey: interval includes zero. SANA 4.8B is not robust once training seeds are resampled; FLUX.2 shows no significant gain over base (+2.0 pp [−1.0, 4.9]) or random teachers.';
    container.innerHTML = `<div class="pair-grid">${RESULTS_DATA.counting.map((d) => {
      const maxG = 16;
      const wCtrl = (d.gControl / maxG) * 100;
      const wSel = (d.gSelect / maxG) * 100;
      return `
      <div class="data-col">
        <div class="data-head">
          <span class="data-title">${d.pair}</span>
          <span class="data-tag">${d.scale}</span>
        </div>
        <div class="bar-meta"><span>Base → Proxy accuracy</span><strong class="mono">${d.base.toFixed(1)}% → ${d.proxy.toFixed(1)}%</strong></div>
        <div class="decomp-stack" aria-label="Gain decomposition">
          <div class="decomp-control" style="width:${wCtrl}%"></div>
          <div class="${d.sig ? 'decomp-select' : 'decomp-select-ns'}" style="width:${wSel}%"></div>
        </div>
        <div class="kv-list">
          <div class="kv-row"><span>Random control (G<sub>ctrl</sub>)</span><strong class="mono">+${d.gControl.toFixed(1)} pp</strong></div>
          <div class="kv-row"><span>Selection skill (G<sub>sel</sub>)</span><strong class="mono ${d.sig ? 'num-blue' : 'num-red'}">${d.sig ? '✓' : '—'} +${d.gSelect.toFixed(1)} pp</strong></div>
          <div class="kv-row"><span>Direct target LoRA</span><strong class="mono">${d.direct.toFixed(1)}%</strong></div>
        </div>
        <div class="meta-foot"><span>95% bootstrap CI (G<sub>sel</sub>)</span><span class="mono">${d.ci}</span></div>
      </div>`;
    }).join('')}</div>`;
  }

  function renderRetention() {
    titleEl.textContent = 'Custom GenEval-prompt retention (553 prompts)';
    metaEl.textContent = 'n = 553 prompts, 1 generation/prompt · Custom detector (not official GenEval leaderboard)';
    captionEl.innerHTML = '<strong>Figure 3d.</strong> Aggregate scores appear nearly unchanged, but category-level trade-offs emerge (e.g., SANA 4.8B Position drops 63% → 54%, SANA 1.6B Color binding 31% → 25%).';
    container.innerHTML = `<div class="pair-grid">${RESULTS_DATA.retention.map((d) => `
      <div class="data-col">
        <div class="data-head">
          <span class="data-title">${d.pair}</span>
          <span class="data-tag">${d.scale}</span>
        </div>
        ${d.cats.map((c) => {
          const diff = c.proxy - c.base;
          const sign = diff > 0 ? '+' : '';
          const cls = diff <= -4 ? 'num-red' : (diff >= 4 ? 'num-green' : 'muted');
          return `
          <div class="bar-row">
            <div class="bar-meta">
              <span>${c.name}</span>
              <strong class="mono ${cls}">${c.proxy.toFixed(0)}% (${sign}${diff.toFixed(0)})</strong>
            </div>
            <div class="bar-track"><div class="bar-fill ${diff <= -4 ? 'fill-red' : 'fill-blue'}" style="width:${c.proxy}%"></div></div>
          </div>`;
        }).join('')}
      </div>
    `).join('')}</div>`;
  }

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      const tab = btn.dataset.tab;
      if (tab === 'style') renderStyle();
      else if (tab === 'spatial') renderSpatial();
      else if (tab === 'counting') renderCounting();
      else renderRetention();
    });
  });

  renderStyle();
}

// ==========================================================================
// 3. TOTAL COST EXPLORER (measured H200 GPU-hours, data + training + generation)
// ==========================================================================
// [method, up-front GPU-h, sec/image, quality %, CI low, CI high, coverage] from paper_final/compute/recipe_summary.csv
const COST_DATA = {"sana16|style": [["base", 0.0, 0.5957, 1.5, 0.5, 2.75, "measured"], ["transfer", 0.0589, 1.1668, 68.38, 63.5, 73.0, "style: CPU data time missing"], ["direct LoRA", 0.0373, 0.6335, 62.5, 56.75, 68.12, "part reconstructed or estimated"]], "sana16|counting": [["base", 0.0, 0.5957, 57.02, 52.96, 61.09, "measured"], ["transfer", 0.5911, 1.1668, 71.18, 67.61, 74.71, "part reconstructed or estimated"], ["transfer, correct - incorrect", 0.6531, 1.1668, 71.26, 67.77, 74.59, "part reconstructed or estimated"], ["direct LoRA", 0.606, 0.6335, 69.7, 65.89, 73.4, "part reconstructed or estimated"]], "sana16|spatial": [["base", 0.0, 0.5957, 24.38, 20.31, 28.44, "measured"], ["transfer, 3 teachers", 1.1394, 1.7731, 47.5, 42.66, 52.19, "part reconstructed or estimated"], ["contrast, 6 teachers", 1.3217, 2.6842, 51.88, 47.03, 56.88, "part reconstructed or estimated"], ["direct LoRA", 1.0483, 0.6335, 35.94, 31.41, 40.47, "part reconstructed or estimated"]], "sana48|style": [["base", 0.0, 5.1319, 2.75, 1.25, 4.75, "measured"], ["transfer", 0.7311, 6.8003, 74.0, 68.5, 79.5, "measured"], ["direct LoRA", 1.1733, 5.3847, 94.5, 91.25, 97.25, "measured"]], "sana48|counting": [["base", 0.0, 5.1319, 67.98, 64.16, 71.8, "measured"], ["transfer", 1.9692, 6.8003, 79.68, 76.52, 82.72, "measured"], ["direct LoRA", 2.4125, 5.3847, 79.19, 75.86, 82.51, "measured"]], "flux32|style": [["base", 0.0, 5.3127, 2.5, 1.0, 4.25, "measured"], ["transfer", 0.3322, 8.7132, 82.0, 77.5, 86.25, "style: CPU data time missing"], ["direct LoRA", 0.231, 5.7344, 91.75, 88.25, 94.75, "part reconstructed or estimated"]], "flux32|counting": [["base", 0.0, 5.3127, 43.12, 38.75, 47.66, "measured"], ["transfer", 3.2817, 8.7132, 45.1, 41.09, 49.06, "measured"], ["direct LoRA", 3.4256, 5.7344, 48.28, 43.91, 52.66, "measured"]]};
const COST_TITLES = { 'sana16|style': 'SANA 1.6B style', 'sana16|counting': 'SANA 1.6B counting', 'sana16|spatial': 'SANA 1.6B left/right', 'sana48|style': 'SANA 4.8B style', 'sana48|counting': 'SANA 4.8B counting', 'flux32|style': 'FLUX.2 style', 'flux32|counting': 'FLUX.2 counting' };
const COST_COLORS = (m) => m === 'base' ? '#94a3b8' : (m.startsWith('direct') ? '#059669' : (m.startsWith('contrast') || m.includes('incorrect') ? '#7c3aed' : '#dc2626'));
const COST_NAME = (m) => ({ 'base': 'Base model', 'direct LoRA': 'Direct LoRA', 'transfer': 'Transfer', 'transfer, 3 teachers': 'Transfer, 3 teachers', 'contrast, 6 teachers': 'Contrast, 6 teachers', 'transfer, correct - incorrect': 'Transfer, correct − incorrect' }[m] || m);

function initComputeChart() {
  const canvas = document.getElementById('compute-canvas');
  if (!canvas) return;
  let key = 'flux32|counting';
  let logN = 2;
  const slider = document.getElementById('n-images-slider');
  const nVal = document.getElementById('n-images-value');
  const readout = document.getElementById('compute-readout');
  const note = document.getElementById('compute-note');
  const bar = document.getElementById('compute-mode');
  bar.innerHTML = Object.keys(COST_DATA).map((k) => `<button class="tab-btn${k === key ? ' active' : ''}" data-key="${k}">${COST_TITLES[k]}</button>`).join('');
  const cost = (r, n) => r[1] + n * r[2] / 3600;
  const fmt = (x) => x < 0.1 ? x.toFixed(3) : (x < 10 ? x.toFixed(2) : x.toFixed(1));

  function crossings() {
    const rows = COST_DATA[key], d = rows.find((r) => r[0] === 'direct LoRA'), out = [];
    rows.filter((r) => r[0] !== 'base' && r[0] !== 'direct LoRA').forEach((t) => {
      const dF = d[1] - t[1], dc = (t[2] - d[2]) / 3600;
      out.push({ t, n: dF > 0 && dc > 0 ? dF / dc : null });
    });
    return out;
  }

  function update() {
    const n = Math.round(Math.pow(10, logN));
    nVal.textContent = n.toLocaleString('en-US');
    const rows = COST_DATA[key];
    readout.innerHTML = rows.map((r) => `<div class="kv-row"><span style="color:${COST_COLORS(r[0])}">${COST_NAME(r[0])} · ${r[3].toFixed(1)}%</span><strong class="mono">${fmt(cost(r, n))} GPU-h</strong></div>`).join('');
    const c = crossings().map((x) => `${COST_NAME(x.t[0])}: ${x.n === null ? 'never cheaper than direct LoRA' : `cheaper below ${Math.floor(x.n).toLocaleString('en-US')} images`}`).join('; ');
    const est = rows.some((r) => r[6] !== 'measured') ? ' Part of the up-front cost is reconstructed from logs or excludes unlogged CPU time.' : '';
    note.innerHTML = `<strong>${c}.</strong> Quality is not matched.${est}`;
    draw(n);
  }

  function draw(n) {
    const { ctx, w, h } = setupHiDPICanvas(canvas);
    ctx.clearRect(0, 0, w, h);
    const padL = 60, padR = 20, padT = 18, padB = 40, pw = w - padL - padR, ph = h - padT - padB;
    const rows = COST_DATA[key];
    const ys = rows.flatMap((r) => [cost(r, 10), cost(r, 1e4)]);
    const y0 = Math.floor(Math.log10(Math.min(...ys))), y1 = Math.ceil(Math.log10(Math.max(...ys)));
    const X = (v) => padL + (Math.log10(v) / 4) * pw;
    const Y = (v) => padT + ph * (1 - (Math.log10(Math.max(v, Math.pow(10, y0))) - y0) / (y1 - y0));
    ctx.font = '500 10px "JetBrains Mono", monospace';
    for (let e = y0; e <= y1; e++) {
      ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, Y(10 ** e)); ctx.lineTo(w - padR, Y(10 ** e)); ctx.stroke();
      ctx.fillStyle = '#64748b'; ctx.textAlign = 'right'; ctx.fillText(`${10 ** e >= 1 ? 10 ** e : (10 ** e).toFixed(-e)} h`, padL - 8, Y(10 ** e) + 3);
    }
    [1, 10, 100, 1000, 10000].forEach((v) => { ctx.fillStyle = '#64748b'; ctx.textAlign = 'center'; ctx.fillText(v.toLocaleString('en-US'), X(v), h - 22); });
    ctx.fillText('Generated images (N)', padL + pw / 2, h - 4);
    rows.forEach((r) => {
      ctx.strokeStyle = COST_COLORS(r[0]); ctx.lineWidth = 2.4; ctx.setLineDash(r[0] === 'base' ? [5, 4] : []);
      ctx.beginPath();
      for (let k = 0; k <= 80; k++) { const v = Math.pow(10, k / 20), px = X(v), py = Y(cost(r, v)); k ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke(); ctx.setLineDash([]);
    });
    crossings().forEach((x) => {
      if (x.n === null || x.n < 1 || x.n > 1e4) return;
      const px = X(x.n), py = Y(cost(x.t, x.n));
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = '#0f172a'; ctx.fill();
      ctx.font = '700 11px "JetBrains Mono", monospace'; ctx.textAlign = 'right'; ctx.fillText(`N* ≈ ${Math.floor(x.n)}`, px - 8, py - 8);
    });
    const cx = X(n); ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx, padT); ctx.lineTo(cx, h - padB); ctx.stroke();
  }

  slider.addEventListener('input', (e) => { logN = parseFloat(e.target.value); update(); });
  bar.querySelectorAll('.tab-btn').forEach((btn) => btn.addEventListener('click', () => {
    bar.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active')); btn.classList.add('active'); key = btn.dataset.key; update();
  }));
  window.addEventListener('resize', update);
  update();
}

// ==========================================================================
// 4. REAL DIFFUSION QUALITATIVE GALLERY WITH LIGHTBOX
// ==========================================================================
const GALLERY_SAMPLES = {
  style: { title: 'Grayscale style, held-out test: transfer failures r1 and r4 included', src: 'assets/qual_style_web.jpg', full: 'assets/full/qual_style.jpg' },
  spatial_main: { title: 'Spatial relations on SANA 1.6B, final test (wins in r1–r4 picked to show fixes)', src: 'assets/qual_spatial_main_web.jpg', full: 'assets/full/qual_spatial_main.jpg' },
  spatial_supp: { title: 'Spatial relations with all controls, including norm-matched ensembles', src: 'assets/qual_spatial_supplement_web.jpg', full: 'assets/full/qual_spatial_supplement.jpg' },
  counting: { title: 'Counting: one fixed, one broken and one wrong in both arms per target', src: 'assets/qual_counting_web.jpg', full: 'assets/full/qual_counting.jpg' },
  failures: { title: 'Transfer failures as judged by the detectors', src: 'assets/qual_failures_web.jpg', full: 'assets/full/qual_failures.jpg' },
  random: { title: 'Sample not filtered by outcome: two prompts per task and pair', src: 'assets/qual_random_sample_web.jpg', full: 'assets/full/qual_random_sample.jpg' }
};

function initGallery() {
  const stage = document.getElementById('gallery-grid');
  const titleEl = document.getElementById('gallery-prompt-title');
  const tabs = document.querySelectorAll('#gallery-tabs .tab-btn');
  if (!stage) return;

  let lightbox = document.getElementById('gallery-lightbox');
  if (!lightbox) {
    lightbox = document.createElement('div');
    lightbox.id = 'gallery-lightbox';
    lightbox.className = 'lightbox';
    lightbox.innerHTML = '<img id="lightbox-img" alt="Full resolution diffusion comparison grid" />';
    lightbox.addEventListener('click', () => lightbox.classList.remove('open'));
    document.body.appendChild(lightbox);
  }
  const lbImg = document.getElementById('lightbox-img');

  function renderSample(key) {
    const sample = GALLERY_SAMPLES[key];
    titleEl.textContent = sample.title;
    stage.innerHTML = `<img class="gallery-img" src="${sample.src}" alt="${sample.title}" loading="lazy" decoding="async" />`;
    stage.querySelector('img').addEventListener('click', () => {
      lbImg.src = sample.full || sample.src;
      lightbox.classList.add('open');
    });
  }

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      tabs.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderSample(btn.dataset.sample);
    });
  });

  renderSample('style');
}

// ==========================================================================
// 5. FILTERABLE CLAIM LEDGER
// ==========================================================================
const LEDGER_ITEMS = [
  { claim: 'Grayscale transfer on three pairs (FLUX.2 direct: 91.8%)', status: 'Supported for saturation metric', cat: 'supported' },
  { claim: 'Model-dependent reward-response identity (Appendix A)', status: 'Derived under idealized assumptions', cat: 'supported' },
  { claim: 'Left/Right positioning on SANA 1.6B (51.9% vs 36.1% direct)', status: 'Positive for Left/Right only; Above/Below null', cat: 'partial' },
  { claim: 'Selection-specific counting gains on SANA', status: 'Positive on 1.6B; 4.8B not robust to training seeds', cat: 'partial' },
  { claim: 'Same-prompt image diversity on SANA', status: 'Images become more similar (matches random control)', cat: 'partial' },
  { claim: 'Custom GenEval-prompt retention (n = 553)', status: 'Mixed by category (Position & Color binding drop)', cat: 'partial' },
  { claim: 'Posterior mismatch explains FLUX.2 overcounting', status: 'Hypothesis consistent with 9% → 27% overcounts', cat: 'partial' },
  { claim: 'Counting gain on FLUX.2 (4B → 32B)', status: 'No significant gain: +2.0 pp [−1.0, 4.9] vs base, +0.4 [−1.7, 2.5] vs random', cat: 'unestablished' },
  { claim: 'Compute savings', status: 'Only below ~100–1,100 images; never for style on SANA 1.6B and FLUX.2 or for SANA 1.6B left/right', cat: 'partial' },
  { claim: 'Savings at matched quality', status: 'Not established: no margin set in advance', cat: 'unestablished' },
  { claim: 'Contrast-amplified counting ensemble', status: 'Failed independent verification on all three pairs', cat: 'unestablished' }
];

function initLedger() {
  const tbody = document.getElementById('ledger-body');
  const btns = document.querySelectorAll('#ledger-filters .tab-btn');
  if (!tbody) return;

  function render(filter) {
    const rows = filter === 'all' ? LEDGER_ITEMS : LEDGER_ITEMS.filter((i) => i.cat === filter);
    tbody.innerHTML = rows.map((r) => {
      const cls = r.cat === 'supported' ? 'st-supported' : (r.cat === 'partial' ? 'st-partial' : 'st-unestablished');
      const label = r.cat === 'supported' ? '✓ Supported' : (r.cat === 'partial' ? '◐ Mixed / partial' : '✕ Not established');
      return `
        <tr>
          <td><strong>${r.claim}</strong></td>
          <td>${r.status}</td>
          <td><span class="badge ${cls}">${label}</span></td>
        </tr>`;
    }).join('');
  }

  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      btns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      render(btn.dataset.filter);
    });
  });

  render('all');
}

function renderKaTeX() {
  if (typeof renderMathInElement === 'function') {
    renderMathInElement(document.body, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false }
      ],
      throwOnError: false
    });
  }
}

function initSeamlessVideos() {
  document.querySelectorAll('.seamless-video').forEach((vid) => {
    vid.addEventListener('mouseenter', () => { vid.controls = true; });
    vid.addEventListener('mouseleave', () => { vid.controls = false; });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  renderKaTeX();
  initSeamlessVideos();
  initFlowSimulator();
  initResultsExplorer();
  initComputeChart();
  initGallery();
  initLedger();
});

window.addEventListener('load', renderKaTeX);
