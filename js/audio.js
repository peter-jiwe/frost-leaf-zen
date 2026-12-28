(function () {
  'use strict';

  // Theme soundscape definitions — 'frost' preserves the exact original cozy C-major pentatonic sound
  const THEMES = {
    frost: {
      scale: [
        261.63, // C4
        293.66, // D4
        329.63, // E4
        392.00, // G4
        440.00, // A4
        523.25, // C5
        587.33, // D5
        659.25, // E5
        783.99, // G5
        880.00, // A5
        1046.50 // C6
      ],
      scaleExt: [
        261.63, 293.66, 329.63, 392.00, 440.00,
        523.25, 587.33, 659.25, 783.99, 880.00,
        1046.50, 1174.66, 1318.51, 1567.98 // D6, E6, G6
      ],
      // Fmaj9 -> Cmaj9 -> G6 -> Am9
      chords: [
        {
          name: 'Fmaj9',
          pad: [174.61, 261.63, 329.63, 392.00], // F3, C4, E4, G4
          bass: 87.31,                           // F2
          arp: [261.63, 329.63, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63]
        },
        {
          name: 'Cmaj9',
          pad: [130.81, 196.00, 293.66, 329.63], // C3, G3, D4, E4
          bass: 65.41,                           // C2
          arp: [261.63, 293.66, 329.63, 392.00, 523.25, 392.00, 329.63, 293.66]
        },
        {
          name: 'G6',
          pad: [196.00, 293.66, 329.63, 440.00], // G3, D4, E4, A4
          bass: 98.00,                           // G2
          arp: [293.66, 329.63, 392.00, 440.00, 587.33, 440.00, 392.00, 329.63]
        },
        {
          name: 'Am9',
          pad: [220.00, 261.63, 329.63, 392.00], // A3, C4, E4, G4
          bass: 110.00,                          // A2
          arp: [261.63, 329.63, 392.00, 440.00, 523.25, 440.00, 392.00, 329.63]
        }
      ],
      padFilter: { start: 420, peak: 920, end: 480 },
      arpVoice: { wave: 'triangle', harmonic: 2, overtoneLevel: 0.12, cutoff: 2100, duration: 0.52, delayAmount: 0.55 },
      chimeVoice: { wave: 'triangle', harmonic: 2, overtoneLevel: 0.22, cutoff: 3900, duration: 0.62, attack: 0.006, delayAmount: 0.42 }
    },

    dusk: {
      // Cool crystalline Winter Dusk — D-major pentatonic (D4..D6) with dreamy Gmaj9 Lydian warmth
      scale: [
        293.66, // D4
        329.63, // E4
        369.99, // F#4
        440.00, // A4
        493.88, // B4
        587.33, // D5
        659.25, // E5
        739.99, // F#5
        880.00, // A5
        987.77, // B5
        1174.66 // D6
      ],
      scaleExt: [
        293.66, 329.63, 369.99, 440.00, 493.88,
        587.33, 659.25, 739.99, 880.00, 987.77,
        1174.66, 1318.51, 1479.98, 1760.00 // E6, F#6, A6
      ],
      // Gmaj9 -> Dmaj9 -> A6 -> Bm7
      chords: [
        {
          name: 'Gmaj9',
          pad: [196.00, 293.66, 369.99, 440.00], // G3, D4, F#4, A4
          bass: 98.00,                           // G2
          arp: [293.66, 369.99, 440.00, 493.88, 587.33, 493.88, 440.00, 369.99]
        },
        {
          name: 'Dmaj9',
          pad: [146.83, 220.00, 329.63, 369.99], // D3, A3, E4, F#4
          bass: 73.42,                           // D2
          arp: [293.66, 329.63, 369.99, 440.00, 587.33, 440.00, 369.99, 329.63]
        },
        {
          name: 'A6',
          pad: [220.00, 329.63, 369.99, 493.88], // A3, E4, F#4, B4
          bass: 110.00,                          // A2
          arp: [329.63, 369.99, 440.00, 493.88, 659.25, 493.88, 440.00, 369.99]
        },
        {
          name: 'Bm7',
          pad: [246.94, 293.66, 369.99, 440.00], // B3, D4, F#4, A4
          bass: 123.47,                          // B2
          arp: [293.66, 369.99, 440.00, 493.88, 587.33, 493.88, 440.00, 369.99]
        }
      ],
      padFilter: { start: 390, peak: 840, end: 440 },
      arpVoice: { wave: 'triangle', harmonic: 2, overtoneLevel: 0.14, cutoff: 2250, duration: 0.60, delayAmount: 0.52 },
      chimeVoice: { wave: 'triangle', harmonic: 2, overtoneLevel: 0.18, cutoff: 3100, duration: 0.72, attack: 0.009, delayAmount: 0.46 }
    },

    aurora: {
      // Dreamy F-major / D-minor pentatonic (D4..D6)
      scale: [
        293.66, // D4
        349.23, // F4
        392.00, // G4
        440.00, // A4
        523.25, // C5
        587.33, // D5
        698.46, // F5
        783.99, // G5
        880.00, // A5
        1046.50, // C6
        1174.66  // D6
      ],
      scaleExt: [
        293.66, 349.23, 392.00, 440.00, 523.25,
        587.33, 698.46, 783.99, 880.00, 1046.50,
        1174.66, 1396.91, 1567.98, 1760.00 // F6, G6, A6
      ],
      // Bbmaj9 -> Fmaj9 -> C6 -> Dm9
      chords: [
        {
          name: 'Bbmaj9',
          pad: [233.08, 293.66, 349.23, 523.25], // Bb3, D4, F4, C5
          bass: 116.54,                          // Bb2
          arp: [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 349.23]
        },
        {
          name: 'Fmaj9',
          pad: [174.61, 261.63, 349.23, 392.00], // F3, C4, F4, G4
          bass: 87.31,                           // F2
          arp: [293.66, 349.23, 392.00, 440.00, 523.25, 440.00, 392.00, 349.23]
        },
        {
          name: 'C6',
          pad: [130.81, 196.00, 220.00, 293.66], // C3, G3, A3, D4
          bass: 65.41,                           // C2
          arp: [293.66, 392.00, 440.00, 523.25, 587.33, 523.25, 440.00, 392.00]
        },
        {
          name: 'Dm9',
          pad: [146.83, 220.00, 261.63, 349.23], // D3, A3, C4, F4
          bass: 73.42,                           // D2
          arp: [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 349.23]
        }
      ],
      padFilter: { start: 460, peak: 1080, end: 540 },
      arpVoice: { wave: 'triangle', harmonic: 3, overtoneLevel: 0.20, cutoff: 2900, duration: 0.72, delayAmount: 0.65 },
      chimeVoice: { wave: 'triangle', harmonic: 3, overtoneLevel: 0.30, cutoff: 4800, duration: 0.94, attack: 0.007, delayAmount: 0.56 }
    }
  };

  // State
  let activeTheme = 'frost';
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let delayInput = null;
  let muted = false;
  let hasPlayedReveal = false;

  // Zen music scheduler state
  let musicRunning = false;
  let schedulerTimer = null;
  let nextStepTime = 0;
  let stepIndex = 0;
  let activePadNodes = [];

  // 72 BPM -> 1 beat = 0.8333s, 8th note = 0.4167s
  const STEP_SEC = 60 / 72 / 2; // 8th note (~0.4167s)
  const STEPS_PER_CHORD = 16;   // 8 beats (~6.67s) per chord for hypnotic zen pacing

  // Rate-limit chime slightly to prevent audio overload on ultra-fast multi-leaf glides
  let lastChimeTime = 0;

  function ensureContext() {
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();

        // Master output chain: masterGain -> gentle compressor -> destination
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 4;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.15;

        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0.0001 : 0.88;

        musicGain = ctx.createGain();
        musicGain.gain.value = 0.32;

        sfxGain = ctx.createGain();
        sfxGain.gain.value = 0.82;

        // Warm cozy stereo-like echo/delay bus
        delayInput = ctx.createGain();
        delayInput.gain.value = 0.34;

        const delayL = ctx.createDelay(1.0);
        delayL.delayTime.value = STEP_SEC * 0.75; // dotted-16th cozy echo (~0.3125s)

        const delayFilter = ctx.createBiquadFilter();
        delayFilter.type = 'lowpass';
        delayFilter.frequency.value = 2100;

        const delayFeedback = ctx.createGain();
        delayFeedback.gain.value = 0.34;

        const delayWet = ctx.createGain();
        delayWet.gain.value = 0.42;

        delayInput.connect(delayL);
        delayL.connect(delayFilter);
        delayFilter.connect(delayFeedback);
        delayFeedback.connect(delayL);
        delayFilter.connect(delayWet);
        delayWet.connect(masterGain);

        musicGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(compressor);
        compressor.connect(ctx.destination);
      }

      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function isReady() {
    return !!(ctx && ctx.state === 'running');
  }

  // Helper: play a single 16-bit cozy bell/kalimba note
  function playBellVoice(freq, startTime, duration, volume, options) {
    if (!ctx) return;
    const opts = options || {};
    const dest = opts.dest || sfxGain;
    const sendDelay = opts.sendDelay !== false;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc1.type = opts.wave || 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);

    // Subtle crystalline 16-bit harmonic overtone
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * (opts.harmonic || 2), startTime);
    osc2.detune.setValueAtTime((Math.random() - 0.5) * 6, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(opts.overtoneLevel != null ? opts.overtoneLevel : 0.22, startTime);
    osc2Gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.6);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.cutoff || 3800, startTime);
    filter.frequency.exponentialRampToValueAtTime(1100, startTime + duration);

    const attack = opts.attack != null ? opts.attack : 0.008;
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(dest);

    if (sendDelay && delayInput) {
      const send = ctx.createGain();
      send.gain.value = opts.delayAmount != null ? opts.delayAmount : 0.38;
      env.connect(send);
      send.connect(delayInput);
    }

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.04);
    osc2.stop(startTime + duration + 0.04);
  }

  // Helper: crisp retro 8-bit/16-bit pulse note (filtered square for warmth)
  function playRetroNote(freq, startTime, duration, volume, cutoff) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff || 2200, startTime);
    filter.frequency.exponentialRampToValueAtTime(800, startTime + duration);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(sfxGain);

    if (delayInput) {
      const send = ctx.createGain();
      send.gain.value = 0.22;
      env.connect(send);
      send.connect(delayInput);
    }

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  function getThemeData() {
    return THEMES[activeTheme] || THEMES.frost;
  }

  // Schedule a warm evolving synth pad chord
  function triggerPadChord(chord, startTime, chordDuration, padFilterCfg) {
    if (!ctx || !musicGain) return;
    const pf = padFilterCfg || getThemeData().padFilter;

    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.Q.value = 0.7;
    padFilter.frequency.setValueAtTime(pf.start, startTime);
    padFilter.frequency.linearRampToValueAtTime(pf.peak, startTime + chordDuration * 0.45);
    padFilter.frequency.linearRampToValueAtTime(pf.end, startTime + chordDuration);

    const chordGain = ctx.createGain();
    const fadeIn = Math.min(1.35, chordDuration * 0.35);
    const fadeOutStart = Math.max(fadeIn + 0.1, chordDuration - 1.5);
    chordGain.gain.setValueAtTime(0.0001, startTime);
    chordGain.gain.linearRampToValueAtTime(0.24, startTime + fadeIn);
    chordGain.gain.setValueAtTime(0.24, startTime + fadeOutStart);
    chordGain.gain.linearRampToValueAtTime(0.0001, startTime + chordDuration + 0.45);

    padFilter.connect(chordGain);
    chordGain.connect(musicGain);

    const stopAt = startTime + chordDuration + 0.55;
    const createdOscs = [];

    // Warm root bass sine
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.setValueAtTime(chord.bass, startTime);
    bassGain.gain.value = 0.42;
    bassOsc.connect(bassGain);
    bassGain.connect(padFilter);
    bassOsc.start(startTime);
    bassOsc.stop(stopAt);
    createdOscs.push(bassOsc);

    // Detuned triangle + sine voices for dreamy 16-bit pad warmth
    chord.pad.forEach(function (freq, idx) {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const voiceGain = ctx.createGain();

      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, startTime);
      oscA.detune.setValueAtTime(-4.5 + idx * 1.2, startTime);

      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(freq, startTime);
      oscB.detune.setValueAtTime(4.5 - idx * 1.0, startTime);

      voiceGain.gain.value = 0.24;
      oscA.connect(voiceGain);
      oscB.connect(voiceGain);
      voiceGain.connect(padFilter);

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(stopAt);
      oscB.stop(stopAt);
      createdOscs.push(oscA, oscB);
    });

    const entry = { gain: chordGain, oscs: createdOscs, stopAt: stopAt };
    activePadNodes.push(entry);

    // Prune expired entries
    const now = ctx.currentTime;
    activePadNodes = activePadNodes.filter(function (n) {
      return n.stopAt > now;
    });
  }

  // Delicate 16-bit plucked-harp / marimba pulse step
  function scheduleMusicStep(step, time) {
    const theme = getThemeData();
    const chords = theme.chords;
    const chordIdx = Math.floor(step / STEPS_PER_CHORD) % chords.length;
    const localStep = step % STEPS_PER_CHORD;
    const chord = chords[chordIdx];

    // Trigger new pad chord on beat 0 of each 16-step bar
    if (localStep === 0) {
      triggerPadChord(chord, time, STEPS_PER_CHORD * STEP_SEC, theme.padFilter);
    }

    // Gentle rhythmic pattern with breathing rests (16-step cozy marimba/harp pattern)
    const pattern = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0];
    if (pattern[localStep]) {
      const noteIdx = localStep % chord.arp.length;
      let freq = chord.arp[noteIdx];
      // Occasional airy octave sparkle on step 8 or 13
      if (localStep === 8 || localStep === 13) {
        freq *= 2;
      }
      const accent = (localStep === 0 || localStep === 8) ? 0.14 : 0.095;
      const av = theme.arpVoice;
      playBellVoice(freq, time, av.duration, accent, {
        dest: musicGain,
        wave: av.wave,
        harmonic: av.harmonic,
        overtoneLevel: av.overtoneLevel,
        cutoff: av.cutoff,
        attack: 0.01,
        delayAmount: av.delayAmount
      });
    }
  }

  function runScheduler() {
    if (!musicRunning || !ctx) return;
    try {
      const lookahead = 0.25;
      while (nextStepTime < ctx.currentTime + lookahead) {
        scheduleMusicStep(stepIndex, nextStepTime);
        nextStepTime += STEP_SEC;
        stepIndex += 1;
      }
    } catch (e) {
      // Fail gracefully
    }
  }

  // Public API
  const FrostAudio = {
    unlock: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx) return;

        // Play the warm crystalline 8-bit/16-bit ascending reveal arpeggio on initial unlock
        if (!hasPlayedReveal) {
          hasPlayedReveal = true;
          const now = audioCtx.currentTime + 0.02;
          const revealNotes = [523.25, 659.25, 783.99, 880.00, 1046.50, 1318.51]; // C5 E5 G5 A5 C6 E6
          revealNotes.forEach(function (freq, i) {
            const t = now + i * 0.068;
            playBellVoice(freq, t, 0.72, 0.20, {
              wave: 'triangle',
              harmonic: 2,
              overtoneLevel: 0.28,
              cutoff: 4400,
              delayAmount: 0.5
            });
            playRetroNote(freq, t, 0.14, 0.055, 2600);
          });
        }
      } catch (e) {
        // Never throw
      }
    },

    startZenMusic: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || musicRunning) return;
        musicRunning = true;
        stepIndex = 0;
        nextStepTime = audioCtx.currentTime + 0.12;
        runScheduler();
        schedulerTimer = setInterval(runScheduler, 120);
      } catch (e) {
        // Never throw
      }
    },

    stopZenMusic: function () {
      try {
        musicRunning = false;
        if (schedulerTimer) {
          clearInterval(schedulerTimer);
          schedulerTimer = null;
        }
        if (ctx && activePadNodes.length) {
          const now = ctx.currentTime;
          activePadNodes.forEach(function (entry) {
            try {
              entry.gain.gain.cancelScheduledValues(now);
              entry.gain.gain.setTargetAtTime(0.0001, now, 0.18);
              entry.oscs.forEach(function (osc) {
                try { osc.stop(now + 0.7); } catch (e2) {}
              });
            } catch (e1) {}
          });
          activePadNodes = [];
        }
      } catch (e) {
        // Never throw
      }
    },

    playLeafChime: function (xNorm, yNorm, comboIndex, isGolden) {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime;
        if (now - lastChimeTime < 0.022) return;
        lastChimeTime = now;

        const x = typeof xNorm === 'number' && !isNaN(xNorm) ? Math.max(0, Math.min(1, xNorm)) : 0.5;
        const y = typeof yNorm === 'number' && !isNaN(yNorm) ? Math.max(0, Math.min(1, yNorm)) : 0.5;
        const combo = typeof comboIndex === 'number' && !isNaN(comboIndex) ? Math.max(0, Math.floor(comboIndex)) : 0;

        const theme = getThemeData();
        const scale = theme.scale;
        const cv = theme.chimeVoice;

        // Higher on the window (smaller y) + rightwards (larger x) -> brighter higher pitch
        const posBlend = x * 0.55 + (1 - y) * 0.45;
        const baseIdx = Math.round(posBlend * (scale.length - 1));
        const idx = (baseIdx + (combo % 5)) % scale.length;
        const freq = scale[idx];

        // Warm 16-bit kalimba/bell chime tuned to active theme
        playBellVoice(freq, now, cv.duration, 0.24, {
          wave: cv.wave,
          harmonic: cv.harmonic,
          overtoneLevel: cv.overtoneLevel,
          cutoff: cv.cutoff,
          attack: cv.attack,
          delayAmount: cv.delayAmount
        });

        // Subtle cozy wood-kalimba pluck body
        playBellVoice(freq * 0.5, now, 0.16, 0.08, {
          wave: 'sine',
          harmonic: 1,
          overtoneLevel: 0.0,
          cutoff: 1200,
          attack: 0.004,
          sendDelay: false
        });

        // Golden leaf: layer bright retro arcade sparkle / coin fifth interval
        if (isGolden) {
          const fifthFreq = freq * 1.4983; // pure fifth
          const octaveFreq = freq * 2.0;
          playRetroNote(freq * 2, now, 0.12, 0.09, 3200);
          playRetroNote(fifthFreq * 2, now + 0.055, 0.18, 0.10, 3600);
          playBellVoice(octaveFreq, now + 0.055, 0.75, 0.22, {
            wave: 'triangle',
            harmonic: 2,
            overtoneLevel: 0.35,
            cutoff: 5200,
            delayAmount: 0.55
          });
        }
      } catch (e) {
        // Never throw
      }
    },

    playShimmerWave: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const theme = getThemeData();
        const scaleExt = theme.scaleExt;
        const cv = theme.chimeVoice;
        const now = audioCtx.currentTime + 0.01;
        scaleExt.forEach(function (freq, i) {
          const t = now + i * 0.042;
          playBellVoice(freq, t, cv.duration + 0.08, 0.14 + (i / scaleExt.length) * 0.06, {
            wave: cv.wave,
            harmonic: cv.harmonic,
            overtoneLevel: cv.overtoneLevel + 0.04,
            cutoff: cv.cutoff + 400,
            delayAmount: Math.min(0.65, cv.delayAmount + 0.10)
          });
        });
      } catch (e) {
        // Never throw
      }
    },

    playFrostWipe: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime;
        const dur = 0.78;

        // Filtered white noise crystalline frost whoosh
        const bufferSize = Math.floor(audioCtx.sampleRate * dur);
        const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const noise = audioCtx.createBufferSource();
        noise.buffer = noiseBuffer;

        const filter = audioCtx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 2.2;
        filter.frequency.setValueAtTime(3400, now);
        filter.frequency.exponentialRampToValueAtTime(520, now + dur);

        const env = audioCtx.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.18, now + 0.12);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        noise.connect(filter);
        filter.connect(env);
        env.connect(sfxGain);

        noise.start(now);
        noise.stop(now + dur + 0.05);

        // Soft descending crystalline chime
        const desc = [1046.50, 783.99, 659.25, 523.25]; // C6 G5 E5 C5
        desc.forEach(function (freq, i) {
          playBellVoice(freq, now + 0.06 + i * 0.095, 0.55, 0.15, {
            wave: 'triangle',
            harmonic: 2,
            overtoneLevel: 0.2,
            cutoff: 3200,
            delayAmount: 0.45
          });
        });
      } catch (e) {
        // Never throw
      }
    },

    playCompletionFanfare: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime + 0.02;
        // Warm celebratory 16-bit zen chord arpeggio (F -> G -> Cmaj9 bloom)
        const melody = [
          { f: 523.25, t: 0.00, d: 0.55 }, // C5
          { f: 659.25, t: 0.09, d: 0.55 }, // E5
          { f: 783.99, t: 0.18, d: 0.55 }, // G5
          { f: 880.00, t: 0.27, d: 0.65 }, // A5
          { f: 1046.50, t: 0.38, d: 1.15 }, // C6
          { f: 1174.66, t: 0.50, d: 1.15 }, // D6
          { f: 1318.51, t: 0.62, d: 1.40 }  // E6
        ];

        melody.forEach(function (n) {
          playBellVoice(n.f, now + n.t, n.d, 0.20, {
            wave: 'triangle',
            harmonic: 2,
            overtoneLevel: 0.3,
            cutoff: 4600,
            delayAmount: 0.55
          });
          playRetroNote(n.f, now + n.t, 0.16, 0.048, 2500);
        });

        // Warm sustaining Cmaj9 shimmer bed underneath
        [261.63, 329.63, 392.00, 587.33].forEach(function (freq) {
          playBellVoice(freq, now + 0.38, 1.8, 0.11, {
            wave: 'sine',
            harmonic: 2,
            overtoneLevel: 0.1,
            cutoff: 1800,
            attack: 0.08,
            delayAmount: 0.35
          });
        });
      } catch (e) {
        // Never throw
      }
    },

    playRushStart: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime + 0.01;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5 E5 G5 C6
        notes.forEach(function (freq, i) {
          const t = now + i * 0.075;
          const isLast = i === notes.length - 1;
          playRetroNote(freq, t, isLast ? 0.28 : 0.09, 0.11, 3000);
          playBellVoice(freq, t, isLast ? 0.55 : 0.18, 0.18, {
            wave: 'triangle',
            cutoff: 4000,
            delayAmount: 0.3
          });
        });
      } catch (e) {
        // Never throw
      }
    },

    playRushTick: function (secondsLeft) {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime;
        const sec = typeof secondsLeft === 'number' ? Math.max(1, Math.min(5, Math.round(secondsLeft))) : 3;
        // Rise slightly in pitch as countdown approaches 1
        const pitches = [880.00, 783.99, 659.25, 587.33, 523.25];
        const freq = pitches[sec - 1] || 659.25;

        playRetroNote(freq, now, 0.075, 0.095, 2600);
        playBellVoice(freq * 2, now, 0.11, 0.08, {
          wave: 'triangle',
          cutoff: 3600,
          sendDelay: false
        });
      } catch (e) {
        // Never throw
      }
    },

    playRushMiss: function () {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime;
        const dur = 0.11;

        const osc = audioCtx.createOscillator();
        const filter = audioCtx.createBiquadFilter();
        const env = audioCtx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(105, now + dur);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(420, now);

        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.16, now + 0.008);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(filter);
        filter.connect(env);
        env.connect(sfxGain);

        osc.start(now);
        osc.stop(now + dur + 0.03);
      } catch (e) {
        // Never throw
      }
    },

    playRushEnd: function (isNewBest) {
      try {
        const audioCtx = ensureContext();
        if (!audioCtx || !isReady()) return;

        const now = audioCtx.currentTime + 0.01;
        if (isNewBest) {
          // Triumphant 16-bit arcade victory fanfare
          const win = [
            { f: 523.25, t: 0.00, d: 0.12 },
            { f: 659.25, t: 0.09, d: 0.12 },
            { f: 783.99, t: 0.18, d: 0.12 },
            { f: 1046.50, t: 0.27, d: 0.22 },
            { f: 783.99, t: 0.44, d: 0.12 },
            { f: 1046.50, t: 0.55, d: 0.65 },
            { f: 1318.51, t: 0.55, d: 0.70 }
          ];
          win.forEach(function (n) {
            playRetroNote(n.f, now + n.t, n.d, 0.10, 3200);
            playBellVoice(n.f, now + n.t, n.d + 0.35, 0.20, {
              wave: 'triangle',
              cutoff: 4500,
              delayAmount: 0.45
            });
          });
        } else {
          // Cozy retro round-complete cadence
          const end = [
            { f: 783.99, t: 0.00, d: 0.16 },
            { f: 659.25, t: 0.12, d: 0.16 },
            { f: 587.33, t: 0.24, d: 0.18 },
            { f: 523.25, t: 0.38, d: 0.65 }
          ];
          end.forEach(function (n) {
            playRetroNote(n.f, now + n.t, n.d, 0.08, 2200);
            playBellVoice(n.f, now + n.t, n.d + 0.28, 0.18, {
              wave: 'triangle',
              cutoff: 3400,
              delayAmount: 0.4
            });
          });
        }
      } catch (e) {
        // Never throw
      }
    },

    setTheme: function (themeId) {
      try {
        const normalized = themeId === 'sunset' ? 'dusk' : themeId;
        const nextTheme = THEMES[normalized] ? normalized : 'frost';
        if (nextTheme === activeTheme) return;
        activeTheme = nextTheme;

        // If zen music is running, smoothly crossfade out active pad and bloom the new mood's chord
        if (musicRunning && ctx && isReady()) {
          const now = ctx.currentTime;
          if (activePadNodes.length) {
            activePadNodes.forEach(function (entry) {
              try {
                entry.gain.gain.cancelScheduledValues(now);
                entry.gain.gain.setTargetAtTime(0.0001, now, 0.22);
                entry.oscs.forEach(function (osc) {
                  try { osc.stop(now + 0.9); } catch (e2) {}
                });
              } catch (e1) {}
            });
            activePadNodes = [];
          }

          const theme = getThemeData();
          const chordIdx = Math.floor(stepIndex / STEPS_PER_CHORD) % theme.chords.length;
          const remainingSteps = STEPS_PER_CHORD - (stepIndex % STEPS_PER_CHORD);
          if (remainingSteps >= 3) {
            triggerPadChord(theme.chords[chordIdx], now + 0.08, remainingSteps * STEP_SEC, theme.padFilter);
          }
        }
      } catch (e) {
        // Never throw
      }
    },

    getTheme: function () {
      return activeTheme;
    },

    setMuted: function (isMutedFlag) {
      try {
        muted = !!isMutedFlag;
        if (ctx && masterGain) {
          const now = ctx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.88, now, 0.03);
        }
      } catch (e) {
        // Never throw
      }
    },

    isMuted: function () {
      return muted;
    }
  };

  window.FrostAudio = FrostAudio;
})();
