(() => {
  'use strict';

  /* ── Real repository tree data (exact line counts) ───────────── */
  const REPO_TREE = [
    { id: 'root', depth: 0, last: true, name: 'bloodtree/', kind: 'root', lines: 4901, tag: 'root', desc: 'pure Blood rewrite of Homebrew tree v2.3.2 — zero .c files, zero unsafe', meta: '16 entries · libc only' },
    { id: 'gh', depth: 1, last: false, name: '.github/', kind: 'dir', lines: 92, tag: 'dir', desc: 'GitHub Actions workflows for differential parity & binary releases', meta: '2 workflows' },
    { id: 'wf', depth: 2, last: true, name: 'workflows/', kind: 'dir', lines: 92, tag: 'dir', desc: 'CI & multi-platform release automation', meta: 'ci + release' },
    { id: 'ci', depth: 3, last: false, name: 'ci.yml', kind: 'meta', lines: 36, tag: 'yaml', desc: 'builds bloodtree & runs parity checks on push', meta: '1,134 B' },
    { id: 'rel', depth: 3, last: true, name: 'release.yml', kind: 'meta', lines: 56, tag: 'yaml', desc: 'strips & publishes release tarballs and Homebrew formula updates', meta: '2,118 B' },
    { id: 'gi', depth: 1, last: false, name: '.gitignore', kind: 'meta', lines: 6, tag: 'meta', desc: 'ignores .blood/, build outputs, *.o, and *.tar.gz', meta: '55 B' },
    { id: 'lic', depth: 1, last: false, name: 'LICENSE', kind: 'meta', lines: 21, tag: 'mit', desc: 'MIT © 2026 suwupnil', meta: '1,065 B' },
    { id: 'rdm', depth: 1, last: false, name: 'README.md', kind: 'meta', lines: 66, tag: 'docs', desc: 'install, benchmarks, parity matrix, and module layout', meta: '3,939 B' },
    { id: 'cb', depth: 1, last: false, name: 'concepts_brief.md', kind: 'meta', lines: 62, tag: 'spec', desc: 'measured baselines, zero-lstat design, and trade-offs', meta: '6,046 B' },
    { id: 'cs', depth: 1, last: false, name: 'charset.blood', kind: 'blood', lines: 281, tag: 'blood', desc: 'all 17 unix-tree line-drawing charset tables', meta: '13.5 KB' },
    { id: 'cl', depth: 1, last: false, name: 'color.blood', kind: 'blood', lines: 287, tag: 'blood', desc: 'TREE_COLORS / LS_COLORS / NO_COLOR / CLICOLOR ANSI emitter', meta: '11.4 KB' },
    { id: 'fm', depth: 1, last: false, name: 'format.blood', kind: 'blood', lines: 1035, tag: 'blood', desc: 'plain, JSON (-J), XML (-X), and HTML (-H) renderers', meta: '37.9 KB' },
    { id: 'mn', depth: 1, last: false, name: 'main.blood', kind: 'blood', lines: 137, tag: 'entry', desc: 'entry point, STDDATA_FD, output setup, exit codes', meta: '4.5 KB' },
    { id: 'md', depth: 1, last: false, name: 'model.blood', kind: 'blood', lines: 231, tag: 'blood', desc: 'Entry, Totals, InoSet, and version/size/time sorters', meta: '6.3 KB' },
    { id: 'op', depth: 1, last: false, name: 'options.blood', kind: 'blood', lines: 492, tag: 'blood', desc: 'full CLI flag parser (--opt-toggle, --help, --version)', meta: '27.9 KB' },
    { id: 'pk', depth: 1, last: false, name: 'package.blood', kind: 'blood', lines: 24, tag: 'manifest', desc: 'package manifest & TreeSys libc symbol allowlist', meta: '475 B' },
    { id: 'pt', depth: 1, last: false, name: 'pattern.blood', kind: 'blood', lines: 509, tag: 'blood', desc: 'patmatch, .gitignore stack, and .info comment stack', meta: '17.5 KB' },
    { id: 'sy', depth: 1, last: false, name: 'sys.blood', kind: 'blood', lines: 776, tag: 'blood', desc: 'TreeSys extern service, 256 KiB OutBuf, lazy uid/gid cache', meta: '23.4 KB' },
    { id: 'wk', depth: 1, last: true, name: 'walk.blood', kind: 'blood', lines: 980, tag: 'hot path', desc: 'getdents64 + DirFd zero-lstat walker, --fromfile, -R', meta: '40.2 KB' },
  ];

  /* Build parent map for branch illumination */
  const stackByDepth = [];
  const parentMap = new Map();
  REPO_TREE.forEach((node) => {
    if (node.depth > 0) {
      parentMap.set(node.id, stackByDepth[node.depth - 1]);
    }
    stackByDepth[node.depth] = node.id;
  });

  const CHARSETS = {
    utf8: { label: 'utf-8', pipe: '│   ', space: '    ', tee: '├── ', elbow: '└── ' },
    ascii: { label: 'ascii', pipe: '|   ', space: '    ', tee: '|-- ', elbow: '`-- ' },
    ibm: { label: 'ibm-pc', pipe: '║   ', space: '    ', tee: '╠══ ', elbow: '╚══ ' },
    ansi: { label: 'ansi', pipe: '┃   ', space: '    ', tee: '┣━━ ', elbow: '┗━━ ' },
  };
  let activeCharset = 'utf8';

  function computePrefix(idx, csKey) {
    const cs = CHARSETS[csKey];
    const node = REPO_TREE[idx];
    if (node.depth === 0) return '';
    const parts = [];
    for (let d = 1; d < node.depth; d++) {
      // Find next sibling at depth d after idx to know if vertical bar continues
      let hasMore = false;
      for (let j = idx + 1; j < REPO_TREE.length; j++) {
        if (REPO_TREE[j].depth < d) break;
        if (REPO_TREE[j].depth === d) {
          hasMore = true;
          break;
        }
      }
      parts.push(hasMore ? cs.pipe : cs.space);
    }
    parts.push(node.last ? cs.elbow : cs.tee);
    return parts.join('');
  }

  /* ── Web Audio Flash Synth (optional, click-safe) ─────────────── */
  let soundEnabled = true;
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playFlashSfx() {
    if (!soundEnabled) return;
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Punchy low sub thump
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.19);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // Crisp phosphor noise burst
    const bufLen = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 2.4);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.14);
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  function playTickSfx(freq = 640) {
    if (!soundEnabled) return;
    const ctx = ensureAudio();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.04);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /* ── Render Tree DOM ─────────────────────────────────────────── */
  const treePortal = document.getElementById('treePortal');
  const treeBody = document.getElementById('treeBody');
  const flashTiming = document.getElementById('flashTiming');
  const inspTag = document.getElementById('inspTag');
  const inspDesc = document.getElementById('inspDesc');
  const inspMeta = document.getElementById('inspMeta');
  const activeCharsetLabel = document.getElementById('activeCharsetLabel');
  const maxLines = 1035;

  const rowEls = new Map();

  function formatNameHtml(name) {
    if (name.endsWith('.blood')) {
      return `${name.slice(0, -6)}<span class="t-ext">.blood</span>`;
    }
    return name;
  }

  function renderTreeRows() {
    treeBody.innerHTML = '';
    rowEls.clear();
    REPO_TREE.forEach((node, idx) => {
      const row = document.createElement('div');
      row.className = `t-row is-${node.kind}`;
      row.setAttribute('role', 'treeitem');
      row.dataset.id = node.id;

      const prefix = computePrefix(idx, activeCharset);
      const barPct = node.kind === 'root' ? 100 : Math.max(4, Math.round((node.lines / maxLines) * 100));

      row.innerHTML = `
        <span class="t-left"><span class="t-branch">${prefix}</span><span class="t-name">${formatNameHtml(node.name)}</span></span>
        <span class="t-meta">
          <span class="t-lines">${node.kind === 'root' ? '4,901 loc' : `${node.lines} loc`}</span>
          <span class="t-bar" aria-hidden="true"><i style="width:${barPct}%"></i></span>
        </span>
      `;

      row.addEventListener('mouseenter', () => highlightNode(node));
      row.addEventListener('click', () => {
        highlightNode(node);
        spawnBurstAtElement(row, 14);
        playTickSfx(780);
      });

      treeBody.appendChild(row);
      rowEls.set(node.id, row);
    });
  }

  function highlightNode(node) {
    rowEls.forEach((el) => {
      el.classList.remove('is-ancestor', 'is-selected');
    });
    const el = rowEls.get(node.id);
    if (el) el.classList.add('is-selected');

    let cur = parentMap.get(node.id);
    while (cur) {
      const pEl = rowEls.get(cur);
      if (pEl) pEl.classList.add('is-ancestor');
      cur = parentMap.get(cur);
    }

    inspTag.textContent = node.tag;
    inspDesc.textContent = node.desc;
    inspMeta.textContent = `${node.meta} · ${node.lines.toLocaleString()} loc`;
  }

  /* ── FX Canvas: Shockwaves, Lightning Trails, Ember Sparks ───── */
  const fxCanvas = document.getElementById('treeFxCanvas');
  const fxCtx = fxCanvas.getContext('2d');
  let fxW = 0;
  let fxH = 0;
  const particles = [];
  const rings = [];
  const bolts = [];

  function resizeFx() {
    const rect = treePortal.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxW = rect.width;
    fxH = rect.height;
    fxCanvas.width = Math.max(1, Math.floor(fxW * dpr));
    fxCanvas.height = Math.max(1, Math.floor(fxH * dpr));
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnBurst(x, y, count = 34, speedMul = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (1.4 + Math.random() * 5.8) * speedMul;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 0.6,
        life: 1,
        decay: 0.018 + Math.random() * 0.032,
        size: 1.1 + Math.random() * 2.4,
        hot: Math.random() > 0.55,
      });
    }
  }

  function spawnBurstAtElement(el, count = 16) {
    const pRect = treePortal.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    spawnBurst(eRect.left - pRect.left + Math.min(eRect.width * 0.35, 110), eRect.top - pRect.top + eRect.height / 2, count, 0.85);
  }

  function spawnFlashBolt(x1, y1, x2, y2) {
    const segs = 7;
    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 14,
      });
    }
    pts.push({ x: x2, y: y2 });
    bolts.push({ pts, life: 1, decay: 0.07 + Math.random() * 0.04 });
  }

  let fxRaf = null;
  function tickFx() {
    fxCtx.clearRect(0, 0, fxW, fxH);

    // Shockwave rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.radius += r.speed;
      r.life -= r.decay;
      if (r.life <= 0) {
        rings.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      fxCtx.strokeStyle = `rgba(255, ${Math.floor(80 + 160 * r.life)}, ${Math.floor(100 + 140 * r.life)}, ${r.life * 0.85})`;
      fxCtx.lineWidth = 2.8 * r.life;
      fxCtx.shadowColor = '#ff2948';
      fxCtx.shadowBlur = 22;
      fxCtx.stroke();
      fxCtx.restore();
    }

    // Crimson lightning bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= b.decay;
      if (b.life <= 0) {
        bolts.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.beginPath();
      b.pts.forEach((p, idx) => (idx === 0 ? fxCtx.moveTo(p.x, p.y) : fxCtx.lineTo(p.x, p.y)));
      fxCtx.strokeStyle = `rgba(255, 220, 228, ${b.life})`;
      fxCtx.lineWidth = 2.2 * b.life;
      fxCtx.shadowColor = '#ff2444';
      fxCtx.shadowBlur = 18;
      fxCtx.stroke();
      fxCtx.restore();
    }

    // Sparks & embers
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy = p.vy * 0.96 + 0.04;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      fxCtx.fillStyle = p.hot
        ? `rgba(255, 232, 236, ${p.life})`
        : `rgba(255, 42, 74, ${p.life})`;
      fxCtx.shadowColor = '#ff2948';
      fxCtx.shadowBlur = 12;
      fxCtx.fill();
      fxCtx.restore();
    }

    if (particles.length || rings.length || bolts.length) {
      fxRaf = requestAnimationFrame(tickFx);
    } else {
      fxRaf = null;
    }
  }

  function ensureFxLoop() {
    if (!fxRaf) fxRaf = requestAnimationFrame(tickFx);
  }

  /* ── Instant Flash Load Sequence ─────────────────────────────── */
  let flashTimers = [];

  function triggerTreeFlash({ withSound = false } = {}) {
    flashTimers.forEach((t) => clearTimeout(t));
    flashTimers = [];

    resizeFx();

    // Reset portal flash animation
    treePortal.classList.remove('is-flashing');
    void treePortal.offsetWidth;
    treePortal.classList.add('is-flashing');

    // Reset all rows to hidden pre-flash state
    rowEls.forEach((el) => {
      el.classList.remove('is-lit');
      el.style.opacity = '0';
    });

    // Blood drop kick
    const drop = document.getElementById('bloodDrop');
    if (drop) {
      drop.classList.remove('is-kicking');
      void drop.offsetWidth;
      drop.classList.add('is-kicking');
    }

    if (withSound) playFlashSfx();

    // Fire twin shockwaves + lightning + sparks from root
    rings.push({ x: 70, y: 108, radius: 6, speed: 18, life: 1, decay: 0.032 });
    rings.push({ x: 70, y: 108, radius: 2, speed: 11, life: 0.9, decay: 0.025 });
    spawnBurst(70, 108, 46, 1.35);
    spawnFlashBolt(64, 96, fxW * 0.78, 128);
    spawnFlashBolt(64, 96, fxW * 0.42, fxH * 0.76);
    spawnFlashBolt(fxW * 0.24, fxH * 0.22, fxW * 0.88, fxH * 0.62);
    ensureFxLoop();

    // Animate timing counter rapidly to 0.42 ms
    const targetMs = 0.42;
    const tStart = performance.now();
    const totalCascadeMs = 210;

    function updateCounter() {
      const elapsed = performance.now() - tStart;
      const frac = Math.min(1, elapsed / totalCascadeMs);
      flashTiming.textContent = `${(targetMs * frac).toFixed(2)} ms`;
      if (frac < 1) requestAnimationFrame(updateCounter);
    }
    requestAnimationFrame(updateCounter);

    // Blistering instant cascade across every row (~210ms total)
    REPO_TREE.forEach((node, idx) => {
      const delay = idx === 0 ? 0 : Math.floor((idx / REPO_TREE.length) * totalCascadeMs);
      const timer = setTimeout(() => {
        const el = rowEls.get(node.id);
        if (!el) return;
        el.style.opacity = '';
        el.classList.add('is-lit');
        if (idx % 4 === 0 || idx === REPO_TREE.length - 1) {
          spawnBurstAtElement(el, 8);
          ensureFxLoop();
        }
      }, delay);
      flashTimers.push(timer);
    });
  }

  /* ── Ambient Ink Field Canvas (blood-lang.org hero vibe) ─────── */
  const ambientCanvas = document.getElementById('ambientCanvas');
  const aCtx = ambientCanvas.getContext('2d');
  const motes = Array.from({ length: 28 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 0.7 + Math.random() * 1.8,
    vx: (Math.random() - 0.5) * 0.00018,
    vy: -0.00008 - Math.random() * 0.00022,
    a: 0.08 + Math.random() * 0.24,
  }));

  function resizeAmbient() {
    const hero = ambientCanvas.parentElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    ambientCanvas.width = Math.max(1, Math.floor(hero.clientWidth * dpr));
    ambientCanvas.height = Math.max(1, Math.floor(hero.clientHeight * dpr));
    aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawAmbient() {
    const w = ambientCanvas.parentElement.clientWidth;
    const h = ambientCanvas.parentElement.clientHeight;
    aCtx.clearRect(0, 0, w, h);

    // Subtle crimson aura behind right-side tree portal
    const grad = aCtx.createRadialGradient(w * 0.74, h * 0.48, 20, w * 0.74, h * 0.48, Math.max(w * 0.42, 260));
    grad.addColorStop(0, 'rgba(220, 31, 58, 0.14)');
    grad.addColorStop(0.5, 'rgba(180, 20, 46, 0.04)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, w, h);

    motes.forEach((m) => {
      m.x += m.vx;
      m.y += m.vy;
      if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
      if (m.x < -0.05) m.x = 1.05;
      if (m.x > 1.05) m.x = -0.05;
      aCtx.beginPath();
      aCtx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
      aCtx.fillStyle = `rgba(220, 31, 58, ${m.a})`;
      aCtx.fill();
    });
    requestAnimationFrame(drawAmbient);
  }

  /* ── Install Tabs & Copy Button ──────────────────────────────── */
  const INSTALL_CMDS = {
    brew: 'brew install suwupnil/tap/bloodtree',
    source: 'git clone https://github.com/suwupnil/bloodtree.git && cd bloodtree && blood build --release --lto full bloodtree.main -o bloodtree',
    agent: 'Install bloodtree from https://github.com/suwupnil/bloodtree and verify it matches tree --version.',
  };
  let activeInstallTab = 'brew';
  const cmdText = document.getElementById('cmdText');
  const copyBtn = document.getElementById('copyBtn');
  const copyLabel = document.getElementById('copyLabelText');

  document.querySelectorAll('.bs-tabs [role="tab"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeInstallTab = btn.dataset.tab;
      document.querySelectorAll('.bs-tabs [role="tab"]').forEach((b) => {
        const current = b === btn;
        b.toggleAttribute('data-current', current);
        b.setAttribute('aria-selected', String(current));
      });
      const prefix = activeInstallTab === 'agent' ? '' : '<span class="bs-prompt">$</span>';
      cmdText.innerHTML = `${prefix}${INSTALL_CMDS[activeInstallTab]}`;
      copyBtn.removeAttribute('data-copied');
      copyLabel.textContent = 'copy';
      playTickSfx(520);
    });
  });

  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_CMDS[activeInstallTab]);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
    copyBtn.setAttribute('data-copied', 'true');
    copyLabel.textContent = 'copied';
    playTickSfx(880);
    setTimeout(() => {
      copyBtn.removeAttribute('data-copied');
      copyLabel.textContent = 'copy';
    }, 1500);
  });

  /* ── Benchmarks (real Apple M3 macOS runs, no pathnames) ─────── */
  const BENCHMARKS = [
    { cmd: '28,117 dirs, 226,414 files (-a)', meta: '254,533 lines · 21.35 MB', c: 6148.5, b: 2156.2, speedup: '2.85×' },
    { cmd: '25,984 dirs, 221,409 files', meta: '247,395 lines · 20.81 MB', c: 4546.4, b: 2021.7, speedup: '2.25×' },
    { cmd: '25,984 dirs (-d)', meta: '25,986 lines · 1.67 MB', c: 5897.7, b: 2625.5, speedup: '2.25×' },
    { cmd: '890 dirs, 19,268 files', meta: '20,160 lines · 0.97 MB', c: 281.6, b: 140.8, speedup: '2.00×' },
    { cmd: '16,671 dirs, 25,969 files', meta: '42,642 lines · 2.87 MB', c: 655.7, b: 403.5, speedup: '1.63×' },
    { cmd: '5,079 dirs, 26,391 files (-a)', meta: '31,472 lines · 2.36 MB', c: 373.7, b: 252.7, speedup: '1.48×' },
    { cmd: '25,984 dirs, 221,409 files (-p -s)', meta: '247,395 lines · 26.94 MB', c: 8450.8, b: 6697.7, speedup: '1.26×' },
    { cmd: '25,984 dirs, 221,409 files (--du)', meta: '247,395 lines · 24.34 MB', c: 8933.4, b: 8570.2, speedup: '1.04×' },
    { cmd: '25,984 dirs, 221,409 files (-J)', meta: '272,684 lines · 23.08 MB', c: 7876.7, b: 7598.7, speedup: '1.04×' },
  ];

  const benchList = document.getElementById('benchList');
  BENCHMARKS.forEach((row) => {
    const max = Math.max(row.c, row.b);
    const pct = (v) => `${Math.max(4, Math.round((v / max) * 100))}%`;
    const fmtMs = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} s` : `${v.toFixed(1)} ms`);
    const el = document.createElement('div');
    el.className = 'bench-item';
    el.innerHTML = `
      <div class="bench-head">
        <div>
          <span class="bench-cmd">${row.cmd}</span>
          <span class="bench-sub">${row.meta}</span>
        </div>
        <span class="bench-speedup">${row.speedup}</span>
      </div>
      <div class="bench-bars">
        <div class="bar-row"><span>bloodtree</span><div class="bar-track"><div class="bar-fill is-blood" style="width:${pct(row.b)}"></div></div><span class="bar-val is-blood">${fmtMs(row.b)}</span></div>
        <div class="bar-row"><span>C tree</span><div class="bar-track"><div class="bar-fill is-c" style="width:${pct(row.c)}"></div></div><span class="bar-val">${fmtMs(row.c)}</span></div>
      </div>
    `;
    benchList.appendChild(el);
  });

  /* ── Output Format Switcher ──────────────────────────────────── */
  const FORMATS = {
    plain: {
      flag: 'bloodtree -L 1 --noreport .',
      html: `<span class="c-red">.</span>
<span class="c-dim">├──</span> charset.blood
<span class="c-dim">├──</span> color.blood
<span class="c-dim">├──</span> format.blood
<span class="c-dim">├──</span> main.blood
<span class="c-dim">├──</span> model.blood
<span class="c-dim">├──</span> options.blood
<span class="c-dim">├──</span> package.blood
<span class="c-dim">├──</span> pattern.blood
<span class="c-dim">├──</span> sys.blood
<span class="c-dim">└──</span> walk.blood`,
    },
    json: {
      flag: 'bloodtree -J -L 1 .',
      html: `[
  {<span class="c-key">"type"</span>:<span class="c-str">"directory"</span>,<span class="c-key">"name"</span>:<span class="c-str">"."</span>,<span class="c-key">"contents"</span>:[
    {<span class="c-key">"type"</span>:<span class="c-str">"file"</span>,<span class="c-key">"name"</span>:<span class="c-str">"charset.blood"</span>},
    {<span class="c-key">"type"</span>:<span class="c-str">"file"</span>,<span class="c-key">"name"</span>:<span class="c-str">"format.blood"</span>},
    {<span class="c-key">"type"</span>:<span class="c-str">"file"</span>,<span class="c-key">"name"</span>:<span class="c-str">"main.blood"</span>},
    {<span class="c-key">"type"</span>:<span class="c-str">"file"</span>,<span class="c-key">"name"</span>:<span class="c-str">"walk.blood"</span>}
  ]}
,
  {<span class="c-key">"type"</span>:<span class="c-str">"report"</span>,<span class="c-key">"directories"</span>:<span class="c-red">0</span>,<span class="c-key">"files"</span>:<span class="c-red">13</span>}
]`,
    },
    xml: {
      flag: 'bloodtree -X -L 1 .',
      html: `<span class="c-dim">&lt;?xml version="1.0" encoding="UTF-8"?&gt;</span>
<span class="c-red">&lt;tree&gt;</span>
  &lt;directory name=<span class="c-str">"."</span>&gt;
    &lt;file name=<span class="c-str">"charset.blood"</span>&gt;&lt;/file&gt;
    &lt;file name=<span class="c-str">"format.blood"</span>&gt;&lt;/file&gt;
    &lt;file name=<span class="c-str">"main.blood"</span>&gt;&lt;/file&gt;
    &lt;file name=<span class="c-str">"walk.blood"</span>&gt;&lt;/file&gt;
  &lt;/directory&gt;
  &lt;report&gt;&lt;directories&gt;0&lt;/directories&gt;&lt;files&gt;13&lt;/files&gt;&lt;/report&gt;
<span class="c-red">&lt;/tree&gt;</span>`,
    },
    html: {
      flag: 'bloodtree -H . -T "bloodtree" -L 1 .',
      html: `<span class="c-dim">&lt;!DOCTYPE html&gt;</span>
&lt;html&gt;
&lt;head&gt;&lt;title&gt;<span class="c-str">bloodtree</span>&lt;/title&gt;&lt;/head&gt;
&lt;body&gt;
  &lt;h1&gt;<span class="c-red">bloodtree</span>&lt;/h1&gt;&lt;p&gt;
  &lt;a href=<span class="c-str">"."</span>&gt;.&lt;/a&gt;&lt;br&gt;
  ├── &lt;a href=<span class="c-str">"./main.blood"</span>&gt;main.blood&lt;/a&gt;&lt;br&gt;
  └── &lt;a href=<span class="c-str">"./walk.blood"</span>&gt;walk.blood&lt;/a&gt;&lt;br&gt;
&lt;/body&gt;&lt;/html&gt;`,
    },
  };

  const fmtFlag = document.getElementById('fmtFlag');
  const fmtCode = document.getElementById('fmtCode');
  function setFmt(key) {
    fmtFlag.textContent = FORMATS[key].flag;
    fmtCode.innerHTML = FORMATS[key].html;
    document.querySelectorAll('.fmt-tab').forEach((b) => {
      b.dataset.active = String(b.dataset.fmt === key);
    });
  }
  document.querySelectorAll('.fmt-tab').forEach((b) => {
    b.addEventListener('click', () => {
      setFmt(b.dataset.fmt);
      playTickSfx(600);
    });
  });

  /* ── Charset Buttons ─────────────────────────────────────────── */
  document.querySelectorAll('.tree-cs-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCharset = btn.dataset.cs;
      activeCharsetLabel.textContent = CHARSETS[activeCharset].label;
      document.querySelectorAll('.tree-cs-btn').forEach((b) => {
        b.dataset.active = String(b === btn);
      });
      renderTreeRows();
      triggerTreeFlash({ withSound: true });
    });
  });

  /* ── Wire Controls ───────────────────────────────────────────── */
  document.getElementById('replayFlashBtn').addEventListener('click', () => {
    triggerTreeFlash({ withSound: true });
  });
  document.getElementById('cornerFlash').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    triggerTreeFlash({ withSound: true });
  });
  document.getElementById('bloodDrop').addEventListener('click', (e) => {
    e.preventDefault();
    triggerTreeFlash({ withSound: true });
  });

  const soundToggle = document.getElementById('soundToggle');
  const soundIcon = document.getElementById('soundIcon');
  soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.dataset.muted = String(!soundEnabled);
    soundToggle.setAttribute('aria-pressed', String(soundEnabled));
    soundToggle.title = soundEnabled ? 'Sound on (click to mute)' : 'Sound muted (click to unmute)';
    soundIcon.innerHTML = soundEnabled
      ? `<path d="M2.5 6.2h2.6L8.5 3.4v9.2L5.1 9.8H2.5z"></path><path d="M10.8 5.9a2.8 2.8 0 0 1 0 4.2"></path><path d="M12.7 4.2a5.2 5.2 0 0 1 0 7.6"></path>`
      : `<path d="M2.5 6.2h2.6L8.5 3.4v9.2L5.1 9.8H2.5z"></path><path d="M11 6l4 4M15 6l-4 4"></path>`;
    if (soundEnabled) playTickSfx(740);
  });

  /* ── Subtle Scroll Reveals ───────────────────────────────────── */
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

  /* ── Boot ────────────────────────────────────────────────────── */
  window.addEventListener('resize', () => {
    resizeFx();
    resizeAmbient();
  });

  renderTreeRows();
  setFmt('plain');
  resizeAmbient();
  drawAmbient();

  // Trigger the signature instant-flash file tree right as the page loads
  requestAnimationFrame(() => {
    triggerTreeFlash({ withSound: false });
  });
})();
