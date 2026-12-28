(function () {
  'use strict';

  const CLEAR_THRESHOLD = 46;        // medium pull: clear/refresh current board
  const NEW_PATTERN_THRESHOLD = 94;  // full pull: reveal a fresh leaf pattern
  const CANCEL_PUSH_UP = -26;        // pushing up past this cancels cleanly with no action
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
    grabStartX: 0,
    grabStartY: 0,
    rawPullY: 0,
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

  function getMaxExtraPull() {
    const availDown = Math.max(180, state.height - state.restLength - 90);
    return clamp(availDown * 0.56, 128, 162);
  }

  function computeDragTargets(px, py) {
    // Strictly vertical downward pull from the exact grab point so pushing up
    // or swaying sideways NEVER glitches or misfires Clear / New Pane
    const rawPull = py - state.grabStartY;
    let targetLength;

    if (rawPull <= 0) {
      // Pushing upward: gentle, calm slack (max 16px upward), never triggers reset
      targetLength = state.restLength + Math.max(-16, rawPull * 0.18);
    } else {
      const maxExtra = getMaxExtraPull();
      // Smooth progressive resistance so Pop (<46), Clear (46..93), and New Pane (94+) all feel distinct & reachable
      const resisted = maxExtra * (1 - Math.exp(-rawPull / 122));
      targetLength = state.restLength + resisted;
    }

    // Gentle, bounded horizontal sway (uses safe vertical denominator so pushing up never swings wildly)
    const dx = px - state.anchorX;
    const safeDy = Math.max(200, state.restLength);
    const targetTheta = clamp(Math.atan2(dx, safeDy) * 0.48, -0.32, 0.32);

    return {
      length: targetLength,
      theta: targetTheta,
      rawPull: rawPull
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
      state.restLength = Math.min(state.height * 0.36, 230);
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
      state.restLength = Math.min(state.height * 0.36, 230);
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
        state.dragging = true;
        state.hasBeenUsed = true;
        state.pointerX = x;
        state.pointerY = y;
        state.grabStartX = x;
        state.grabStartY = y;
        state.rawPullY = 0;
        state.vLength = 0;
        state.omega = 0;
        state.pullAmount = 0;
        return true;
      }
      return false;
    },

    handlePointerMove: function (x, y) {
      if (!state.dragging) return;
      state.pointerX = x;
      state.pointerY = y;
      state.rawPullY = y - state.grabStartY;
    },

    cancelDrag: function () {
      if (!state.dragging) return;
      state.dragging = false;
      state.rawPullY = 0;
      state.pullAmount = 0;
    },

    handlePointerUp: function () {
      if (!state.dragging) return null;

      // Sync once with latest pointer so even quick gestures match the visible stage
      const targets = computeDragTargets(state.pointerX, state.pointerY);
      state.length += (targets.length - state.length) * 0.55;
      const rawPull = targets.rawPull;
      const pulled = Math.max(0, state.length - state.restLength);

      state.dragging = false;
      state.rawPullY = 0;
      state.pullAmount = 0;

      // Pushing upward cancels cleanly with a soft settle and no action
      if (rawPull <= CANCEL_PUSH_UP) {
        state.vLength = 40;
        state.omega *= 0.3;
        return null;
      }

      // Impart lively spring recoil & subtle playful pendulum sway on release
      if (pulled < 14) {
        // Quick tap / light tug on tassel gives a cute bounce & sway
        state.vLength += 155;
        state.omega += (Math.random() < 0.5 ? -1 : 1) * 1.15;
      } else {
        state.vLength -= Math.min(pulled * 3.5, 360);
        state.omega += -state.theta * 2.2 + (Math.random() - 0.5) * 0.5;
      }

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
        state.rawPullY = targets.rawPull;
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

      // Smooth fade for the 3-stage vertical pull indicator (visible whenever dragging)
      const targetAlpha = state.dragging ? 1 : 0;
      state.ringAlpha += (targetAlpha - state.ringAlpha) * (1 - Math.exp(-18 * safeDt));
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

      // 4. Frosted 3-stage vertical pill beside tassel showing ALL THREE options at once:
      //    1. Pop      (light tug / shimmer wave)
      //    2. Clear    (medium pull / clear same board)
      //    3. New Pane (full pull / fresh leaf pattern)
      if (state.ringAlpha > 0.02) {
        const isCancelled = state.rawPullY <= CANCEL_PUSH_UP;
        const activeIdx = isCancelled
          ? -1
          : state.pullAmount >= NEW_PATTERN_THRESHOLD
            ? 2
            : state.pullAmount >= CLEAR_THRESHOLD
              ? 1
              : 0;

        const panelW = 94;
        const panelH = 82;
        const panelX = Math.max(12, pos.x - panelW - 22);
        const panelY = clamp(pos.y - panelH * 0.5, 62, state.height - panelH - 86);
        const radius = 14;

        ctx.save();
        ctx.globalAlpha = state.ringAlpha * (isCancelled ? 0.6 : 1);

        // Rounded frosted glass panel
        ctx.beginPath();
        ctx.moveTo(panelX + radius, panelY);
        ctx.lineTo(panelX + panelW - radius, panelY);
        ctx.quadraticCurveTo(panelX + panelW, panelY, panelX + panelW, panelY + radius);
        ctx.lineTo(panelX + panelW, panelY + panelH - radius);
        ctx.quadraticCurveTo(panelX + panelW, panelY + panelH, panelX + panelW - radius, panelY + panelH);
        ctx.lineTo(panelX + radius, panelY + panelH);
        ctx.quadraticCurveTo(panelX, panelY + panelH, panelX, panelY + panelH - radius);
        ctx.lineTo(panelX, panelY + radius);
        ctx.quadraticCurveTo(panelX, panelY, panelX + radius, panelY);
        ctx.closePath();

        ctx.fillStyle = 'rgba(12, 20, 36, 0.84)';
        ctx.fill();
        ctx.strokeStyle = activeIdx === 2
          ? 'rgba(192, 132, 252, 0.65)'
          : activeIdx === 1
            ? 'rgba(251, 191, 36, 0.55)'
            : activeIdx === 0
              ? 'rgba(125, 211, 252, 0.48)'
              : 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        const stages = [
          { label: 'Pop', color: '#7dd3fc', bg: 'rgba(125, 211, 252, 0.22)' },
          { label: 'Clear', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.22)' },
          { label: 'New Pane', color: '#c084fc', bg: 'rgba(192, 132, 252, 0.26)' }
        ];

        const rowH = 23;
        const startY = panelY + 7;

        for (let i = 0; i < stages.length; i++) {
          const st = stages[i];
          const isActive = i === activeIdx;
          const ry = startY + i * rowH;

          if (isActive) {
            const rx = panelX + 6;
            const rw = panelW - 12;
            const rh = rowH - 2;
            const rr = 8;
            ctx.beginPath();
            ctx.moveTo(rx + rr, ry);
            ctx.lineTo(rx + rw - rr, ry);
            ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
            ctx.lineTo(rx + rw, ry + rh - rr);
            ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
            ctx.lineTo(rx + rr, ry + rh);
            ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
            ctx.lineTo(rx, ry + rr);
            ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
            ctx.closePath();
            ctx.fillStyle = st.bg;
            ctx.fill();
          }

          // Stage indicator dot
          ctx.beginPath();
          ctx.arc(panelX + 16, ry + (rowH - 2) * 0.5, isActive ? 3.4 : 2.3, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? st.color : 'rgba(203, 213, 225, 0.35)';
          ctx.fill();

          // Stage label
          ctx.fillStyle = isActive ? '#ffffff' : 'rgba(203, 213, 225, 0.62)';
          ctx.font = (isActive ? '700 ' : '500 ') + '10.5px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(st.label, panelX + 25, ry + (rowH - 2) * 0.5 + 0.5);
        }

        ctx.restore();
      }

      ctx.restore();
    }
  };

  window.FrostPullCord = FrostPullCord;
})();
