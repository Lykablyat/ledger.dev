import { isWorkshopOpen, onWorkshopStateChange } from './workshop-wipe';

const VERT_SRC = `#version 300 es
precision highp float;

const vec2 VERTS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

void main() {
  gl_Position = vec4(VERTS[gl_VertexID], 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

uniform vec2 u_res;
uniform vec2 u_cardHalf;
uniform float u_cardRadius;
uniform vec2 u_tilt;
uniform float u_hover;
uniform float u_phase;

out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  float minDim = max(min(u_res.x, u_res.y), 1.0);
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / minDim;
  float px = 1.25 / minDim;

  // Orthonormal 3D basis from yaw (u_tilt.x) & pitch (u_tilt.y)
  float cy = cos(u_tilt.x);
  float sy = sin(u_tilt.x);
  float cp = cos(u_tilt.y);
  float sp = sin(u_tilt.y);

  vec3 bx = vec3(cy, 0.0, -sy);
  vec3 by = vec3(sy * sp, cp, cy * sp);
  vec3 bn = normalize(cross(bx, by));

  vec3 ro = vec3(0.0, 0.0, 2.35);
  vec3 rd = normalize(vec3(uv, -1.65));

  vec2 cardHalf = u_cardHalf;
  float cardRadius = u_cardRadius;

  // Cast shadow onto rear plane (z = -0.18)
  vec3 lightDir = normalize(vec3(-0.32, 0.50, 0.80));
  float denomBg = rd.z;
  vec3 col = vec3(0.0);
  float outAlpha = 0.0;

  if (abs(denomBg) > 0.0001) {
    float tBg = (-0.18 - ro.z) / denomBg;
    if (tBg > 0.0) {
      vec3 bgHit = ro + rd * tBg;
      float shadowDenom = dot(lightDir, bn);
      if (abs(shadowDenom) > 0.0001) {
        float tSh = -dot(bgHit, bn) / shadowDenom;
        vec3 shHit = bgHit + lightDir * tSh;
        vec2 shLocal = vec2(dot(shHit, bx), dot(shHit, by));
        float dShadow = sdRoundBox(shLocal, cardHalf, cardRadius);
        float shadow = exp(-max(dShadow, 0.0) * 18.0) * 0.44;
        col = vec3(0.012, 0.015, 0.019) * shadow;
        outAlpha = max(outAlpha, shadow * 0.88);
      }
    }
  }

  // Ray-plane intersection onto tilted anodized plate
  float denom = dot(rd, bn);
  if (abs(denom) > 0.0001) {
    float th = -dot(ro, bn) / denom;
    if (th > 0.0) {
      vec3 hit = ro + rd * th;
      vec2 local = vec2(dot(hit, bx), dot(hit, by));
      float dCard = sdRoundBox(local, cardHalf, cardRadius);
      float cardMask = smoothstep(px * 1.4, -px * 1.4, dCard);

      if (cardMask > 0.001) {
        // Matte anodized slate + fine brushed horizontal anisotropy + subtle weave
        float aniso = noise2(vec2(local.x * 16.0, local.y * 230.0));
        float twill = sin((local.x + local.y) * 195.0) * sin((local.x - local.y) * 195.0);
        vec3 baseSlate = vec3(0.072, 0.084, 0.100);
        vec3 surface = baseSlate + (aniso - 0.5) * 0.012 + twill * 0.0045;

        // Recessed inner frame bevel
        vec2 innerHalf = cardHalf - vec2(0.036);
        float dInner = sdRoundBox(local, innerHalf, max(cardRadius * 0.65, 0.008));
        float innerBevel = smoothstep(px * 2.0, 0.0, abs(dInner));
        surface = mix(surface, vec3(0.18, 0.21, 0.26), innerBevel * 0.45);

        // Subtle square Tektronix graticule inside inner frame (5x3 proportions)
        if (dInner < 0.0) {
          vec2 gCoord = (local / innerHalf) * vec2(5.0, 3.0);
          vec2 gCell = abs(fract(gCoord - 0.5) - 0.5) / vec2(5.0, 3.0);
          float gridLine = smoothstep(px * 1.35, 0.0, min(gCell.x, gCell.y));
          surface = mix(surface, vec3(0.135, 0.160, 0.198), gridLine * 0.36);

          float axisX = smoothstep(px * 1.3, 0.0, abs(local.y));
          float axisY = smoothstep(px * 1.3, 0.0, abs(local.x));
          float crosshair = max(axisX, axisY) * 0.22;
          surface = mix(surface, vec3(0.22, 0.26, 0.32), crosshair);
        }

        // Top-right #E86A17 amber status pip
        vec3 amber = vec3(0.910, 0.416, 0.090);
        vec2 pipPos = local - vec2(cardHalf.x - 0.10, cardHalf.y - 0.095);
        float dPip = length(pipPos) - 0.016;
        float pipCore = smoothstep(px * 1.2, -px * 1.2, dPip);
        float pipGlow = exp(-max(dPip, 0.0) * 85.0) * (0.24 + 0.14 * u_hover);
        surface += amber * pipGlow;
        surface = mix(surface, amber * 1.12, pipCore);

        // Subtle low-contrast oscilloscope trace beside the top-right pip (clear of text)
        float traceMinX = cardHalf.x - 0.30;
        float traceMaxX = cardHalf.x - 0.15;
        if (local.x > traceMinX && local.x < traceMaxX && local.y > cardHalf.y - 0.135 && local.y < cardHalf.y - 0.055) {
          float xNorm = ((local.x - traceMinX) / (traceMaxX - traceMinX)) * 2.0 - 1.0;
          float env = exp(-xNorm * xNorm * 2.8);
          float tau = 6.2831853;
          float wave = sin(xNorm * 10.0 - u_phase * tau) * 0.020 * env;
          float traceY = (cardHalf.y - 0.095) + wave;
          float dWave = abs(local.y - traceY);
          float waveCore = smoothstep(0.0055, 0.001, dWave);
          surface = mix(surface, amber * 0.85, waveCore * (0.50 + 0.25 * u_hover));
        }

        // Blinn-Phong specular + Fresnel rim + crisp outer chamfer edge
        vec3 vDir = normalize(ro - hit);
        vec3 hVec = normalize(lightDir + vDir);
        float ndl = max(dot(bn, lightDir), 0.0);
        float spec = pow(max(dot(bn, hVec), 0.0001), 46.0) * (0.11 + 0.07 * u_hover);
        float fresnel = pow(max(1.0 - max(dot(vDir, bn), 0.0), 0.0001), 3.0);

        // Diagonal anisotropic sweep across plate surface
        float sweep = exp(-pow(max(abs(local.x * 0.65 + local.y * 0.72 - u_tilt.x * 0.55), 0.0001), 2.0) * 12.0);
        surface *= (0.78 + 0.30 * ndl);
        surface += vec3(0.62, 0.70, 0.82) * spec;
        surface += vec3(0.32, 0.38, 0.48) * sweep * (0.045 + 0.055 * u_hover);
        surface += mix(vec3(0.36, 0.42, 0.52), amber, 0.22) * fresnel * 0.28;

        // Crisp outer bevel border
        float edgeBevel = smoothstep(px * 2.1, 0.0, abs(dCard));
        surface = mix(surface, vec3(0.34, 0.39, 0.47), edgeBevel * 0.72);

        col = mix(col, surface, cardMask);
        outAlpha = max(outAlpha, cardMask);
      }
    }
  }

  fragColor = vec4(col, outAlpha);
}
`;

const CAM_Z = 2.35;
const PROJ_Z = 1.65;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram | null {
  const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  if (!vert || !frag) return null;
  const program = gl.createProgram();
  if (!program) return null;
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  gl.deleteShader(vert);
  gl.deleteShader(frag);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function initCopyEmailButton(wrap: HTMLElement): void {
  const copyBtn = wrap.querySelector<HTMLButtonElement>('[data-copy-email]');
  const labelEl = wrap.querySelector<HTMLElement>('[data-copy-label]');
  const statusEl = wrap.querySelector<HTMLElement>('[data-copy-status]');
  if (!copyBtn || !labelEl) return;

  const email = copyBtn.dataset.copyEmail ?? '';
  if (!email) return;

  let resetTimer = 0;

  const setCopied = (copied: boolean) => {
    copyBtn.dataset.copied = copied ? 'true' : 'false';
    labelEl.textContent = copied ? 'Copied' : 'Copy';
    copyBtn.setAttribute('aria-label', copied ? 'Email address copied' : 'Copy email address');
    if (statusEl) {
      statusEl.textContent = copied ? `${email} copied to clipboard.` : '';
    }
  };

  copyBtn.addEventListener('click', async () => {
    let ok = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(email);
        ok = true;
      } catch {
        ok = false;
      }
    }

    if (!ok) {
      const textarea = document.createElement('textarea');
      textarea.value = email;
      textarea.setAttribute('readonly', '');
      textarea.style.cssText = 'position:fixed;top:-9999px;opacity:0;';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      textarea.remove();
    }

    if (!ok) return;

    window.clearTimeout(resetTimer);
    setCopied(true);
    resetTimer = window.setTimeout(() => setCopied(false), 1800);
  });
}

export function initHeroTiltCard(): void {
  const wrap = document.querySelector<HTMLElement>('[data-hero-plate]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-hero-plate-canvas]');
  const cardEl = document.querySelector<HTMLElement>('[data-calling-card]');
  if (!wrap || !canvas || !cardEl) return;

  initCopyEmailButton(wrap);

  const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  const coarsePointerQuery = window.matchMedia('(hover: none), (pointer: coarse)');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let uRes: WebGLUniformLocation | null = null;
  let uCardHalf: WebGLUniformLocation | null = null;
  let uCardRadius: WebGLUniformLocation | null = null;
  let uTilt: WebGLUniformLocation | null = null;
  let uHover: WebGLUniformLocation | null = null;
  let uPhase: WebGLUniformLocation | null = null;
  let initialized = false;
  let failed = false;

  // Damped spring state for yaw (x), pitch (y), hover intensity
  let yaw = 0;
  let pitch = 0;
  let vYaw = 0;
  let vPitch = 0;
  let targetYaw = 0;
  let targetPitch = 0;
  let hover = 0;
  let targetHover = 0;
  let phase = 0;

  let rafId = 0;
  let lastNow = 0;
  let inView = true;
  let isHovered = false;
  let isTouching = false;
  let touchPointerId = -1;
  let idlePhase = 0;
  let focusLocked = false;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let interactiveHovered = false;

  // Geometry synced between WebGL shader plane and DOM overlay
  let physW = 0;
  let physH = 0;
  let canvasCssMin = 300;
  let cardHalfX = 0.5;
  let cardHalfY = 0.3;
  let cardRadius = 0.02;

  const ensureGl = (): boolean => {
    if (initialized) return true;
    if (failed) return false;

    const ctx = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'default',
    });
    if (!ctx) {
      failed = true;
      wrap.dataset.gl = 'fallback';
      return false;
    }

    const prog = createProgram(ctx);
    if (!prog) {
      failed = true;
      wrap.dataset.gl = 'fallback';
      return false;
    }

    const vertexArray = ctx.createVertexArray();
    if (!vertexArray) {
      failed = true;
      wrap.dataset.gl = 'fallback';
      return false;
    }

    gl = ctx;
    program = prog;
    vao = vertexArray;
    uRes = ctx.getUniformLocation(prog, 'u_res');
    uCardHalf = ctx.getUniformLocation(prog, 'u_cardHalf');
    uCardRadius = ctx.getUniformLocation(prog, 'u_cardRadius');
    uTilt = ctx.getUniformLocation(prog, 'u_tilt');
    uHover = ctx.getUniformLocation(prog, 'u_hover');
    uPhase = ctx.getUniformLocation(prog, 'u_phase');
    initialized = true;
    wrap.dataset.gl = 'active';
    return true;
  };

  const syncSize = () => {
    const cardRect = wrap.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    if (cardRect.width <= 0 || cardRect.height <= 0 || canvasRect.width <= 0 || canvasRect.height <= 0) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(canvasRect.width * dpr);
    const nextH = Math.round(canvasRect.height * dpr);
    if (nextW !== physW || nextH !== physH) {
      physW = nextW;
      physH = nextH;
      canvas.width = physW;
      canvas.height = physH;
    }

    // Exact projection match: at z=0, world_size = (css_size / canvasMin) * (CAM_Z / PROJ_Z)
    canvasCssMin = Math.max(Math.min(canvasRect.width, canvasRect.height), 1);
    const worldPerPx = CAM_Z / (PROJ_Z * canvasCssMin);
    cardHalfX = (cardRect.width * 0.5) * worldPerPx;
    cardHalfY = (cardRect.height * 0.5) * worldPerPx;
    cardRadius = 6 * worldPerPx;
  };

  const applyCardTransform = () => {
    const perspPx = PROJ_Z * canvasCssMin;
    if (
      Math.abs(yaw) < 0.0005 &&
      Math.abs(pitch) < 0.0005
    ) {
      cardEl.style.transform = '';
      return;
    }
    cardEl.style.transform = `perspective(${perspPx.toFixed(1)}px) rotateY(${yaw.toFixed(5)}rad) rotateX(${(-pitch).toFixed(5)}rad)`;
  };

  const drawFrame = () => {
    applyCardTransform();
    if (!gl || !program || !vao || physW <= 0 || physH <= 0) return;
    gl.viewport(0, 0, physW, physH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(uRes, physW, physH);
    gl.uniform2f(uCardHalf, cardHalfX, cardHalfY);
    gl.uniform1f(uCardRadius, cardRadius);
    gl.uniform2f(uTilt, yaw, pitch);
    gl.uniform1f(uHover, hover);
    gl.uniform1f(uPhase, phase);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
  };

  const renderStatic = () => {
    stopLoop();
    ensureGl();
    syncSize();
    yaw = 0;
    pitch = 0;
    vYaw = 0;
    vPitch = 0;
    hover = 0;
    phase = 0;
    drawFrame();
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!inView || isWorkshopOpen() || document.hidden) {
      lastNow = 0;
      return;
    }
    if (reducedMotionQuery.matches) {
      renderStatic();
      return;
    }
    ensureGl();
    syncSize();

    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.001, 0.033) : 0.016;
    lastNow = now;

    // Subtle low-amplitude idle breathing tilt on coarse-pointer (touch) devices only
    const coarseIdleActive =
      coarsePointerQuery.matches &&
      !finePointerQuery.matches &&
      !isTouching &&
      !focusLocked &&
      !reducedMotionQuery.matches;

    if (coarseIdleActive) {
      idlePhase = (idlePhase + dt * 0.16) % 1.0;
      const tau = Math.PI * 2;
      targetYaw = Math.sin(idlePhase * tau) * 0.042;
      targetPitch = Math.cos(idlePhase * tau * 0.72) * 0.028;
      targetHover = 0.25 + 0.12 * Math.sin(idlePhase * tau);
    }

    // Damped harmonic spring ODE (k = 240, c = 20)
    const k = 240;
    const c = 20;
    vYaw += ((targetYaw - yaw) * k - vYaw * c) * dt;
    vPitch += ((targetPitch - pitch) * k - vPitch * c) * dt;
    yaw += vYaw * dt;
    pitch += vPitch * dt;

    hover += (targetHover - hover) * clamp(dt * 12, 0, 1);

    // Integrated phase for subtle oscilloscope sweep
    const omega = isHovered || isTouching ? 0.34 : 0.06;
    phase = (phase + dt * omega) % 1.0;

    drawFrame();

    const settled =
      !isHovered &&
      !isTouching &&
      !coarseIdleActive &&
      Math.abs(targetYaw - yaw) < 0.0006 &&
      Math.abs(targetPitch - pitch) < 0.0006 &&
      Math.abs(vYaw) < 0.0006 &&
      Math.abs(vPitch) < 0.0006 &&
      hover < 0.005;

    if (settled) {
      yaw = targetYaw;
      pitch = targetPitch;
      vYaw = 0;
      vPitch = 0;
      hover = 0;
      drawFrame();
      lastNow = 0;
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const kickLoop = () => {
    if (!inView || isWorkshopOpen() || document.hidden) return;
    if (reducedMotionQuery.matches) {
      renderStatic();
      return;
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const recomputeTilt = () => {
    const active = (finePointerQuery.matches && isHovered) || isTouching;
    if (reducedMotionQuery.matches || focusLocked || !active) {
      targetYaw = 0;
      targetPitch = 0;
      targetHover = isHovered || isTouching ? 1 : 0;
      return;
    }

    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp(((lastPointerX - rect.left) / rect.width) * 2 - 1, -1, 1);
    const ny = clamp(((lastPointerY - rect.top) / rect.height) * 2 - 1, -1, 1);
    // Soften tilt while hovering links/buttons so click targets stay steady
    const dampen = interactiveHovered ? 0.32 : isTouching ? 0.78 : 1.0;
    targetYaw = nx * 0.22 * dampen;
    targetPitch = ny * 0.16 * dampen;
    targetHover = 1;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    isTouching = true;
    touchPointerId = e.pointerId;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    const target = e.target as HTMLElement | null;
    interactiveHovered = Boolean(target?.closest('a, button'));
    recomputeTilt();
    kickLoop();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') {
      if (!finePointerQuery.matches) return;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      isHovered = true;
      const target = e.target as HTMLElement | null;
      interactiveHovered = Boolean(target?.closest('a, button'));
      recomputeTilt();
      kickLoop();
      return;
    }

    if (isTouching && e.pointerId === touchPointerId) {
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      recomputeTilt();
      kickLoop();
    }
  };

  const onPointerLeave = (e?: PointerEvent) => {
    if (e && e.pointerType !== 'mouse' && e.pointerId !== touchPointerId) return;
    isHovered = false;
    isTouching = false;
    touchPointerId = -1;
    interactiveHovered = false;
    recomputeTilt();
    kickLoop();
  };

  wrap.addEventListener('pointerdown', onPointerDown);
  wrap.addEventListener('pointerenter', onPointerMove);
  wrap.addEventListener('pointermove', onPointerMove);
  wrap.addEventListener('pointerup', onPointerLeave);
  wrap.addEventListener('pointerleave', onPointerLeave);
  wrap.addEventListener('pointercancel', onPointerLeave);

  // Level the card flat when a keyboard user focuses a link/button inside it
  wrap.addEventListener('focusin', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.matches(':focus-visible')) {
      focusLocked = true;
      recomputeTilt();
      kickLoop();
    }
  });
  wrap.addEventListener('focusout', () => {
    if (!wrap.contains(document.activeElement)) {
      focusLocked = false;
      recomputeTilt();
      kickLoop();
    }
  });

  const resizeObserver = new ResizeObserver(() => {
    syncSize();
    if (reducedMotionQuery.matches) {
      renderStatic();
    } else if (ensureGl()) {
      drawFrame();
    }
  });
  resizeObserver.observe(wrap);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      inView = entry.isIntersecting;
      if (inView) {
        kickLoop();
      } else {
        stopLoop();
      }
    },
    { threshold: 0.05 }
  );
  intersectionObserver.observe(wrap);

  onWorkshopStateChange((open) => {
    if (open) {
      stopLoop();
    } else {
      kickLoop();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else {
      kickLoop();
    }
  });

  const handleMotionChange = () => {
    if (reducedMotionQuery.matches) {
      renderStatic();
    } else {
      recomputeTilt();
      kickLoop();
    }
  };

  reducedMotionQuery.addEventListener('change', handleMotionChange);
  finePointerQuery.addEventListener('change', handleMotionChange);
  coarsePointerQuery.addEventListener('change', handleMotionChange);

  renderStatic();
  if (coarsePointerQuery.matches && !finePointerQuery.matches && !reducedMotionQuery.matches) {
    kickLoop();
  }
}
