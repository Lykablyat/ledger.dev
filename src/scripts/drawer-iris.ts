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

uniform sampler2D u_texBlueprint;
uniform sampler2D u_texInspect;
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

  // Subtle edge refraction offset strictly inside the optical aperture
  vec2 refractDir = (dist > 0.0001) ? (delta / dist) : vec2(0.0);
  float rimFactor = smoothstep(0.055, 0.0, abs(d)) * mask;
  vec2 inspectUv = clamp(uv - refractDir * rimFactor * 0.010, vec2(0.0), vec2(1.0));

  vec4 blueprintCol = texture(u_texBlueprint, uv);
  vec4 inspectCol = texture(u_texInspect, inspectUv);
  vec3 col = mix(blueprintCol.rgb, inspectCol.rgb, mask);

  // Crisp 1px optical aperture ring + subtle highlight arc
  if (u_radius > 0.002 && u_radius < 1.5) {
    float px = 1.25 / max(u_res.y, 1.0);
    float ring = smoothstep(px * 2.2, 0.0, abs(d));
    float arcSpec = clamp(dot(refractDir, normalize(vec2(-0.65, -0.75))), 0.0, 1.0);
    vec3 ringCol = mix(vec3(0.910, 0.416, 0.090), vec3(0.93, 0.95, 0.97), arcSpec * 0.45);
    col = mix(col, ringCol, ring * (0.68 + 0.32 * u_active));
  }

  fragColor = vec4(col, 1.0);
}
`;

export interface DrawerIrisController {
  activate(svgEl: SVGSVGElement): void;
  deactivate(): void;
}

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

function styleSvgClone(svgEl: SVGSVGElement, mode: 'blueprint' | 'inspect', width: number, height: number): string {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const elements = clone.querySelectorAll<SVGElement>('path, rect, circle, polygon, polyline, line');
  for (const el of elements) {
    const stroke = (el.getAttribute('stroke') ?? '').toUpperCase();
    const fill = (el.getAttribute('fill') ?? '').toUpperCase();

    if (mode === 'blueprint') {
      if (stroke && stroke !== 'NONE') {
        if (stroke === '#E86A17') {
          el.setAttribute('stroke', '#6D85A2');
        } else if (stroke === '#EEF1F4' || stroke === '#A2AAB6') {
          el.setAttribute('stroke', '#6A819C');
        } else if (stroke === '#181C22' || stroke === '#232830') {
          el.setAttribute('stroke', '#17222F');
        } else {
          el.setAttribute('stroke', '#42566E');
        }
      }
      if (fill && fill !== 'NONE') {
        if (fill === '#E86A17') {
          el.setAttribute('fill', '#6D85A2');
        } else if (fill === '#EEF1F4') {
          el.setAttribute('fill', '#7A92AE');
        } else if (fill === '#1C2026') {
          el.setAttribute('fill', '#101822');
        }
      }
    } else {
      if (stroke && stroke !== 'NONE') {
        if (stroke === '#E86A17') {
          el.setAttribute('stroke', '#E86A17');
          const prevW = parseFloat(el.getAttribute('stroke-width') ?? '1.4');
          el.setAttribute('stroke-width', String(Math.max(1.8, prevW * 1.25)));
        } else if (stroke === '#181C22' || stroke === '#232830') {
          el.setAttribute('stroke', '#222832');
        } else if (stroke === '#5A6577' || stroke === '#323944') {
          el.setAttribute('stroke', '#93A0B2');
        } else {
          el.setAttribute('stroke', '#EEF1F4');
        }
      }
      if (fill && fill !== 'NONE') {
        if (fill === '#E86A17') {
          el.setAttribute('fill', '#E86A17');
        } else if (fill === '#1C2026') {
          el.setAttribute('fill', '#1E242D');
        }
      }
    }
  }

  return new XMLSerializer().serializeToString(clone);
}

function loadSvgImage(svgMarkup: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function drawGridLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: 'blueprint' | 'inspect'
): void {
  ctx.fillStyle = mode === 'blueprint' ? '#0B1016' : '#0E1012';
  ctx.fillRect(0, 0, w, h);

  const stepMinor = Math.max(16, Math.round(w / 32));
  const stepMajor = stepMinor * 4;

  ctx.lineWidth = 1;
  ctx.strokeStyle =
    mode === 'blueprint' ? 'rgba(110, 148, 192, 0.08)' : 'rgba(232, 106, 23, 0.05)';
  ctx.beginPath();
  for (let x = stepMinor; x < w; x += stepMinor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = stepMinor; y < h; y += stepMinor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  ctx.strokeStyle =
    mode === 'blueprint' ? 'rgba(125, 162, 206, 0.16)' : 'rgba(232, 106, 23, 0.13)';
  ctx.beginPath();
  for (let x = stepMajor; x < w; x += stepMajor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = stepMajor; y < h; y += stepMajor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  if (mode === 'inspect') {
    // Subtle corner calibration brackets
    ctx.strokeStyle = 'rgba(232, 106, 23, 0.45)';
    ctx.lineWidth = 1.5;
    const pad = 12;
    const arm = 14;
    ctx.beginPath();
    ctx.moveTo(pad, pad + arm);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + arm, pad);
    ctx.moveTo(w - pad - arm, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + arm);
    ctx.moveTo(pad, h - pad - arm);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + arm, h - pad);
    ctx.moveTo(w - pad - arm, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();
  }
}

async function buildWorldCanvas(
  svgEl: SVGSVGElement,
  mode: 'blueprint' | 'inspect',
  w: number,
  h: number
): Promise<HTMLCanvasElement> {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  drawGridLayer(ctx, w, h, mode);

  const svgPadX = Math.round(w * 0.06);
  const svgPadY = Math.round(h * 0.06);
  const innerW = w - svgPadX * 2;
  const innerH = h - svgPadY * 2;
  const markup = styleSvgClone(svgEl, mode, innerW, innerH);
  const img = await loadSvgImage(markup);

  if (mode === 'inspect') {
    ctx.save();
    ctx.shadowColor = 'rgba(232, 106, 23, 0.35)';
    ctx.shadowBlur = 10;
    ctx.drawImage(img, svgPadX, svgPadY, innerW, innerH);
    ctx.restore();
  } else {
    ctx.drawImage(img, svgPadX, svgPadY, innerW, innerH);
  }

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
  let texBlueprint: WebGLTexture | null = null;
  let texInspect: WebGLTexture | null = null;
  let uTexBlueprint: WebGLUniformLocation | null = null;
  let uTexInspect: WebGLUniformLocation | null = null;
  let uRes: WebGLUniformLocation | null = null;
  let uCenter: WebGLUniformLocation | null = null;
  let uRadius: WebGLUniformLocation | null = null;
  let uActive: WebGLUniformLocation | null = null;
  let initialized = false;
  let failed = false;

  let active = false;
  let generation = 0;
  let texturesReady = false;
  let reducedInspect = false;

  let cx = 0.5;
  let cy = 0.5;
  let vx = 0;
  let vy = 0;
  let targetX = 0.5;
  let targetY = 0.5;

  let radius = 0.15;
  let vRadius = 0;
  let targetRadius = 0.15;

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
    const tb = ctx.createTexture();
    const ti = ctx.createTexture();
    if (!vertexArray || !tb || !ti) {
      failed = true;
      return false;
    }

    for (const tex of [tb, ti]) {
      ctx.bindTexture(ctx.TEXTURE_2D, tex);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
      ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
    }

    gl = ctx;
    program = prog;
    vao = vertexArray;
    texBlueprint = tb;
    texInspect = ti;
    uTexBlueprint = ctx.getUniformLocation(prog, 'u_texBlueprint');
    uTexInspect = ctx.getUniformLocation(prog, 'u_texInspect');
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
    gl.bindTexture(gl.TEXTURE_2D, texBlueprint);
    gl.uniform1i(uTexBlueprint, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texInspect);
    gl.uniform1i(uTexInspect, 1);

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
      toggleBtn.setAttribute('aria-pressed', reducedInspect ? 'true' : 'false');
      toggleBtn.textContent = reducedInspect ? 'Blueprint Layer' : 'Inspect Layer';
    } else {
      toggleBtn.hidden = true;
    }
  };

  const renderReduced = () => {
    stopLoop();
    syncSize();
    cx = 0.5;
    cy = 0.5;
    radius = reducedInspect ? 2.0 : 0.0;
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
    targetX = clamp((clientX - rect.left) / rect.width, 0.05, 0.95);
    targetY = clamp((clientY - rect.top) / rect.height, 0.05, 0.95);
    targetRadius = 0.27;
    targetBlend = 1;
    pointerInside = true;
    kickLoop();
  };

  const restAperture = () => {
    pointerInside = false;
    targetX = 0.5;
    targetY = 0.5;
    targetRadius = 0.15;
    targetBlend = 0;
    kickLoop();
  };

  canvas.addEventListener('pointerenter', (e) => moveAperture(e.clientX, e.clientY));
  canvas.addEventListener('pointermove', (e) => moveAperture(e.clientX, e.clientY));
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    moveAperture(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointerleave', restAperture);
  canvas.addEventListener('pointerup', (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    if (e.pointerType !== 'mouse') restAperture();
  });
  canvas.addEventListener('pointercancel', restAperture);

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      reducedInspect = !reducedInspect;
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
    activate(svgEl: SVGSVGElement) {
      generation += 1;
      const myGen = generation;
      active = true;
      texturesReady = false;
      reducedInspect = false;
      wrap.dataset.irisActive = 'false';
      if (toggleBtn) toggleBtn.hidden = true;

      if (!ensureGl()) return;
      syncSize();
      const texW = Math.max(640, physW || 640);
      const texH = Math.max(360, physH || 360);

      void Promise.all([
        buildWorldCanvas(svgEl, 'blueprint', texW, texH),
        buildWorldCanvas(svgEl, 'inspect', texW, texH),
      ])
        .then(([blueprintCanvas, inspectCanvas]) => {
          if (!active || myGen !== generation || !gl || !texBlueprint || !texInspect) return;

          gl.bindTexture(gl.TEXTURE_2D, texBlueprint);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blueprintCanvas);

          gl.bindTexture(gl.TEXTURE_2D, texInspect);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, inspectCanvas);

          texturesReady = true;
          wrap.dataset.irisActive = 'true';
          cx = 0.5;
          cy = 0.5;
          targetX = 0.5;
          targetY = 0.5;
          vx = 0;
          vy = 0;
          radius = 0.15;
          targetRadius = 0.15;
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
          // Fallback to static SVG cleanly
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
