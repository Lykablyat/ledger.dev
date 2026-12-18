import { isLabOpen, onLabStateChange } from './lab-wipe';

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

float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

void main() {
  float minDim = max(min(u_res.x, u_res.y), 1.0);
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / minDim;
  float px = 1.15 / minDim;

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

  vec2 cardHalf = vec2(0.38, 0.48);
  float cardRadius = 0.024;

  // Cast shadow onto rear background plane (z = -0.18)
  vec3 lightDir = normalize(vec3(-0.35, 0.52, 0.78));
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
        float shadow = exp(-max(dShadow, 0.0) * 16.0) * 0.42;
        col = vec3(0.015, 0.018, 0.022) * shadow;
        outAlpha = max(outAlpha, shadow * 0.88);
      }
    }
  }

  // Ray-plane intersection onto tilted hardware plate
  float denom = dot(rd, bn);
  if (abs(denom) > 0.0001) {
    float th = -dot(ro, bn) / denom;
    if (th > 0.0) {
      vec3 hit = ro + rd * th;
      vec2 local = vec2(dot(hit, bx), dot(hit, by));
      float dCard = sdRoundBox(local, cardHalf, cardRadius);
      float cardMask = smoothstep(px * 1.4, -px * 1.4, dCard);

      if (cardMask > 0.001) {
        // Matte anodized slate + fine brushed horizontal anisotropy + carbon weave
        float aniso = noise2(vec2(local.x * 16.0, local.y * 230.0));
        float twill = sin((local.x + local.y) * 190.0) * sin((local.x - local.y) * 190.0);
        vec3 baseSlate = vec3(0.075, 0.088, 0.104);
        vec3 surface = baseSlate + (aniso - 0.5) * 0.014 + twill * 0.006;

        // Recessed inner frame bevel
        float dInner = sdRoundBox(local, cardHalf - vec2(0.028), 0.012);
        float innerBevel = smoothstep(px * 2.0, 0.0, abs(dInner));
        surface = mix(surface, vec3(0.18, 0.21, 0.26), innerBevel * 0.55);

        // Engraved 8x10 graticule & center crosshair ticks inside frame
        if (dInner < 0.0) {
          vec2 gCoord = (local / (cardHalf - vec2(0.028))) * vec2(4.0, 5.0);
          vec2 gCell = abs(fract(gCoord - 0.5) - 0.5) / vec2(4.0, 5.0);
          float gridLine = smoothstep(px * 1.35, 0.0, min(gCell.x, gCell.y));
          surface = mix(surface, vec3(0.145, 0.172, 0.212), gridLine * 0.45);

          float axisX = smoothstep(px * 1.4, 0.0, abs(local.y));
          float axisY = smoothstep(px * 1.4, 0.0, abs(local.x));
          float tickX = smoothstep(0.012, 0.0, abs(local.y)) * smoothstep(px * 1.2, 0.0, abs(fract(local.x * 24.0) - 0.5) / 24.0);
          float tickY = smoothstep(0.012, 0.0, abs(local.x)) * smoothstep(px * 1.2, 0.0, abs(fract(local.y * 24.0) - 0.5) / 24.0);
          float crosshair = max(max(axisX, axisY) * 0.35, max(tickX, tickY) * 0.65);
          surface = mix(surface, vec3(0.24, 0.28, 0.34), crosshair);
        }

        // Geometric anodized "L" mark (upper left quadrant)
        vec2 lOrigin = local - vec2(-0.185, 0.22);
        float lVert = sdBox(lOrigin - vec2(-0.045, 0.0), vec2(0.020, 0.095));
        float lHoriz = sdBox(lOrigin - vec2(0.015, -0.075), vec2(0.080, 0.020));
        float dMark = min(lVert, lHoriz);
        float markFill = smoothstep(px * 1.2, -px * 1.2, dMark);
        float markEdge = smoothstep(px * 1.6, 0.0, abs(dMark));
        surface = mix(surface, vec3(0.125, 0.145, 0.172), markFill);
        surface = mix(surface, vec3(0.45, 0.50, 0.58), markEdge * 0.7);

        // Top-right #E86A17 amber status pip + micro halo
        vec2 pipPos = local - vec2(0.275, 0.365);
        float dPip = length(pipPos) - 0.012;
        float pipCore = smoothstep(px * 1.2, -px * 1.2, dPip);
        float pipGlow = exp(-max(dPip, 0.0) * 95.0) * (0.28 + 0.16 * u_hover);
        vec3 amber = vec3(0.910, 0.416, 0.090);
        surface += amber * pipGlow;
        surface = mix(surface, amber * 1.15, pipCore);

        // Damped oscilloscope telemetry trace across middle-lower band
        if (abs(local.x) < 0.31 && local.y > -0.22 && local.y < 0.06) {
          float xNorm = local.x / 0.31;
          float env = exp(-xNorm * xNorm * 2.8);
          float tau = 6.2831853;
          float wave = sin(xNorm * 14.0 - u_phase * tau) * 0.048 * env
                     + sin(xNorm * 29.0 + u_phase * tau * 2.0) * 0.016 * env;
          float traceY = -0.075 + wave;
          float dWave = abs(local.y - traceY);
          float waveCore = smoothstep(0.0045, 0.001, dWave);
          float waveBloom = exp(-dWave * 85.0) * (0.34 + 0.16 * u_hover);
          surface += amber * waveBloom;
          surface = mix(surface, amber * 1.2, waveCore);
        }

        // Bottom 4 recessed telemetry bars (foreshortened cleanly on the plane)
        for (int i = 0; i < 4; i++) {
          float fy = -0.255 - float(i) * 0.036;
          float barW = (i == 0) ? 0.24 : ((i == 1) ? 0.18 : ((i == 2) ? 0.29 : 0.14));
          vec2 barCenter = vec2(-0.31 + barW, fy);
          float dBar = sdBox(local - barCenter, vec2(barW, 0.0075));
          float barMask = smoothstep(px * 1.1, -px * 1.1, dBar);
          vec3 barCol = (i == 2) ? amber * 0.85 : vec3(0.28, 0.33, 0.40);
          surface = mix(surface, barCol, barMask * 0.82);
        }

        // Blinn-Phong specular + Fresnel rim + crisp outer bevel
        vec3 vDir = normalize(ro - hit);
        vec3 hVec = normalize(lightDir + vDir);
        float ndl = max(dot(bn, lightDir), 0.0);
        float spec = pow(max(dot(bn, hVec), 0.0001), 42.0) * (0.14 + 0.08 * u_hover);
        float fresnel = pow(max(1.0 - max(dot(vDir, bn), 0.0), 0.0001), 3.0);

        // Diagonal anisotropic sweep across plate surface
        float sweep = exp(-pow(max(abs(local.x * 0.72 + local.y * 0.55 - u_tilt.x * 0.45), 0.0001), 2.0) * 14.0);
        surface *= (0.72 + 0.38 * ndl);
        surface += vec3(0.62, 0.70, 0.82) * spec;
        surface += vec3(0.32, 0.38, 0.48) * sweep * (0.06 + 0.07 * u_hover);
        surface += mix(vec3(0.36, 0.42, 0.52), amber, 0.28) * fresnel * 0.32;

        // Crisp 1px outer chamfer edge
        float edgeBevel = smoothstep(px * 2.2, 0.0, abs(dCard));
        surface = mix(surface, vec3(0.34, 0.39, 0.47), edgeBevel * 0.72);

        col = mix(col, surface, cardMask);
        outAlpha = max(outAlpha, cardMask);
      }
    }
  }

  fragColor = vec4(col, outAlpha);
}
`;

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

export function initHeroTiltCard(): void {
  const wrap = document.querySelector<HTMLElement>('[data-hero-plate]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-hero-plate-canvas]');
  if (!wrap || !canvas) return;

  const desktopQuery = window.matchMedia('(min-width: 1024px)');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let uRes: WebGLUniformLocation | null = null;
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
  let physW = 0;
  let physH = 0;

  const ensureGl = (): boolean => {
    if (initialized) return true;
    if (failed || !desktopQuery.matches) return false;

    const ctx = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
      powerPreference: 'default',
    });
    if (!ctx) {
      failed = true;
      return false;
    }

    const prog = createProgram(ctx);
    if (!prog) {
      failed = true;
      return false;
    }

    const vertexArray = ctx.createVertexArray();
    if (!vertexArray) {
      failed = true;
      return false;
    }

    gl = ctx;
    program = prog;
    vao = vertexArray;
    uRes = ctx.getUniformLocation(prog, 'u_res');
    uTilt = ctx.getUniformLocation(prog, 'u_tilt');
    uHover = ctx.getUniformLocation(prog, 'u_hover');
    uPhase = ctx.getUniformLocation(prog, 'u_phase');
    initialized = true;
    return true;
  };

  const syncSize = () => {
    if (!desktopQuery.matches) return;
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const nextW = Math.round(rect.width * dpr);
    const nextH = Math.round(rect.height * dpr);
    if (nextW !== physW || nextH !== physH) {
      physW = nextW;
      physH = nextH;
      canvas.width = physW;
      canvas.height = physH;
    }
  };

  const drawFrame = () => {
    if (!gl || !program || !vao || physW <= 0 || physH <= 0) return;
    gl.viewport(0, 0, physW, physH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(uRes, physW, physH);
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
    if (!ensureGl()) return;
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
    if (!desktopQuery.matches || !inView || isLabOpen() || document.hidden) {
      lastNow = 0;
      return;
    }
    if (reducedMotionQuery.matches) {
      renderStatic();
      return;
    }
    if (!ensureGl()) return;
    syncSize();

    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.001, 0.033) : 0.016;
    lastNow = now;

    // Damped harmonic spring ODE (k = 260, c = 18)
    const k = 260;
    const c = 18;
    const fYaw = (targetYaw - yaw) * k - vYaw * c;
    const fPitch = (targetPitch - pitch) * k - vPitch * c;
    vYaw += fYaw * dt;
    vPitch += fPitch * dt;
    yaw += vYaw * dt;
    pitch += vPitch * dt;

    hover += (targetHover - hover) * clamp(dt * 12, 0, 1);

    // Integrated phase for continuous waveform sweep (never velocity * total_time)
    const omega = isHovered ? 0.36 : 0.06;
    phase = (phase + dt * omega) % 1.0;

    drawFrame();

    const settled =
      !isHovered &&
      Math.abs(targetYaw - yaw) < 0.0008 &&
      Math.abs(targetPitch - pitch) < 0.0008 &&
      Math.abs(vYaw) < 0.0008 &&
      Math.abs(vPitch) < 0.0008 &&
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
    if (!desktopQuery.matches || !inView || isLabOpen() || document.hidden) return;
    if (reducedMotionQuery.matches) {
      renderStatic();
      return;
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const updatePointerTilt = (clientX: number, clientY: number) => {
    const rect = wrap.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    const ny = clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    targetYaw = nx * 0.32;
    targetPitch = ny * 0.24;
    targetHover = 1;
    isHovered = true;
    kickLoop();
  };

  const resetPointerTilt = () => {
    targetYaw = 0;
    targetPitch = 0;
    targetHover = 0;
    isHovered = false;
    kickLoop();
  };

  wrap.addEventListener('pointerenter', (e) => updatePointerTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointermove', (e) => updatePointerTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerdown', (e) => updatePointerTilt(e.clientX, e.clientY));
  wrap.addEventListener('pointerleave', resetPointerTilt);
  wrap.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') resetPointerTilt();
  });
  wrap.addEventListener('pointercancel', resetPointerTilt);

  const resizeObserver = new ResizeObserver(() => {
    if (!desktopQuery.matches) {
      stopLoop();
      return;
    }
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

  onLabStateChange((open) => {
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

  const handleMediaChange = () => {
    if (!desktopQuery.matches) {
      stopLoop();
      return;
    }
    renderStatic();
  };

  desktopQuery.addEventListener('change', handleMediaChange);
  reducedMotionQuery.addEventListener('change', handleMediaChange);

  if (desktopQuery.matches) {
    renderStatic();
  }
}
