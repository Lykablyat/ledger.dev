import { isLabOpen, onLabStateChange } from './lab-wipe';

type Waveform = 'sine' | 'triangle' | 'sawtooth';

const DFT_BINS = 28;
const SAMPLE_COUNT = 256;
const TAU = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function evalOscillator(phase: number, waveform: Waveform): number {
  const p = phase - Math.floor(phase);
  if (waveform === 'triangle') {
    return 1 - 4 * Math.abs(Math.round(p - 0.25) - (p - 0.25));
  }
  if (waveform === 'sawtooth') {
    return 2 * p - 1;
  }
  return Math.sin(p * TAU);
}

export function initTektronixBench(): void {
  const root = document.querySelector<HTMLElement>('[data-tektronix-bench]');
  if (!root) return;

  const scopeCanvas = root.querySelector<HTMLCanvasElement>('[data-bench-scope]');
  const xyCanvas = root.querySelector<HTMLCanvasElement>('[data-bench-xy]');
  const dftCanvas = root.querySelector<HTMLCanvasElement>('[data-bench-dft]');

  const engageBtn = root.querySelector<HTMLButtonElement>('[data-bench-engage]');
  const engageLabel = root.querySelector<HTMLElement>('[data-bench-engage-label]');
  const readoutEl = root.querySelector<HTMLElement>('[data-bench-readout]');
  const peakLabelEl = root.querySelector<HTMLElement>('[data-bench-peak-label]');

  const waveButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-bench-wave]'));
  const presetButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-bench-preset]'));

  const freqInput = root.querySelector<HTMLInputElement>('[data-bench-freq]');
  const ratioInput = root.querySelector<HTMLInputElement>('[data-bench-ratio]');
  const depthInput = root.querySelector<HTMLInputElement>('[data-bench-depth]');

  const freqValEl = root.querySelector<HTMLElement>('[data-bench-freq-val]');
  const ratioValEl = root.querySelector<HTMLElement>('[data-bench-ratio-val]');
  const depthValEl = root.querySelector<HTMLElement>('[data-bench-depth-val]');

  if (!scopeCanvas || !xyCanvas || !dftCanvas) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Synthesizer & visualizer state
  let freq = 220;
  let fmRatio = 2.0;
  let modDepth = 0.35;
  let waveform: Waveform = 'sine';
  let audioEngaged = false;

  // Integrated phase accumulators (never velocity * total_time)
  let carrierPhase = 0;
  let modPhase = 0;

  let rafId = 0;
  let lastNow = 0;

  // Precomputed Hann window + analysis buffers
  const hann = new Float32Array(SAMPLE_COUNT);
  for (let n = 0; n < SAMPLE_COUNT; n += 1) {
    hann[n] = 0.5 * (1 - Math.cos((TAU * n) / (SAMPLE_COUNT - 1)));
  }
  const timeBuffer = new Float32Array(SAMPLE_COUNT);
  const analyserBuffer = new Float32Array(512);
  const dftMags = new Float32Array(DFT_BINS);
  const dftPeaks = new Float32Array(DFT_BINS);

  // Lazy Web Audio graph
  let audioCtx: AudioContext | null = null;
  let carrierOsc: OscillatorNode | null = null;
  let modOsc: OscillatorNode | null = null;
  let modGain: GainNode | null = null;
  let masterGain: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let noiseBuffer: AudioBuffer | null = null;

  const syncAudioParams = () => {
    if (!audioCtx || !carrierOsc || !modOsc || !modGain) return;
    const now = audioCtx.currentTime;
    carrierOsc.type = waveform;
    carrierOsc.frequency.setTargetAtTime(freq, now, 0.015);
    modOsc.frequency.setTargetAtTime(freq * fmRatio, now, 0.015);
    modGain.gain.setTargetAtTime(freq * fmRatio * modDepth * 1.4, now, 0.018);
  };

  const ensureAudioGraph = (): boolean => {
    if (audioCtx) return true;
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return false;

    const ctx = new AudioCtor();
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const mGain = ctx.createGain();
    const outGain = ctx.createGain();
    const nodeAnalyser = ctx.createAnalyser();

    nodeAnalyser.fftSize = 512;
    nodeAnalyser.smoothingTimeConstant = 0.65;

    outGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    carrier.type = waveform;
    mod.type = 'sine';

    mod.connect(mGain);
    mGain.connect(carrier.frequency);
    carrier.connect(outGain);
    outGain.connect(nodeAnalyser);
    nodeAnalyser.connect(ctx.destination);

    // Pre-bake 15ms white noise buffer for mechanical switch thocks
    const nLen = Math.max(1, Math.floor(ctx.sampleRate * 0.015));
    const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < nLen; i += 1) {
      nData[i] = (Math.random() * 2 - 1) * Math.exp((-i / nLen) * 3.5);
    }

    carrier.start();
    mod.start();

    audioCtx = ctx;
    carrierOsc = carrier;
    modOsc = mod;
    modGain = mGain;
    masterGain = outGain;
    analyser = nodeAnalyser;
    noiseBuffer = nBuf;
    syncAudioParams();
    return true;
  };

  const playSwitchThock = () => {
    if (!audioEngaged || !audioCtx || !masterGain || !noiseBuffer || audioCtx.state !== 'running') {
      return;
    }
    const now = audioCtx.currentTime;

    // Band-passed transient click (12ms)
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now);
    bp.Q.setValueAtTime(2.2, now);
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.22, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
    src.connect(bp);
    bp.connect(nGain);
    nGain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.013);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      nGain.disconnect();
    };

    // Fast pitch-dropping sine body (14ms)
    const bodyOsc = audioCtx.createOscillator();
    const bGain = audioCtx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(185, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(52, now + 0.014);
    bGain.gain.setValueAtTime(0.18, now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015);
    bodyOsc.connect(bGain);
    bGain.connect(audioCtx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.016);
    bodyOsc.onended = () => {
      bodyOsc.disconnect();
      bGain.disconnect();
    };
  };

  const setAudioEngaged = (engaged: boolean, triggerThock = false) => {
    if (engaged) {
      if (!ensureAudioGraph() || !audioCtx || !masterGain) return;
      audioEngaged = true;
      void audioCtx.resume().then(() => {
        if (!audioCtx || !masterGain || !audioEngaged) return;
        const now = audioCtx.currentTime;
        masterGain.gain.setTargetAtTime(0.16, now, 0.03);
        syncAudioParams();
        if (triggerThock) playSwitchThock();
      });
    } else {
      if (triggerThock && audioEngaged) {
        playSwitchThock();
      }
      audioEngaged = false;
      if (audioCtx && masterGain) {
        const now = audioCtx.currentTime;
        masterGain.gain.setTargetAtTime(0.0001, now, 0.025);
        window.setTimeout(() => {
          if (!audioEngaged && audioCtx && audioCtx.state === 'running') {
            void audioCtx.suspend();
          }
        }, 70);
      }
    }

    if (engageBtn) {
      engageBtn.setAttribute('aria-pressed', audioEngaged ? 'true' : 'false');
    }
    if (engageLabel) {
      engageLabel.textContent = audioEngaged ? 'Mute Signal' : 'Engage Signal';
    }
  };

  const syncControlReadouts = () => {
    if (freqInput) freqInput.value = String(Math.round(freq));
    if (ratioInput) ratioInput.value = fmRatio.toFixed(2);
    if (depthInput) depthInput.value = String(Math.round(modDepth * 100));

    if (freqValEl) freqValEl.textContent = `${Math.round(freq)} Hz`;
    if (ratioValEl) ratioValEl.textContent = `${fmRatio.toFixed(2)}×`;
    if (depthValEl) depthValEl.textContent = `${Math.round(modDepth * 100)}%`;

    if (readoutEl) {
      readoutEl.textContent = `${Math.round(freq)} Hz · ${fmRatio.toFixed(2)}× · ${Math.round(modDepth * 100)}%`;
    }

    for (const btn of waveButtons) {
      btn.setAttribute('aria-pressed', btn.dataset.benchWave === waveform ? 'true' : 'false');
    }
  };

  const resizeCanvas = (canvas: HTMLCanvasElement) => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  };

  const resizeAll = () => {
    resizeCanvas(scopeCanvas);
    resizeCanvas(xyCanvas);
    resizeCanvas(dftCanvas);
  };

  const computeSamplesAndDft = () => {
    const useLiveAudio =
      audioEngaged && analyser && audioCtx && audioCtx.state === 'running';

    if (useLiveAudio && analyser) {
      analyser.getFloatTimeDomainData(analyserBuffer);
      for (let i = 0; i < SAMPLE_COUNT; i += 1) {
        timeBuffer[i] = analyserBuffer[i] ?? 0;
      }
    } else {
      // Mathematical FM buffer mirrored accurately for silent visual preview
      const cycles = (freq / 110) * 2.2;
      const modIndex = modDepth * 2.6;
      for (let i = 0; i < SAMPLE_COUNT; i += 1) {
        const t = i / SAMPLE_COUNT;
        const m = Math.sin((modPhase + t * cycles * fmRatio) * TAU) * modIndex;
        const cPhase = carrierPhase + t * cycles + m / TAU;
        timeBuffer[i] = evalOscillator(cPhase, waveform) * 0.78;
      }
    }

    // Hann-windowed 28-bin DFT across active spectral band
    const sampleRate = audioCtx?.sampleRate ?? 48000;
    const effectiveN = useLiveAudio ? analyserBuffer.length : SAMPLE_COUNT;
    let peakMag = 0;
    let peakBin = 0;

    for (let b = 0; b < DFT_BINS; b += 1) {
      // Map 28 bins smoothly across harmonic range
      const binFreq = 80 + (b / (DFT_BINS - 1)) * 1680;
      const k = useLiveAudio
        ? (binFreq * SAMPLE_COUNT) / sampleRate
        : 1.0 + b * 0.85;

      let re = 0;
      let im = 0;
      for (let n = 0; n < SAMPLE_COUNT; n += 1) {
        const sample = timeBuffer[n] * hann[n];
        const angle = (TAU * k * n) / (useLiveAudio ? effectiveN * 0.5 : SAMPLE_COUNT);
        re += sample * Math.cos(angle);
        im -= sample * Math.sin(angle);
      }
      const rawMag = Math.sqrt(re * re + im * im) / (SAMPLE_COUNT * 0.28);
      const clampedMag = clamp(rawMag, 0, 1);

      // Fast attack, phosphor decay
      if (clampedMag > dftMags[b]) {
        dftMags[b] += (clampedMag - dftMags[b]) * 0.65;
      } else {
        dftMags[b] += (clampedMag - dftMags[b]) * 0.2;
      }

      if (dftMags[b] > dftPeaks[b]) {
        dftPeaks[b] = dftMags[b];
      } else {
        dftPeaks[b] = Math.max(dftMags[b], dftPeaks[b] - 0.008);
      }

      if (dftMags[b] > peakMag) {
        peakMag = dftMags[b];
        peakBin = b;
      }
    }

    if (peakLabelEl) {
      if (useLiveAudio) {
        const estHz = Math.round(80 + (peakBin / (DFT_BINS - 1)) * 1680);
        peakLabelEl.textContent = `Peak ~${estHz} Hz`;
      } else {
        peakLabelEl.textContent = `Carrier ${Math.round(freq)} Hz`;
      }
    }
  };

  const drawScope = () => {
    const ctx = scopeCanvas.getContext('2d');
    if (!ctx || scopeCanvas.width === 0 || scopeCanvas.height === 0) return;
    const w = scopeCanvas.width;
    const h = scopeCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.fillStyle = '#0B0E12';
    ctx.fillRect(0, 0, w, h);

    // Tektronix graticule (8x4 divisions + center crosshairs)
    ctx.strokeStyle = '#151D26';
    ctx.lineWidth = Math.max(1, dpr * 0.75);
    ctx.beginPath();
    for (let i = 1; i < 8; i += 1) {
      const x = Math.round((w * i) / 8) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let j = 1; j < 4; j += 1) {
      const y = Math.round((h * j) / 4) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#24303D';
    ctx.beginPath();
    ctx.moveTo(0, Math.round(h / 2) + 0.5);
    ctx.lineTo(w, Math.round(h / 2) + 0.5);
    ctx.moveTo(Math.round(w / 2) + 0.5, 0);
    ctx.lineTo(Math.round(w / 2) + 0.5, h);
    ctx.stroke();

    // Phosphor amber trace
    ctx.save();
    ctx.strokeStyle = '#E86A17';
    ctx.lineWidth = 1.8 * dpr;
    ctx.shadowColor = 'rgba(232, 106, 23, 0.55)';
    ctx.shadowBlur = 7 * dpr;
    ctx.beginPath();
    for (let i = 0; i < SAMPLE_COUNT; i += 1) {
      const x = (i / (SAMPLE_COUNT - 1)) * w;
      const y = h * 0.5 - timeBuffer[i] * (h * 0.38);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  const drawXyLissajous = () => {
    const ctx = xyCanvas.getContext('2d');
    if (!ctx || xyCanvas.width === 0 || xyCanvas.height === 0) return;
    const w = xyCanvas.width;
    const h = xyCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.fillStyle = '#0B0E12';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#151D26';
    ctx.lineWidth = Math.max(1, dpr * 0.75);
    ctx.beginPath();
    for (let i = 1; i < 4; i += 1) {
      const x = Math.round((w * i) / 4) + 0.5;
      const y = Math.round((h * i) / 4) + 0.5;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Lissajous XY parametric curve
    const steps = 220;
    const radX = w * 0.37;
    const radY = h * 0.37;
    const modIndex = modDepth * 2.4;

    ctx.save();
    ctx.strokeStyle = '#E86A17';
    ctx.lineWidth = 1.6 * dpr;
    ctx.shadowColor = 'rgba(232, 106, 23, 0.5)';
    ctx.shadowBlur = 7 * dpr;
    ctx.beginPath();

    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * 2.0;
      const m = Math.sin((modPhase + t * fmRatio) * TAU) * modIndex;
      const xVal = evalOscillator(carrierPhase + t + m / TAU, waveform);
      const yVal = Math.cos((carrierPhase + t * fmRatio + 0.125) * TAU + m * 0.65);
      const px = w * 0.5 + xVal * radX;
      const py = h * 0.5 - yVal * radY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Crosshair target indicator mapped to current freq / modDepth
    const dotX = ((freq - 110) / (880 - 110)) * w;
    const dotY = (1 - modDepth) * h;
    ctx.fillStyle = 'rgba(238, 241, 244, 0.72)';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 3.2 * dpr, 0, TAU);
    ctx.fill();
  };

  const drawDft = () => {
    const ctx = dftCanvas.getContext('2d');
    if (!ctx || dftCanvas.width === 0 || dftCanvas.height === 0) return;
    const w = dftCanvas.width;
    const h = dftCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.fillStyle = '#0B0E12';
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal dB gridlines
    ctx.strokeStyle = '#151D26';
    ctx.lineWidth = Math.max(1, dpr * 0.75);
    ctx.beginPath();
    for (let j = 1; j < 4; j += 1) {
      const y = Math.round((h * j) / 4) + 0.5;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    const padX = 10 * dpr;
    const padY = 12 * dpr;
    const innerW = Math.max(1, w - padX * 2);
    const innerH = Math.max(1, h - padY * 2);
    const slotW = innerW / DFT_BINS;
    const barW = Math.max(2 * dpr, slotW * 0.64);
    const offset = (slotW - barW) * 0.5;

    for (let b = 0; b < DFT_BINS; b += 1) {
      const mag = dftMags[b];
      const peak = dftPeaks[b];
      const x = padX + b * slotW + offset;
      const barH = Math.max(2 * dpr, mag * innerH);
      const y = padY + innerH - barH;

      ctx.fillStyle = mag > 0.15 ? '#E86A17' : '#5F4332';
      ctx.fillRect(x, y, barW, barH);

      // Crisp peak-hold tick
      const peakY = padY + innerH - peak * innerH;
      ctx.fillStyle = '#EEF1F4';
      ctx.fillRect(x, Math.max(padY, peakY - 1.5 * dpr), barW, 1.5 * dpr);
    }
  };

  const renderFrame = () => {
    computeSamplesAndDft();
    drawScope();
    drawXyLissajous();
    drawDft();
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!isLabOpen() || document.hidden) {
      lastNow = 0;
      return;
    }
    if (reducedMotionQuery.matches) {
      renderFrame();
      return;
    }

    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.001, 0.033) : 0.016;
    lastNow = now;

    // Integrated phase for continuous oscilloscope/Lissajous sweep
    const visualRate = (freq / 220) * (audioEngaged ? 1.8 : 1.15);
    carrierPhase = (carrierPhase + dt * visualRate) % 1.0;
    modPhase = (modPhase + dt * visualRate * fmRatio) % 1.0;

    renderFrame();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!isLabOpen() || document.hidden) return;
    resizeAll();
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderFrame();
      return;
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const updateAndRefresh = () => {
    syncControlReadouts();
    syncAudioParams();
    if (reducedMotionQuery.matches && isLabOpen()) {
      renderFrame();
    }
  };

  // Controls event wiring
  if (engageBtn) {
    engageBtn.addEventListener('click', () => {
      setAudioEngaged(!audioEngaged, true);
    });
  }

  for (const btn of waveButtons) {
    btn.addEventListener('click', () => {
      const nextWave = btn.dataset.benchWave as Waveform | undefined;
      if (!nextWave) return;
      waveform = nextWave;
      playSwitchThock();
      updateAndRefresh();
    });
  }

  for (const btn of presetButtons) {
    btn.addEventListener('click', () => {
      const pFreq = Number(btn.dataset.freq);
      const pRatio = Number(btn.dataset.ratio);
      const pDepth = Number(btn.dataset.depth);
      const pWave = btn.dataset.wave as Waveform | undefined;
      if (!Number.isNaN(pFreq)) freq = clamp(pFreq, 110, 880);
      if (!Number.isNaN(pRatio)) fmRatio = clamp(pRatio, 0.5, 4.0);
      if (!Number.isNaN(pDepth)) modDepth = clamp(pDepth / 100, 0, 1);
      if (pWave) waveform = pWave;
      playSwitchThock();
      updateAndRefresh();
    });
  }

  if (freqInput) {
    freqInput.addEventListener('input', () => {
      freq = clamp(Number(freqInput.value), 110, 880);
      updateAndRefresh();
    });
  }

  if (ratioInput) {
    ratioInput.addEventListener('input', () => {
      fmRatio = clamp(Number(ratioInput.value), 0.5, 4.0);
      updateAndRefresh();
    });
  }

  if (depthInput) {
    depthInput.addEventListener('input', () => {
      modDepth = clamp(Number(depthInput.value) / 100, 0, 1);
      updateAndRefresh();
    });
  }

  // Interactive XY Lissajous pad drag (mouse + touch) -> sweeps Carrier Freq & Mod Depth
  let xyDragging = false;
  let xyPointerId = -1;

  const sweepFromXy = (clientX: number, clientY: number) => {
    const rect = xyCanvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    freq = 110 + nx * (880 - 110);
    modDepth = ny;
    updateAndRefresh();
  };

  xyCanvas.addEventListener('pointerdown', (e) => {
    xyDragging = true;
    xyPointerId = e.pointerId;
    xyCanvas.setPointerCapture(xyPointerId);
    sweepFromXy(e.clientX, e.clientY);
  });

  xyCanvas.addEventListener('pointermove', (e) => {
    if (!xyDragging || e.pointerId !== xyPointerId) return;
    sweepFromXy(e.clientX, e.clientY);
  });

  const endXyDrag = (e: PointerEvent) => {
    if (!xyDragging || e.pointerId !== xyPointerId) return;
    xyDragging = false;
    if (xyCanvas.hasPointerCapture(xyPointerId)) {
      xyCanvas.releasePointerCapture(xyPointerId);
    }
  };

  xyCanvas.addEventListener('pointerup', endXyDrag);
  xyCanvas.addEventListener('pointercancel', endXyDrag);

  // ResizeObserver for crisp DPR rendering
  const resizeObserver = new ResizeObserver(() => {
    if (!isLabOpen()) return;
    resizeAll();
    if (reducedMotionQuery.matches) {
      renderFrame();
    }
  });
  resizeObserver.observe(root);

  // Lab open/close lifecycle -> 0% background CPU/GPU/audio drain when closed
  onLabStateChange((open) => {
    if (open) {
      startLoop();
    } else {
      stopLoop();
      if (audioEngaged) {
        setAudioEngaged(false, false);
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
      if (audioEngaged && audioCtx && audioCtx.state === 'running') {
        void audioCtx.suspend();
      }
    } else if (isLabOpen()) {
      if (audioEngaged && audioCtx && audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
      startLoop();
    }
  });

  reducedMotionQuery.addEventListener('change', () => {
    if (!isLabOpen()) return;
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderFrame();
    } else {
      startLoop();
    }
  });

  syncControlReadouts();
}
