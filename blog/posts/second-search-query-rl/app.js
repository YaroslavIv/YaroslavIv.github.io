/* ==========================================================================
   Interactive Scientific Canvas Modules for:
   "What Does Reinforcement Learning Add to a Second Search Query?"
   Pure vanilla JS + HiDPI HTML5 Canvas (60 fps, zero dependencies)
   ========================================================================== */
(() => {
  'use strict';

  const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Palette (strict semantic discipline, pure studio white) ---- */
  const C = {
    bg: '#ffffff',
    subtle: '#f8fafc',
    ink: '#0f172a',
    body: '#334155',
    muted: '#64748b',
    rule: '#e2e8f0',
    ruleStrong: '#cbd5e1',
    sea: '#00695f',
    seaMid: '#0d9488',
    seaSoft: '#ecfdf5',
    seaBorder: '#99f6e4',
    rust: '#9d4516',
    rustMid: '#ea580c',
    rustSoft: '#fff7ed',
    rustBorder: '#fed7aa',
    navy: '#253858',
    navyMid: '#2563eb',
    navySoft: '#eff6ff',
    amber: '#b45309',
    amberSoft: '#fffbeb'
  };

  /* ---- Easing & math helpers ---- */
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOutCubic = (t) => {
    t = clamp(t);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const seg = (t, t0, t1) => easeInOutCubic((t - t0) / (t1 - t0));

  function setupHiDPI(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.display = 'block';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawArrowHead(ctx, x, y, angle, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-size, -size * 0.58);
    ctx.lineTo(-size * 0.72, 0);
    ctx.lineTo(-size, size * 0.58);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /* Draws a polyline and animates a glowing causal fill + pulse along progress p in [0,1] */
  function drawCausalPath(ctx, pts, p, baseColor, activeColor, lineW = 2) {
    // Compute segment lengths
    const lens = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i][0] - pts[i - 1][0];
      const dy = pts[i][1] - pts[i - 1][1];
      const d = Math.hypot(dx, dy);
      lens.push(d);
      total += d;
    }

    // Base faint track
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Active causal fill up to p
    const target = clamp(p) * total;
    if (target > 0.5) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      let acc = 0;
      let tipX = pts[0][0], tipY = pts[0][1], tipAng = 0;
      for (let i = 1; i < pts.length; i++) {
        const segLen = lens[i - 1];
        if (acc + segLen <= target) {
          ctx.lineTo(pts[i][0], pts[i][1]);
          tipX = pts[i][0];
          tipY = pts[i][1];
          tipAng = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
          acc += segLen;
        } else {
          const frac = (target - acc) / (segLen || 1);
          tipX = lerp(pts[i - 1][0], pts[i][0], frac);
          tipY = lerp(pts[i - 1][1], pts[i][1], frac);
          tipAng = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
          ctx.lineTo(tipX, tipY);
          break;
        }
      }
      ctx.strokeStyle = activeColor;
      ctx.lineWidth = lineW + 0.4;
      ctx.stroke();

      if (p < 0.99) {
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = activeColor;
        ctx.fill();
      } else {
        const last = pts[pts.length - 1];
        const prev = pts[pts.length - 2];
        drawArrowHead(ctx, last[0], last[1], Math.atan2(last[1] - prev[1], last[0] - prev[0]), 7.5, activeColor);
      }
    }
    ctx.restore();
  }

  /* ==========================================================================
     CANVAS 1: PAIRED VISIBLE (A) VS. BLIND (B) CAUSAL FLOW
     ========================================================================== */
  function initPairedFlowCanvas() {
    const canvas = document.getElementById('canvasPairedFlow');
    if (!canvas) return;
    const W = 940;
    const H = 470;
    const ctx = setupHiDPI(canvas, W, H);

    const modeBtns = Array.from(document.querySelectorAll('#pairedModeTabs .seg-btn'));
    const stagePills = Array.from(document.querySelectorAll('#pairedStagePills .stage-pill'));
    const statusText = document.getElementById('pairedStatusText');

    let mode = 'both'; // 'both' | 'A' | 'B'
    let focusA = 1, focusB = 1;
    let targetFocusA = 1, targetFocusB = 1;

    // 4 causal beats across a 11.2s seamless loop (or clickable pinned stage)
    const LOOP_SEC = 11.2;
    let pinnedStage = null; // null (auto) or 0..3
    let animTime = 0;
    let lastTs = performance.now();
    let isVisible = true;

    const STAGE_T = [0.18, 0.44, 0.68, 0.90];
    const STAGE_LABELS = [
      'Step 1 · Fixed q₁ retrieves block H₁ (ranks 1–3) naming the bridge entity “Novel Y”',
      'Step 2 · Writer A reads H₁ and spots “Novel Y”; Writer B sees only [MISSING MARKER]',
      'Step 3 · Each emits q₂ (≤48 tok); deduplication removes passages already in H₁',
      'Step 4 · The same frozen reader always sees H₁ + new passages → EM gap isolates writer access'
    ];

    function setMode(m) {
      mode = m;
      targetFocusA = (m === 'B') ? 0.22 : 1.0;
      targetFocusB = (m === 'A') ? 0.22 : 1.0;
      modeBtns.forEach(b => b.classList.toggle('active', b.dataset.mode === m));
    }

    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => setMode(btn.dataset.mode));
    });

    stagePills.forEach(pill => {
      pill.addEventListener('click', () => {
        const idx = Number(pill.dataset.stage);
        if (pinnedStage === idx) {
          pinnedStage = null; // click active pill again to resume auto flow
        } else {
          pinnedStage = idx;
          animTime = STAGE_T[idx] * LOOP_SEC;
        }
        stagePills.forEach((p, i) => p.classList.toggle('pinned', pinnedStage === i));
      });
    });

    const io = new IntersectionObserver((entries) => {
      isVisible = entries[0].isIntersecting;
    }, { threshold: 0.08 });
    io.observe(canvas);

    function drawFrame(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      // Smooth focus dimming (scientific-motion-design rule: 0.22 opacity ease)
      focusA = lerp(focusA, targetFocusA, Math.min(1, dt * 8));
      focusB = lerp(focusB, targetFocusB, Math.min(1, dt * 8));

      if (!REDUCED_MOTION && isVisible && pinnedStage === null) {
        animTime = (animTime + dt) % LOOP_SEC;
      }

      const u = REDUCED_MOTION ? 0.88 : (pinnedStage !== null ? STAGE_T[pinnedStage] : animTime / LOOP_SEC);

      // Determine active stage 0..3 for pill highlight
      const curStage = u < 0.26 ? 0 : (u < 0.52 ? 1 : (u < 0.76 ? 2 : 3));
      stagePills.forEach((p, i) => p.classList.toggle('active', i === curStage));
      if (statusText) statusText.textContent = STAGE_LABELS[curStage];

      // Beat progress curves (strict causal cascade + smooth loop reset fade at 0.94..1.0)
      const loopFade = u > 0.94 ? 1 - seg(u, 0.94, 1.0) : 1;
      const pTop = seg(u, 0.02, 0.14);
      const pSplit = seg(u, 0.14, 0.28);
      const pWrite = seg(u, 0.28, 0.46);
      const pQuery = seg(u, 0.46, 0.62);
      const pDedup = seg(u, 0.62, 0.75);
      const pRead = seg(u, 0.75, 0.89);

      // Clear studio white
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle illustrative badge top-left (outside top card)
      ctx.save();
      roundRect(ctx, 16, 16, 94, 22, 11);
      ctx.fillStyle = C.navySoft;
      ctx.fill();
      ctx.strokeStyle = '#bfdbfe';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = C.navy;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('EXAMPLE', 63, 30.5);
      ctx.restore();

      // ---- TOP NODE: Shared Question x + First Retrieval H1 ----
      const topW = 700, topH = 80;
      const topX = (W - topW) / 2, topY = 14;
      ctx.save();
      roundRect(ctx, topX, topY, topW, topH, 10);
      ctx.fillStyle = C.subtle;
      ctx.fill();
      ctx.strokeStyle = C.navy;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = C.ink;
      ctx.font = '650 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Question x: “What is the original language of the novel adapted into Film X?”', W / 2, topY + 24);

      // Dynamically measured H1 snippet + highlighted bridge entity pill ("Novel Y")
      const prefixH1 = 'Fixed q₁ → H₁ (ranks 1–3): “Film X is adapted from ';
      const entityTxt = 'Novel Y';
      const suffixH1 = '…” (language missing)';
      ctx.font = '500 11.5px Inter, sans-serif';
      const wPref = ctx.measureText(prefixH1).width;
      const wSuff = ctx.measureText(suffixH1).width;
      ctx.font = '700 11.5px "JetBrains Mono", monospace';
      const wEnt = ctx.measureText(entityTxt).width + 14;
      const totalLineW = wPref + wEnt + 6 + wSuff;
      const startX = W / 2 - totalLineW / 2;

      ctx.font = '500 11.5px Inter, sans-serif';
      ctx.fillStyle = C.body;
      ctx.textAlign = 'left';
      ctx.fillText(prefixH1, startX, topY + 48);

      const entAlpha = 0.25 + 0.75 * pTop * loopFade;
      const pillX = startX + wPref + 2;
      roundRect(ctx, pillX, topY + 35, wEnt, 19, 5);
      ctx.fillStyle = `rgba(0, 105, 95, ${0.14 * entAlpha})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(0, 105, 95, ${0.75 * entAlpha})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = C.sea;
      ctx.font = '700 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(entityTxt, pillX + wEnt / 2, topY + 48);

      ctx.font = '500 11.5px Inter, sans-serif';
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'left';
      ctx.fillText(suffixH1, pillX + wEnt + 4, topY + 48);

      ctx.fillStyle = C.muted;
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Same assigned retriever (BM25 or E5) · Identical H₁ sent to both runs', W / 2, topY + 68);
      ctx.restore();

      // ---- SPLIT ARROWS: Top -> Writer A (left) and Writer B (right) ----
      const leftCX = 240, rightCX = 700;
      ctx.save();
      ctx.globalAlpha = focusA;
      drawCausalPath(ctx, [[W / 2 - 50, topY + topH], [W / 2 - 50, 108], [leftCX, 108], [leftCX, 126]], pSplit * loopFade, C.rule, C.sea, 2);
      ctx.fillStyle = C.sea;
      ctx.font = '600 11px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('Run 1: passes H₁', W / 2 - 64, 104);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = focusB;
      drawCausalPath(ctx, [[W / 2 + 50, topY + topH], [W / 2 + 50, 108], [rightCX, 108], [rightCX, 126]], pSplit * loopFade, C.rule, C.rust, 2);
      ctx.fillStyle = C.rust;
      ctx.font = '600 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Run 2: hides H₁', W / 2 + 64, 104);
      ctx.restore();

      // ---- WRITER A CARD (LEFT) ----
      const wY = 130, wW = 416, wH = 110;
      ctx.save();
      ctx.globalAlpha = focusA;
      roundRect(ctx, leftCX - wW / 2, wY, wW, wH, 10);
      ctx.fillStyle = C.seaSoft;
      ctx.fill();
      ctx.strokeStyle = C.sea;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.fillStyle = C.sea;
      ctx.font = '700 13.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Writer A (visible)', leftCX - wW / 2 + 16, wY + 24);
      ctx.fillStyle = C.muted;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('sees x, q₁, H₁', leftCX + wW / 2 - 16, wY + 24);

      // Visible H1 mini-card inside Writer A with bridge extraction highlight
      roundRect(ctx, leftCX - wW / 2 + 16, wY + 34, wW - 32, 30, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = C.seaBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      const aPref = 'H₁: “…adapted from ';
      const aEnt = 'Novel Y';
      const aSuff = ' by Author Z…”';
      ctx.font = '500 11px Inter, sans-serif';
      const aPrefW = ctx.measureText(aPref).width;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      const aEntW = ctx.measureText(aEnt).width + 12;
      const aBaseX = leftCX - wW / 2 + 26;

      ctx.fillStyle = C.body;
      ctx.font = '500 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(aPref, aBaseX, wY + 53);
      // Highlighted bridge entity
      const hGlow = pWrite * loopFade;
      roundRect(ctx, aBaseX + aPrefW + 1, wY + 40, aEntW, 18, 4);
      ctx.fillStyle = `rgba(0, 105, 95, ${0.18 + 0.25 * hGlow})`;
      ctx.fill();
      ctx.fillStyle = C.sea;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(aEnt, aBaseX + aPrefW + 1 + aEntW / 2, wY + 53);
      ctx.fillStyle = C.body;
      ctx.font = '500 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(aSuff, aBaseX + aPrefW + aEntW + 5, wY + 53);

      // Emitted query q2 (typed progressively by pWrite)
      const qAText = 'q₂: "Novel Y original language"';
      const nCharsA = Math.round(qAText.length * pWrite);
      roundRect(ctx, leftCX - wW / 2 + 16, wY + 72, wW - 32, 26, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pWrite > 0.1 ? C.sea : C.rule;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = C.sea;
      ctx.font = '600 11.5px "JetBrains Mono", monospace';
      ctx.fillText(qAText.slice(0, nCharsA), leftCX - wW / 2 + 26, wY + 89);
      ctx.restore();

      // ---- WRITER B CARD (RIGHT) ----
      ctx.save();
      ctx.globalAlpha = focusB;
      roundRect(ctx, rightCX - wW / 2, wY, wW, wH, 10);
      ctx.fillStyle = C.rustSoft;
      ctx.fill();
      ctx.strokeStyle = C.rust;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.fillStyle = C.rust;
      ctx.font = '700 13.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Writer B (blind)', rightCX - wW / 2 + 16, wY + 24);
      ctx.fillStyle = C.muted;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('sees x, q₁, [MARKER]', rightCX + wW / 2 - 16, wY + 24);

      // Redacted marker pill inside Writer B
      roundRect(ctx, rightCX - wW / 2 + 16, wY + 34, wW - 32, 30, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = C.rustBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      roundRect(ctx, rightCX - 96, wY + 40, 192, 18, 4);
      ctx.fillStyle = `rgba(157, 69, 22, ${0.12 + 0.14 * pWrite * loopFade})`;
      ctx.fill();
      ctx.fillStyle = C.rust;
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[MISSING PASSAGE MARKER]', rightCX, wY + 53);

      // Emitted query q2 (paraphrase)
      const qBText = 'q₂: "Film X source book language"';
      const nCharsB = Math.round(qBText.length * pWrite);
      roundRect(ctx, rightCX - wW / 2 + 16, wY + 72, wW - 32, 26, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pWrite > 0.1 ? C.rust : C.rule;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = C.rust;
      ctx.font = '600 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(qBText.slice(0, nCharsB), rightCX - wW / 2 + 26, wY + 89);
      ctx.restore();

      // ---- ARROWS: Writers -> Retrieval & Dedup boxes ----
      const dY = 266, dW = 356, dH = 66;
      ctx.save();
      ctx.globalAlpha = focusA;
      drawCausalPath(ctx, [[leftCX, wY + wH], [leftCX, dY - 2]], pQuery * loopFade, C.rule, C.sea, 2);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = focusB;
      drawCausalPath(ctx, [[rightCX, wY + wH], [rightCX, dY - 2]], pQuery * loopFade, C.rule, C.rust, 2);
      ctx.restore();

      // ---- DEDUPLICATION STAGE (LEFT: A gets fresh evidence; RIGHT: B hits duplicates) ----
      ctx.save();
      ctx.globalAlpha = focusA;
      roundRect(ctx, leftCX - dW / 2, dY, dW, dH, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pDedup > 0.1 ? C.sea : C.ruleStrong;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = C.ink;
      ctx.font = '650 11.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('2nd retrieval + dedup vs. H₁', leftCX - dW / 2 + 14, dY + 20);

      // 3 passage slots for A: 1 dup crossed, 2 new (with answer!)
      const slotW = 98, slotH = 26, slotY = dY + 30;
      const slotsA = [
        { label: 'dup (in H₁)', dup: true },
        { label: '+ Novel Y bio', dup: false, hit: true },
        { label: '+ Edition info', dup: false, hit: false }
      ];
      slotsA.forEach((s, idx) => {
        const sx = leftCX - dW / 2 + 14 + idx * (slotW + 17);
        const sp = seg(u, 0.58 + idx * 0.04, 0.68 + idx * 0.04) * loopFade;
        roundRect(ctx, sx, slotY, slotW, slotH, 5);
        ctx.fillStyle = s.dup ? '#f1f5f9' : (s.hit ? C.seaSoft : '#f8fafc');
        ctx.fill();
        ctx.strokeStyle = s.dup ? C.ruleStrong : (s.hit ? C.sea : C.seaBorder);
        ctx.lineWidth = s.hit ? 1.4 : 1;
        ctx.stroke();

        ctx.fillStyle = s.dup ? '#94a3b8' : (s.hit ? C.sea : C.body);
        ctx.font = `${s.hit ? '700' : '500'} 10.5px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(s.label, sx + slotW / 2, slotY + 17);

        if (s.dup && sp > 0.2) {
          ctx.beginPath();
          ctx.moveTo(sx + 8, slotY + 13);
          ctx.lineTo(sx + 8 + (slotW - 16) * sp, slotY + 13);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      });
      ctx.restore();

      // Right dedup box (B: 2 duplicates crossed out, 1 off-target)
      ctx.save();
      ctx.globalAlpha = focusB;
      roundRect(ctx, rightCX - dW / 2, dY, dW, dH, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pDedup > 0.1 ? C.rust : C.ruleStrong;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = C.ink;
      ctx.font = '650 11.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('2nd retrieval + dedup vs. H₁', rightCX - dW / 2 + 14, dY + 20);

      const slotsB = [
        { label: 'dup (in H₁)', dup: true },
        { label: 'dup (in H₁)', dup: true },
        { label: '+ Film cast', dup: false }
      ];
      slotsB.forEach((s, idx) => {
        const sx = rightCX - dW / 2 + 14 + idx * (slotW + 17);
        const sp = seg(u, 0.58 + idx * 0.04, 0.68 + idx * 0.04) * loopFade;
        roundRect(ctx, sx, slotY, slotW, slotH, 5);
        ctx.fillStyle = s.dup ? '#f1f5f9' : C.rustSoft;
        ctx.fill();
        ctx.strokeStyle = s.dup ? C.ruleStrong : C.rustBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = s.dup ? '#94a3b8' : C.rust;
        ctx.font = '500 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(s.label, sx + slotW / 2, slotY + 17);

        if (s.dup && sp > 0.2) {
          ctx.beginPath();
          ctx.moveTo(sx + 8, slotY + 13);
          ctx.lineTo(sx + 8 + (slotW - 16) * sp, slotY + 13);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      });
      ctx.restore();

      // ---- ARROWS: Dedup -> Shared Frozen Reader ----
      const rY = 362, rW = 790, rH = 88;
      ctx.save();
      ctx.globalAlpha = focusA;
      drawCausalPath(ctx, [[leftCX, dY + dH], [leftCX, rY - 2]], pRead * loopFade, C.rule, C.sea, 2);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = focusB;
      drawCausalPath(ctx, [[rightCX, dY + dH], [rightCX, rY - 2]], pRead * loopFade, C.rule, C.rust, 2);
      ctx.restore();

      // ---- SHARED FROZEN READER CARD ----
      ctx.save();
      roundRect(ctx, W / 2 - rW / 2, rY, rW, rH, 10);
      ctx.fillStyle = C.subtle;
      ctx.fill();
      ctx.strokeStyle = C.navy;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = C.ink;
      ctx.font = '700 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Same Frozen Reader (Qwen3-8B or Mistral-7B) — always receives x, H₁, and surviving new passages', W / 2, rY + 23);

      // Left outcome readout (Run 1: A)
      ctx.save();
      ctx.globalAlpha = focusA;
      roundRect(ctx, W / 2 - rW / 2 + 18, rY + 34, 345, 42, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pRead > 0.5 ? C.sea : C.rule;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = C.sea;
      ctx.font = '700 12px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Run 1 (A):  H₁ + Novel Y bio → Exact Match = 1', W / 2 - rW / 2 + 30, rY + 52);
      ctx.fillStyle = C.muted;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText('HotpotQA 32k: A₀ 48.59% → A₂₅₆ 55.76% (+7.17)', W / 2 - rW / 2 + 30, rY + 68);
      ctx.restore();

      // Right outcome readout (Run 2: B)
      ctx.save();
      ctx.globalAlpha = focusB;
      roundRect(ctx, W / 2 + 27, rY + 34, 345, 42, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pRead > 0.5 ? C.rust : C.rule;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.fillStyle = C.rust;
      ctx.font = '700 12px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Run 2 (B):  H₁ + Film cast → Exact Match = 0', W / 2 + 39, rY + 52);
      ctx.fillStyle = C.muted;
      ctx.font = '500 11px "JetBrains Mono", monospace';
      ctx.fillText('HotpotQA 32k: B₀ 44.44% → B₂₅₆ 44.45% (+0.01)', W / 2 + 39, rY + 68);
      ctx.restore();

      // Center delta pill (D = A - B)
      const dAlpha = 0.35 + 0.65 * pRead * loopFade;
      roundRect(ctx, W / 2 - 22, rY + 41, 44, 28, 6);
      ctx.fillStyle = `rgba(37, 56, 88, ${dAlpha})`;
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('A−B', W / 2, rY + 59);
      ctx.restore();

      requestAnimationFrame(drawFrame);
    }

    requestAnimationFrame(drawFrame);
  }

  /* ==========================================================================
     CANVAS 2: INTERACTIVE 2WIKI DECOMPOSITION + CROSSED ACCESS + MODEL REVERSAL
     ========================================================================== */
  function initDecompExplorerCanvas() {
    const canvas = document.getElementById('canvasDecompExplorer');
    if (!canvas) return;
    const W = 940;
    const H = 410;
    const ctx = setupHiDPI(canvas, W, H);

    const tabs = Array.from(document.querySelectorAll('#decompTabs .seg-btn'));
    const takeawayEl = document.getElementById('decompTakeaway');

    let activeView = 'headline'; // 'headline' | 'decompose' | 'crossed' | 'models'
    let lastTs = performance.now();

    // Smoothly interpolated state variables for 2Wiki views (views 1-3)
    const state = {
      splitFrac: 0,       // 0 = solid A bar, 1 = decomposed (+7.47 init / +2.91 RL)
      showControls: 0,    // 0 -> 1 fade in A0, Prompt, SFT reference ticks
      showCrossed: 0,     // 0 -> 1 animate B jumping from 33.78% to 40.56% (+6.77) and +3.13 bracket
      modelsView: 0,      // 0 = 2Wiki bars, 1 = Cross-Model Trajectories (2Wiki vs MuSiQue)
      modelProgress: 0    // 0 -> 1 animated trajectory slide when entering 'models' view
    };

    const TAKEAWAYS = {
      headline: 'Headline comparison: Trained visible Writer A (43.68% EM) beats a deeper first search (ranks 1–6, 33.30% EM) by +10.38 pp [9.64, 11.46] on 12,576 2WikiMultiHopQA questions.',
      decompose: 'Decomposing +10.38 pp: +7.47 pp (72% of the margin) was already present at initialization (A₀ = 40.78%). RL adds +2.91 pp [2.43, 3.59] over A₀ (+2.16 pp over Prompt, +2.39 pp over SFT).',
      crossed: 'Crossed inference access: Simply giving passages to blind-trained B at inference jumps it from 33.78% → 40.56% (+6.77 pp). Training with passages adds +3.13 pp [2.75, 3.63] at common visible input.',
      models: 'Cross-model trajectories (Qwen3-8B reader): On 2Wiki all three writers widen the gap (ΔD > 0). On MuSiQue, Qwen3.5-9B starts highest (19.20%) and blind B surges +4.25 pp vs. A +1.68 pp — shrinking the gap (ΔD = −2.57 pp).'
    };

    function setView(v) {
      activeView = v;
      tabs.forEach(t => t.classList.toggle('active', t.dataset.view === v));
      if (takeawayEl) takeawayEl.textContent = TAKEAWAYS[v];
      if (v === 'models') {
        state.modelProgress = REDUCED_MOTION ? 1 : 0;
      }
    }

    tabs.forEach(t => t.addEventListener('click', () => setView(t.dataset.view)));
    if (takeawayEl) takeawayEl.textContent = TAKEAWAYS[activeView];

    function drawBarsView(alpha) {
      if (alpha < 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      // Chart coordinate frame: EM 30% -> x=255, 46% -> x=815 (35 px per 1 pp)
      const x0 = 255, scale = 35;
      const xVal = (em) => x0 + (em - 30) * scale;
      const topY = 44, botY = 332;

      // Gridlines
      [30, 34, 38, 42, 46].forEach(tick => {
        const tx = xVal(tick);
        ctx.beginPath();
        ctx.moveTo(tx, topY);
        ctx.lineTo(tx, botY);
        ctx.strokeStyle = C.rule;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = C.muted;
        ctx.font = '500 11.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${tick}%`, tx, botY + 20);
      });

      ctx.fillStyle = C.body;
      ctx.font = '600 12.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('2WikiMultiHopQA Answer EM (%) — Qwen3-8B writer & reader (n = 12,576)', (xVal(30) + xVal(46)) / 2, botY + 46);

      // Row 1: Deeper 1st search (always visible)
      const r1Y = 66, barH = 34;
      ctx.fillStyle = C.body;
      ctx.font = '600 12.5px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('Deeper 1st search (ranks 1–6)', x0 - 16, r1Y + 22);
      roundRect(ctx, x0, r1Y, xVal(33.30) - x0, barH, 5);
      ctx.fillStyle = '#94a3b8';
      ctx.fill();
      ctx.fillStyle = C.body;
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('33.30%', xVal(33.30) + 10, r1Y + 22);

      // Row 2: Trained Writer A (43.68%) — smoothly splits into base / +7.47 init / +2.91 RL
      const r2Y = 132;
      ctx.fillStyle = C.sea;
      ctx.font = '700 13px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('Trained Writer A (visible)', x0 - 16, r2Y + 22);

      const s = state.splitFrac;
      const wBase = xVal(33.30) - x0;
      const wInit = xVal(40.77) - xVal(33.30); // +7.47 pp unrounded
      const wRL = xVal(43.68) - xVal(40.77);   // +2.91 pp unrounded
      const gapPx = 3 * s;

      // Base segment
      roundRect(ctx, x0, r2Y, wBase - gapPx * 0.5, barH, 5);
      ctx.fillStyle = s > 0.05 ? `rgba(0, 105, 95, ${lerp(1, 0.28, s)})` : C.sea;
      ctx.fill();

      // Init segment (+7.47 pp)
      roundRect(ctx, x0 + wBase + gapPx * 0.5, r2Y, wInit - gapPx, barH, s > 0.2 ? 4 : 0);
      ctx.fillStyle = s > 0.05 ? `rgba(37, 56, 88, ${lerp(0, 0.78, s)})` : C.sea;
      ctx.fill();
      if (s < 0.99) {
        roundRect(ctx, x0 + wBase, r2Y, wInit, barH, 0);
        ctx.fillStyle = `rgba(0, 105, 95, ${1 - s})`;
        ctx.fill();
      }

      // RL segment (+2.91 pp)
      roundRect(ctx, x0 + wBase + wInit + gapPx * 0.5, r2Y, wRL - gapPx * 0.5, barH, 5);
      ctx.fillStyle = C.sea;
      ctx.fill();

      // Total value label
      ctx.fillStyle = C.sea;
      ctx.font = '700 12.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('43.68%', xVal(43.68) + 10, r2Y + 22);

      // Headline +10.38 pp bracket (fades out when decomposed)
      if (1 - s > 0.04) {
        ctx.save();
        ctx.globalAlpha = alpha * (1 - s);
        const bx1 = xVal(33.30), bx2 = xVal(43.68), by = r2Y - 14;
        ctx.beginPath();
        ctx.moveTo(bx1, by + 6); ctx.lineTo(bx1, by); ctx.lineTo(bx2, by); ctx.lineTo(bx2, by + 6);
        ctx.strokeStyle = C.sea;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = C.sea;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+10.38 pp [9.64, 11.46]', (bx1 + bx2) / 2, by - 6);
        ctx.restore();
      }

      // Decomposed labels (+7.47 init, +2.91 RL)
      if (s > 0.08) {
        ctx.save();
        ctx.globalAlpha = alpha * s;
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+7.47 pp at init (72%)', xVal(33.30) + wInit / 2, r2Y + 21);
        ctx.fillText('+2.91 RL', xVal(40.77) + wRL / 2, r2Y + 21);
        ctx.restore();
      }

      // Row 3: Reference controls (Untrained A0, SFT, Stronger Prompt) when showControls > 0
      const cA = state.showControls;
      if (cA > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha * cA;
        const r3Y = 204;
        ctx.fillStyle = C.muted;
        ctx.font = '600 12px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('Non-RL visible baselines', x0 - 16, r3Y + 18);

        // Track bar up to Prompt 41.52%
        roundRect(ctx, x0, r3Y + 4, xVal(41.52) - x0, 20, 4);
        ctx.fillStyle = '#e2e8f0';
        ctx.fill();

        const markers = [
          { label: 'A₀ init 40.78%', val: 40.78, dy: -8, col: C.navy },
          { label: 'SFT 41.29%', val: 41.29, dy: 38, col: '#475569' },
          { label: 'Prompt 41.52%', val: 41.52, dy: -8, col: C.amber }
        ];
        markers.forEach((m, i) => {
          const mx = xVal(m.val);
          ctx.beginPath();
          ctx.moveTo(mx, r3Y);
          ctx.lineTo(mx, r3Y + 28);
          ctx.strokeStyle = m.col;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          ctx.fillStyle = m.col;
          ctx.font = '600 10.5px "JetBrains Mono", monospace';
          ctx.textAlign = i === 0 ? 'right' : (i === 2 ? 'left' : 'center');
          const tx = i === 0 ? mx - 5 : (i === 2 ? mx + 6 : mx);
          ctx.fillText(m.label, tx, r3Y + m.dy);
        });
        ctx.restore();
      }

      // Row 4: Crossed inference access (Trained B hidden 33.78% -> B visible 40.56% vs A 43.68%)
      const xA = state.showCrossed;
      if (xA > 0.02) {
        ctx.save();
        ctx.globalAlpha = alpha * xA;
        const r4Y = 278;
        const bCur = lerp(33.78, 40.56, easeOutCubic(xA));

        ctx.fillStyle = C.rust;
        ctx.font = '700 12.5px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('Trained B + visible at inference', x0 - 16, r4Y + 22);

        // Hidden B ghost baseline (33.78%)
        roundRect(ctx, x0, r4Y, xVal(33.78) - x0, barH, 5);
        ctx.fillStyle = 'rgba(157, 69, 22, 0.35)';
        ctx.fill();

        // Inference-access jump (+6.77 pp)
        const jumpW = Math.max(0, xVal(bCur) - xVal(33.78));
        roundRect(ctx, xVal(33.78), r4Y, jumpW, barH, 4);
        ctx.fillStyle = '#d97706';
        ctx.fill();

        if (jumpW > 95) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 11px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('+6.77 pp inference access', xVal(33.78) + jumpW / 2, r4Y + 21);
        }

        ctx.fillStyle = C.rust;
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${bCur.toFixed(2)}%`, xVal(bCur) + 10, r4Y + 22);

        // +3.13 pp bracket between B_visible (40.56) and A_visible (43.68)
        const gx1 = xVal(40.56), gx2 = xVal(43.68);
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(gx2, r2Y + barH + 2);
        ctx.lineTo(gx2, r4Y + barH);
        ctx.strokeStyle = C.sea;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.setLineDash([]);

        // Bracket bar between gx1 and gx2 above Row 4
        const brY = r4Y - 12;
        ctx.beginPath();
        ctx.moveTo(gx1, brY + 6); ctx.lineTo(gx1, brY); ctx.lineTo(gx2, brY); ctx.lineTo(gx2, brY + 6);
        ctx.strokeStyle = C.sea;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = C.sea;
        ctx.font = '700 11.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+3.13 pp [2.75, 3.63]', (gx1 + gx2) / 2, brY - 5);
        ctx.restore();
      }

      ctx.restore();
    }

    /* View 4: Cross-Model Trajectories (2Wiki vs MuSiQue, Qwen3-8B reader) */
    function drawModelsView(alpha) {
      if (alpha < 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;

      const prog = easeOutCubic(state.modelProgress);

      const panels = [
        {
          title: '2WikiMultiHopQA (n = 12,576) — gap widens',
          xMin: 30, xMax: 49, ticks: [32, 36, 40, 44, 48],
          ox: 135, width: 320,
          rows: [
            { name: 'Qwen3-8B', a0: 40.78, a1: 43.68, b0: 33.46, b1: 33.78, dd: '+2.58', neg: false },
            { name: 'Llama-3.1-8B', a0: 36.45, a1: 44.66, b0: 33.41, b1: 34.53, dd: '+7.10', neg: false },
            { name: 'Qwen3.5-9B', a0: 43.05, a1: 44.50, b0: 33.18, b1: 33.99, dd: '+0.64', neg: false }
          ]
        },
        {
          title: 'MuSiQue-Ans (n = 2,417) — Qwen3.5 reversal',
          xMin: 9, xMax: 26, ticks: [10, 14, 18, 22, 26],
          ox: 575, width: 325,
          rows: [
            { name: 'Qwen3-8B', a0: 15.43, a1: 20.77, b0: 11.42, b1: 12.26, dd: '+4.50', neg: false },
            { name: 'Llama-3.1-8B', a0: 16.38, a1: 21.36, b0: 12.78, b1: 15.83, dd: '+1.93', neg: false },
            { name: 'Qwen3.5-9B', a0: 19.20, a1: 20.88, b0: 11.38, b1: 15.63, dd: '−2.57', neg: true }
          ]
        }
      ];

      // Legend top center
      ctx.font = '600 11.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = C.sea;
      ctx.beginPath(); ctx.arc(285, 22, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillText('Writer A visible (A₀ → A₂₅₆)', 296, 26);

      ctx.fillStyle = C.rust;
      ctx.beginPath(); ctx.arc(500, 22, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillText('Writer B blind (B₀ → B₂₅₆)', 511, 26);

      panels.forEach((p, pIdx) => {
        const xMap = (v) => p.ox + ((v - p.xMin) / (p.xMax - p.xMin)) * p.width;

        ctx.fillStyle = C.ink;
        ctx.font = '700 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(p.title, p.ox + p.width / 2, 54);

        // Gridlines
        p.ticks.forEach(tk => {
          const tx = xMap(tk);
          ctx.beginPath();
          ctx.moveTo(tx, 70);
          ctx.lineTo(tx, 336);
          ctx.strokeStyle = C.rule;
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = C.muted;
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${tk}%`, tx, 355);
        });

        p.rows.forEach((r, idx) => {
          const yCenter = 114 + idx * 88;
          const yA = yCenter - 13;
          const yB = yCenter + 15;

          // Subtle highlight box for Qwen3.5 reversal on MuSiQue
          if (r.neg) {
            roundRect(ctx, p.ox - 8, yCenter - 34, p.width + 18, 70, 8);
            ctx.fillStyle = C.rustSoft;
            ctx.fill();
            ctx.strokeStyle = C.rustBorder;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          }

          // Row label (only on left panel + compact on right)
          if (pIdx === 0) {
            ctx.fillStyle = C.ink;
            ctx.font = '700 12.5px Inter, sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(r.name, p.ox - 16, yCenter + 4);
          } else {
            ctx.fillStyle = r.neg ? C.rust : C.muted;
            ctx.font = '700 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`ΔD ${r.dd}`, p.ox - 14, yCenter + 4);
          }

          // Animated positions
          const ax0 = xMap(r.a0), ax1 = xMap(lerp(r.a0, r.a1, prog));
          const bx0 = xMap(r.b0), bx1 = xMap(lerp(r.b0, r.b1, prog));

          // Vertical gap band between current B and A
          const gapLo = Math.min(ax1, bx1), gapHi = Math.max(ax1, bx1);
          ctx.fillStyle = r.neg ? 'rgba(157, 69, 22, 0.08)' : 'rgba(0, 105, 95, 0.07)';
          ctx.fillRect(gapLo, yA, gapHi - gapLo, yB - yA);

          // Trajectory A (hollow A0 -> filled A256)
          ctx.beginPath();
          ctx.moveTo(ax0, yA); ctx.lineTo(ax1, yA);
          ctx.strokeStyle = C.sea;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.beginPath(); ctx.arc(ax0, yA, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff'; ctx.fill();
          ctx.strokeStyle = C.sea; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath(); ctx.arc(ax1, yA, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = C.sea; ctx.fill();

          // Trajectory B (hollow B0 -> filled B256)
          ctx.beginPath();
          ctx.moveTo(bx0, yB); ctx.lineTo(bx1, yB);
          ctx.strokeStyle = C.rust;
          ctx.lineWidth = 2.6;
          ctx.stroke();
          ctx.beginPath(); ctx.arc(bx0, yB, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff'; ctx.fill();
          ctx.strokeStyle = C.rust; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.beginPath(); ctx.arc(bx1, yB, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = C.rust; ctx.fill();

          // Numeric delta annotations
          ctx.font = '600 10.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillStyle = C.sea;
          ctx.fillText(`${lerp(r.a0, r.a1, prog).toFixed(1)}% (+${(r.a1 - r.a0).toFixed(2)})`, ax1 + 9, yA + 4);
          ctx.fillStyle = C.rust;
          ctx.fillText(`${lerp(r.b0, r.b1, prog).toFixed(1)}% (+${(r.b1 - r.b0).toFixed(2)})`, bx1 + 9, yB + 4);

          if (pIdx === 0) {
            ctx.fillStyle = C.sea;
            ctx.font = '700 10.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'right';
            ctx.fillText(`ΔD ${r.dd}`, p.ox - 16, yCenter + 20);
          }
        });
      });

      ctx.fillStyle = C.muted;
      ctx.font = '500 11.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Hollow circle = initialization (batch 0) · Solid circle = final RL checkpoint (batch 256) · Frozen Qwen3-8B reader', W / 2, 388);
      ctx.restore();
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const spd = REDUCED_MOTION ? 1 : Math.min(1, dt * 7.2);

      const tSplit = (activeView === 'decompose' || activeView === 'crossed') ? 1 : 0;
      const tControls = (activeView === 'decompose' || activeView === 'crossed') ? 1 : 0;
      const tCrossed = (activeView === 'crossed') ? 1 : 0;
      const tModels = (activeView === 'models') ? 1 : 0;

      state.splitFrac = lerp(state.splitFrac, tSplit, spd);
      state.showControls = lerp(state.showControls, tControls, spd);
      state.showCrossed = lerp(state.showCrossed, tCrossed, spd);
      state.modelsView = lerp(state.modelsView, tModels, spd);
      if (activeView === 'models') {
        state.modelProgress = Math.min(1, state.modelProgress + (REDUCED_MOTION ? 1 : dt * 1.15));
      }

      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, W, H);

      drawBarsView(1 - state.modelsView);
      drawModelsView(state.modelsView);

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  /* ---- Bootstrap on DOMContentLoaded ---- */
  document.addEventListener('DOMContentLoaded', () => {
    if (window.renderMathInElement) {
      renderMathInElement(document.body, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false }
        ],
        throwOnError: false
      });
    }

    const bar = document.getElementById('progressBar');
    if (bar) {
      const update = () => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        bar.style.width = max > 0 ? `${Math.min(100, (window.scrollY / max) * 100)}%` : '0%';
      };
      window.addEventListener('scroll', update, { passive: true });
      update();
    }

    initPairedFlowCanvas();
    initDecompExplorerCanvas();
  });
})();
