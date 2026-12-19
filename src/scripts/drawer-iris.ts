import {
  renderSurfaceLayer,
  renderXrayLayer,
  type ProjectSchematicId,
} from './project-xray';

const VERT_SRC = `#version 300 es
precision highp float;

const vec2 VERTS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 v_uv;

void main() {
  vec2 pos = VERTS[gl_VertexID];
  v_uv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 v_uv;

uniform sampler2D u_texSurface;
uniform sampler2D u_texXray;
uniform vec2 u_res;
uniform vec2 u_center;
uniform float u_radius;
uniform float u_active;

out vec4 fragColor;

void main() {
  vec2 uv = vec2(v_uv.x, 1.0 - v_uv.y);
  float aspect = u_res.x / max(u_res.y, 1.0);

  vec2 delta = (uv - u_center) * vec2(aspect, 1.0);
  float dist = length(delta);
  float d = dist - u_radius;

  // Razor-sharp optical aperture blend
  float mask = smoothstep(0.008, -0.008, d);

  // Subtle rim-only optical refraction so X-Ray labels stay razor-sharp
  vec2 refractDir = (dist > 0.0001) ? (delta / dist) : vec2(0.0);
  float rimFactor = smoothstep(0.048, 0.0, abs(d)) * mask;
  vec2 xrayUv = clamp(uv - refractDir * rimFactor * 0.006, vec2(0.0), vec2(1.0));

  vec4 surfaceCol = texture(u_texSurface, uv);
  vec4 xrayCol = texture(u_texXray, xrayUv);
  vec3 col = mix(surfaceCol.rgb, xrayCol.rgb, mask);

  // Subtle outer drop shadow framing the loupe + crisp #E86A17 optical ring
  if (u_radius > 0.002 && u_radius < 1.5) {
    float outerShadow = exp(-max(d, 0.0) * 32.0) * 0.28 * (1.0 - mask);
    col *= (1.0 - outerShadow);

    float px = 1.25 / max(u_res.y, 1.0);
    float ring = smoothstep(px * 2.3, 0.0, abs(d));
    float arcSpec = clamp(dot(refractDir, normalize(vec2(-0.65, -0.75))), 0.0, 1.0);
    vec3 ringCol = mix(vec3(0.910, 0.416, 0.090), vec3(0.96, 0.94, 0.92), arcSpec * 0.35);
    col = mix(col, ringCol, ring * (0.76 + 0.24 * u_active));
  }

  fragColor = vec4(col, 1.0);
}
`;

export interface DrawerIrisConfig {
  schematicId: ProjectSchematicId;
  title: string;
  screenshotUrl?: string;
}

export interface DrawerIrisController {
  activate(config: DrawerIrisConfig): void;
  deactivate(): void;
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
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

function loadOptionalScreenshot(url?: string): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function buildSurfaceCanvas(
  w: number,
  h: number,
  schematicId: ProjectSchematicId,
  title: string,
  screenshotImg: HTMLImageElement | null
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  renderSurfaceLayer(ctx, w, h, schematicId, title, screenshotImg);
  return off;
}

function buildXrayCanvas(
  w: number,
  h: number,
  schematicId: ProjectSchematicId,
  title: string
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return off;
  renderXrayLayer(ctx, w, h, schematicId, title);
  return off;
}

export function createDrawerIrisController(): DrawerIrisController {
  const wrap = document.querySelector<HTMLElement>('[data-drawer-schematic-wrap]');
  const canvas = document.querySelector<HTMLCanvasElement>('[data-drawer-iris-canvas]');
  const toggleBtn = document.querySelector<HTMLButtonElement>('[data-drawer-iris-toggle]');

  if (!wrap || !canvas) {
    return {
      activate() {},
      deactivate() {},
    };
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let gl: WebGL2RenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let texSurface: WebGLTexture | null = null;
  let texXray: WebGLTexture | null = null;
  let uTexSurface: WebGLUniformLocation | null = null;
  let uTexXray: WebGLUniformLocation | null = null;
  let uRes: WebGLUniformLocation | null = null;
  let uCenter: WebGLUniformLocation | null = null;
  let uRadius: WebGLUniformLocation | null = null;
  let uActive: WebGLUniformLocation | null = null;
  let initialized = false;
  let failed = false;

  let active = false;
  let generation = 0;
  let texturesReady = false;
  let reducedXray = false;

  const restX = 0.58;
  const restY = 0.5;
  const restRadius = 0.16;
  const inspectRadius = 0.34;

  let cx = restX;
  let cy = restY;
  let vx = 0;
  let vy = 0;
  let targetX = restX;
  let targetY = restY;

  let radius = restRadius;
  let vRadius = 0;
  let targetRadius = restRadius;

  let activeBlend = 0;
  let targetBlend = 0;
  let pointerInside = false;

  let rafId = 0;
  let lastNow = 0;
  let physW = 0;
  let physH = 0;

  const ensureGl = (): boolean => {
    if (initialized) return true;
    if (failed) return false;
    const ctx = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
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
    const ts = ctx.createTexture();
    const tx = ctx.createTexture();
    if (!vertexArray || !ts || !tx) {
      failed = true;
      return false;
    }

    for (const tex of [ts, tx]) {
      ctx.bindTexture(ctx.TEXTURE_2D, tex);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    }

    gl = ctx;
    program = prog;
    vao = vertexArray;
    texSurface = ts;
    texXray = tx;
    uTexSurface = ctx.getUniformLocation(prog, 'u_texSurface');
    uTexXray = ctx.getUniformLocation(prog, 'u_texXray');
    uRes = ctx.getUniformLocation(prog, 'u_res');
    uCenter = ctx.getUniformLocation(prog, 'u_center');
    uRadius = ctx.getUniformLocation(prog, 'u_radius');
    uActive = ctx.getUniformLocation(prog, 'u_active');
    initialized = true;
    return true;
  };

  const syncSize = () => {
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
    if (!gl || !program || !vao || !texturesReady || physW <= 0 || physH <= 0) return;
    gl.viewport(0, 0, physW, physH);
    gl.useProgram(program);
    gl.bindVertexArray(vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texSurface);
    gl.uniform1i(uTexSurface, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texXray);
    gl.uniform1i(uTexXray, 1);

    gl.uniform2f(uRes, physW, physH);
    gl.uniform2f(uCenter, cx, cy);
    gl.uniform1f(uRadius, radius);
    gl.uniform1f(uActive, activeBlend);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastNow = 0;
  };

  const syncReducedToggleUi = () => {
    if (!toggleBtn) return;
    if (active && texturesReady && reducedMotionQuery.matches) {
      toggleBtn.hidden = false;
      toggleBtn.setAttribute('aria-pressed', reducedXray ? 'true' : 'false');
      toggleBtn.textContent = reducedXray ? 'UI Surface' : 'X-Ray Internals';
    } else {
      toggleBtn.hidden = true;
    }
  };

  const renderReduced = () => {
    stopLoop();
    syncSize();
    cx = 0.5;
    cy = 0.5;
    radius = reducedXray ? 2.0 : 0.0;
    activeBlend = 0;
    drawFrame();
    syncReducedToggleUi();
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!active || !texturesReady) {
      lastNow = 0;
      return;
    }
    if (reducedMotionQuery.matches) {
      renderReduced();
      return;
    }

    syncSize();
    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.001, 0.033) : 0.016;
    lastNow = now;

    // Damped spring physics (k = 280, c = 22)
    const k = 280;
    const c = 22;
    vx += ((targetX - cx) * k - vx * c) * dt;
    vy += ((targetY - cy) * k - vy * c) * dt;
    cx += vx * dt;
    cy += vy * dt;

    vRadius += ((targetRadius - radius) * k - vRadius * c) * dt;
    radius += vRadius * dt;

    activeBlend += (targetBlend - activeBlend) * clamp(dt * 14, 0, 1);

    drawFrame();

    const settled =
      !pointerInside &&
      Math.abs(targetX - cx) < 0.0008 &&
      Math.abs(targetY - cy) < 0.0008 &&
      Math.abs(targetRadius - radius) < 0.0008 &&
      Math.abs(vx) < 0.0008 &&
      Math.abs(vy) < 0.0008 &&
      Math.abs(vRadius) < 0.0008 &&
      activeBlend < 0.005;

    if (settled) {
      cx = targetX;
      cy = targetY;
      radius = targetRadius;
      vx = 0;
      vy = 0;
      vRadius = 0;
      activeBlend = 0;
      drawFrame();
      lastNow = 0;
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const kickLoop = () => {
    if (!active || !texturesReady) return;
    if (reducedMotionQuery.matches) {
      renderReduced();
      return;
    }
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const moveAperture = (clientX: number, clientY: number) => {
    if (!active || reducedMotionQuery.matches) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    targetX = clamp((clientX - rect.left) / rect.width, 0.04, 0.96);
    targetY = clamp((clientY - rect.top) / rect.height, 0.04, 0.96);
    targetRadius = inspectRadius;
    targetBlend = 1;
    pointerInside = true;
    kickLoop();
  };

  const restAperture = () => {
    pointerInside = false;
    targetX = restX;
    targetY = restY;
    targetRadius = restRadius;
    targetBlend = 0;
    kickLoop();
  };

  let activeTouchPointerId = -1;

  const isToggleTarget = (target: EventTarget | null) =>
    target instanceof Element && Boolean(target.closest('[data-drawer-iris-toggle]'));

  canvas.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') {
      moveAperture(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (isToggleTarget(e.target)) return;
    activeTouchPointerId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failures
    }
    moveAperture(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' && activeTouchPointerId !== e.pointerId) return;
    moveAperture(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') restAperture();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (activeTouchPointerId === e.pointerId) {
      activeTouchPointerId = -1;
    }
    try {
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    if (e.pointerType !== 'mouse') restAperture();
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (activeTouchPointerId === e.pointerId) {
      activeTouchPointerId = -1;
    }
    restAperture();
  });

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      reducedXray = !reducedXray;
      renderReduced();
    });
  }

  const resizeObserver = new ResizeObserver(() => {
    if (!active || !texturesReady) return;
    syncSize();
    drawFrame();
  });
  resizeObserver.observe(wrap);

  reducedMotionQuery.addEventListener('change', () => {
    if (!active || !texturesReady) return;
    if (reducedMotionQuery.matches) {
      renderReduced();
    } else {
      syncReducedToggleUi();
      restAperture();
    }
  });

  return {
    activate({ schematicId, title, screenshotUrl }: DrawerIrisConfig) {
      generation += 1;
      const myGen = generation;
      active = true;
      texturesReady = false;
      reducedXray = false;
      wrap.dataset.irisActive = 'false';
      if (toggleBtn) toggleBtn.hidden = true;

      if (!ensureGl()) return;
      syncSize();
      const texW = Math.max(960, physW || 960);
      const texH = Math.max(540, physH || 540);

      void loadOptionalScreenshot(screenshotUrl)
        .then((screenshotImg) => {
          if (!active || myGen !== generation || !gl || !texSurface || !texXray) return;

          const surfaceCanvas = buildSurfaceCanvas(texW, texH, schematicId, title, screenshotImg);
          const xrayCanvas = buildXrayCanvas(texW, texH, schematicId, title);

          gl.bindTexture(gl.TEXTURE_2D, texSurface);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, surfaceCanvas);

          gl.bindTexture(gl.TEXTURE_2D, texXray);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, xrayCanvas);

          texturesReady = true;
          wrap.dataset.irisActive = 'true';
          cx = restX;
          cy = restY;
          targetX = restX;
          targetY = restY;
          vx = 0;
          vy = 0;
          radius = restRadius;
          targetRadius = restRadius;
          vRadius = 0;
          activeBlend = 0;
          targetBlend = 0;
          pointerInside = false;

          if (reducedMotionQuery.matches) {
            renderReduced();
          } else {
            syncReducedToggleUi();
            syncSize();
            drawFrame();
          }
        })
        .catch(() => {
          wrap.dataset.irisActive = 'false';
        });
    },
    deactivate() {
      generation += 1;
      active = false;
      texturesReady = false;
      pointerInside = false;
      stopLoop();
      wrap.dataset.irisActive = 'false';
      if (toggleBtn) toggleBtn.hidden = true;
    },
  };
}
