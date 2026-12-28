(() => {
  'use strict';

  // =========================================================================
  // Constants & Jewel Palette
  // =========================================================================

  const JEWEL_COLORS = [
    '#f5b731', // Amber Gold
    '#ef4444', // Ruby
    '#3b82f6', // Sapphire
    '#10b981', // Emerald
    '#a855f7', // Amethyst
    '#ec4899', // Rose
    '#06b6d4', // Frost Cyan
  ];

  const STORAGE_BEST_KEY = 'frostLeafZen_rushBest';
  const RUSH_DURATION = 30.0;
  const COMBO_WINDOW = 1.2;
  const MAX_COMBO = 5;
  const GOLDEN_RESPAWN_INTERVAL = 3.5;

  // =========================================================================
  // DOM References
  // =========================================================================

  const gameStage = document.getElementById('game-stage');
  const canvas = document.getElementById('frost-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });

  const cameraOverlay = document.getElementById('camera-roll-overlay');
  const topHud = document.getElementById('top-hud');
  const paletteBar = document.getElementById('palette-bar');

  const btnModeZen = document.getElementById('btn-mode-zen');
  const btnModeRush = document.getElementById('btn-mode-rush');
  const zenStatsEl = document.getElementById('zen-stats');
  const zenProgressText = document.getElementById('zen-progress-text');

  const rushStatsEl = document.getElementById('rush-stats');
  const rushScoreEl = document.getElementById('rush-score');
  const rushTimerEl = document.getElementById('rush-timer');
  const rushComboEl = document.getElementById('rush-combo');
  const rushBestEl = document.getElementById('rush-best');
  const timerMetricEl = rushTimerEl ? rushTimerEl.closest('.timer-metric') : null;
  const comboMetricEl = rushComboEl ? rushComboEl.closest('.combo-metric') : null;

  const btnSave = document.getElementById('btn-save');
  const btnMute = document.getElementById('btn-mute');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');

  const zenBanner = document.getElementById('zen-complete-banner');
  const btnZenSave = document.getElementById('btn-zen-save');
  const btnZenNew = document.getElementById('btn-zen-new');
  const btnZenDismiss = document.getElementById('btn-zen-dismiss');
  const toastMsg = document.getElementById('toast-msg');

  const rushModal = document.getElementById('rush-modal');
  const rushNewBestBadge = document.getElementById('rush-new-best-badge');
  const modalFinalScore = document.getElementById('modal-final-score');
  const modalBestScore = document.getElementById('modal-best-score');
  const modalLeavesLit = document.getElementById('modal-leaves-lit');
  const btnRushAgain = document.getElementById('btn-rush-again');
  const btnRushZen = document.getElementById('btn-rush-zen');

  const swatchButtons = Array.from(document.querySelectorAll('.swatch'));

  // =========================================================================
  // Safe Module Accessors
  // =========================================================================

  function getLeavesAPI() {
    return window.FrostLeaves || null;
  }

  function getAudioAPI() {
    return window.FrostAudio || null;
  }

  function getPullCordAPI() {
    return window.FrostPullCord || null;
  }

  // =========================================================================
  // Application State
  // =========================================================================

  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let hasEnteredGame = false;
  let mode = 'zen'; // 'zen' | 'rush'
  let selectedColor = 'rainbow'; // 'rainbow' or hex string
  let rainbowIndex = 0;

  let leaves = [];
  let zenCompleted = false;

  // Pointer & Gesture State
  let activePointerId = null;
  let isPainting = false;
  let pullingCord = false;
  let lastPointer = null;
  let lastPaintedLeafId = null;

  // Visual Effects State
  const particles = [];
  const popups = [];
  const shimmerQueue = []; // { leaf, triggerAt }

  let shimmerWaveSweep = null; // { progress: 0..1 }
  let frostWipe = null; // { y, prevY, duration, elapsed, onDone }

  // Rush Mode State
  let rushActive = false;
  let rushScore = 0;
  let rushTimeLeft = RUSH_DURATION;
  let rushCombo = 1;
  let rushComboTimer = 0;
  let rushLeavesLit = 0;
  let rushLastTickSec = 6;
  let rushGoldenTimer = 0;
  let rushBestScore = loadBestScore();

  // Animation Loop State
  let simTime = 0;
  let lastFrameTs = 0;
  let toastTimeout = null;

  // =========================================================================
  // Persistence Helpers
  // =========================================================================

  function loadBestScore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_BEST_KEY);
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch (_err) {
      return 0;
    }
  }

  function saveBestScore(score) {
    try {
      window.localStorage.setItem(STORAGE_BEST_KEY, String(score));
    } catch (_err) {
      // Ignore storage quota / privacy errors
    }
  }

  // =========================================================================
  // Canvas Setup & Layout Management
  // =========================================================================

  function initCanvasAndLayout(preserveColors) {
    const prevWidth = width;
    const prevHeight = height;
    const prevLeaves = preserveColors ? leaves : [];

    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const leavesAPI = getLeavesAPI();
    if (leavesAPI && typeof leavesAPI.generateLayout === 'function') {
      const nextLeaves = leavesAPI.generateLayout(width, height) || [];

      // Preserve painted colors across resize by nearest normalized position
      if (preserveColors && prevLeaves.length > 0 && nextLeaves.length > 0 && prevWidth > 0 && prevHeight > 0) {
        const coloredPrev = prevLeaves.filter((l) => l.colorHex);
        if (coloredPrev.length > 0) {
          for (let i = 0; i < nextLeaves.length; i++) {
            const nl = nextLeaves[i];
            const nx = nl.x / width;
            const ny = nl.y / height;
            let bestDist = 0.012; // normalized squared distance threshold
            let matched = null;
            for (let j = 0; j < coloredPrev.length; j++) {
              const pl = coloredPrev[j];
              const dx = nx - pl.x / prevWidth;
              const dy = ny - pl.y / prevHeight;
              const d2 = dx * dx + dy * dy;
              if (d2 < bestDist) {
                bestDist = d2;
                matched = pl;
              }
            }
            if (matched) {
              nl.colorHex = matched.colorHex;
              nl.fillAnim = 1;
              nl.glow = matched.glow || 0;
            }
          }
        }
      }

      leaves = nextLeaves;
    }

    const cordAPI = getPullCordAPI();
    if (cordAPI) {
      if (!preserveColors && typeof cordAPI.init === 'function') {
        cordAPI.init(width, height);
      } else if (typeof cordAPI.resize === 'function') {
        cordAPI.resize(width, height);
      } else if (typeof cordAPI.init === 'function') {
        cordAPI.init(width, height);
      }
    }

    updateZenHud();
  }

  let resizeTimer = null;
  function handleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const wDiff = Math.abs(window.innerWidth - width);
      const hDiff = Math.abs(window.innerHeight - height);
      if (wDiff < 2 && hDiff < 48) {
        // Ignore tiny mobile URL-bar jitter when width hasn't changed
        return;
      }
      initCanvasAndLayout(true);
      if (mode === 'rush' && rushActive) {
        ensureGoldenLeaves();
      }
    }, 120);
  }

  // =========================================================================
  // Camera-Roll Fakeout -> 2D Frosted-Leaf Reveal
  // =========================================================================

  function enterGameFromFakeout() {
    if (hasEnteredGame) return;
    hasEnteredGame = true;

    const audio = getAudioAPI();
    if (audio) {
      if (typeof audio.unlock === 'function') audio.unlock();
      if (typeof audio.startZenMusic === 'function') audio.startZenMusic();
    }

    // Reveal the 2D frosted-leaf stage underneath and dissolve the photo
    gameStage.classList.add('revealed');
    cameraOverlay.classList.add('dissolving');

    topHud.classList.remove('hidden');
    paletteBar.classList.remove('hidden');

    requestAnimationFrame(() => {
      topHud.classList.add('visible');
      paletteBar.classList.add('visible');
    });

    setTimeout(() => {
      cameraOverlay.classList.add('hidden');
    }, 660);
  }

  // =========================================================================
  // Retro Pixel-Sparkles & Floating Score Popups
  // =========================================================================

  function spawnPixelSparkles(x, y, colorHex, count, isGolden) {
    const total = count || 10;
    for (let i = 0; i < total; i++) {
      const angle = (Math.PI * 2 * i) / total + (Math.random() - 0.5) * 0.55;
      const speed = (isGolden ? 55 : 32) + Math.random() * (isGolden ? 95 : 68);
      const size = Math.random() < 0.35 ? 4 : Math.random() < 0.7 ? 3 : 2;
      const shape = Math.random() < 0.45 ? 'diamond' : 'square';

      let fill = colorHex || '#ffffff';
      if (isGolden) {
        fill = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#f5b731';
      } else if (Math.random() < 0.35) {
        fill = '#ffffff';
      }

      particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        gravity: 48,
        size,
        shape,
        color: fill,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.36,
      });
    }
  }

  function spawnFrostPixels(yPos, count) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: yPos + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 34,
        vy: -12 - Math.random() * 38,
        gravity: 24,
        size: Math.random() < 0.5 ? 3 : 2,
        shape: Math.random() < 0.5 ? 'diamond' : 'square',
        color: Math.random() < 0.55 ? '#e0f2fe' : '#7dd3fc',
        life: 0,
        maxLife: 0.35 + Math.random() * 0.35,
      });
    }
  }

  function spawnPopup(x, y, text, color, scale) {
    popups.push({
      x,
      y,
      vy: -44,
      text,
      color: color || '#ffffff',
      scale: scale || 1,
      life: 0,
      maxLife: 0.85,
    });
  }

  // =========================================================================
  // Leaf Painting & Color Selection
  // =========================================================================

  function pickPaintColor() {
    if (selectedColor === 'rainbow') {
      const color = JEWEL_COLORS[rainbowIndex % JEWEL_COLORS.length];
      rainbowIndex = (rainbowIndex + 1) % JEWEL_COLORS.length;
      return color;
    }
    return selectedColor;
  }

  function paintLeaf(leaf, isFreshTap) {
    if (!leaf) return;
    if (frostWipe) return; // Wait until frost wipe finishes

    const wasUncolored = !leaf.colorHex;
    const isGolden = Boolean(leaf.golden);

    // Avoid repeatedly re-painting the exact same leaf during a single glide
    if (!isFreshTap && leaf.id === lastPaintedLeafId) {
      return;
    }

    // In fixed-color mode, skip if already the exact same color (unless fresh tap)
    if (selectedColor !== 'rainbow' && !wasUncolored && leaf.colorHex === selectedColor) {
      if (isFreshTap) {
        leaf.shimmer = 0.75;
        spawnPixelSparkles(leaf.x, leaf.y, leaf.colorHex, 6, false);
      }
      lastPaintedLeafId = leaf.id;
      return;
    }

    const nextColor = pickPaintColor();
    leaf.colorHex = nextColor;
    leaf.fillAnim = 0;
    leaf.glow = 1;
    leaf.shimmer = Math.max(leaf.shimmer || 0, isGolden ? 1 : 0.45);
    lastPaintedLeafId = leaf.id;

    // Sparkle burst
    spawnPixelSparkles(leaf.x, leaf.y, nextColor, isGolden ? 18 : 10, isGolden);

    // Chime audio
    const xNorm = Math.max(0, Math.min(1, leaf.x / Math.max(1, width)));
    const yNorm = Math.max(0, Math.min(1, leaf.y / Math.max(1, height)));
    const audio = getAudioAPI();

    if (mode === 'rush' && rushActive) {
      if (wasUncolored) {
        if (rushComboTimer > 0) {
          rushCombo = Math.min(MAX_COMBO, rushCombo + 1);
        } else {
          rushCombo = 1;
        }
        rushComboTimer = COMBO_WINDOW;
        rushLeavesLit += 1;

        const basePts = isGolden ? 50 : 10;
        const pts = basePts * rushCombo;
        rushScore += pts;

        if (isGolden) {
          leaf.golden = false;
          leaf.goldenPulse = 0;
          spawnPopup(leaf.x, leaf.y - 14, `+${pts}!`, '#fde047', 1.28);
        } else {
          spawnPopup(leaf.x, leaf.y - 10, `+${pts}`, '#ffffff', 1.0);
        }

        if (rushCombo >= 2) {
          spawnPopup(leaf.x + 18, leaf.y - 28, `x${rushCombo}!`, '#fb923c', 0.92);
        }

        if (audio && typeof audio.playLeafChime === 'function') {
          audio.playLeafChime(xNorm, yNorm, rushCombo, isGolden);
        }

        updateRushHud();
        checkRushBoardClear();
        if (isGolden && rushActive) {
          ensureGoldenLeaves();
        }
      } else {
        // Re-coloring an already lit leaf during Rush: gentle chime, no extra points
        if (audio && typeof audio.playLeafChime === 'function') {
          audio.playLeafChime(xNorm, yNorm, 0, false);
        }
      }
    } else {
      // Zen Mode
      if (audio && typeof audio.playLeafChime === 'function') {
        audio.playLeafChime(xNorm, yNorm, rainbowIndex % 5, isGolden);
      }
      updateZenHud();
      checkZenCompletion();
    }
  }

  function paintAtPoint(x, y, isFreshTap) {
    const leavesAPI = getLeavesAPI();
    if (!leavesAPI || typeof leavesAPI.hitTest !== 'function') return;

    const hit = leavesAPI.hitTest(leaves, x, y, 12);
    if (hit) {
      paintLeaf(hit, isFreshTap);
    }
  }

  function paintAlongSegment(x0, y0, x1, y1) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 8));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      paintAtPoint(x0 + dx * t, y0 + dy * t, false);
    }
  }

  // =========================================================================
  // Pull-Cord Actions: Shimmer Wave & Frost Wipe Reset
  // =========================================================================

  function triggerShimmerWave(playSound) {
    shimmerQueue.length = 0;
    shimmerWaveSweep = { progress: 0 };

    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      if (!leaf.colorHex) continue;
      const diag = (leaf.x / Math.max(1, width) + leaf.y / Math.max(1, height)) * 0.5;
      shimmerQueue.push({
        leaf,
        triggerAt: simTime + diag * 0.55,
      });
    }

    if (playSound) {
      const audio = getAudioAPI();
      if (audio && typeof audio.playShimmerWave === 'function') {
        audio.playShimmerWave();
      }
    }
  }

  function triggerFrostWipe(onComplete) {
    shimmerQueue.length = 0;
    zenCompleted = false;
    zenBanner.classList.add('hidden');

    frostWipe = {
      y: 0,
      prevY: -20,
      duration: 0.72,
      elapsed: 0,
      onDone: onComplete || null,
    };

    const audio = getAudioAPI();
    if (audio && typeof audio.playFrostWipe === 'function') {
      audio.playFrostWipe();
    }
  }

  function clearAllLeavesImmediate() {
    shimmerQueue.length = 0;
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      l.colorHex = null;
      l.fillAnim = 0;
      l.glow = 0;
      l.shimmer = 0;
      l.golden = false;
      l.goldenPulse = 0;
    }
    zenCompleted = false;
    zenBanner.classList.add('hidden');
  }

  // =========================================================================
  // Zen Mode HUD & Completion Finale
  // =========================================================================

  function getColoredCount() {
    let count = 0;
    for (let i = 0; i < leaves.length; i++) {
      if (leaves[i].colorHex) count += 1;
    }
    return count;
  }

  function updateZenHud() {
    const colored = getColoredCount();
    zenProgressText.textContent = `${colored} / ${leaves.length}`;
  }

  function checkZenCompletion() {
    if (mode !== 'zen' || zenCompleted || leaves.length === 0) return;
    if (getColoredCount() >= leaves.length) {
      zenCompleted = true;

      const audio = getAudioAPI();
      if (audio && typeof audio.playCompletionFanfare === 'function') {
        audio.playCompletionFanfare();
      }

      triggerShimmerWave(false);

      // Celebratory pixel sparkle shower across the window
      for (let i = 0; i < 6; i++) {
        const sx = width * (0.15 + Math.random() * 0.7);
        const sy = height * (0.18 + Math.random() * 0.62);
        const col = JEWEL_COLORS[i % JEWEL_COLORS.length];
        spawnPixelSparkles(sx, sy, col, 14, i % 2 === 0);
      }

      zenBanner.classList.remove('hidden');
    }
  }

  // =========================================================================
  // Competitive Rush Mode (30-Second Arcade Sprint)
  // =========================================================================

  function ensureGoldenLeaves() {
    const uncolored = [];
    let currentGolden = 0;

    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      if (!l.colorHex) {
        if (l.golden) {
          currentGolden += 1;
        } else {
          uncolored.push(l);
        }
      } else if (l.golden) {
        l.golden = false;
      }
    }

    const targetGolden = uncolored.length + currentGolden >= 6 ? 2 : 1;
    while (currentGolden < targetGolden && uncolored.length > 0) {
      const idx = Math.floor(Math.random() * uncolored.length);
      const pick = uncolored.splice(idx, 1)[0];
      pick.golden = true;
      pick.goldenPulse = 0;
      spawnPixelSparkles(pick.x, pick.y, '#fde047', 10, true);
      currentGolden += 1;
    }
  }

  function rotateGoldenLeaves() {
    // Clear existing uncolored golden flags and pick fresh targets every ~3.5s
    for (let i = 0; i < leaves.length; i++) {
      if (leaves[i].golden) {
        leaves[i].golden = false;
        leaves[i].goldenPulse = 0;
      }
    }
    ensureGoldenLeaves();
  }

  function startRushRound() {
    mode = 'rush';
    rushActive = true;
    rushScore = 0;
    rushTimeLeft = RUSH_DURATION;
    rushCombo = 1;
    rushComboTimer = 0;
    rushLeavesLit = 0;
    rushLastTickSec = 6;
    rushGoldenTimer = 0;
    frostWipe = null;

    rushModal.classList.add('hidden');
    zenBanner.classList.add('hidden');
    clearAllLeavesImmediate();
    ensureGoldenLeaves();

    updateModeUI();
    updateRushHud();

    const audio = getAudioAPI();
    if (audio && typeof audio.playRushStart === 'function') {
      audio.playRushStart();
    }

    spawnPopup(width * 0.5, height * 0.42, 'GO!', '#fde047', 1.6);
  }

  function checkRushBoardClear() {
    if (!rushActive || leaves.length === 0) return;
    if (getColoredCount() >= leaves.length) {
      rushScore += 300;
      updateRushHud();

      spawnPopup(width * 0.5, height * 0.45, '+300 CLEAR!', '#fde047', 1.55);
      for (let i = 0; i < 6; i++) {
        spawnPixelSparkles(
          width * (0.18 + Math.random() * 0.64),
          height * (0.22 + Math.random() * 0.56),
          '#fde047',
          14,
          true
        );
      }

      const audio = getAudioAPI();
      if (audio && typeof audio.playShimmerWave === 'function') {
        audio.playShimmerWave();
      }

      clearAllLeavesImmediate();
      ensureGoldenLeaves();
      rushGoldenTimer = 0;
    }
  }

  function endRushRound() {
    rushActive = false;
    rushTimeLeft = 0;
    rushCombo = 1;
    rushComboTimer = 0;

    for (let i = 0; i < leaves.length; i++) {
      leaves[i].golden = false;
    }

    const isNewBest = rushScore > rushBestScore && rushScore > 0;
    if (isNewBest) {
      rushBestScore = rushScore;
      saveBestScore(rushBestScore);
    }

    updateRushHud();

    const audio = getAudioAPI();
    if (audio && typeof audio.playRushEnd === 'function') {
      audio.playRushEnd(isNewBest);
    }

    // Show Rush Results Modal
    modalFinalScore.textContent = String(rushScore);
    modalBestScore.textContent = String(rushBestScore);
    modalLeavesLit.textContent = String(rushLeavesLit);
    rushNewBestBadge.classList.toggle('hidden', !isNewBest);
    rushModal.classList.remove('hidden');
  }

  function updateRushHud() {
    rushScoreEl.textContent = String(rushScore);
    rushTimerEl.textContent = `${Math.max(0, rushTimeLeft).toFixed(1)}s`;
    rushComboEl.textContent = `x${rushCombo}`;
    rushBestEl.textContent = String(rushBestScore);

    if (timerMetricEl) {
      timerMetricEl.classList.toggle('urgent', rushActive && rushTimeLeft <= 5.0);
    }
    if (comboMetricEl) {
      comboMetricEl.classList.toggle('hot', rushActive && rushCombo >= 2);
    }
  }

  function switchToZenMode() {
    mode = 'zen';
    rushActive = false;
    rushModal.classList.add('hidden');
    for (let i = 0; i < leaves.length; i++) {
      leaves[i].golden = false;
    }
    updateModeUI();
    updateZenHud();
  }

  function updateModeUI() {
    const isZen = mode === 'zen';
    btnModeZen.classList.toggle('active', isZen);
    btnModeZen.setAttribute('aria-selected', String(isZen));
    btnModeRush.classList.toggle('active', !isZen);
    btnModeRush.setAttribute('aria-selected', String(!isZen));

    zenStatsEl.classList.toggle('hidden', !isZen);
    rushStatsEl.classList.toggle('hidden', isZen);
    btnSave.classList.toggle('hidden', !isZen);
  }

  // =========================================================================
  // Snapshot Save & Toast Notification
  // =========================================================================

  function showToast(message) {
    toastMsg.textContent = message;
    toastMsg.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastMsg.classList.add('hidden');
    }, 2000);
  }

  function saveSnapshotPNG() {
    try {
      // Render a clean snapshot of the stained-glass window (without pull-cord or popups)
      const snapCanvas = document.createElement('canvas');
      snapCanvas.width = canvas.width;
      snapCanvas.height = canvas.height;
      const sctx = snapCanvas.getContext('2d');
      sctx.scale(dpr, dpr);

      const leavesAPI = getLeavesAPI();
      if (leavesAPI) {
        if (typeof leavesAPI.drawFrostedBackground === 'function') {
          leavesAPI.drawFrostedBackground(sctx, width, height, simTime);
        }
        if (typeof leavesAPI.drawLeaf === 'function') {
          for (let i = 0; i < leaves.length; i++) {
            leavesAPI.drawLeaf(sctx, leaves[i], simTime);
          }
        }
      }

      const dataUrl = snapCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `frost-leaf-zen-${Date.now()}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      showToast('Snapshot saved! ✨');
    } catch (_err) {
      showToast('Could not save snapshot');
    }
  }

  // =========================================================================
  // Mute Toggle
  // =========================================================================

  function syncMuteUI() {
    const audio = getAudioAPI();
    const muted = audio && typeof audio.isMuted === 'function' ? audio.isMuted() : false;
    iconSoundOn.classList.toggle('hidden', muted);
    iconSoundOff.classList.toggle('hidden', !muted);
    btnMute.setAttribute('aria-pressed', String(muted));
  }

  function toggleMute() {
    const audio = getAudioAPI();
    if (!audio) return;
    const nextMuted = typeof audio.isMuted === 'function' ? !audio.isMuted() : true;
    if (typeof audio.setMuted === 'function') {
      audio.setMuted(nextMuted);
    }
    syncMuteUI();
  }

  // =========================================================================
  // Pointer Event Routing (Pull-Cord First, Then Tap & Glide Coloring)
  // =========================================================================

  function getCanvasCoords(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top,
    };
  }

  function onPointerDown(ev) {
    if (!hasEnteredGame) return;
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (!rushModal.classList.contains('hidden')) return;

    // Ensure audio is unlocked on any interaction
    const audio = getAudioAPI();
    if (audio && typeof audio.unlock === 'function') {
      audio.unlock();
    }

    const { x, y } = getCanvasCoords(ev);
    activePointerId = ev.pointerId;
    try {
      canvas.setPointerCapture(ev.pointerId);
    } catch (_err) {
      // Ignore if pointer capture isn't supported
    }

    // 1. Route to FrostPullCord first
    const cordAPI = getPullCordAPI();
    if (cordAPI && typeof cordAPI.handlePointerDown === 'function') {
      if (cordAPI.handlePointerDown(x, y)) {
        pullingCord = true;
        isPainting = false;
        return;
      }
    }

    // 2. Otherwise start stained-glass tap & glide coloring
    pullingCord = false;
    isPainting = true;
    lastPointer = { x, y };
    lastPaintedLeafId = null;
    paintAtPoint(x, y, true);
  }

  function onPointerMove(ev) {
    if (activePointerId !== null && ev.pointerId !== activePointerId) return;
    if (!pullingCord && !isPainting) return;

    const { x, y } = getCanvasCoords(ev);

    if (pullingCord) {
      const cordAPI = getPullCordAPI();
      if (cordAPI && typeof cordAPI.handlePointerMove === 'function') {
        cordAPI.handlePointerMove(x, y);
      }
      return;
    }

    if (isPainting && lastPointer) {
      paintAlongSegment(lastPointer.x, lastPointer.y, x, y);
      lastPointer = { x, y };
    }
  }

  function onPointerUpOrCancel(ev) {
    if (activePointerId !== null && ev.pointerId !== activePointerId) return;

    if (pullingCord) {
      const cordAPI = getPullCordAPI();
      const action =
        cordAPI && typeof cordAPI.handlePointerUp === 'function'
          ? cordAPI.handlePointerUp()
          : null;

      if (action === 'shimmer') {
        triggerShimmerWave(true);
      } else if (action === 'reset') {
        triggerFrostWipe(() => {
          if (mode === 'rush' && rushActive) {
            ensureGoldenLeaves();
          }
          updateZenHud();
        });
      }
    }

    activePointerId = null;
    pullingCord = false;
    isPainting = false;
    lastPointer = null;
    lastPaintedLeafId = null;
  }

  // =========================================================================
  // Main Simulation & Render Loop
  // =========================================================================

  function update(dt) {
    simTime += dt;

    // 1. Animate leaf states (fillAnim, glow, shimmer, goldenPulse)
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      if (leaf.colorHex && leaf.fillAnim < 1) {
        leaf.fillAnim = Math.min(1, leaf.fillAnim + dt * 3.8);
      }
      if (leaf.glow > 0) {
        leaf.glow = Math.max(0, leaf.glow - dt * 1.35);
      }
      if (leaf.shimmer > 0) {
        leaf.shimmer = Math.max(0, leaf.shimmer - dt * 1.15);
      }
      if (leaf.golden) {
        leaf.goldenPulse = (leaf.goldenPulse || 0) + dt * 4.2;
      }
    }

    // 2. Process staggered shimmer wave triggers
    for (let i = shimmerQueue.length - 1; i >= 0; i--) {
      const item = shimmerQueue[i];
      if (simTime >= item.triggerAt) {
        item.leaf.shimmer = 1;
        item.leaf.glow = Math.max(item.leaf.glow || 0, 0.85);
        spawnPixelSparkles(item.leaf.x, item.leaf.y, item.leaf.colorHex || '#e0f2fe', 5, false);
        shimmerQueue.splice(i, 1);
      }
    }

    if (shimmerWaveSweep) {
      shimmerWaveSweep.progress += dt * 1.35;
      if (shimmerWaveSweep.progress >= 1.25) {
        shimmerWaveSweep = null;
      }
    }

    // 3. Process top-to-bottom frost-wipe reset animation
    if (frostWipe) {
      frostWipe.elapsed += dt;
      const t = Math.min(1, frostWipe.elapsed / frostWipe.duration);
      // Smooth ease-in-out sweep
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      frostWipe.prevY = frostWipe.y;
      frostWipe.y = eased * (height + 40);

      spawnFrostPixels(frostWipe.y, 4);

      for (let i = 0; i < leaves.length; i++) {
        const l = leaves[i];
        if (l.colorHex && l.y <= frostWipe.y) {
          l.colorHex = null;
          l.fillAnim = 0;
          l.glow = 0;
          l.shimmer = 0;
          l.golden = false;
        }
      }
      updateZenHud();

      if (t >= 1) {
        const cb = frostWipe.onDone;
        frostWipe = null;
        if (cb) cb();
      }
    }

    // 4. Update Competitive Rush mode timers
    if (mode === 'rush' && rushActive) {
      rushTimeLeft -= dt;

      if (rushComboTimer > 0) {
        rushComboTimer -= dt;
        if (rushComboTimer <= 0) {
          rushComboTimer = 0;
          rushCombo = 1;
        }
      }

      rushGoldenTimer += dt;
      if (rushGoldenTimer >= GOLDEN_RESPAWN_INTERVAL) {
        rushGoldenTimer = 0;
        rotateGoldenLeaves();
      }

      // Tick audio on last 5 seconds
      const ceilSec = Math.ceil(rushTimeLeft);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec < rushLastTickSec) {
        rushLastTickSec = ceilSec;
        const audio = getAudioAPI();
        if (audio && typeof audio.playRushTick === 'function') {
          audio.playRushTick(ceilSec);
        }
      }

      if (rushTimeLeft <= 0) {
        endRushRound();
      } else {
        updateRushHud();
      }
    }

    // 5. Update Pull-Cord physics
    const cordAPI = getPullCordAPI();
    if (cordAPI && typeof cordAPI.update === 'function') {
      cordAPI.update(dt);
    }

    // 6. Update retro pixel-sparkle particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 7. Update floating score popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
    }
  }

  function render() {
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Frosted glass background
    const leavesAPI = getLeavesAPI();
    if (leavesAPI && typeof leavesAPI.drawFrostedBackground === 'function') {
      leavesAPI.drawFrostedBackground(ctx, width, height, simTime);
    } else {
      ctx.fillStyle = '#0e1a2b';
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Frosted stained-glass leaves
    if (leavesAPI && typeof leavesAPI.drawLeaf === 'function') {
      for (let i = 0; i < leaves.length; i++) {
        leavesAPI.drawLeaf(ctx, leaves[i], simTime);
      }
    }

    // 3. Diagonal shimmer wave light band
    if (shimmerWaveSweep) {
      const p = shimmerWaveSweep.progress;
      const bandPos = (p * 1.4 - 0.2) * (width + height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(
        bandPos - 140,
        0,
        bandPos + 140,
        height
      );
      grad.addColorStop(0, 'rgba(200, 240, 255, 0)');
      grad.addColorStop(0.5, 'rgba(220, 246, 255, 0.16)');
      grad.addColorStop(1, 'rgba(200, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 4. Cozy top-to-bottom frost-wipe curtain
    if (frostWipe) {
      const wy = frostWipe.y;
      ctx.save();
      const grad = ctx.createLinearGradient(0, wy - 70, 0, wy + 12);
      grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
      grad.addColorStop(0.75, 'rgba(224, 242, 254, 0.34)');
      grad.addColorStop(0.95, 'rgba(255, 255, 255, 0.72)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, Math.max(0, wy - 70), width, 86);
      ctx.restore();
    }

    // 5. Crisp retro pixel-sparkle bursts
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      const px = Math.round(p.x);
      const py = Math.round(p.y);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.shape === 'diamond') {
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.fillRect(px - p.size / 2, py - p.size / 2, p.size, p.size);
      }
      ctx.restore();
    }

    // 6. Retro pixel floating score popups (Rush mode)
    if (popups.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < popups.length; i++) {
        const pop = popups[i];
        const t = pop.life / pop.maxLife;
        const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
        const fontSize = Math.round(16 * pop.scale);

        ctx.globalAlpha = alpha;
        ctx.font = `800 ${fontSize}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;

        // Crisp retro drop shadow
        ctx.fillStyle = 'rgba(8, 15, 28, 0.85)';
        ctx.fillText(pop.text, Math.round(pop.x) + 2, Math.round(pop.y) + 2);

        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
      }
      ctx.restore();
    }

    // 7. Hanging Pull-Cord on top
    const cordAPI = getPullCordAPI();
    if (cordAPI && typeof cordAPI.draw === 'function') {
      cordAPI.draw(ctx, simTime);
    }

    ctx.restore();
  }

  function frame(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const rawDt = (ts - lastFrameTs) / 1000;
    lastFrameTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  // =========================================================================
  // Event Listeners Wiring
  // =========================================================================

  function bindEvents() {
    // Camera-Roll Fakeout: one tap anywhere reveals the 2D frosted-leaf canvas
    cameraOverlay.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      enterGameFromFakeout();
    });

    cameraOverlay.addEventListener('click', (ev) => {
      ev.preventDefault();
      enterGameFromFakeout();
    });

    // Canvas pointer events
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUpOrCancel);
    canvas.addEventListener('pointercancel', onPointerUpOrCancel);

    // Prevent default touch scrolling/zooming on canvas
    canvas.addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false });
    canvas.addEventListener('touchmove', (ev) => ev.preventDefault(), { passive: false });

    // Palette swatch selection
    swatchButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const color = btn.getAttribute('data-color') || 'rainbow';
        selectedColor = color;
        swatchButtons.forEach((b) => {
          const isActive = b === btn;
          b.classList.toggle('active', isActive);
          b.setAttribute('aria-pressed', String(isActive));
        });
      });
    });

    // Mode Toggle
    btnModeZen.addEventListener('click', () => {
      if (mode !== 'zen') {
        switchToZenMode();
      }
    });

    btnModeRush.addEventListener('click', () => {
      startRushRound();
    });

    // Top HUD actions
    btnSave.addEventListener('click', saveSnapshotPNG);
    btnMute.addEventListener('click', toggleMute);

    // Zen Completion Banner actions
    btnZenSave.addEventListener('click', saveSnapshotPNG);
    btnZenNew.addEventListener('click', () => {
      triggerFrostWipe(() => updateZenHud());
    });
    btnZenDismiss.addEventListener('click', () => {
      zenBanner.classList.add('hidden');
    });

    // Rush Results Modal actions
    btnRushAgain.addEventListener('click', startRushRound);
    btnRushZen.addEventListener('click', switchToZenMode);

    // Window resize
    window.addEventListener('resize', handleResize);
  }

  // =========================================================================
  // Bootstrap
  // =========================================================================

  function init() {
    initCanvasAndLayout(false);
    updateModeUI();
    updateRushHud();
    syncMuteUI();
    bindEvents();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
