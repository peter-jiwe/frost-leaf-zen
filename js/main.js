(() => {
  'use strict';

  // =========================================================================
  // Constants, Jewel Palette, Zen Themes & Community Ladder
  // =========================================================================

  // Frosty ROYGBIV Stained-Glass Palette (used by Auto-Rainbow & swatches)
  const JEWEL_COLORS = [
    '#f47288', // R — Frost Red
    '#f9a252', // O — Frost Orange
    '#f7dc6f', // Y — Frost Yellow
    '#5ce0b0', // G — Frost Green
    '#5cc8ff', // B — Frost Blue
    '#7b8cff', // I — Frost Indigo
    '#c084fc', // V — Frost Violet
  ];

  const ZEN_THEMES = [
    { id: 'frost', name: 'Morning Frost', shortName: 'Frost', icon: '❄️' },
    { id: 'dusk', name: 'Winter Dusk', shortName: 'Dusk', icon: '🔮' },
    { id: 'aurora', name: 'Midnight Frost', shortName: 'Midnight', icon: '🌌' },
  ];

  const COMMUNITY_LADDER = [
    { id: 'c-1', name: 'Solstice', score: 2800, leaves: 68, isCommunity: true },
    { id: 'c-2', name: 'Aurelia', score: 2420, leaves: 61, isCommunity: true },
    { id: 'c-3', name: 'Kestrel', score: 2100, leaves: 54, isCommunity: true },
    { id: 'c-4', name: 'Sora', score: 1840, leaves: 48, isCommunity: true },
    { id: 'c-5', name: 'Rowan', score: 1620, leaves: 43, isCommunity: true },
    { id: 'c-6', name: 'Lumi', score: 1410, leaves: 39, isCommunity: true },
    { id: 'c-7', name: 'Pip', score: 1220, leaves: 34, isCommunity: true },
    { id: 'c-8', name: 'Mina', score: 1050, leaves: 30, isCommunity: true },
    { id: 'c-9', name: 'Bram', score: 890, leaves: 26, isCommunity: true },
    { id: 'c-10', name: 'Tessa', score: 740, leaves: 22, isCommunity: true },
    { id: 'c-11', name: 'Nori', score: 610, leaves: 19, isCommunity: true },
    { id: 'c-12', name: 'Jun', score: 490, leaves: 16, isCommunity: true },
    { id: 'c-13', name: 'Clover', score: 410, leaves: 14, isCommunity: true },
    { id: 'c-14', name: 'Wren', score: 350, leaves: 12, isCommunity: true },
  ];

  const STORAGE_BEST_KEY = 'frostLeafZen_rushBest';
  const STORAGE_THEME_KEY = 'frostLeafZen_theme';
  const STORAGE_NAME_KEY = 'frostLeafZen_playerName';
  const STORAGE_LADDER_KEY = 'frostLeafZen_leaderboard';
  const STORAGE_PATTERN_KEY = 'frostLeafZen_patternIndex';
  const STORAGE_CUSTOM_COLOR_KEY = 'frostLeafZen_customColor';

  const RUSH_DURATION = 30.0;
  const RUSH_COMBO_WINDOW = 1.8;
  const MAX_COMBO = 5;
  const RUSH_TARGET_COUNT = 4;
  const RUSH_TARGET_LIFETIME = 4.5;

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

  const btnTheme = document.getElementById('btn-theme');
  const themeIconEl = document.getElementById('theme-icon');
  const themeLabelEl = document.getElementById('theme-label');

  const btnRefreshPattern = document.getElementById('btn-refresh-pattern');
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
  const modalRankText = document.getElementById('modal-rank-text');
  const modalRankTitle = document.getElementById('modal-rank-title');
  const modalBestScore = document.getElementById('modal-best-score');
  const modalLeavesLit = document.getElementById('modal-leaves-lit');
  const modalLadderEl = document.getElementById('modal-ladder');
  const rushPlayerNameInput = document.getElementById('rush-player-name');
  const btnRushShare = document.getElementById('btn-rush-share');
  const shareLinkPreview = document.getElementById('share-link-preview');
  const shareLinkText = document.getElementById('share-link-text');
  const btnRushAgain = document.getElementById('btn-rush-again');
  const btnRushZen = document.getElementById('btn-rush-zen');

  const sharedScoreModal = document.getElementById('shared-score-modal');
  const sharedModalTitle = document.getElementById('shared-modal-title');
  const sharedFinalScore = document.getElementById('shared-final-score');
  const sharedRankText = document.getElementById('shared-rank-text');
  const sharedRankTitle = document.getElementById('shared-rank-title');
  const sharedLeavesLit = document.getElementById('shared-leaves-lit');
  const sharedThemeBadge = document.getElementById('shared-theme-badge');
  const sharedLadderEl = document.getElementById('shared-ladder');
  const btnSharedNewGame = document.getElementById('btn-shared-new-game');
  const btnSharedChallenge = document.getElementById('btn-shared-challenge');

  const swatchButtons = Array.from(document.querySelectorAll('.swatch'));
  const btnColorEasel = document.getElementById('btn-color-easel');
  const colorEaselEl = document.getElementById('color-easel');
  const btnEaselClose = document.getElementById('btn-easel-close');
  const easelHueSlider = document.getElementById('easel-hue-slider');
  const easelFrostSlider = document.getElementById('easel-frost-slider');
  const easelPreviewDot = document.getElementById('easel-preview-dot');
  const easelHexLabel = document.getElementById('easel-hex-label');
  const easelFrostLabel = document.getElementById('easel-frost-label');
  const easelChips = Array.from(document.querySelectorAll('.easel-chip'));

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
  let pendingRevealMode = 'zen'; // 'zen' | 'rush'
  let mode = 'zen'; // 'zen' | 'rush'
  let currentTheme = loadSavedTheme();
  let selectedColor = 'rainbow'; // 'rainbow' or hex string
  let customColor = loadSavedCustomColor();
  let rainbowIndex = 0;

  let leaves = [];
  let zenCompleted = false;
  let currentPatternIndex = loadNextStartingPatternIndex();
  let rushRoundsPlayed = 0;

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
  let frostWipe = null; // { y, prevY, duration, elapsed, oldLeaves, nextLeaves, oldBgCanvas, onDone }

  // Rush Mode State
  let rushActive = false;
  let rushScore = 0;
  let rushTimeLeft = RUSH_DURATION;
  let rushCombo = 1;
  let rushComboTimer = 0;
  let rushLeavesLit = 0;
  let rushLastTickSec = 6;
  let rushBestScore = loadBestScore();
  let lastRushEntryId = null;
  let lastRushRankInfo = null;

  // Leaderboard State
  let savedScores = loadSavedScores();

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
      // Ignore storage errors
    }
  }

  function normalizeThemeId(themeId) {
    if (themeId === 'sunset') return 'dusk';
    if (ZEN_THEMES.some((t) => t.id === themeId)) return themeId;
    return 'frost';
  }

  function getThemeMeta(themeId) {
    const normalized = normalizeThemeId(themeId);
    return ZEN_THEMES.find((t) => t.id === normalized) || ZEN_THEMES[0];
  }

  function loadSavedTheme() {
    try {
      const raw = window.localStorage.getItem(STORAGE_THEME_KEY);
      if (raw) return normalizeThemeId(raw);
    } catch (_err) {
      // Ignore storage errors
    }
    return 'frost';
  }

  function saveTheme(themeId) {
    try {
      window.localStorage.setItem(STORAGE_THEME_KEY, themeId);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function getPatternCount() {
    const leavesAPI = getLeavesAPI();
    if (leavesAPI && typeof leavesAPI.getPatternCount === 'function') {
      return leavesAPI.getPatternCount();
    }
    return 12;
  }

  function savePatternIndex(idx) {
    try {
      window.localStorage.setItem(STORAGE_PATTERN_KEY, String(idx));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function loadNextStartingPatternIndex() {
    const count = getPatternCount();
    try {
      const raw = window.localStorage.getItem(STORAGE_PATTERN_KEY);
      if (raw !== null) {
        const parsed = parseInt(raw, 10);
        if (Number.isFinite(parsed)) {
          const next = ((parsed + 1) % count + count) % count;
          savePatternIndex(next);
          return next;
        }
      }
    } catch (_err) {
      // Ignore storage errors
    }
    savePatternIndex(0);
    return 0;
  }

  function advancePatternIndex() {
    const count = getPatternCount();
    currentPatternIndex = ((currentPatternIndex + 1) % count + count) % count;
    savePatternIndex(currentPatternIndex);
    return currentPatternIndex;
  }

  function loadSavedCustomColor() {
    try {
      const raw = window.localStorage.getItem(STORAGE_CUSTOM_COLOR_KEY);
      if (raw && /^#[0-9a-fA-F]{6}$/.test(raw)) {
        return raw.toLowerCase();
      }
    } catch (_err) {
      // Ignore storage errors
    }
    return '#7dd3fc';
  }

  function saveCustomColor(hex) {
    try {
      window.localStorage.setItem(STORAGE_CUSTOM_COLOR_KEY, hex);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  // =========================================================================
  // Frosty Color Easel Helpers (HSL <-> Hex tuned to ROYGBIV Frostiness)
  // =========================================================================

  function hslToHex(h, s, l) {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.max(0, Math.min(100, s)) / 100;
    const lig = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * lig - 1)) * sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = lig - c / 2;
    let r = 0;
    let g = 0;
    let b = 0;
    if (hue < 60) { r = c; g = x; }
    else if (hue < 120) { r = x; g = c; }
    else if (hue < 180) { g = c; b = x; }
    else if (hue < 240) { g = x; b = c; }
    else if (hue < 300) { r = x; b = c; }
    else { r = c; b = x; }
    const toHex = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function hexToHsl(hex) {
    const clean = String(hex || '#7dd3fc').replace('#', '');
    const num = parseInt(clean, 16);
    const r = ((num >> 16) & 255) / 255;
    const g = ((num >> 8) & 255) / 255;
    const b = (num & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    if (d !== 0) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function frostyHexFromSliders(hueDeg, frostPct) {
    const f = Math.max(0, Math.min(100, Number(frostPct) || 0)) / 100;
    // Frostiness 0 -> rich stained glass (L 54%, S 86%)
    // Frostiness 52 -> signature frosty ROYGBIV feel (L 70%, S 82%)
    // Frostiness 100 -> sheer ice crystal pastel (L 86%, S 62%)
    const sat = 86 - f * 24;
    const lig = 54 + f * 32;
    return hslToHex(hueDeg, sat, lig);
  }

  function frostLabelForPct(frostPct) {
    if (frostPct < 28) return 'Jewel';
    if (frostPct < 68) return 'Icy';
    return 'Sheer';
  }

  function setActiveSwatch(activeBtn) {
    swatchButtons.forEach((b) => {
      const isActive = b === activeBtn;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-pressed', String(isActive));
    });
  }

  function closeColorEasel() {
    if (!colorEaselEl) return;
    colorEaselEl.classList.add('hidden');
    if (btnColorEasel) btnColorEasel.setAttribute('aria-expanded', 'false');
  }

  function openColorEasel() {
    if (!colorEaselEl) return;
    syncEaselSlidersToHex(customColor);
    colorEaselEl.classList.remove('hidden');
    if (btnColorEasel) btnColorEasel.setAttribute('aria-expanded', 'true');
  }

  function syncEaselVisuals(hex, hueDeg, frostPct) {
    if (btnColorEasel) {
      btnColorEasel.style.setProperty('--swatch-color', hex);
    }
    if (easelPreviewDot) {
      easelPreviewDot.style.setProperty('--easel-color', hex);
    }
    if (easelHexLabel) {
      easelHexLabel.textContent = hex.toUpperCase();
    }
    if (easelFrostLabel) {
      easelFrostLabel.textContent = frostLabelForPct(frostPct);
    }
    if (easelFrostSlider) {
      easelFrostSlider.style.setProperty('--easel-rich', frostyHexFromSliders(hueDeg, 0));
      easelFrostSlider.style.setProperty('--easel-mid', frostyHexFromSliders(hueDeg, 52));
      easelFrostSlider.style.setProperty('--easel-ice', frostyHexFromSliders(hueDeg, 100));
    }
  }

  function syncEaselSlidersToHex(hex) {
    const hsl = hexToHsl(hex);
    const frostPct = Math.max(0, Math.min(100, Math.round(((hsl.l - 54) / 32) * 100)));
    if (easelHueSlider) easelHueSlider.value = String(hsl.h);
    if (easelFrostSlider) easelFrostSlider.value = String(frostPct);
    syncEaselVisuals(hex, hsl.h, frostPct);
  }

  function applyCustomColor(hex, selectNow) {
    customColor = hex.toLowerCase();
    saveCustomColor(customColor);
    if (selectNow) {
      selectedColor = customColor;
      if (btnColorEasel) setActiveSwatch(btnColorEasel);
    }
  }

  function sanitizeName(raw) {
    const cleaned = String(raw || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 18);
    return cleaned || 'Player';
  }

  function loadPlayerName() {
    try {
      const raw = window.localStorage.getItem(STORAGE_NAME_KEY);
      return raw ? raw.slice(0, 18) : '';
    } catch (_err) {
      return '';
    }
  }

  function savePlayerName(name) {
    try {
      window.localStorage.setItem(STORAGE_NAME_KEY, String(name || '').slice(0, 18));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function loadSavedScores() {
    try {
      const raw = window.localStorage.getItem(STORAGE_LADDER_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((e) => e && typeof e.score === 'number' && Number.isFinite(e.score))
        .slice(0, 24);
    } catch (_err) {
      return [];
    }
  }

  function persistSavedScores() {
    try {
      const trimmed = savedScores
        .slice()
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);
      savedScores = trimmed;
      window.localStorage.setItem(STORAGE_LADDER_KEY, JSON.stringify(trimmed));
    } catch (_err) {
      // Ignore storage errors
    }
  }

  // =========================================================================
  // Ranked Leaderboard & Shareable Score URL Helpers
  // =========================================================================

  function getCombinedLadder() {
    return COMMUNITY_LADDER.concat(savedScores).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (b.ts || 0) - (a.ts || 0);
    });
  }

  function getRankTitle(rank, percentile) {
    if (rank === 1) return 'Grand Frost Legend';
    if (rank <= 3) return 'Frost Master';
    if (percentile >= 75) return 'Stained-Glass Artisan';
    if (percentile >= 50) return 'Winter Luminary';
    if (percentile >= 25) return 'Frost Painter';
    return 'Snowfall Seeker';
  }

  function computeRank(score, existingEntryId) {
    const ladder = getCombinedLadder();
    const hasEntry = existingEntryId && ladder.some((e) => e.id === existingEntryId);
    let rank = 1;
    for (let i = 0; i < ladder.length; i++) {
      const entry = ladder[i];
      if (existingEntryId && entry.id === existingEntryId) {
        rank = i + 1;
        break;
      }
      if (entry.score > score) {
        rank += 1;
      }
    }
    const total = hasEntry ? ladder.length : ladder.length + 1;
    const percentile = total > 1
      ? Math.max(0, Math.min(100, Math.round(((total - rank) / (total - 1)) * 100)))
      : 100;
    const title = getRankTitle(rank, percentile);
    return { rank, total, percentile, title };
  }

  function recordScoreToLadder(name, score, leavesLit, themeId, source) {
    const cleanName = sanitizeName(name);
    const cleanScore = Math.max(0, Math.round(score));
    const cleanLeaves = Math.max(0, Math.round(leavesLit || 0));

    // Deduplicate identical incoming shared scores
    if (source === 'shared') {
      const existing = savedScores.find(
        (e) => e.source === 'shared' && e.name === cleanName && e.score === cleanScore
      );
      if (existing) {
        return existing;
      }
    }

    const entry = {
      id: `${source || 'local'}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      name: cleanName,
      score: cleanScore,
      leaves: cleanLeaves,
      theme: themeId || currentTheme,
      source: source || 'local',
      ts: Date.now(),
    };
    savedScores.push(entry);
    persistSavedScores();
    return entry;
  }

  function renderLadderSnippet(containerEl, highlightId) {
    if (!containerEl) return;
    const ladder = getCombinedLadder();
    const idx = ladder.findIndex((e) => e.id === highlightId);
    const rowsToShow = [];

    if (idx === -1) {
      for (let i = 0; i < Math.min(3, ladder.length); i++) {
        rowsToShow.push({ rank: i + 1, entry: ladder[i] });
      }
    } else if (idx <= 2) {
      for (let i = 0; i < Math.min(4, ladder.length); i++) {
        rowsToShow.push({ rank: i + 1, entry: ladder[i] });
      }
    } else {
      // Show #1 plus immediate neighbors around the player
      rowsToShow.push({ rank: 1, entry: ladder[0] });
      const start = Math.max(1, idx - 1);
      const end = Math.min(ladder.length - 1, idx + 1);
      for (let i = start; i <= end; i++) {
        rowsToShow.push({ rank: i + 1, entry: ladder[i] });
      }
    }

    containerEl.innerHTML = '';
    for (let i = 0; i < rowsToShow.length; i++) {
      const { rank, entry } = rowsToShow[i];
      const row = document.createElement('div');
      row.className = 'ladder-row' + (entry.id === highlightId ? ' is-highlight' : '');

      const left = document.createElement('div');
      left.className = 'ladder-left';

      const rankSpan = document.createElement('span');
      rankSpan.className = 'ladder-rank mono-num';
      rankSpan.textContent = `#${rank}`;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'ladder-name';
      nameSpan.textContent = entry.name;

      left.appendChild(rankSpan);
      left.appendChild(nameSpan);

      const scoreSpan = document.createElement('span');
      scoreSpan.className = 'ladder-score mono-num';
      scoreSpan.textContent = String(entry.score);

      row.appendChild(left);
      row.appendChild(scoreSpan);
      containerEl.appendChild(row);
    }
  }

  function buildShareUrl(name, score, rankInfo, leavesLit, themeId) {
    const base = `${window.location.origin}${window.location.pathname}`;
    const params = new URLSearchParams({
      share: '1',
      name: sanitizeName(name),
      score: String(Math.round(score)),
      rank: String(rankInfo.rank),
      total: String(rankInfo.total),
      leaves: String(Math.round(leavesLit)),
      theme: themeId || currentTheme,
    });
    return `${base}?${params.toString()}`;
  }

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (_err) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  async function handleShareRushScore() {
    const playerName = sanitizeName(rushPlayerNameInput ? rushPlayerNameInput.value : '');
    savePlayerName(playerName);

    // Sync edited name onto the saved leaderboard entry
    if (lastRushEntryId) {
      const entry = savedScores.find((e) => e.id === lastRushEntryId);
      if (entry) {
        entry.name = playerName;
        persistSavedScores();
        renderLadderSnippet(modalLadderEl, lastRushEntryId);
      }
    }

    const rankInfo = lastRushRankInfo || computeRank(rushScore, lastRushEntryId);
    const shareUrl = buildShareUrl(playerName, rushScore, rankInfo, rushLeavesLit, currentTheme);

    if (shareLinkPreview && shareLinkText) {
      shareLinkText.textContent = shareUrl;
      shareLinkPreview.classList.remove('hidden');
    }

    const shareText = `${playerName} scored ${rushScore} pts (Rank #${rankInfo.rank} of ${rankInfo.total}) in Frost Leaf Zen Rush! Can you beat it?`;

    if (navigator.share && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Frost Leaf Zen — Rush Score',
          text: shareText,
          url: shareUrl,
        });
        showToast('Score shared! ✨');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return;
        }
        // Fall through to clipboard copy
      }
    }

    try {
      await copyTextToClipboard(shareUrl);
      showToast('Share link copied! 🔗');
    } catch (_err) {
      showToast('Share link ready below!');
    }
  }

  // =========================================================================
  // 3 Zen Themes Switcher
  // =========================================================================

  function applyTheme(themeId, announce) {
    const meta = getThemeMeta(themeId);
    currentTheme = meta.id;
    document.body.dataset.theme = currentTheme;
    saveTheme(currentTheme);

    if (themeIconEl) themeIconEl.textContent = meta.icon;
    if (themeLabelEl) themeLabelEl.textContent = meta.shortName;
    if (btnTheme) {
      btnTheme.title = `Switch Zen Theme (${meta.name})`;
      btnTheme.setAttribute('aria-label', `Zen Theme: ${meta.name}. Tap to switch.`);
    }

    const leavesAPI = getLeavesAPI();
    if (leavesAPI && typeof leavesAPI.setTheme === 'function') {
      leavesAPI.setTheme(currentTheme);
    }

    const audio = getAudioAPI();
    if (audio && typeof audio.setTheme === 'function') {
      audio.setTheme(currentTheme);
    }

    if (announce) {
      showToast(`${meta.icon} ${meta.name}`);
      spawnPixelSparkles(
        width * 0.5,
        height * 0.16,
        currentTheme === 'dusk' ? '#c4b5fd' : currentTheme === 'aurora' ? '#34d399' : '#7dd3fc',
        10,
        false
      );
    }
  }

  function cycleTheme() {
    const idx = ZEN_THEMES.findIndex((t) => t.id === currentTheme);
    const next = ZEN_THEMES[(idx + 1) % ZEN_THEMES.length];
    applyTheme(next.id, true);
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
      const nextLeaves = leavesAPI.generateLayout(width, height, currentPatternIndex) || [];

      if (preserveColors && prevLeaves.length > 0 && nextLeaves.length > 0 && prevWidth > 0 && prevHeight > 0) {
        const coloredPrev = prevLeaves.filter((l) => l.colorHex);
        if (coloredPrev.length > 0) {
          for (let i = 0; i < nextLeaves.length; i++) {
            const nl = nextLeaves[i];
            const nx = nl.x / width;
            const ny = nl.y / height;
            let bestDist = 0.012;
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
        return;
      }
      if (frostWipe) {
        leaves = frostWipe.nextLeaves || leaves;
        frostWipe = null;
      }
      initCanvasAndLayout(true);
      if (mode === 'rush' && rushActive) {
        ensureRushTargets();
      }
    }, 120);
  }

  // =========================================================================
  // Camera-Roll Fakeout -> 2D Frosted-Leaf Reveal & Incoming Shared View
  // =========================================================================

  function revealHudAndPalette() {
    topHud.classList.remove('hidden');
    paletteBar.classList.remove('hidden');
    requestAnimationFrame(() => {
      topHud.classList.add('visible');
      paletteBar.classList.add('visible');
    });
  }

  function enterGameFromFakeout() {
    if (hasEnteredGame) return;
    hasEnteredGame = true;

    const targetMode = pendingRevealMode;
    pendingRevealMode = 'zen';

    const audio = getAudioAPI();
    if (audio) {
      if (typeof audio.unlock === 'function') audio.unlock();
      if (typeof audio.setTheme === 'function') audio.setTheme(currentTheme);
      if (typeof audio.startZenMusic === 'function') audio.startZenMusic();
    }

    gameStage.classList.add('revealed');
    cameraOverlay.classList.add('dissolving');
    revealHudAndPalette();

    if (targetMode === 'rush') {
      startRushRound();
    } else {
      switchToZenMode();
    }

    setTimeout(() => {
      if (hasEnteredGame) {
        cameraOverlay.classList.add('hidden');
      }
    }, 660);
  }

  function clearShareQueryParams() {
    try {
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (_err) {
      // Ignore history API restrictions
    }
  }

  function checkIncomingSharedScore() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('share') !== '1') return false;

    const rawScore = parseInt(params.get('score'), 10);
    if (!Number.isFinite(rawScore) || rawScore < 0) return false;

    const sharedName = sanitizeName(params.get('name') || 'Player');
    const rawLeaves = parseInt(params.get('leaves'), 10);
    const sharedLeaves = Number.isFinite(rawLeaves) && rawLeaves >= 0 ? rawLeaves : 0;
    const sharedThemeParam = params.get('theme');

    if (sharedThemeParam) {
      applyTheme(normalizeThemeId(sharedThemeParam), false);
    }

    // Save challenger's score into local leaderboard so viewer can outrank them
    const entry = recordScoreToLadder(sharedName, rawScore, sharedLeaves, currentTheme, 'shared');
    const rankInfo = computeRank(rawScore, entry.id);
    const themeMeta = getThemeMeta(currentTheme);

    // Show the themed 2D frosted window behind the Shared Score Card
    hasEnteredGame = true;
    cameraOverlay.classList.add('hidden');
    gameStage.classList.add('revealed');

    sharedModalTitle.textContent = `${sharedName}'s Rush-Zen Score`;
    sharedFinalScore.textContent = String(rawScore);
    sharedRankText.textContent = `Rank #${rankInfo.rank} of ${rankInfo.total}`;
    sharedRankTitle.textContent = rankInfo.title;
    sharedLeavesLit.textContent = String(sharedLeaves);
    sharedThemeBadge.textContent = `${themeMeta.icon} ${themeMeta.shortName}`;

    renderLadderSnippet(sharedLadderEl, entry.id);
    sharedScoreModal.classList.remove('hidden');
    return true;
  }

  function startFromSharedCard(targetMode) {
    clearShareQueryParams();
    sharedScoreModal.classList.add('hidden');

    // Stage the signature Camera-Roll Fakeout window photo so tapping it starts Rush or Zen
    pendingRevealMode = targetMode === 'rush' ? 'rush' : 'zen';
    hasEnteredGame = false;
    clearAllLeavesImmediate();

    topHud.classList.remove('visible');
    topHud.classList.add('hidden');
    paletteBar.classList.remove('visible');
    paletteBar.classList.add('hidden');
    gameStage.classList.remove('revealed');

    cameraOverlay.classList.remove('hidden', 'dissolving');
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
    if (frostWipe) return;

    const wasUncolored = !leaf.colorHex;
    const isGolden = Boolean(leaf.golden);

    if (!isFreshTap && leaf.id === lastPaintedLeafId) {
      return;
    }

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

    spawnPixelSparkles(leaf.x, leaf.y, nextColor, isGolden ? 18 : 10, isGolden);

    const xNorm = Math.max(0, Math.min(1, leaf.x / Math.max(1, width)));
    const yNorm = Math.max(0, Math.min(1, leaf.y / Math.max(1, height)));
    const audio = getAudioAPI();

    if (audio && typeof audio.playLeafChime === 'function') {
      audio.playLeafChime(xNorm, yNorm, rainbowIndex % 5, isGolden);
    }
    updateZenHud();
    checkZenCompletion();
  }

  function handleRushTap(x, y) {
    if (!rushActive || frostWipe) return;
    const leavesAPI = getLeavesAPI();
    if (!leavesAPI || typeof leavesAPI.hitTest !== 'function') return;

    const hit = leavesAPI.hitTest(leaves, x, y, 14);
    const audio = getAudioAPI();

    if (hit && !hit.colorHex && (hit.target || hit.golden)) {
      const isGolden = Boolean(hit.golden);
      const nextColor = pickPaintColor();

      hit.colorHex = nextColor;
      hit.fillAnim = 0;
      hit.glow = 1;
      hit.shimmer = isGolden ? 1 : 0.65;
      hit.target = false;
      hit.golden = false;
      hit.goldenPulse = 0;
      hit.missFlash = 0;
      hit._targetSpawnedAt = 0;

      if (rushComboTimer > 0) {
        rushCombo = Math.min(MAX_COMBO, rushCombo + 1);
      } else {
        rushCombo = 1;
      }
      rushComboTimer = RUSH_COMBO_WINDOW;
      rushLeavesLit += 1;

      const basePts = isGolden ? 50 : 15;
      const pts = basePts * rushCombo;
      rushScore += pts;

      spawnPixelSparkles(hit.x, hit.y, nextColor, isGolden ? 18 : 12, isGolden);

      if (isGolden) {
        spawnPopup(hit.x, hit.y - 14, `+${pts}!`, '#fde047', 1.28);
      } else {
        spawnPopup(hit.x, hit.y - 10, `+${pts}`, '#e0f2fe', 1.05);
      }

      if (rushCombo >= 2) {
        spawnPopup(hit.x + 20, hit.y - 28, `x${rushCombo}!`, '#fb923c', 0.92);
      }

      const xNorm = Math.max(0, Math.min(1, hit.x / Math.max(1, width)));
      const yNorm = Math.max(0, Math.min(1, hit.y / Math.max(1, height)));
      if (audio && typeof audio.playLeafChime === 'function') {
        audio.playLeafChime(xNorm, yNorm, rushCombo, isGolden);
      }

      updateRushHud();
      const clearedBoard = checkRushBoardClear();
      if (!clearedBoard && rushActive) {
        ensureRushTargets();
      }
      return;
    }

    // Miss: tapped non-target leaf or empty glass
    rushCombo = 1;
    rushComboTimer = 0;
    if (hit && !hit.colorHex) {
      hit.missFlash = 1;
    }
    spawnPopup(x, y - 10, 'MISS', '#fb7185', 0.95);
    if (audio && typeof audio.playRushMiss === 'function') {
      audio.playRushMiss();
    }
    updateRushHud();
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

    const hasColored = getColoredCount() > 0;
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      if (hasColored && !leaf.colorHex) continue;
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

  function triggerFrostWipe(onComplete, options) {
    if (frostWipe) return;
    const opts = typeof options === 'boolean'
      ? { newPattern: true, announce: options }
      : (options || {});
    const swapPattern = opts.newPattern !== false;
    const announce = Boolean(opts.announce);

    shimmerQueue.length = 0;
    zenCompleted = false;
    zenBanner.classList.add('hidden');

    const leavesAPI = getLeavesAPI();
    const oldLeaves = leaves;
    let oldBgCanvas = null;
    let nextLeaves = leaves;

    if (swapPattern && leavesAPI && typeof leavesAPI.generateLayout === 'function') {
      if (typeof leavesAPI.captureBackgroundSnapshot === 'function') {
        oldBgCanvas = leavesAPI.captureBackgroundSnapshot(width, height);
      }
      advancePatternIndex();
      nextLeaves = leavesAPI.generateLayout(width, height, currentPatternIndex) || [];
    }

    frostWipe = {
      y: 0,
      prevY: -20,
      duration: 0.72,
      elapsed: 0,
      swapPattern,
      oldLeaves,
      nextLeaves,
      oldBgCanvas,
      onDone: onComplete || null,
    };

    const audio = getAudioAPI();
    if (audio && typeof audio.playFrostWipe === 'function') {
      audio.playFrostWipe();
    }

    if (announce) {
      if (swapPattern) {
        showToast(`Fresh frost pane ${currentPatternIndex + 1} / ${getPatternCount()} ❄️`, 1500);
      } else {
        showToast('Pane cleared ❄️', 1300);
      }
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
      l.target = false;
      l.missFlash = 0;
      l._targetSpawnedAt = 0;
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
  // Competitive Rush Mode (30-Second Tap-Only Glowing Targets Sprint)
  // =========================================================================

  function clearRushFlags() {
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      l.golden = false;
      l.goldenPulse = 0;
      l.target = false;
      l.missFlash = 0;
      l._targetSpawnedAt = 0;
    }
  }

  function ensureRushTargets() {
    const pool = [];
    let activeGolden = 0;
    let activeStandard = 0;

    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      if (!l.colorHex) {
        if (l.golden) {
          activeGolden += 1;
        } else if (l.target) {
          activeStandard += 1;
        } else {
          pool.push(l);
        }
      } else {
        l.golden = false;
        l.target = false;
      }
    }

    // Ensure 1 golden bonus target whenever uncolored leaves remain
    if (activeGolden < 1) {
      if (pool.length > 0) {
        const idx = Math.floor(Math.random() * pool.length);
        const pick = pool.splice(idx, 1)[0];
        pick.golden = true;
        pick.goldenPulse = 0;
        pick.target = false;
        pick._targetSpawnedAt = simTime;
        spawnPixelSparkles(pick.x, pick.y, '#fde047', 10, true);
        activeGolden += 1;
      } else if (activeStandard > 0) {
        // Promote an existing standard target to golden if no other uncolored leaves remain
        const promote = leaves.find((l) => !l.colorHex && l.target);
        if (promote) {
          promote.target = false;
          promote.golden = true;
          promote.goldenPulse = 0;
          promote._targetSpawnedAt = simTime;
          activeGolden += 1;
          activeStandard -= 1;
        }
      }
    }

    // Fill remaining slots up to RUSH_TARGET_COUNT (3 standard + 1 golden = 4)
    while (activeGolden + activeStandard < RUSH_TARGET_COUNT && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      const pick = pool.splice(idx, 1)[0];
      pick.target = true;
      pick.golden = false;
      pick._targetSpawnedAt = simTime;
      spawnPixelSparkles(pick.x, pick.y, '#7dd3fc', 6, false);
      activeStandard += 1;
    }
  }

  function relocateStaleRushTargets() {
    const stale = [];
    const pool = [];

    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      if (l.colorHex) continue;
      if (l.golden || l.target) {
        if (simTime - (l._targetSpawnedAt || 0) >= RUSH_TARGET_LIFETIME) {
          stale.push(l);
        }
      } else {
        pool.push(l);
      }
    }

    for (let i = 0; i < stale.length; i++) {
      const oldLeaf = stale[i];
      if (pool.length === 0) {
        oldLeaf._targetSpawnedAt = simTime;
        continue;
      }
      const wasGolden = Boolean(oldLeaf.golden);
      oldLeaf.golden = false;
      oldLeaf.goldenPulse = 0;
      oldLeaf.target = false;
      oldLeaf._targetSpawnedAt = 0;

      const idx = Math.floor(Math.random() * pool.length);
      const nextLeaf = pool.splice(idx, 1)[0];
      if (wasGolden) {
        nextLeaf.golden = true;
        nextLeaf.goldenPulse = 0;
        spawnPixelSparkles(nextLeaf.x, nextLeaf.y, '#fde047', 8, true);
      } else {
        nextLeaf.target = true;
        spawnPixelSparkles(nextLeaf.x, nextLeaf.y, '#7dd3fc', 5, false);
      }
      nextLeaf._targetSpawnedAt = simTime;
      pool.push(oldLeaf);
    }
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
    frostWipe = null;
    lastRushEntryId = null;
    lastRushRankInfo = null;

    rushModal.classList.add('hidden');
    if (shareLinkPreview) shareLinkPreview.classList.add('hidden');
    zenBanner.classList.add('hidden');

    if (rushRoundsPlayed > 0) {
      const leavesAPI = getLeavesAPI();
      if (leavesAPI && typeof leavesAPI.generateLayout === 'function') {
        advancePatternIndex();
        leaves = leavesAPI.generateLayout(width, height, currentPatternIndex) || [];
      }
    }
    rushRoundsPlayed += 1;

    clearAllLeavesImmediate();
    ensureRushTargets();

    updateModeUI();
    updateRushHud();

    const audio = getAudioAPI();
    if (audio && typeof audio.playRushStart === 'function') {
      audio.playRushStart();
    }

    spawnPopup(width * 0.5, height * 0.42, 'GO!', '#fde047', 1.6);
    showToast('Tap the glowing leaves! ⚡', 2200);
  }

  function checkRushBoardClear() {
    if (!rushActive || leaves.length === 0) return false;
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

      const leavesAPI = getLeavesAPI();
      if (leavesAPI && typeof leavesAPI.generateLayout === 'function') {
        advancePatternIndex();
        leaves = leavesAPI.generateLayout(width, height, currentPatternIndex) || [];
      } else {
        clearAllLeavesImmediate();
      }
      ensureRushTargets();
      return true;
    }
    return false;
  }

  function endRushRound() {
    rushActive = false;
    rushTimeLeft = 0;
    rushCombo = 1;
    rushComboTimer = 0;

    clearRushFlags();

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

    // Record score on ranked ladder & compute rank
    const savedName = loadPlayerName();
    if (rushPlayerNameInput) {
      rushPlayerNameInput.value = savedName;
    }
    const displayName = sanitizeName(savedName);
    const entry = recordScoreToLadder(displayName, rushScore, rushLeavesLit, currentTheme, 'local');
    lastRushEntryId = entry.id;
    lastRushRankInfo = computeRank(rushScore, entry.id);

    // Populate Rush Results Modal
    modalFinalScore.textContent = String(rushScore);
    modalBestScore.textContent = String(rushBestScore);
    modalLeavesLit.textContent = String(rushLeavesLit);
    if (modalRankText) {
      modalRankText.textContent = `Rank #${lastRushRankInfo.rank} of ${lastRushRankInfo.total}`;
    }
    if (modalRankTitle) {
      modalRankTitle.textContent = lastRushRankInfo.title;
    }
    renderLadderSnippet(modalLadderEl, entry.id);

    if (shareLinkPreview) shareLinkPreview.classList.add('hidden');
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
    clearRushFlags();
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

  function showToast(message, durationMs) {
    toastMsg.textContent = message;
    toastMsg.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastMsg.classList.add('hidden');
    }, durationMs || 2000);
  }

  function saveSnapshotPNG() {
    try {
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

  function isAnyModalOpen() {
    return !rushModal.classList.contains('hidden') || !sharedScoreModal.classList.contains('hidden');
  }

  function onPointerDown(ev) {
    if (!hasEnteredGame) return;
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (isAnyModalOpen()) return;
    if (colorEaselEl && !colorEaselEl.classList.contains('hidden')) {
      closeColorEasel();
    }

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

    const cordAPI = getPullCordAPI();
    if (cordAPI && typeof cordAPI.handlePointerDown === 'function') {
      if (cordAPI.handlePointerDown(x, y)) {
        pullingCord = true;
        isPainting = false;
        return;
      }
    }

    pullingCord = false;

    // Rush Mode is strictly Tap-Only (no dragging)
    if (mode === 'rush') {
      isPainting = false;
      lastPointer = null;
      lastPaintedLeafId = null;
      handleRushTap(x, y);
      return;
    }

    // Zen Mode supports Tap & Glide coloring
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

    // Never drag-paint in Rush mode
    if (mode === 'rush') return;

    if (isPainting && lastPointer) {
      paintAlongSegment(lastPointer.x, lastPointer.y, x, y);
      lastPointer = { x, y };
    }
  }

  function onPointerUpOrCancel(ev) {
    if (activePointerId !== null && ev.pointerId !== activePointerId) return;

    if (pullingCord) {
      const cordAPI = getPullCordAPI();
      if (ev.type === 'pointercancel') {
        if (cordAPI && typeof cordAPI.cancelDrag === 'function') {
          cordAPI.cancelDrag();
        }
      } else {
        const action =
          cordAPI && typeof cordAPI.handlePointerUp === 'function'
            ? cordAPI.handlePointerUp()
            : null;

        if (action === 'shimmer') {
          triggerShimmerWave(true);
        } else if (action === 'clear') {
          triggerFrostWipe(() => {
            if (mode === 'rush' && rushActive) {
              ensureRushTargets();
            }
            updateZenHud();
          }, { newPattern: false, announce: true });
        } else if (action === 'new-pattern' || action === 'reset') {
          triggerFrostWipe(() => {
            if (mode === 'rush' && rushActive) {
              ensureRushTargets();
            }
            updateZenHud();
          }, { newPattern: true, announce: true });
        }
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
      if (leaf.missFlash > 0) {
        leaf.missFlash = Math.max(0, leaf.missFlash - dt * 2.8);
      }
    }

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

    if (frostWipe) {
      frostWipe.elapsed += dt;
      const t = Math.min(1, frostWipe.elapsed / frostWipe.duration);
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      frostWipe.prevY = frostWipe.y;
      frostWipe.y = eased * (height + 40);

      spawnFrostPixels(frostWipe.y, 4);

      if (!frostWipe.swapPattern) {
        for (let i = 0; i < leaves.length; i++) {
          const l = leaves[i];
          if ((l.colorHex || l.target || l.golden) && l.y <= frostWipe.y) {
            l.colorHex = null;
            l.fillAnim = 0;
            l.glow = 0;
            l.shimmer = 0;
            l.golden = false;
            l.target = false;
            l.missFlash = 0;
          }
        }
        updateZenHud();
      }

      if (t >= 1) {
        if (frostWipe.swapPattern) {
          leaves = frostWipe.nextLeaves || leaves;
        }
        const cb = frostWipe.onDone;
        frostWipe = null;
        updateZenHud();
        if (cb) cb();
      }
    }

    if (mode === 'rush' && rushActive) {
      rushTimeLeft -= dt;

      if (rushComboTimer > 0) {
        rushComboTimer -= dt;
        if (rushComboTimer <= 0) {
          rushComboTimer = 0;
          rushCombo = 1;
        }
      }

      relocateStaleRushTargets();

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

    const cordAPI = getPullCordAPI();
    if (cordAPI && typeof cordAPI.update === 'function') {
      cordAPI.update(dt);
    }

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

    const leavesAPI = getLeavesAPI();
    if (frostWipe && frostWipe.swapPattern && leavesAPI && typeof leavesAPI.drawLeaf === 'function') {
      const wy = Math.max(0, Math.min(height, frostWipe.y));

      // Below wipe line: outgoing pane (old background + old painted/unpainted leaves)
      if (wy < height) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, wy, width, height - wy);
        ctx.clip();
        if (frostWipe.oldBgCanvas) {
          ctx.drawImage(frostWipe.oldBgCanvas, 0, 0, width, height);
        } else if (typeof leavesAPI.drawFrostedBackground === 'function') {
          leavesAPI.drawFrostedBackground(ctx, width, height, simTime);
        }
        const oldList = frostWipe.oldLeaves || [];
        for (let i = 0; i < oldList.length; i++) {
          leavesAPI.drawLeaf(ctx, oldList[i], simTime);
        }
        ctx.restore();
      }

      // Above wipe line: freshly revealed starting-point pattern
      if (wy > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, wy);
        ctx.clip();
        if (typeof leavesAPI.drawFrostedBackground === 'function') {
          leavesAPI.drawFrostedBackground(ctx, width, height, simTime);
        }
        const nextList = frostWipe.nextLeaves || [];
        for (let i = 0; i < nextList.length; i++) {
          leavesAPI.drawLeaf(ctx, nextList[i], simTime);
        }
        ctx.restore();
      }
    } else {
      if (leavesAPI && typeof leavesAPI.drawFrostedBackground === 'function') {
        leavesAPI.drawFrostedBackground(ctx, width, height, simTime);
      } else {
        ctx.fillStyle = '#0e1a2b';
        ctx.fillRect(0, 0, width, height);
      }

      if (leavesAPI && typeof leavesAPI.drawLeaf === 'function') {
        for (let i = 0; i < leaves.length; i++) {
          leavesAPI.drawLeaf(ctx, leaves[i], simTime);
        }
      }
    }

    if (shimmerWaveSweep) {
      const p = shimmerWaveSweep.progress;
      const bandPos = (p * 1.4 - 0.2) * (width + height);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(bandPos - 140, 0, bandPos + 140, height);
      grad.addColorStop(0, 'rgba(200, 240, 255, 0)');
      grad.addColorStop(0.5, 'rgba(220, 246, 255, 0.16)');
      grad.addColorStop(1, 'rgba(200, 240, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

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

        ctx.fillStyle = 'rgba(8, 15, 28, 0.85)';
        ctx.fillText(pop.text, Math.round(pop.x) + 2, Math.round(pop.y) + 2);

        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
      }
      ctx.restore();
    }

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
    cameraOverlay.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      enterGameFromFakeout();
    });

    cameraOverlay.addEventListener('click', (ev) => {
      ev.preventDefault();
      enterGameFromFakeout();
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUpOrCancel);
    canvas.addEventListener('pointercancel', onPointerUpOrCancel);

    canvas.addEventListener('touchstart', (ev) => ev.preventDefault(), { passive: false });
    canvas.addEventListener('touchmove', (ev) => ev.preventDefault(), { passive: false });

    swatchButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const color = btn.getAttribute('data-color') || 'rainbow';
        if (color === 'custom') {
          const isOpen = colorEaselEl && !colorEaselEl.classList.contains('hidden');
          const wasActive = btn.classList.contains('active');
          selectedColor = customColor;
          setActiveSwatch(btn);
          if (isOpen && wasActive) {
            closeColorEasel();
          } else {
            openColorEasel();
          }
          return;
        }
        selectedColor = color;
        setActiveSwatch(btn);
        closeColorEasel();
      });
    });

    function onEaselSliderChange() {
      const h = easelHueSlider ? Number(easelHueSlider.value) : 198;
      const f = easelFrostSlider ? Number(easelFrostSlider.value) : 52;
      const hex = frostyHexFromSliders(h, f);
      applyCustomColor(hex, true);
      syncEaselVisuals(hex, h, f);
    }

    if (easelHueSlider) {
      easelHueSlider.addEventListener('input', onEaselSliderChange);
    }
    if (easelFrostSlider) {
      easelFrostSlider.addEventListener('input', onEaselSliderChange);
    }
    if (btnEaselClose) {
      btnEaselClose.addEventListener('click', closeColorEasel);
    }
    easelChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        const hex = chip.getAttribute('data-chip');
        if (!hex) return;
        applyCustomColor(hex, true);
        syncEaselSlidersToHex(hex);
      });
    });

    btnModeZen.addEventListener('click', () => {
      if (mode !== 'zen') {
        switchToZenMode();
      }
    });

    btnModeRush.addEventListener('click', () => {
      startRushRound();
    });

    if (btnTheme) {
      btnTheme.addEventListener('click', cycleTheme);
    }

    if (btnRefreshPattern) {
      btnRefreshPattern.addEventListener('click', () => {
        triggerFrostWipe(() => {
          if (mode === 'rush' && rushActive) {
            ensureRushTargets();
          }
          updateZenHud();
        }, true);
      });
    }

    btnSave.addEventListener('click', saveSnapshotPNG);
    btnMute.addEventListener('click', toggleMute);

    btnZenSave.addEventListener('click', saveSnapshotPNG);
    btnZenNew.addEventListener('click', () => {
      triggerFrostWipe(() => updateZenHud(), true);
    });
    btnZenDismiss.addEventListener('click', () => {
      zenBanner.classList.add('hidden');
    });

    // Rush Results Modal & Share Flow
    if (rushPlayerNameInput) {
      rushPlayerNameInput.addEventListener('input', () => {
        const clean = sanitizeName(rushPlayerNameInput.value);
        savePlayerName(rushPlayerNameInput.value);
        if (lastRushEntryId) {
          const entry = savedScores.find((e) => e.id === lastRushEntryId);
          if (entry) {
            entry.name = clean;
            persistSavedScores();
            renderLadderSnippet(modalLadderEl, lastRushEntryId);
          }
        }
      });
    }

    if (btnRushShare) {
      btnRushShare.addEventListener('click', handleShareRushScore);
    }

    btnRushAgain.addEventListener('click', startRushRound);
    btnRushZen.addEventListener('click', switchToZenMode);

    // Incoming Shared Score Card actions -> Photo Fakeout -> Tap to Start Rush / Zen
    if (btnSharedNewGame) {
      btnSharedNewGame.addEventListener('click', () => startFromSharedCard('zen'));
    }
    if (btnSharedChallenge) {
      btnSharedChallenge.addEventListener('click', () => startFromSharedCard('rush'));
    }

    window.addEventListener('resize', handleResize);
  }

  // =========================================================================
  // Bootstrap
  // =========================================================================

  function init() {
    applyTheme(currentTheme, false);
    syncEaselSlidersToHex(customColor);
    initCanvasAndLayout(false);
    updateModeUI();
    updateRushHud();
    syncMuteUI();
    bindEvents();
    checkIncomingSharedScore();
    requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
