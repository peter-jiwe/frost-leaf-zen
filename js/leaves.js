/**
 * Frost Leaf Zen — 2D Frosted-Glass Botanical Leaf Layout & Renderer
 *
 * Exports `window.FrostLeaves`:
 *   - PATTERN_COUNT (12 distinct starting points on the frosted-leaf pattern)
 *   - getPatternCount()
 *   - generateLayout(width, height, patternIndex = 0)
 *   - captureBackgroundSnapshot(width, height)
 *   - hitTest(leaves, x, y, extraRadius = 14)
 *   - drawFrostedBackground(ctx, width, height, time)
 *   - drawLeaf(ctx, leaf, time)
 */
(function (global) {
  'use strict';

  // ---------------------------------------------------------------------------
  // Deterministic PRNG & Color Helpers
  // ---------------------------------------------------------------------------

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function parseHexColor(hex) {
    if (!hex || typeof hex !== 'string') return { r: 255, g: 255, b: 255 };
    let clean = hex.trim().replace(/^#/, '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    const num = parseInt(clean, 16);
    if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbaStr(c, alpha) {
    return `rgba(${c.r}, ${c.g}, ${c.b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  function mixColor(c1, c2, t) {
    return {
      r: Math.round(lerp(c1.r, c2.r, t)),
      g: Math.round(lerp(c1.g, c2.g, t)),
      b: Math.round(lerp(c1.b, c2.b, t))
    };
  }

  const WHITE = { r: 255, g: 255, b: 255 };
  const DEEP_SLATE = { r: 20, g: 35, b: 52 };

  // Cache parsed color palettes per hex string for 60fps rendering
  const colorCache = new Map();
  function getStainedGlassPalette(hex) {
    let entry = colorCache.get(hex);
    if (entry) return entry;
    const base = parseHexColor(hex);
    const brightCore = mixColor(base, WHITE, 0.56);
    const midGlow = mixColor(base, WHITE, 0.16);
    const richEdge = mixColor(base, DEEP_SLATE, 0.24);
    entry = {
      base,
      brightCore,
      midGlow,
      richEdge,
      haloStrong: rgbaStr(base, 0.52),
      haloSoft: rgbaStr(midGlow, 0.26),
      haloZero: rgbaStr(base, 0)
    };
    colorCache.set(hex, entry);
    return entry;
  }

  // ---------------------------------------------------------------------------
  // Internal Layout Memory & Seamless Master Sheet Cache (12 Starting Points)
  // ---------------------------------------------------------------------------

  const PATTERN_COUNT = 12;

  // 12 well-dispersed starting points (u, v) in [0, 1) x [0, 1) across the
  // seamless 2.5x2.5 toroidal frosted-film master sheet. Ordered so consecutive
  // indices jump to distant, non-overlapping regions of the botanical pattern.
  const PATTERN_OFFSETS = [
    { u: 0.00, v: 0.00 }, // 1
    { u: 0.66, v: 0.67 }, // 2
    { u: 0.33, v: 0.33 }, // 3
    { u: 0.75, v: 0.00 }, // 4
    { u: 0.16, v: 0.67 }, // 5
    { u: 0.58, v: 0.33 }, // 6
    { u: 0.91, v: 0.67 }, // 7
    { u: 0.25, v: 0.00 }, // 8
    { u: 0.83, v: 0.33 }, // 9
    { u: 0.41, v: 0.67 }, // 10
    { u: 0.50, v: 0.00 }, // 11
    { u: 0.08, v: 0.33 }  // 12
  ];

  let lastLayoutLeaves = [];
  let lastLayoutDims = { width: 0, height: 0 };
  let lastLayoutPatternIndex = 0;

  const masterSheetCache = {
    key: '',
    sheet: null
  };

  function normalizePatternIndex(patternIndex) {
    if (typeof patternIndex !== 'number' || !Number.isFinite(patternIndex)) {
      return 0;
    }
    return ((Math.floor(patternIndex) % PATTERN_COUNT) + PATTERN_COUNT) % PATTERN_COUNT;
  }

  function getPatternCount() {
    return PATTERN_COUNT;
  }

  // ---------------------------------------------------------------------------
  // 1. generateLayout(width, height, patternIndex = 0)
  // ---------------------------------------------------------------------------

  function leafCollisionCircles(x, y, angle, length, width, type) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    if (type === 'sprig') {
      const rMain = Math.min(length, width) * 0.36;
      const offset = length * 0.24;
      return [
        { x: x - cos * offset, y: y - sin * offset, r: rMain * 0.9 },
        { x: x, y: y, r: rMain * 1.05 },
        { x: x + cos * offset, y: y + sin * offset, r: rMain * 0.92 }
      ];
    }
    const rCenter = width * 0.46;
    const rTip = width * 0.34;
    const span = Math.max(0, length * 0.31);
    return [
      { x: x - cos * span, y: y - sin * span, r: rTip },
      { x: x, y: y, r: rCenter },
      { x: x + cos * span, y: y + sin * span, r: rTip }
    ];
  }

  function circlesOverlap(cA, cB, pad) {
    for (let i = 0; i < cA.length; i++) {
      const a = cA[i];
      for (let j = 0; j < cB.length; j++) {
        const b = cB[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const minDist = a.r + b.r + pad;
        if (dx * dx + dy * dy < minDist * minDist) {
          return true;
        }
      }
    }
    return false;
  }

  function circlesOverlapToroidal(cA, cB, pad, tileW, tileH) {
    const halfW = tileW * 0.5;
    const halfH = tileH * 0.5;
    for (let i = 0; i < cA.length; i++) {
      const a = cA[i];
      for (let j = 0; j < cB.length; j++) {
        const b = cB[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        if (dx > halfW) dx -= tileW;
        else if (dx < -halfW) dx += tileW;
        if (dy > halfH) dy -= tileH;
        else if (dy < -halfH) dy += tileH;
        const minDist = a.r + b.r + pad;
        if (dx * dx + dy * dy < minDist * minDist) {
          return true;
        }
      }
    }
    return false;
  }

  function insidePlayableBounds(x, y, angle, length, width, bounds) {
    const cos = Math.abs(Math.cos(angle));
    const sin = Math.abs(Math.sin(angle));
    const halfX = (length * 0.5) * cos + (width * 0.5) * sin;
    const halfY = (length * 0.5) * sin + (width * 0.5) * cos;
    return (
      x - halfX >= bounds.left &&
      x + halfX <= bounds.right &&
      y - halfY >= bounds.top &&
      y + halfY <= bounds.bottom
    );
  }

  function naturalAnglePeriodic(x, y, tileW, tileH, rand) {
    // Seamless periodic botanical flow inspired by the frosted window film:
    // mostly upward-sweeping diagonals with gentle organic wave variation.
    const u = x / Math.max(1, tileW);
    const v = y / Math.max(1, tileH);
    const wave =
      Math.sin(u * Math.PI * 4 + v * Math.PI * 2) * 0.48 +
      Math.cos(u * Math.PI * 2 - v * Math.PI * 4) * 0.22;
    const baseUp = -Math.PI * 0.5; // pointing upward
    const tilt = (rand() - 0.5) * 2.1 + wave;
    // Occasionally allow a gentle downward/sideways sprig like the film pattern
    if (rand() < 0.16) {
      return baseUp + tilt + (rand() < 0.5 ? 1.15 : -1.15);
    }
    return baseUp + tilt;
  }

  function pickLeafType(rand) {
    const r = rand();
    if (r < 0.50) return 'willow';
    if (r < 0.82) return 'broad';
    return 'sprig';
  }

  function dimensionsForType(type, cellSize, scaleMul, rand) {
    const s = cellSize * scaleMul;
    if (type === 'willow') {
      const len = s * (1.28 + rand() * 0.34);
      const wid = len * (0.26 + rand() * 0.07);
      return { length: len, width: wid };
    }
    if (type === 'broad') {
      const len = s * (0.94 + rand() * 0.26);
      const wid = len * (0.48 + rand() * 0.11);
      return { length: len, width: wid };
    }
    // sprig (3-leaf botanical cluster)
    const len = s * (0.96 + rand() * 0.24);
    const wid = len * (0.72 + rand() * 0.12);
    return { length: len, width: wid };
  }

  function getOrBuildMasterSheet(bounds, targetCount, cellSize, breathingPad) {
    const key = `${Math.round(bounds.width)}x${Math.round(bounds.height)}`;
    if (masterSheetCache.key === key && masterSheetCache.sheet) {
      return masterSheetCache.sheet;
    }

    const tileScale = 2.5;
    const tileW = bounds.width * tileScale;
    const tileH = bounds.height * tileScale;
    const masterTarget = Math.round(targetCount * tileScale * tileScale);

    const seedInt = ((Math.round(bounds.width) * 73856093) ^ (Math.round(bounds.height) * 19349663) ^ 0x5f3759df) >>> 0;
    const rand = mulberry32(seedInt);

    // Toroidal spatial hash grid for fast O(1) collision checks
    const gCols = Math.max(4, Math.floor(tileW / (cellSize * 1.9)));
    const gRows = Math.max(4, Math.floor(tileH / (cellSize * 1.9)));
    const gCellW = tileW / gCols;
    const gCellH = tileH / gRows;
    const buckets = new Array(gCols * gRows);
    for (let i = 0; i < buckets.length; i++) {
      buckets[i] = [];
    }

    const masterLeaves = [];
    const placedCircles = [];

    function cellIndex(x, y) {
      const cx = ((Math.floor(x / gCellW) % gCols) + gCols) % gCols;
      const cy = ((Math.floor(y / gCellH) % gRows) + gRows) % gRows;
      return { cx, cy };
    }

    function collidesInGrid(x, y, circles) {
      const { cx, cy } = cellIndex(x, y);
      for (let dy = -1; dy <= 1; dy++) {
        const ny = (cy + dy + gRows) % gRows;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = (cx + dx + gCols) % gCols;
          const bucket = buckets[ny * gCols + nx];
          for (let k = 0; k < bucket.length; k++) {
            if (circlesOverlapToroidal(circles, placedCircles[bucket[k]], breathingPad, tileW, tileH)) {
              return true;
            }
          }
        }
      }
      return false;
    }

    function tryPlaceMaster(cx, cy, scaleMul, maxAttempts) {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const shrink = 1 - attempt * 0.045;
        const type = pickLeafType(rand);
        const dims = dimensionsForType(type, cellSize, scaleMul * Math.max(0.74, shrink), rand);
        const jitter = cellSize * (0.28 + attempt * 0.06);
        const x = ((cx + (rand() - 0.5) * jitter) % tileW + tileW) % tileW;
        const y = ((cy + (rand() - 0.5) * jitter) % tileH + tileH) % tileH;
        const angle = naturalAnglePeriodic(x, y, tileW, tileH, rand);

        const circles = leafCollisionCircles(x, y, angle, dims.length, dims.width, type);
        if (!collidesInGrid(x, y, circles)) {
          const idx = masterLeaves.length;
          masterLeaves.push({
            type,
            x,
            y,
            angle,
            length: dims.length,
            width: dims.width,
            seed: rand()
          });
          placedCircles.push(circles);
          const cell = cellIndex(x, y);
          buckets[cell.cy * gCols + cell.cx].push(idx);
          return true;
        }
      }
      return false;
    }

    // Pass 1: Jittered hex-like grid across the seamless toroidal sheet
    const aspect = tileW / tileH;
    const cols = Math.max(10, Math.round(Math.sqrt(masterTarget * aspect * 1.06)));
    const rows = Math.max(10, Math.round((masterTarget / cols) * 1.08));
    const stepX = tileW / cols;
    const stepY = tileH / rows;

    const cells = [];
    for (let r = 0; r < rows; r++) {
      const rowOffset = (r % 2 === 1) ? stepX * 0.35 : -stepX * 0.12;
      for (let c = 0; c < cols; c++) {
        const cx = ((c + 0.5) * stepX + rowOffset * 0.5 + tileW) % tileW;
        const cy = (r + 0.5) * stepY;
        cells.push({ cx, cy });
      }
    }

    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = cells[i];
      cells[i] = cells[j];
      cells[j] = tmp;
    }

    for (let i = 0; i < cells.length && masterLeaves.length < masterTarget; i++) {
      tryPlaceMaster(cells[i].cx, cells[i].cy, 0.96, 5);
    }

    // Pass 2: Dart-throwing gap filler across the toroidal sheet
    const maxDarts = Math.round(masterTarget * 5.5);
    for (let d = 0; d < maxDarts && masterLeaves.length < masterTarget; d++) {
      const rx = rand() * tileW;
      const ry = rand() * tileH;
      const scale = d < maxDarts * 0.5 ? 0.88 : 0.78;
      tryPlaceMaster(rx, ry, scale, 2);
    }

    const sheet = { tileW, tileH, leaves: masterLeaves };
    masterSheetCache.key = key;
    masterSheetCache.sheet = sheet;
    return sheet;
  }

  function generateLayout(width, height, patternIndex) {
    const w = Math.max(280, Math.round(width || 800));
    const h = Math.max(360, Math.round(height || 600));
    const pIdx = normalizePatternIndex(patternIndex);

    // Margins reserved for HUD pills (top ~56px), palette bar (bottom ~80px),
    // pull-cord (right ~44px), and crisp left breathing space.
    const marginLeft = 18;
    const marginRight = 46;
    const marginTop = 58;
    const marginBottom = 82;

    const bounds = {
      left: marginLeft,
      right: w - marginRight,
      top: marginTop,
      bottom: h - marginBottom,
      width: Math.max(180, w - marginLeft - marginRight),
      height: Math.max(200, h - marginTop - marginBottom)
    };

    const area = bounds.width * bounds.height;
    // Aim solidly in the 58..82 leaf sweet spot across mobile & desktop
    const targetCount = clamp(Math.round(58 + area / 36000), 60, 80);
    const cellSize = Math.sqrt(area / targetCount);
    const breathingPad = clamp(cellSize * 0.055, 2.5, 6.5);

    const sheet = getOrBuildMasterSheet(bounds, targetCount, cellSize, breathingPad);
    const offset = PATTERN_OFFSETS[pIdx];
    const ox = offset.u * sheet.tileW;
    const oy = offset.v * sheet.tileH;

    const leaves = [];
    const placedCircles = [];

    // 1. Slice the active starting-point window out of the seamless master film
    for (let i = 0; i < sheet.leaves.length; i++) {
      const ml = sheet.leaves[i];
      const vx = ((ml.x - ox) % sheet.tileW + sheet.tileW) % sheet.tileW;
      if (vx > bounds.width) continue;
      const vy = ((ml.y - oy) % sheet.tileH + sheet.tileH) % sheet.tileH;
      if (vy > bounds.height) continue;

      const x = bounds.left + vx;
      const y = bounds.top + vy;
      if (!insidePlayableBounds(x, y, ml.angle, ml.length, ml.width, bounds)) {
        continue;
      }

      const circles = leafCollisionCircles(x, y, ml.angle, ml.length, ml.width, ml.type);
      leaves.push({
        id: leaves.length,
        type: ml.type,
        x,
        y,
        angle: ml.angle,
        length: ml.length,
        width: ml.width,
        colorHex: null,
        glow: 0,
        fillAnim: 0,
        shimmer: 0,
        golden: false,
        goldenPulse: 0,
        target: false,
        missFlash: 0,
        seed: ml.seed
      });
      placedCircles.push(circles);
    }

    // 2. Gentle border-tucking pass so perimeter margins stay lush where
    // master-sheet leaves straddled the pane edge
    const edgeRand = mulberry32(((w * 2654435761) ^ (h * 2246822519) ^ ((pIdx + 1) * 3266489917)) >>> 0);
    const maxEdgeDarts = 260;
    for (let d = 0; d < maxEdgeDarts && leaves.length < targetCount; d++) {
      const rx = bounds.left + edgeRand() * bounds.width;
      const ry = bounds.top + edgeRand() * bounds.height;
      const type = pickLeafType(edgeRand);
      const scale = d < 130 ? 0.88 : 0.78;
      const dims = dimensionsForType(type, cellSize, scale, edgeRand);
      const sx = ((rx - bounds.left + ox) % sheet.tileW + sheet.tileW) % sheet.tileW;
      const sy = ((ry - bounds.top + oy) % sheet.tileH + sheet.tileH) % sheet.tileH;
      const angle = naturalAnglePeriodic(sx, sy, sheet.tileW, sheet.tileH, edgeRand);

      if (!insidePlayableBounds(rx, ry, angle, dims.length, dims.width, bounds)) {
        continue;
      }

      const circles = leafCollisionCircles(rx, ry, angle, dims.length, dims.width, type);
      let collides = false;
      for (let k = 0; k < placedCircles.length; k++) {
        if (circlesOverlap(circles, placedCircles[k], breathingPad)) {
          collides = true;
          break;
        }
      }
      if (!collides) {
        leaves.push({
          id: leaves.length,
          type,
          x: rx,
          y: ry,
          angle,
          length: dims.length,
          width: dims.width,
          colorHex: null,
          glow: 0,
          fillAnim: 0,
          shimmer: 0,
          golden: false,
          goldenPulse: 0,
          target: false,
          missFlash: 0,
          seed: edgeRand()
        });
        placedCircles.push(circles);
      }
    }

    // Sort lightly by y so subtle overlap/glow layering looks natural
    leaves.sort((a, b) => a.y - b.y);
    for (let i = 0; i < leaves.length; i++) {
      leaves[i].id = i;
    }

    // Remember layout so drawFrostedBackground can tuck berry-dots in negative space
    lastLayoutLeaves = leaves;
    lastLayoutDims = { width: w, height: h };
    lastLayoutPatternIndex = pIdx;
    // Invalidate background cache so decorative dots align with the fresh starting point
    bgCache.key = '';

    return leaves;
  }

  // ---------------------------------------------------------------------------
  // 2. hitTest(leaves, x, y, extraRadius = 14)
  // ---------------------------------------------------------------------------

  function hitTest(leaves, x, y, extraRadius) {
    if (!Array.isArray(leaves) || leaves.length === 0) return null;
    const pad = typeof extraRadius === 'number' ? extraRadius : 14;

    let bestInside = null;
    let bestInsideScore = Infinity;

    let bestNear = null;
    let bestNearDist = Infinity;

    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i];
      const dx = x - leaf.x;
      const dy = y - leaf.y;

      // Fast bounding-radius reject
      const maxR = Math.max(leaf.length, leaf.width) * 0.58 + pad;
      if (dx * dx + dy * dy > maxR * maxR) continue;

      // Transform point into leaf-local coordinates (major axis along +X)
      const cos = Math.cos(-leaf.angle);
      const sin = Math.sin(-leaf.angle);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;

      const rx = leaf.length * (leaf.type === 'sprig' ? 0.54 : 0.52);
      const ry = leaf.width * (leaf.type === 'sprig' ? 0.56 : 0.54);

      // Normalized elliptical distance inside leaf silhouette
      const nx = lx / Math.max(1, rx);
      const ny = ly / Math.max(1, ry);
      const normDist = Math.hypot(nx, ny);

      if (normDist <= 1.0) {
        if (normDist < bestInsideScore) {
          bestInsideScore = normDist;
          bestInside = leaf;
        }
        continue;
      }

      // Forgiving thumb-touch capsule distance outside the leaf shape
      if (!bestInside && pad > 0) {
        const halfSpine = Math.max(0, rx - ry * 0.85);
        const clampedX = clamp(lx, -halfSpine, halfSpine);
        const distToEdge = Math.hypot(lx - clampedX, ly) - ry;
        if (distToEdge <= pad && distToEdge < bestNearDist) {
          bestNearDist = distToEdge;
          bestNear = leaf;
        }
      }
    }

    return bestInside || bestNear;
  }

  // ---------------------------------------------------------------------------
  // Zen Themes ('frost' | 'dusk' | 'aurora')
  // ---------------------------------------------------------------------------

  const THEMES = [
    { id: 'frost', name: 'Morning Frost', icon: '❄️' },
    { id: 'dusk', name: 'Winter Dusk', icon: '🔮' },
    { id: 'aurora', name: 'Midnight Frost', icon: '🌌' }
  ];

  const THEME_MAP = {
    frost: {
      baseStops: [
        [0.0, '#dce6ee'],
        [0.28, '#cedbe4'],
        [0.62, '#b2c2ce'],
        [1.0, '#96a7b5']
      ],
      bloom1: {
        x0: 0.56, y0: 0.16, x1: 0.52, y1: 0.24, rScale: 0.78,
        stops: [
          [0.0, 'rgba(255, 253, 247, 0.62)'],
          [0.38, 'rgba(241, 247, 251, 0.28)'],
          [1.0, 'rgba(180, 198, 212, 0)']
        ]
      },
      bloom2: {
        x: 0.16, y: 0.82, rScale: 0.55,
        stops: [
          [0.0, 'rgba(130, 150, 168, 0.24)'],
          [1.0, 'rgba(130, 150, 168, 0)']
        ]
      },
      sheenStops: [
        [0.0, 'rgba(255, 255, 255, 0)'],
        [0.45, 'rgba(255, 255, 255, 0.14)'],
        [0.65, 'rgba(255, 255, 255, 0.04)'],
        [1.0, 'rgba(255, 255, 255, 0)']
      ],
      extraFrostGrain: false,
      decoRgb: '255, 255, 255',
      decoFloretAlpha: 0.66,
      decoCenterAlpha: 0.45,
      vignetteStops: [
        [0.0, 'rgba(65, 82, 98, 0)'],
        [1.0, 'rgba(62, 78, 94, 0.24)']
      ],
      bevelShadow: 'rgba(58, 72, 86, 0.28)',
      bevelHighlight: 'rgba(255, 255, 255, 0.52)',
      bevelGroove: 'rgba(92, 110, 126, 0.22)',
      causticStops: [
        [0.0, 'rgba(255, 255, 255, 0.09)'],
        [0.6, 'rgba(244, 250, 255, 0.03)'],
        [1.0, 'rgba(255, 255, 255, 0)']
      ],
      leafUncoloredFill: [
        'rgba(255, 255, 255, 0.22)',
        'rgba(255, 255, 255, 0.13)',
        'rgba(240, 248, 255, 0.19)'
      ],
      leafUncoloredOutline: 'rgba(255, 255, 255, 0.88)',
      leafUncoloredStem: 'rgba(255, 255, 255, 0.84)',
      leafUncoloredVeins: 'rgba(255, 255, 255, 0.74)',
      leafUncoloredSprigVeins: 'rgba(255, 255, 255, 0.72)',
      leafColoredHaloBoost: 0
    },
    dusk: {
      baseStops: [
        [0.0, '#cfcfe6'],
        [0.30, '#bebdd9'],
        [0.64, '#9fa1c4'],
        [1.0, '#8286ac']
      ],
      bloom1: {
        x0: 0.58, y0: 0.16, x1: 0.52, y1: 0.24, rScale: 0.80,
        stops: [
          [0.0, 'rgba(244, 242, 255, 0.56)'],
          [0.40, 'rgba(218, 216, 246, 0.26)'],
          [1.0, 'rgba(156, 160, 206, 0)']
        ]
      },
      bloom2: {
        x: 0.16, y: 0.84, rScale: 0.58,
        stops: [
          [0.0, 'rgba(94, 96, 148, 0.28)'],
          [1.0, 'rgba(94, 96, 148, 0)']
        ]
      },
      sheenStops: [
        [0.0, 'rgba(245, 242, 255, 0)'],
        [0.45, 'rgba(244, 240, 255, 0.15)'],
        [0.66, 'rgba(226, 224, 252, 0.05)'],
        [1.0, 'rgba(245, 242, 255, 0)']
      ],
      extraFrostGrain: false,
      decoRgb: '255, 255, 255',
      decoFloretAlpha: 0.68,
      decoCenterAlpha: 0.46,
      vignetteStops: [
        [0.0, 'rgba(54, 52, 88, 0)'],
        [1.0, 'rgba(48, 46, 82, 0.28)']
      ],
      bevelShadow: 'rgba(50, 48, 84, 0.30)',
      bevelHighlight: 'rgba(255, 255, 255, 0.54)',
      bevelGroove: 'rgba(96, 94, 138, 0.24)',
      causticStops: [
        [0.0, 'rgba(244, 240, 255, 0.10)'],
        [0.6, 'rgba(224, 220, 255, 0.03)'],
        [1.0, 'rgba(244, 240, 255, 0)']
      ],
      leafUncoloredFill: [
        'rgba(255, 255, 255, 0.20)',
        'rgba(246, 246, 255, 0.11)',
        'rgba(238, 240, 255, 0.17)'
      ],
      leafUncoloredOutline: 'rgba(255, 255, 255, 0.91)',
      leafUncoloredStem: 'rgba(255, 255, 255, 0.86)',
      leafUncoloredVeins: 'rgba(255, 255, 255, 0.77)',
      leafUncoloredSprigVeins: 'rgba(255, 255, 255, 0.74)',
      leafColoredHaloBoost: 0.08
    },
    aurora: {
      baseStops: [
        [0.0, '#21334c'],
        [0.32, '#243d57'],
        [0.66, '#1d394e'],
        [1.0, '#152a3d']
      ],
      bloom1: {
        x0: 0.62, y0: 0.16, x1: 0.56, y1: 0.26, rScale: 0.78,
        stops: [
          [0.0, 'rgba(146, 244, 228, 0.28)'],
          [0.42, 'rgba(92, 204, 206, 0.14)'],
          [1.0, 'rgba(30, 68, 96, 0)']
        ]
      },
      bloom2: {
        x: 0.20, y: 0.28, rScale: 0.62,
        stops: [
          [0.0, 'rgba(164, 152, 248, 0.24)'],
          [0.5, 'rgba(116, 110, 210, 0.10)'],
          [1.0, 'rgba(36, 42, 88, 0)']
        ]
      },
      sheenStops: [
        [0.0, 'rgba(210, 244, 255, 0)'],
        [0.38, 'rgba(206, 244, 255, 0.13)'],
        [0.64, 'rgba(176, 228, 252, 0.08)'],
        [1.0, 'rgba(210, 244, 255, 0)']
      ],
      extraFrostGrain: true,
      decoRgb: '238, 250, 255',
      decoFloretAlpha: 0.70,
      decoCenterAlpha: 0.48,
      vignetteStops: [
        [0.0, 'rgba(8, 16, 30, 0)'],
        [1.0, 'rgba(8, 16, 30, 0.42)']
      ],
      bevelShadow: 'rgba(6, 12, 24, 0.46)',
      bevelHighlight: 'rgba(220, 244, 255, 0.44)',
      bevelGroove: 'rgba(130, 198, 222, 0.22)',
      causticStops: [
        [0.0, 'rgba(166, 246, 236, 0.10)'],
        [0.55, 'rgba(182, 168, 255, 0.04)'],
        [1.0, 'rgba(166, 246, 236, 0)']
      ],
      leafUncoloredFill: [
        'rgba(224, 244, 255, 0.15)',
        'rgba(204, 234, 255, 0.08)',
        'rgba(218, 242, 255, 0.12)'
      ],
      leafUncoloredOutline: 'rgba(244, 251, 255, 0.92)',
      leafUncoloredStem: 'rgba(238, 248, 255, 0.86)',
      leafUncoloredVeins: 'rgba(224, 242, 255, 0.76)',
      leafUncoloredSprigVeins: 'rgba(224, 242, 255, 0.72)',
      leafColoredHaloBoost: 0.22
    }
  };

  let activeThemeId = 'frost';

  function getActiveThemeStyle() {
    return THEME_MAP[activeThemeId] || THEME_MAP.frost;
  }

  function setTheme(themeId) {
    // Map legacy 'sunset' theme ID gracefully to 'dusk'
    const normalized = themeId === 'sunset' ? 'dusk' : themeId;
    if (THEME_MAP[normalized] && activeThemeId !== normalized) {
      activeThemeId = normalized;
      bgCache.key = '';
    }
    return activeThemeId;
  }

  function getTheme() {
    return activeThemeId;
  }

  // ---------------------------------------------------------------------------
  // 3. drawFrostedBackground(ctx, width, height, time)
  // ---------------------------------------------------------------------------

  const bgCache = {
    canvas: null,
    grainCanvas: null,
    key: ''
  };

  function getGrainTile() {
    if (bgCache.grainCanvas) return bgCache.grainCanvas;
    const size = 160;
    const tile = document.createElement('canvas');
    tile.width = size;
    tile.height = size;
    const gctx = tile.getContext('2d');
    const img = gctx.createImageData(size, size);
    const data = img.data;
    const rand = mulberry32(0x1337c0de);

    for (let i = 0; i < data.length; i += 4) {
      const n = rand();
      // Fine sandblasted frosted-glass micro-crystals
      if (n > 0.58) {
        // Bright frost crystal speck
        data[i] = 248;
        data[i + 1] = 252;
        data[i + 2] = 255;
        data[i + 3] = Math.floor((n - 0.58) * 58);
      } else if (n < 0.24) {
        // Subtle cool etched micro-pore
        data[i] = 104;
        data[i + 1] = 122;
        data[i + 2] = 138;
        data[i + 3] = Math.floor((0.24 - n) * 44);
      } else {
        data[i + 3] = 0;
      }
    }
    gctx.putImageData(img, 0, 0);
    bgCache.grainCanvas = tile;
    return tile;
  }

  function isPointNearAnyLeaf(px, py, clearance) {
    for (let i = 0; i < lastLayoutLeaves.length; i++) {
      const leaf = lastLayoutLeaves[i];
      const dx = px - leaf.x;
      const dy = py - leaf.y;
      const r = Math.max(leaf.length, leaf.width) * 0.42 + clearance;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  function drawEtchedBerryCluster(ctx, cx, cy, scale, angle, rand, rgb) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    // Triangular / spray cluster of 9..14 tiny crisp etched white frost dots
    const count = 9 + Math.floor(rand() * 6);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(Math.sqrt(i * 1.9));
      const spread = (row + 0.6) * 3.4 * scale;
      const px = (rand() - 0.5) * spread * 1.7;
      const py = (row * 3.5 - 6) * scale + (rand() - 0.5) * 2.2 * scale;
      const r = (1.05 + rand() * 0.95) * scale;
      ctx.fillStyle = `rgba(${rgb}, ${(0.5 + rand() * 0.28).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEtchedFloret(ctx, cx, cy, scale, rotation, rgb, floretAlpha, centerAlpha) {
    // Tiny 6-dot / 5-petal frost star floret visible in the window photo
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    const petals = 6;
    const dist = 4.2 * scale;
    ctx.fillStyle = `rgba(${rgb}, ${floretAlpha})`;
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2;
      const px = Math.cos(a) * dist;
      const py = Math.sin(a) * dist;
      ctx.beginPath();
      ctx.ellipse(px, py, 1.55 * scale, 1.05 * scale, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(${rgb}, ${centerAlpha})`;
    ctx.beginPath();
    ctx.arc(0, 0, 0.95 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function buildFrostedBackgroundCache(width, height, dpr) {
    const theme = getActiveThemeStyle();
    const canvas = bgCache.canvas || document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Base luminous frosted-glass gradient for active theme
    const baseGrad = ctx.createLinearGradient(0, 0, width * 0.35, height);
    for (let i = 0; i < theme.baseStops.length; i++) {
      baseGrad.addColorStop(theme.baseStops[i][0], theme.baseStops[i][1]);
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Primary atmospheric daylight / aurora bloom
    const b1 = theme.bloom1;
    const bloom1 = ctx.createRadialGradient(
      width * b1.x0, height * b1.y0, width * 0.04,
      width * b1.x1, height * b1.y1, Math.max(width, height) * b1.rScale
    );
    for (let i = 0; i < b1.stops.length; i++) {
      bloom1.addColorStop(b1.stops[i][0], b1.stops[i][1]);
    }
    ctx.fillStyle = bloom1;
    ctx.fillRect(0, 0, width, height);

    // Secondary ambient reflection / twilight aurora bloom
    const b2 = theme.bloom2;
    const bloom2 = ctx.createRadialGradient(
      width * b2.x, height * b2.y, 10,
      width * b2.x, height * b2.y, Math.max(width, height) * b2.rScale
    );
    for (let i = 0; i < b2.stops.length; i++) {
      bloom2.addColorStop(b2.stops[i][0], b2.stops[i][1]);
    }
    ctx.fillStyle = bloom2;
    ctx.fillRect(0, 0, width, height);

    // Subtle frosted horizontal sheen band across upper-mid glass
    const sheen = ctx.createLinearGradient(0, height * 0.06, width, height * 0.58);
    for (let i = 0; i < theme.sheenStops.length; i++) {
      sheen.addColorStop(theme.sheenStops[i][0], theme.sheenStops[i][1]);
    }
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);

    // 3. Cached fine sandblasted frost grain texture
    const grainTile = getGrainTile();
    const pattern = ctx.createPattern(grainTile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
      if (theme.extraFrostGrain) {
        // Extra crisp frosted-crystal pass so Midnight Frost clearly reads as frosted glass
        ctx.globalAlpha = 0.72;
        ctx.translate(47, 31);
        ctx.fillRect(-47, -31, width + 47, height + 31);
      }
      ctx.restore();
    }

    // 4. Delicate unclickable etched white berry-dot clusters & tiny florets in negative space
    const rand = mulberry32(((width * 919) ^ (height * 353) ^ ((lastLayoutPatternIndex + 1) * 0x9e3779b9)) >>> 0);
    const hasLayout =
      lastLayoutLeaves.length > 0 &&
      Math.abs(lastLayoutDims.width - width) < 4 &&
      Math.abs(lastLayoutDims.height - height) < 4;

    const decoScale = clamp(Math.sqrt((width * height) / 380000), 0.78, 1.25);
    const placedDeco = [];

    function decoTooClose(px, py, minDist) {
      for (let i = 0; i < placedDeco.length; i++) {
        const dx = px - placedDeco[i].x;
        const dy = py - placedDeco[i].y;
        if (dx * dx + dy * dy < minDist * minDist) return true;
      }
      return false;
    }

    const targetClusters = clamp(Math.round((width * height) / 14500), 26, 54);
    let placed = 0;
    for (let attempt = 0; attempt < 900 && placed < targetClusters; attempt++) {
      const px = 22 + rand() * Math.max(10, width - 66);
      const py = 54 + rand() * Math.max(10, height - 134);
      const minSpacing = 42 * decoScale;
      if (decoTooClose(px, py, minSpacing)) continue;
      if (hasLayout && isPointNearAnyLeaf(px, py, 5 * decoScale)) continue;

      if (rand() < 0.56) {
        drawEtchedBerryCluster(ctx, px, py, decoScale, rand() * Math.PI * 2, rand, theme.decoRgb);
      } else {
        drawEtchedFloret(ctx, px, py, decoScale, rand() * Math.PI * 2, theme.decoRgb, theme.decoFloretAlpha, theme.decoCenterAlpha);
      }
      placedDeco.push({ x: px, y: py });
      placed++;
    }

    // 5. Crisp subtle window-frame inner bevel & soft glass-edge vignette
    const vignette = ctx.createRadialGradient(
      width * 0.5, height * 0.48, Math.min(width, height) * 0.36,
      width * 0.5, height * 0.5, Math.max(width, height) * 0.78
    );
    for (let i = 0; i < theme.vignetteStops.length; i++) {
      vignette.addColorStop(theme.vignetteStops[i][0], theme.vignetteStops[i][1]);
    }
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);

    // Inner recessed bevel lines
    ctx.save();
    // Outer soft frame shadow
    ctx.strokeStyle = theme.bevelShadow;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, width - 6, height - 6);

    // Crisp frosted glass inner highlight bevel
    ctx.strokeStyle = theme.bevelHighlight;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(6.5, 6.5, width - 13, height - 13);

    // Subtle hairline inner groove
    ctx.strokeStyle = theme.bevelGroove;
    ctx.lineWidth = 1;
    ctx.strokeRect(8.5, 8.5, width - 17, height - 17);
    ctx.restore();

    bgCache.canvas = canvas;
    bgCache.key = `${activeThemeId}:p${lastLayoutPatternIndex}:${width}x${height}@${dpr}`;
  }

  function captureBackgroundSnapshot(width, height) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const dpr = Math.min(2, (global.devicePixelRatio || 1));
    const key = `${activeThemeId}:p${lastLayoutPatternIndex}:${w}x${h}@${dpr}`;

    if (bgCache.key !== key || !bgCache.canvas) {
      buildFrostedBackgroundCache(w, h, dpr);
    }

    const snap = document.createElement('canvas');
    snap.width = bgCache.canvas.width;
    snap.height = bgCache.canvas.height;
    const sctx = snap.getContext('2d');
    sctx.drawImage(bgCache.canvas, 0, 0);
    return snap;
  }

  function drawFrostedBackground(ctx, width, height, time) {
    const w = Math.max(1, Math.round(width));
    const h = Math.max(1, Math.round(height));
    const dpr = Math.min(2, (global.devicePixelRatio || 1));
    const key = `${activeThemeId}:p${lastLayoutPatternIndex}:${w}x${h}@${dpr}`;

    if (bgCache.key !== key || !bgCache.canvas) {
      buildFrostedBackgroundCache(w, h, dpr);
    }

    // Fast 1-call cached frosted pane blit
    ctx.drawImage(bgCache.canvas, 0, 0, w, h);

    // Gentle living daylight / northern-lights drift across the frosted glass
    const theme = getActiveThemeStyle();
    const t = (time || 0) * 0.22;
    const driftX = w * (0.5 + Math.sin(t) * 0.14);
    const driftY = h * (0.24 + Math.cos(t * 0.7) * 0.08);
    const r = Math.max(w, h) * 0.52;

    ctx.save();
    const caustic = ctx.createRadialGradient(driftX, driftY, r * 0.05, driftX, driftY, r);
    for (let i = 0; i < theme.causticStops.length; i++) {
      caustic.addColorStop(theme.causticStops[i][0], theme.causticStops[i][1]);
    }
    ctx.fillStyle = caustic;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 4. drawLeaf(ctx, leaf, time)
  // ---------------------------------------------------------------------------

  /**
   * Traces a single pointed botanical blade centered at (0, 0),
   * extending from -halfLen (base) to +halfLen (tip), with subtle natural bend.
   */
  function traceBladePath(ctx, halfLen, halfWid, bend, fullness) {
    const tipX = halfLen;
    const baseX = -halfLen;
    const f = fullness; // ~0.46 for slender willow, ~0.62 for broad ovate

    ctx.moveTo(baseX, 0);
    // Upper edge: base -> tip
    ctx.bezierCurveTo(
      -halfLen * (0.55 - f * 0.25), -halfWid * (0.88 + f * 0.25) + bend * 0.6,
      halfLen * (0.25 + f * 0.15), -halfWid * (0.86 - f * 0.12) + bend,
      tipX, bend * 0.35
    );
    // Lower edge: tip -> base
    ctx.bezierCurveTo(
      halfLen * (0.25 + f * 0.15), halfWid * (0.86 - f * 0.12) + bend,
      -halfLen * (0.55 - f * 0.25), halfWid * (0.88 + f * 0.25) + bend * 0.6,
      baseX, 0
    );
    ctx.closePath();
  }

  /**
   * Draws etched midrib, short petiole stem, and angled side veins for a single blade.
   */
  function drawBladeVeins(ctx, halfLen, halfWid, bend, veinCount, isBroad, lineScale) {
    const tipX = halfLen * 0.90;
    const baseX = -halfLen;
    const stemLen = Math.min(halfLen * 0.22, 9);

    // Short petiole stem + central midrib
    ctx.lineWidth = 1.1 * lineScale;
    ctx.beginPath();
    ctx.moveTo(baseX - stemLen, -bend * 0.12);
    ctx.quadraticCurveTo(0, bend * 0.55, tipX, bend * 0.32);
    ctx.stroke();

    // Angled side veins (feathered herringbone for willow, curved arcuate for broad)
    ctx.lineWidth = 0.78 * lineScale;
    ctx.beginPath();
    for (let i = 1; i <= veinCount; i++) {
      const t = i / (veinCount + 1.15);
      // Point along midrib quadratic curve
      const u = 1 - t;
      const mx = u * u * baseX + 2 * u * t * 0 + t * t * tipX;
      const my = u * u * 0 + 2 * u * t * (bend * 0.55) + t * t * (bend * 0.32);

      // Blade half-width profile at position t
      const profile = Math.sin(Math.pow(t, 0.82) * Math.PI);
      const reachY = halfWid * profile * (isBroad ? 0.84 : 0.78);
      const forwardX = halfLen * (isBroad ? 0.22 : 0.16) * (0.45 + 0.55 * (1 - t));

      if (reachY < 1.8) continue;

      if (isBroad) {
        // Gracefully curving veins for broad leaves
        ctx.moveTo(mx, my);
        ctx.quadraticCurveTo(
          mx + forwardX * 0.45, my - reachY * 0.62,
          mx + forwardX, my - reachY
        );
        ctx.moveTo(mx, my);
        ctx.quadraticCurveTo(
          mx + forwardX * 0.45, my + reachY * 0.62,
          mx + forwardX, my + reachY
        );
      } else {
        // Crisp feathered willow veins
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + forwardX, my - reachY);
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + forwardX, my + reachY);
      }
    }
    ctx.stroke();
  }

  /**
   * Computes sub-leaf definitions for a 3-leaf botanical sprig cluster.
   */
  function getSprigSubLeaves(length, width, seed) {
    const flip = seed > 0.5 ? 1 : -1;
    return [
      // Left-branching leaflet
      {
        x: -length * 0.08,
        y: -width * 0.24 * flip,
        angle: -0.68 * flip,
        halfLen: length * 0.27,
        halfWid: width * 0.17,
        bend: -2.0 * flip
      },
      // Right-branching leaflet
      {
        x: -length * 0.14,
        y: width * 0.23 * flip,
        angle: 0.66 * flip,
        halfLen: length * 0.25,
        halfWid: width * 0.16,
        bend: 2.0 * flip
      },
      // Terminal tip leaflet
      {
        x: length * 0.24,
        y: 0,
        angle: 0.06 * flip,
        halfLen: length * 0.30,
        halfWid: width * 0.19,
        bend: 1.4 * flip
      }
    ];
  }

  /**
   * Traces the full fillable path(s) of a leaf (single blade or 3-leaf sprig).
   */
  function traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, sprigLeaves) {
    ctx.beginPath();
    if (leaf.type === 'sprig') {
      for (let i = 0; i < sprigLeaves.length; i++) {
        const sl = sprigLeaves[i];
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);
        traceBladePath(ctx, sl.halfLen, sl.halfWid, sl.bend, 0.58);
        ctx.restore();
      }
    } else {
      const fullness = leaf.type === 'broad' ? 0.64 : 0.44;
      traceBladePath(ctx, halfLen, halfWid, bend, fullness);
    }
  }

  function drawSparkleStar(ctx, x, y, radius, alpha, color) {
    if (alpha <= 0.01 || radius <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.beginPath();
    const inner = radius * 0.22;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? radius : inner;
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLeaf(ctx, leaf, time) {
    if (!leaf) return;

    const t = time || 0;
    const isColored = Boolean(leaf.colorHex);
    const fillAnim = isColored ? clamp(leaf.fillAnim == null ? 1 : leaf.fillAnim, 0, 1) : 0;
    const glowAmt = clamp(leaf.glow || 0, 0, 1.5);
    const shimmerAmt = clamp(leaf.shimmer || 0, 0, 1);
    const isGolden = Boolean(leaf.golden);
    const isTarget = Boolean(leaf.target) && !isGolden && !isColored;
    const missFlash = clamp(leaf.missFlash || 0, 0, 1);

    // Smooth pop-in scale animation when a leaf is colored
    let scale = 1;
    if (isColored && fillAnim < 1) {
      // Gentle elastic pop that peaks around fillAnim ~0.45 and settles smoothly to 1
      scale = 1 + Math.sin(fillAnim * Math.PI) * 0.13 * (1 - fillAnim * 0.35);
    }
    if (isGolden) {
      const gPulse = 0.5 + 0.5 * Math.sin(t * 5.2 + (leaf.goldenPulse || 0) + leaf.seed * 6.28);
      scale *= 1 + gPulse * 0.055;
    } else if (isTarget) {
      const tPulse = 0.5 + 0.5 * Math.sin(t * 4.6 + leaf.seed * 6.28);
      scale *= 1 + tPulse * 0.042;
    }

    const halfLen = leaf.length * 0.5;
    const halfWid = leaf.width * 0.5;
    const bend = (leaf.seed - 0.5) * leaf.width * 0.34;
    const sprigLeaves = leaf.type === 'sprig'
      ? getSprigSubLeaves(leaf.length, leaf.width, leaf.seed)
      : null;

    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.angle);
    if (scale !== 1) {
      ctx.scale(scale, scale);
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // -------------------------------------------------------------------------
    // A. Golden Bonus Beacon Halo OR Crystalline Target Beacon Halo (Rush mode)
    // -------------------------------------------------------------------------
    if (isGolden) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.8 + (leaf.goldenPulse || 0) + leaf.seed * 6.28);
      const haloR = Math.max(halfLen, halfWid) * (1.36 + pulse * 0.28);
      const goldHalo = ctx.createRadialGradient(0, 0, halfWid * 0.16, 0, 0, haloR);
      goldHalo.addColorStop(0.0, `rgba(255, 232, 118, ${(0.62 + pulse * 0.26).toFixed(3)})`);
      goldHalo.addColorStop(0.48, `rgba(255, 196, 36, ${(0.34 + pulse * 0.18).toFixed(3)})`);
      goldHalo.addColorStop(1.0, 'rgba(255, 175, 10, 0)');
      ctx.fillStyle = goldHalo;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfLen * (1.44 + pulse * 0.20), halfWid * (1.85 + pulse * 0.25), 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isTarget) {
      // Inviting pulsing crystalline cyan-ice / pearl halo (distinct from warm gold bonus)
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.8 + leaf.seed * 6.28);
      const haloR = Math.max(halfLen, halfWid) * (1.30 + pulse * 0.24);
      const targetHalo = ctx.createRadialGradient(0, 0, halfWid * 0.15, 0, 0, haloR);
      targetHalo.addColorStop(0.0, `rgba(175, 248, 255, ${(0.56 + pulse * 0.24).toFixed(3)})`);
      targetHalo.addColorStop(0.48, `rgba(56, 214, 248, ${(0.30 + pulse * 0.18).toFixed(3)})`);
      targetHalo.addColorStop(1.0, 'rgba(40, 196, 240, 0)');
      ctx.fillStyle = targetHalo;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfLen * (1.38 + pulse * 0.18), halfWid * (1.76 + pulse * 0.22), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // -------------------------------------------------------------------------
    // B. Colored Stained-Glass Outer Halo
    // -------------------------------------------------------------------------
    const theme = getActiveThemeStyle();
    let palette = null;
    if (isColored) {
      palette = getStainedGlassPalette(leaf.colorHex);
      const haloAlpha = fillAnim * (0.45 + theme.leafColoredHaloBoost + glowAmt * 0.45);
      const rx = halfLen * (1.28 + theme.leafColoredHaloBoost * 0.4 + glowAmt * 0.18);
      const ry = halfWid * (1.65 + theme.leafColoredHaloBoost * 0.5 + glowAmt * 0.25);

      ctx.save();
      ctx.globalAlpha = clamp(haloAlpha, 0, 1);
      const haloGrad = ctx.createRadialGradient(0, 0, halfWid * 0.15, 0, 0, Math.max(rx, ry));
      haloGrad.addColorStop(0.0, palette.haloStrong);
      haloGrad.addColorStop(0.52, palette.haloSoft);
      haloGrad.addColorStop(1.0, palette.haloZero);
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // -------------------------------------------------------------------------
    // C. Interior Fill (Frosted Uncolored OR Backlit Stained-Glass Colored)
    // -------------------------------------------------------------------------
    traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, sprigLeaves);

    if (!isColored) {
      // Subtle semi-opaque frosted etched interior adapted to active theme
      const frostFill = ctx.createLinearGradient(-halfLen, -halfWid, halfLen, halfWid);
      frostFill.addColorStop(0.0, theme.leafUncoloredFill[0]);
      frostFill.addColorStop(0.55, theme.leafUncoloredFill[1]);
      frostFill.addColorStop(1.0, theme.leafUncoloredFill[2]);
      ctx.fillStyle = frostFill;
      ctx.fill();

      if (isGolden) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.8 + (leaf.goldenPulse || 0));
        const goldFill = ctx.createRadialGradient(
          -halfLen * 0.1, -halfWid * 0.15, halfWid * 0.08,
          0, 0, Math.max(halfLen, halfWid) * 1.05
        );
        goldFill.addColorStop(0.0, `rgba(255, 250, 206, ${(0.52 + pulse * 0.20).toFixed(3)})`);
        goldFill.addColorStop(0.55, `rgba(255, 212, 68, ${(0.38 + pulse * 0.18).toFixed(3)})`);
        goldFill.addColorStop(1.0, `rgba(240, 168, 18, ${(0.28 + pulse * 0.14).toFixed(3)})`);
        ctx.fillStyle = goldFill;
        ctx.fill();
      } else if (isTarget) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.8 + leaf.seed * 6.28);
        const targetFill = ctx.createRadialGradient(
          -halfLen * 0.1, -halfWid * 0.14, halfWid * 0.08,
          0, 0, Math.max(halfLen, halfWid) * 1.05
        );
        targetFill.addColorStop(0.0, `rgba(235, 254, 255, ${(0.44 + pulse * 0.18).toFixed(3)})`);
        targetFill.addColorStop(0.58, `rgba(104, 232, 255, ${(0.28 + pulse * 0.16).toFixed(3)})`);
        targetFill.addColorStop(1.0, `rgba(42, 198, 238, ${(0.20 + pulse * 0.12).toFixed(3)})`);
        ctx.fillStyle = targetFill;
        ctx.fill();
      }
    } else {
      // Backlit translucent stained-glass fill with inner radial luminosity
      // Ease out cubic for smooth pop-in opacity
      const easedFill = 1 - Math.pow(1 - fillAnim, 3);

      // Base frosted glass layer underneath
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fill();

      // Luminous stained-glass radial gradient
      const glassGrad = ctx.createRadialGradient(
        -halfLen * 0.12, -halfWid * 0.18, halfWid * 0.08,
        0, 0, Math.max(halfLen, halfWid) * 1.05
      );
      glassGrad.addColorStop(0.0, rgbaStr(palette.brightCore, 0.88 * easedFill));
      glassGrad.addColorStop(0.45, rgbaStr(palette.midGlow, 0.78 * easedFill));
      glassGrad.addColorStop(0.84, rgbaStr(palette.base, 0.72 * easedFill));
      glassGrad.addColorStop(1.0, rgbaStr(palette.richEdge, 0.66 * easedFill));

      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Subtle translucent glass specular highlight along upper curve
      ctx.save();
      ctx.clip();
      const specGrad = ctx.createLinearGradient(0, -halfWid, 0, halfWid * 0.4);
      specGrad.addColorStop(0.0, `rgba(255, 255, 255, ${(0.34 * easedFill).toFixed(3)})`);
      specGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.08 * easedFill).toFixed(3)})`);
      specGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = specGrad;
      ctx.fillRect(-halfLen - 4, -halfWid - 4, leaf.length + 8, leaf.width + 8);
      ctx.restore();
    }

    // -------------------------------------------------------------------------
    // D. Crystalline Shimmer Sweep (leaf.shimmer > 0)
    // -------------------------------------------------------------------------
    if (shimmerAmt > 0.01) {
      ctx.save();
      traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, sprigLeaves);
      ctx.clip();

      // Sweep bright crystalline band across the leaf as shimmer progresses
      const sweepPos = lerp(-halfLen * 1.4, halfLen * 1.4, 1 - shimmerAmt);
      const bandW = Math.max(16, halfLen * 0.55);
      const shimGrad = ctx.createLinearGradient(
        sweepPos - bandW, -halfWid,
        sweepPos + bandW, halfWid
      );
      shimGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
      shimGrad.addColorStop(0.42, `rgba(255, 255, 255, ${(0.65 * shimmerAmt).toFixed(3)})`);
      shimGrad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.95 * shimmerAmt).toFixed(3)})`);
      shimGrad.addColorStop(0.58, `rgba(255, 255, 255, ${(0.65 * shimmerAmt).toFixed(3)})`);
      shimGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = shimGrad;
      ctx.fillRect(-halfLen - 6, -halfWid - 6, leaf.length + 12, leaf.width + 12);
      ctx.restore();
    }

    // -------------------------------------------------------------------------
    // E. Crisp Etched White Outline & Fine Botanical Veins (ALWAYS ON TOP)
    // -------------------------------------------------------------------------
    const lineScale = clamp(leaf.length / 86, 0.78, 1.28);

    if (leaf.type === 'sprig') {
      // Main curved connecting twig stem
      ctx.strokeStyle = isColored ? 'rgba(255, 255, 255, 0.92)' : theme.leafUncoloredStem;
      ctx.lineWidth = 1.25 * lineScale;
      ctx.beginPath();
      ctx.moveTo(-halfLen * 0.88, 0);
      ctx.quadraticCurveTo(-halfLen * 0.15, bend * 0.4, halfLen * 0.06, 0);
      ctx.stroke();

      // Each miniature leaflet's crisp outline & veins
      for (let i = 0; i < sprigLeaves.length; i++) {
        const sl = sprigLeaves[i];
        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.rotate(sl.angle);

        ctx.beginPath();
        traceBladePath(ctx, sl.halfLen, sl.halfWid, sl.bend, 0.58);
        ctx.strokeStyle = isColored ? 'rgba(255, 255, 255, 0.94)' : theme.leafUncoloredOutline;
        ctx.lineWidth = 1.2 * lineScale;
        ctx.stroke();

        ctx.strokeStyle = isColored ? 'rgba(255, 255, 255, 0.82)' : theme.leafUncoloredSprigVeins;
        drawBladeVeins(ctx, sl.halfLen, sl.halfWid, sl.bend, 3, true, lineScale * 0.82);
        ctx.restore();
      }
    } else {
      // Single willow or broad leaf crisp etched outline
      traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, null);
      ctx.strokeStyle = isColored ? 'rgba(255, 255, 255, 0.95)' : theme.leafUncoloredOutline;
      ctx.lineWidth = (isColored ? 1.45 : 1.3) * lineScale;
      ctx.stroke();

      // Midrib & side veins on top
      const isBroad = leaf.type === 'broad';
      const veinCount = isBroad ? 5 : 8;
      ctx.strokeStyle = isColored ? 'rgba(255, 255, 255, 0.84)' : theme.leafUncoloredVeins;
      drawBladeVeins(ctx, halfLen, halfWid, bend, veinCount, isBroad, lineScale);
    }

    // -------------------------------------------------------------------------
    // F. Golden / Crystalline Target Pulsing Rim & Miss Flash Feedback
    // -------------------------------------------------------------------------
    if (isGolden) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.8 + (leaf.goldenPulse || 0) + leaf.seed * 6.28);
      ctx.save();
      traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, sprigLeaves);
      // Vivid sunlit gold outer glow rim
      ctx.strokeStyle = `rgba(255, 198, 36, ${(0.88 + pulse * 0.12).toFixed(3)})`;
      ctx.lineWidth = (2.6 + pulse * 1.1) * lineScale;
      ctx.shadowColor = 'rgba(255, 190, 20, 0.96)';
      ctx.shadowBlur = 12 + pulse * 10;
      ctx.stroke();

      // Crisp luminous white-gold inner rim for instant readability on all 3 themes
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255, 252, 224, ${(0.86 + pulse * 0.14).toFixed(3)})`;
      ctx.lineWidth = (1.15 + pulse * 0.35) * lineScale;
      ctx.stroke();
      ctx.restore();

      // Twinkling golden 4-point beacon sparkles around the leaf
      const sp1 = 0.45 + 0.55 * Math.sin(t * 7.4 + leaf.seed * 12);
      const sp2 = 0.45 + 0.55 * Math.cos(t * 6.6 + leaf.seed * 9);
      const sp3 = 0.45 + 0.55 * Math.sin(t * 8.1 + leaf.seed * 5 + 1.8);
      drawSparkleStar(ctx, halfLen * 0.92, -halfWid * 0.28, (5.2 + sp1 * 4.0) * lineScale, 0.98, '#fffbe0');
      drawSparkleStar(ctx, -halfLen * 0.42, halfWid * 0.78, (3.8 + sp2 * 3.0) * lineScale, 0.92, '#ffd84d');
      drawSparkleStar(ctx, halfLen * 0.18, -halfWid * 0.82, (3.2 + sp3 * 2.6) * lineScale, 0.88, '#fff6bd');
    } else if (isTarget) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 4.8 + leaf.seed * 6.28);
      ctx.save();
      traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, sprigLeaves);
      // Crisp bright pulsing cyan-ice outer glow rim
      ctx.strokeStyle = `rgba(64, 224, 255, ${(0.82 + pulse * 0.18).toFixed(3)})`;
      ctx.lineWidth = (2.3 + pulse * 0.9) * lineScale;
      ctx.shadowColor = 'rgba(42, 212, 255, 0.92)';
      ctx.shadowBlur = 10 + pulse * 8;
      ctx.stroke();

      // Luminous pearl-white inner highlight rim so target pops on frost, dusk & aurora
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(240, 253, 255, ${(0.86 + pulse * 0.14).toFixed(3)})`;
      ctx.lineWidth = (1.05 + pulse * 0.3) * lineScale;
      ctx.stroke();
      ctx.restore();

      // Subtle crystalline ice sparkle at the leaf tip
      const sp = 0.45 + 0.55 * Math.sin(t * 6.2 + leaf.seed * 10);
      drawSparkleStar(ctx, halfLen * 0.86, -halfWid * 0.24, (3.6 + sp * 2.6) * lineScale, 0.92, '#e6fcff');
    }

    // Soft coral-rose outline flash when tapping a non-target leaf in Rush mode
    if (missFlash > 0.01) {
      ctx.save();
      traceLeafSilhouette(ctx, leaf, halfLen, halfWid, bend, sprigLeaves);
      ctx.fillStyle = `rgba(244, 63, 94, ${(missFlash * 0.18).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(244, 63, 94, ${(missFlash * 0.85).toFixed(3)})`;
      ctx.lineWidth = (2.2 + missFlash * 0.8) * lineScale;
      ctx.shadowColor = `rgba(244, 63, 94, ${(missFlash * 0.7).toFixed(3)})`;
      ctx.shadowBlur = 8 * missFlash;
      ctx.stroke();
      ctx.restore();
    }

    // Extra crystalline star glint on active shimmer
    if (shimmerAmt > 0.15) {
      const glintX = lerp(-halfLen * 0.4, halfLen * 0.55, 1 - shimmerAmt);
      const glintY = -halfWid * 0.22;
      drawSparkleStar(ctx, glintX, glintY, (5.5 * shimmerAmt + 2.5) * lineScale, shimmerAmt, '#ffffff');
    }

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Public Export
  // ---------------------------------------------------------------------------

  global.FrostLeaves = {
    THEMES,
    PATTERN_COUNT,
    getPatternCount,
    setTheme,
    getTheme,
    generateLayout,
    captureBackgroundSnapshot,
    hitTest,
    drawFrostedBackground,
    drawLeaf
  };
})(typeof window !== 'undefined' ? window : globalThis);
