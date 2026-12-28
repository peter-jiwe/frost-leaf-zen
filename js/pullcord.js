(function () {
  'use strict';

  const CLEAR_THRESHOLD = 45;        // medium pull: clear/refresh current board
  const NEW_PATTERN_THRESHOLD = 95;  // full pull: reveal a fresh leaf pattern
  const RING_START_PULL = 0;         // show 3-stage ring as soon as cord is grabbed
  const MAX_EXTRA_PULL = 165;        // max rubbery stretch beyond restLength
  const HIT_RADIUS = 38;             // generous touch hit area around tassel

  // Physics constants
  const K_LENGTH = 175;         // vertical spring stiffness
  const D_LENGTH = 10.5;        // vertical damping (bouncy yet settles smoothly)
  const GRAVITY = 880;          // pendulum gravity
  const K_THETA = 10;           // gentle centering restoring torque
  const D_THETA = 3.1;          // angular damping

  const state = {
    width: 390,
    height: 844,
    anchorX: 364,
    anchorY: 0,
    restLength: 240,

    // Polar spring state relative to anchor
    theta: 0.035,               // angle in radians (0 = straight down, + = right, - = left)
    omega: 0,                   // angular velocity
    length: 240,                // current cord length
    vLength: 0,                 // radial velocity

    // Drag interaction state
    dragging: false,
    pointerX: 0,
    pointerY: 0,
    grabOffset: 0,
    hasBeenUsed: false,
    pullAmount: 0,
    ringAlpha: 0
  };

  function getTasselPos() {
    return {
      x: state.anchorX + Math.sin(state.theta) * state.length,
      y: state.anchorY + Math.cos(state.theta) * state.length
    };
  }

  function clamp(val, min, max) {
    return val < min ? min : (val > max ? max : val);
  }

  function computeDragTargets(px, py) {
    const dx = px - state.anchorX;
    const dy = Math.max(48, py - state.anchorY);
    const rawDist = Math.hypot(dx, dy) - state.grabOffset;

    // Tactile resistance: smooth 1:1 up to restLength, progressive resistance after
    let targetLength;
    if (rawDist <= state.restLength) {
      targetLength = Math.max(state.restLength - 22, rawDist);
    } else {
      const over = rawDist - state.restLength;
      // Smooth progressive resistance so Light (pop), Medium (clear), and Full (new pane) are all effortless
      const resisted = MAX_EXTRA_PULL * (1 - Math.exp(-over / 115));
      targetLength = state.restLength + resisted;
    }

    // Gentle horizontal sway resistance
    const rawTheta = Math.atan2(dx, dy);
    const targetTheta = clamp(rawTheta * 0.55, -0.42, 0.42);

    return {
      length: targetLength,
      theta: targetTheta
    };
  }

  function distancePointToSegment(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 0.0001) return Math.hypot(px - x1, py - y1);
    const t = clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
    const projX = x1 + t * vx;
    const projY = y1 + t * vy;
    return Math.hypot(px - projX, py - projY);
  }

  const FrostPullCord = {
    init: function (width, height) {
      state.width = Math.max(100, width || 390);
      state.height = Math.max(200, height || 844);
      state.anchorX = state.width - 26;
      state.anchorY = 0;
      state.restLength = Math.min(state.height * 0.42, 260);
      state.length = state.restLength;
      state.theta = 0.04;
      state.omega = 0;
      state.vLength = 0;
      state.dragging = false;
      state.pullAmount = 0;
      state.ringAlpha = 0;
    },

    resize: function (width, height) {
      const prevRest = state.restLength;
      state.width = Math.max(100, width || state.width);
      state.height = Math.max(200, height || state.height);
      state.anchorX = state.width - 26;
      state.anchorY = 0;
      state.restLength = Math.min(state.height * 0.42, 260);
      if (!state.dragging) {
        const delta = state.length - prevRest;
        state.length = Math.max(48, state.restLength + delta);
      }
    },

    handlePointerDown: function (x, y) {
      const pos = getTasselPos();
      const distToTassel = Math.hypot(x - pos.x, y - pos.y);

      // Check tassel hit area OR lower half of the cord
      const midX = state.anchorX + Math.sin(state.theta) * (state.length * 0.48);
      const midY = state.anchorY + Math.cos(state.theta) * (state.length * 0.48);
      const distToLowerCord = distancePointToSegment(x, y, midX, midY, pos.x, pos.y);

      if (distToTassel <= HIT_RADIUS || distToLowerCord <= 24) {
        const dx = x - state.anchorX;
        const dy = Math.max(48, y - state.anchorY);
        state.dragging = true;
        state.hasBeenUsed = true;
        state.pointerX = x;
        state.pointerY = y;
        state.grabOffset = Math.hypot(dx, dy) - state.length;
        state.vLength = 0;
        state.omega = 0;
        state.pullAmount = Math.max(0, state.length - state.restLength);
        return true;
      }
      return false;
    },

    handlePointerMove: function (x, y) {
      if (!state.dragging) return;
      state.pointerX = x;
      state.pointerY = y;
    },

    cancelDrag: function () {
      if (!state.dragging) return;
      state.dragging = false;
      state.grabOffset = 0;
      state.pullAmount = 0;
    },

    handlePointerUp: function () {
      if (!state.dragging) return null;

      // Sync once with latest pointer so even quick flicks match the visible ring stage
      const targets = computeDragTargets(state.pointerX, state.pointerY);
      state.length += (targets.length - state.length) * 0.5;
      const pulled = Math.max(0, state.length - state.restLength);

      state.dragging = false;
      state.grabOffset = 0;

      // Impart lively spring recoil & subtle playful pendulum sway on release
      if (pulled < 14) {
        // Quick tap / light tug on tassel gives a cute bounce & sway
        state.vLength += 155;
        state.omega += (Math.random() < 0.5 ? -1 : 1) * 1.15;
      } else {
        state.vLength -= Math.min(pulled * 3.6, 380);
        state.omega += -state.theta * 2.4 + (Math.random() - 0.5) * 0.6;
      }

      state.pullAmount = 0;
      if (pulled >= NEW_PATTERN_THRESHOLD) {
        return 'new-pattern';
      }
      if (pulled >= CLEAR_THRESHOLD) {
        return 'clear';
      }
      return 'shimmer';
    },

    update: function (dt) {
      const safeDt = clamp(typeof dt === 'number' && !isNaN(dt) ? dt : 0.016, 0.001, 0.05);

      if (state.dragging) {
        const targets = computeDragTargets(state.pointerX, state.pointerY);
        const follow = 1 - Math.exp(-26 * safeDt);
        const prevLen = state.length;
        const prevTheta = state.theta;
        state.length += (targets.length - state.length) * follow;
        state.theta += (targets.theta - state.theta) * follow;
        state.vLength = clamp((state.length - prevLen) / safeDt, -500, 500);
        state.omega = clamp((state.theta - prevTheta) / safeDt, -6, 6);
        state.pullAmount = Math.max(0, state.length - state.restLength);
      } else {
        // Two substeps for rock-solid spring integration
        const subDt = safeDt * 0.5;
        for (let i = 0; i < 2; i++) {
          const stretch = state.length - state.restLength;
          const aLength = -K_LENGTH * stretch - D_LENGTH * state.vLength;
          state.vLength += aLength * subDt;
          state.length += state.vLength * subDt;
          if (state.length < 44) {
            state.length = 44;
            state.vLength = Math.abs(state.vLength) * 0.4;
          }

          const effLen = Math.max(state.length, 80);
          const aTheta = -(GRAVITY / effLen) * Math.sin(state.theta) - K_THETA * state.theta - D_THETA * state.omega;
          state.omega += aTheta * subDt;
          state.theta += state.omega * subDt;
          state.theta = clamp(state.theta, -0.75, 0.75);
        }
        state.pullAmount = Math.max(0, state.length - state.restLength);
      }

      // Smooth fade for the 3-stage pull-cord indicator ring (visible as soon as grabbed)
      const showRing = state.dragging && state.pullAmount >= RING_START_PULL;
      const targetAlpha = showRing ? 1 : 0;
      state.ringAlpha += (targetAlpha - state.ringAlpha) * (1 - Math.exp(-16 * safeDt));
    },

    draw: function (ctx, time) {
      if (!ctx) return;
      const t = typeof time === 'number' ? time : 0;
      const pos = getTasselPos();
      const tasselTopX = state.anchorX + Math.sin(state.theta) * (state.length - 16);
      const tasselTopY = state.anchorY + Math.cos(state.theta) * (state.length - 16);

      ctx.save();

      // 1. Gentle idle hint pulse before first use
      if (!state.hasBeenUsed) {
        const cycle = (t * 0.45) % 1; // ~2.2s gentle pulse
        const pulseRadius = 15 + cycle * 24;
        const pulseAlpha = (1 - cycle) * (1 - cycle) * 0.48;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, pulseRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(248, 224, 172, ' + pulseAlpha.toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // 2. Subtle natural curve control point for cord
      const ctrlX = (state.anchorX + tasselTopX) * 0.5 - state.omega * 6;
      const ctrlY = (state.anchorY + tasselTopY) * 0.5;

      // Cord soft shadow
      ctx.beginPath();
      ctx.moveTo(state.anchorX + 1.5, state.anchorY);
      ctx.quadraticCurveTo(ctrlX + 1.5, ctrlY, tasselTopX + 1.5, tasselTopY);
      ctx.strokeStyle = 'rgba(20, 28, 38, 0.28)';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Main warm-tan cord
      ctx.beginPath();
      ctx.moveTo(state.anchorX, state.anchorY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, tasselTopX, tasselTopY);
      ctx.strokeStyle = '#c9a673';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Braided highlight texture along cord
      ctx.save();
      ctx.setLineDash([3.5, 4.5]);
      ctx.beginPath();
      ctx.moveTo(state.anchorX - 0.4, state.anchorY);
      ctx.quadraticCurveTo(ctrlX - 0.4, ctrlY, tasselTopX - 0.4, tasselTopY);
      ctx.strokeStyle = 'rgba(246, 229, 198, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // Top blind grommet / anchor cap
      ctx.beginPath();
      ctx.arc(state.anchorX, 2, 5.5, 0, Math.PI);
      ctx.fillStyle = '#9c7848';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // 3. Wooden acorn / cylinder tassel
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(-state.theta);

      const isReadyClear = state.dragging && state.pullAmount >= CLEAR_THRESHOLD;
      const isReadyNewPattern = state.dragging && state.pullAmount >= NEW_PATTERN_THRESHOLD;

      // Subtle glow behind tassel when a reset stage is reached
      if (isReadyNewPattern) {
        const glowGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 30);
        glowGrad.addColorStop(0, 'rgba(192, 132, 252, 0.72)');
        glowGrad.addColorStop(0.55, 'rgba(92, 200, 255, 0.38)');
        glowGrad.addColorStop(1, 'rgba(92, 200, 255, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, 30, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();
      } else if (isReadyClear) {
        const glowGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 26);
        glowGrad.addColorStop(0, 'rgba(251, 191, 36, 0.58)');
        glowGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fillStyle = glowGrad;
        ctx.fill();
      }

      // Drop shadow for wooden tassel
      ctx.shadowColor = 'rgba(15, 23, 36, 0.34)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 3;

      // Turned wooden bell/acorn silhouette
      ctx.beginPath();
      ctx.moveTo(-4.5, -16);
      ctx.quadraticCurveTo(0, -18.5, 4.5, -16);
      ctx.lineTo(5.8, -11);
      ctx.bezierCurveTo(9.8, -7, 10.5, 4, 8.8, 12);
      ctx.quadraticCurveTo(8.0, 16.5, 0, 17.5);
      ctx.quadraticCurveTo(-8.0, 16.5, -8.8, 12);
      ctx.bezierCurveTo(-10.5, 4, -9.8, -7, -5.8, -11);
      ctx.closePath();

      const woodGrad = ctx.createLinearGradient(-10, -4, 10, 4);
      woodGrad.addColorStop(0, '#e5bd82');
      woodGrad.addColorStop(0.32, '#c89250');
      woodGrad.addColorStop(0.75, '#9d6630');
      woodGrad.addColorStop(1, '#76471c');
      ctx.fillStyle = woodGrad;
      ctx.fill();

      // Clear shadow before detail strokes
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;

      // Subtle rim outline
      ctx.strokeStyle = isReadyNewPattern
        ? 'rgba(232, 214, 255, 0.96)'
        : isReadyClear
          ? 'rgba(254, 240, 138, 0.9)'
          : 'rgba(92, 54, 22, 0.55)';
      ctx.lineWidth = (isReadyNewPattern || isReadyClear) ? 1.6 : 1;
      ctx.stroke();

      // Specular wood highlight along left curve
      ctx.beginPath();
      ctx.moveTo(-4.2, -9.5);
      ctx.quadraticCurveTo(-6.8, 1.5, -4.6, 11.5);
      ctx.strokeStyle = 'rgba(255, 243, 220, 0.52)';
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Decorative turned wood grooves
      ctx.strokeStyle = 'rgba(84, 48, 18, 0.36)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-5.6, -10.5);
      ctx.quadraticCurveTo(0, -9.2, 5.6, -10.5);
      ctx.moveTo(-8.3, 11.2);
      ctx.quadraticCurveTo(0, 12.6, 8.3, 11.2);
      ctx.stroke();

      // Small braided knot peeking at bottom
      ctx.beginPath();
      ctx.arc(0, 18.8, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#c9a673';
      ctx.fill();

      ctx.restore();

      // 4. Three-stage circular progress ring near tassel while dragging:
      //    Stage 1 (Light):  POP! (shimmer)   [• ◦ ◦]
      //    Stage 2 (Medium): CLEAR (same pane) [• • ◦]
      //    Stage 3 (Full):   NEW PANE (fresh)  [• • •]
      if (state.ringAlpha > 0.02) {
        const stage1 = clamp(state.pullAmount / CLEAR_THRESHOLD, 0, 1);
        const stage2 = clamp((state.pullAmount - CLEAR_THRESHOLD) / (NEW_PATTERN_THRESHOLD - CLEAR_THRESHOLD), 0, 1);
        const readyClear = state.pullAmount >= CLEAR_THRESHOLD;
        const readyNew = state.pullAmount >= NEW_PATTERN_THRESHOLD;
        const activeStage = readyNew ? 3 : readyClear ? 2 : 1;

        const ringX = Math.max(50, pos.x - 56);
        const ringY = clamp(pos.y, 64, state.height - 90);
        const ringR = 27;

        ctx.save();
        ctx.globalAlpha = state.ringAlpha;

        // Frosted dark-glass pill backdrop
        ctx.beginPath();
        ctx.arc(ringX, ringY, ringR + 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
        ctx.fill();
        ctx.strokeStyle = readyNew
          ? 'rgba(192, 132, 252, 0.62)'
          : readyClear
            ? 'rgba(251, 191, 36, 0.48)'
            : 'rgba(125, 211, 252, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Background track ring
        ctx.beginPath();
        ctx.arc(ringX, ringY, ringR - 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Stage 1 -> 2 arc (Frost Cyan filling toward Warm Gold)
        const startAng = -Math.PI * 0.5;
        const arc1End = startAng + Math.max(0.14, stage1) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(ringX, ringY, ringR - 2, startAng, arc1End);
        ctx.strokeStyle = readyClear ? '#fbbf24' : '#7dd3fc';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Stage 2 -> 3 arc (Frost Violet sweeping over gold as you pull all the way down)
        if (readyClear && stage2 > 0.01) {
          ctx.beginPath();
          ctx.arc(ringX, ringY, ringR - 2, startAng, startAng + stage2 * Math.PI * 2);
          ctx.strokeStyle = readyNew ? '#c084fc' : '#5cc8ff';
          ctx.lineWidth = 3.8;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        // Crisp 2-line label + 3 stage indicator dots inside ring
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (readyNew) {
          ctx.fillStyle = '#e9d5ff';
          ctx.font = '700 8.5px system-ui, -apple-system, sans-serif';
          ctx.fillText('NEW PANE', ringX, ringY - 6);
          ctx.fillStyle = '#bae6fd';
          ctx.font = '500 7.5px system-ui, -apple-system, sans-serif';
          ctx.fillText('release!', ringX, ringY + 3.5);
        } else if (readyClear) {
          ctx.fillStyle = '#fef08a';
          ctx.font = '700 9px system-ui, -apple-system, sans-serif';
          ctx.fillText('CLEAR', ringX, ringY - 6);
          ctx.fillStyle = 'rgba(253, 230, 138, 0.88)';
          ctx.font = '500 7.5px system-ui, -apple-system, sans-serif';
          ctx.fillText('or pull ↓', ringX, ringY + 3.5);
        } else {
          ctx.fillStyle = '#bae6fd';
          ctx.font = '700 9px system-ui, -apple-system, sans-serif';
          ctx.fillText('POP!', ringX, ringY - 6);
          ctx.fillStyle = 'rgba(203, 213, 225, 0.88)';
          ctx.font = '500 7.5px system-ui, -apple-system, sans-serif';
          ctx.fillText('or pull ↓', ringX, ringY + 3.5);
        }

        // 3 tactile stage dots (1/3 POP, 2/3 CLEAR, 3/3 NEW PANE)
        const dotColors = ['#7dd3fc', '#fbbf24', '#c084fc'];
        for (let i = 0; i < 3; i++) {
          const dx = (i - 1) * 7.5;
          const isLit = i < activeStage;
          ctx.beginPath();
          ctx.arc(ringX + dx, ringY + 13.5, isLit ? 2.3 : 1.7, 0, Math.PI * 2);
          ctx.fillStyle = isLit ? dotColors[i] : 'rgba(255, 255, 255, 0.26)';
          ctx.fill();
        }

        ctx.restore();
      }

      ctx.restore();
    }
  };

  window.FrostPullCord = FrostPullCord;
})();
