import type { LabSpecimenHandle } from '../types';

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

const MARKUP = `
<div class="bench-frame" data-tektronix-bench>
  <div class="bench-displays">
    <div class="bench-cell bench-cell--scope">
      <div class="bench-cell-bar">
        <span class="bench-cell-label">Oscilloscope</span>
        <span class="bench-readout" data-bench-readout>220 Hz · 2.00× · 35%</span>
      </div>
      <div class="bench-canvas-wrap bench-canvas-wrap--scope">
        <canvas class="bench-canvas" data-bench-scope></canvas>
      </div>
    </div>

    <div class="bench-cell bench-cell--xy">
      <div class="bench-cell-bar">
        <span class="bench-cell-label">XY Phase</span>
        <span class="bench-cell-hint">Drag to sweep</span>
      </div>
      <div class="bench-canvas-wrap bench-canvas-wrap--xy">
        <canvas class="bench-canvas bench-canvas--interactive" data-bench-xy></canvas>
      </div>
    </div>

    <div class="bench-cell bench-cell--dft">
      <div class="bench-cell-bar">
        <span class="bench-cell-label">28-Bin Hann DFT</span>
        <span class="bench-cell-hint" data-bench-peak-label>Carrier 220 Hz</span>
      </div>
      <div class="bench-canvas-wrap bench-canvas-wrap--dft">
        <canvas class="bench-canvas" data-bench-dft></canvas>
      </div>
    </div>
  </div>

  <div class="bench-controls">
    <div class="bench-actions-row">
      <button type="button" class="btn-primary bench-engage-btn" data-bench-engage aria-pressed="false">
        <span class="bench-engage-pip" aria-hidden="true"></span>
        <span data-bench-engage-label>Engage Signal</span>
      </button>

      <div class="bench-wave-group" role="group" aria-label="Carrier waveform">
        <button type="button" class="bench-wave-btn" data-bench-wave="sine" aria-pressed="true">Sine</button>
        <button type="button" class="bench-wave-btn" data-bench-wave="triangle" aria-pressed="false">Triangle</button>
        <button type="button" class="bench-wave-btn" data-bench-wave="sawtooth" aria-pressed="false">Saw</button>
      </div>

      <div class="bench-presets" role="group" aria-label="Signal presets">
        <button type="button" class="bench-preset-btn" data-bench-preset data-freq="220" data-ratio="1.5" data-depth="30" data-wave="sine">Harmonic 3:2</button>
        <button type="button" class="bench-preset-btn" data-bench-preset data-freq="146" data-ratio="0.5" data-depth="45" data-wave="triangle">Sub-Octave</button>
        <button type="button" class="bench-preset-btn" data-bench-preset data-freq="330" data-ratio="3.0" data-depth="65" data-wave="sawtooth">Telemetry Pulse</button>
      </div>
    </div>

    <div class="bench-sliders">
      <label class="bench-slider-field">
        <span class="bench-slider-head">
          <span class="bench-slider-name">Carrier Freq</span>
          <span class="bench-slider-val" data-bench-freq-val>220 Hz</span>
        </span>
        <input class="bench-range" type="range" min="110" max="880" step="1" value="220" data-bench-freq />
      </label>

      <label class="bench-slider-field">
        <span class="bench-slider-head">
          <span class="bench-slider-name">FM Ratio</span>
          <span class="bench-slider-val" data-bench-ratio-val>2.00×</span>
        </span>
        <input class="bench-range" type="range" min="0.5" max="4.0" step="0.05" value="2.0" data-bench-ratio />
      </label>

      <label class="bench-slider-field">
        <span class="bench-slider-head">
          <span class="bench-slider-name">Mod Depth</span>
          <span class="bench-slider-val" data-bench-depth-val>35%</span>
        </span>
        <input class="bench-range" type="range" min="0" max="100" step="1" value="35" data-bench-depth />
      </label>
    </div>
  </div>
</div>
`;

export function createSignalBench(container: HTMLElement): LabSpecimenHandle {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let mounted = false;
  let rafId = 0;
  let lastNow = 0;

  let freq = 220;
  let fmRatio = 2.0;
  let modDepth = 0.35;
  let waveform: Waveform = 'sine';
  let audioEngaged = false;

  // Integrated phase accumulators (never velocity * total_time)
  let carrierPhase = 0;
  let modPhase = 0;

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

  let scopeCanvas: HTMLCanvasElement | null = null;
  let xyCanvas: HTMLCanvasElement | null = null;
  let dftCanvas: HTMLCanvasElement | null = null;
  let engageBtn: HTMLButtonElement | null = null;
  let engageLabel: HTMLElement | null = null;
  let readoutEl: HTMLElement | null = null;
  let peakLabelEl: HTMLElement | null = null;
  let waveButtons: HTMLButtonElement[] = [];
  let freqInput: HTMLInputElement | null = null;
  let ratioInput: HTMLInputElement | null = null;
  let depthInput: HTMLInputElement | null = null;
  let freqValEl: HTMLElement | null = null;
  let ratioValEl: HTMLElement | null = null;
  let depthValEl: HTMLElement | null = null;

  let cleanupFns: Array<() => void> = [];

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
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
      if (triggerThock && audioEngaged) playSwitchThock();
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
    if (engageBtn) engageBtn.setAttribute('aria-pressed', audioEngaged ? 'true' : 'false');
    if (engageLabel) engageLabel.textContent = audioEngaged ? 'Mute Signal' : 'Engage Signal';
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

  const resizeCanvas = (canvas: HTMLCanvasElement | null) => {
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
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
      const cycles = (freq / 110) * 2.2;
      const modIndex = modDepth * 2.6;
      for (let i = 0; i < SAMPLE_COUNT; i += 1) {
        const t = i / SAMPLE_COUNT;
        const m = Math.sin((modPhase + t * cycles * fmRatio) * TAU) * modIndex;
        const cPhase = carrierPhase + t * cycles + m / TAU;
        timeBuffer[i] = evalOscillator(cPhase, waveform) * 0.78;
      }
    }

    const sampleRate = audioCtx?.sampleRate ?? 48000;
    const effectiveN = useLiveAudio ? analyserBuffer.length : SAMPLE_COUNT;
    let peakMag = 0;
    let peakBin = 0;

    for (let b = 0; b < DFT_BINS; b += 1) {
      const binFreq = 80 + (b / (DFT_BINS - 1)) * 1680;
      const k = useLiveAudio ? (binFreq * SAMPLE_COUNT) / sampleRate : 1.0 + b * 0.85;
      let re = 0;
      let im = 0;
      for (let n = 0; n < SAMPLE_COUNT; n += 1) {
        const sample = timeBuffer[n] * hann[n];
        const angle = (TAU * k * n) / (useLiveAudio ? effectiveN * 0.5 : SAMPLE_COUNT);
        re += sample * Math.cos(angle);
        im -= sample * Math.sin(angle);
      }
      const clampedMag = clamp(Math.sqrt(re * re + im * im) / (SAMPLE_COUNT * 0.28), 0, 1);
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
    if (!scopeCanvas || scopeCanvas.width === 0 || scopeCanvas.height === 0) return;
    const ctx = scopeCanvas.getContext('2d');
    if (!ctx) return;
    const w = scopeCanvas.width;
    const h = scopeCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.fillStyle = '#0B0E12';
    ctx.fillRect(0, 0, w, h);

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
    if (!xyCanvas || xyCanvas.width === 0 || xyCanvas.height === 0) return;
    const ctx = xyCanvas.getContext('2d');
    if (!ctx) return;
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

    const dotX = ((freq - 110) / (880 - 110)) * w;
    const dotY = (1 - modDepth) * h;
    ctx.fillStyle = 'rgba(238, 241, 244, 0.72)';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 3.2 * dpr, 0, TAU);
    ctx.fill();
  };

  const drawDft = () => {
    if (!dftCanvas || dftCanvas.width === 0 || dftCanvas.height === 0) return;
    const ctx = dftCanvas.getContext('2d');
    if (!ctx) return;
    const w = dftCanvas.width;
    const h = dftCanvas.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    ctx.fillStyle = '#0B0E12';
    ctx.fillRect(0, 0, w, h);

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
    if (!mounted || document.hidden) {
      lastNow = 0;
      return;
    }
    if (reducedMotionQuery.matches) {
      renderFrame();
      return;
    }
    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.001, 0.033) : 0.016;
    lastNow = now;
    const visualRate = (freq / 220) * (audioEngaged ? 1.8 : 1.15);
    carrierPhase = (carrierPhase + dt * visualRate) % 1.0;
    modPhase = (modPhase + dt * visualRate * fmRatio) % 1.0;
    renderFrame();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!mounted || document.hidden) return;
    resizeAll();
    if (reducedMotionQuery.matches) {
      stopLoop();
      renderFrame();
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const updateAndRefresh = () => {
    syncControlReadouts();
    syncAudioParams();
    if (reducedMotionQuery.matches && mounted) renderFrame();
  };

  return {
    mount() {
      if (mounted) return;
      mounted = true;
      container.innerHTML = MARKUP;
      cleanupFns = [];

      scopeCanvas = container.querySelector<HTMLCanvasElement>('[data-bench-scope]');
      xyCanvas = container.querySelector<HTMLCanvasElement>('[data-bench-xy]');
      dftCanvas = container.querySelector<HTMLCanvasElement>('[data-bench-dft]');
      engageBtn = container.querySelector<HTMLButtonElement>('[data-bench-engage]');
      engageLabel = container.querySelector<HTMLElement>('[data-bench-engage-label]');
      readoutEl = container.querySelector<HTMLElement>('[data-bench-readout]');
      peakLabelEl = container.querySelector<HTMLElement>('[data-bench-peak-label]');
      waveButtons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-bench-wave]'));
      const presetButtons = Array.from(
        container.querySelectorAll<HTMLButtonElement>('[data-bench-preset]')
      );
      freqInput = container.querySelector<HTMLInputElement>('[data-bench-freq]');
      ratioInput = container.querySelector<HTMLInputElement>('[data-bench-ratio]');
      depthInput = container.querySelector<HTMLInputElement>('[data-bench-depth]');
      freqValEl = container.querySelector<HTMLElement>('[data-bench-freq-val]');
      ratioValEl = container.querySelector<HTMLElement>('[data-bench-ratio-val]');
      depthValEl = container.querySelector<HTMLElement>('[data-bench-depth-val]');

      if (engageBtn) {
        const onEngage = () => setAudioEngaged(!audioEngaged, true);
        engageBtn.addEventListener('click', onEngage);
        cleanupFns.push(() => engageBtn?.removeEventListener('click', onEngage));
      }

      for (const btn of waveButtons) {
        const onWave = () => {
          const nextWave = btn.dataset.benchWave as Waveform | undefined;
          if (!nextWave) return;
          waveform = nextWave;
          playSwitchThock();
          updateAndRefresh();
        };
        btn.addEventListener('click', onWave);
        cleanupFns.push(() => btn.removeEventListener('click', onWave));
      }

      for (const btn of presetButtons) {
        const onPreset = () => {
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
        };
        btn.addEventListener('click', onPreset);
        cleanupFns.push(() => btn.removeEventListener('click', onPreset));
      }

      if (freqInput) {
        const onFreq = () => {
          freq = clamp(Number(freqInput!.value), 110, 880);
          updateAndRefresh();
        };
        freqInput.addEventListener('input', onFreq);
        cleanupFns.push(() => freqInput?.removeEventListener('input', onFreq));
      }
      if (ratioInput) {
        const onRatio = () => {
          fmRatio = clamp(Number(ratioInput!.value), 0.5, 4.0);
          updateAndRefresh();
        };
        ratioInput.addEventListener('input', onRatio);
        cleanupFns.push(() => ratioInput?.removeEventListener('input', onRatio));
      }
      if (depthInput) {
        const onDepth = () => {
          modDepth = clamp(Number(depthInput!.value) / 100, 0, 1);
          updateAndRefresh();
        };
        depthInput.addEventListener('input', onDepth);
        cleanupFns.push(() => depthInput?.removeEventListener('input', onDepth));
      }

      if (xyCanvas) {
        const xy = xyCanvas;
        let xyDragging = false;
        let xyPointerId = -1;
        const sweepFromXy = (clientX: number, clientY: number) => {
          const rect = xy.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
          const ny = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
          freq = 110 + nx * (880 - 110);
          modDepth = ny;
          updateAndRefresh();
        };
        const onDown = (e: PointerEvent) => {
          xyDragging = true;
          xyPointerId = e.pointerId;
          xy.setPointerCapture(xyPointerId);
          sweepFromXy(e.clientX, e.clientY);
        };
        const onMove = (e: PointerEvent) => {
          if (!xyDragging || e.pointerId !== xyPointerId) return;
          sweepFromXy(e.clientX, e.clientY);
        };
        const onUp = (e: PointerEvent) => {
          if (!xyDragging || e.pointerId !== xyPointerId) return;
          xyDragging = false;
          if (xy.hasPointerCapture(xyPointerId)) xy.releasePointerCapture(xyPointerId);
        };
        xy.addEventListener('pointerdown', onDown);
        xy.addEventListener('pointermove', onMove);
        xy.addEventListener('pointerup', onUp);
        xy.addEventListener('pointercancel', onUp);
        cleanupFns.push(() => {
          xy.removeEventListener('pointerdown', onDown);
          xy.removeEventListener('pointermove', onMove);
          xy.removeEventListener('pointerup', onUp);
          xy.removeEventListener('pointercancel', onUp);
        });
      }

      const onReduced = () => {
        if (mounted) startLoop();
      };
      reducedMotionQuery.addEventListener('change', onReduced);
      cleanupFns.push(() => reducedMotionQuery.removeEventListener('change', onReduced));

      syncControlReadouts();
      startLoop();
    },
    resize() {
      if (!mounted) return;
      resizeAll();
      if (reducedMotionQuery.matches) renderFrame();
    },
    unmount() {
      mounted = false;
      stopLoop();
      if (audioEngaged) setAudioEngaged(false, false);
      for (const fn of cleanupFns) fn();
      cleanupFns = [];
      container.replaceChildren();
    },
  };
}
