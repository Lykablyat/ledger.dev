export interface WaveDockItem {
  id: string;
  label: string;
  glyphId: number;
}

export interface WaveDockOptions {
  canvas: HTMLCanvasElement;
  items: readonly WaveDockItem[];
  initialIndex: number;
  onSelect: (index: number) => void;
  onHoverChange: (hoveredIndex: number | null) => void;
}

export interface WaveDockHandle {
  start(): void;
  stop(): void;
  resize(): void;
  setSelectedIndex(index: number): void;
  destroy(): void;
}

const MAX_ITEMS = 12;
const PI = Math.PI;

const VERT_SRC = `#version 300 es
precision highp float;

void main() {
  float x = float((gl_VertexID & 1) * 4 - 1);
  float y = float(((gl_VertexID >> 1) & 1) * 4 - 1);
  gl_Position = vec4(x, y, 0.0, 1.0);
}
`;

// Matte dark slate + #E86A17 amber WebGL2 Wave Dock
// Dynamic N-item Gaussian wave magnification with 6 crisp SDF vector glyphs.
const FRAG_SRC = `#version 300 es
precision highp float;

uniform vec2 u_res;
uniform vec4 u_mouse;    // smooth uv.x, smooth uv.y, hover (0..1), click_pulse (0..1)
uniform float u_phase;   // integrated phase (0..1)
uniform int u_count;
uniform int u_selected;
uniform int u_glyphs[12];
uniform int u_clicked_idx;

out vec4 fragColor;

const float TAU = 6.28318530718;
const float PI = 3.14159265359;
const vec3 AMBER = vec3(0.910, 0.416, 0.090); // #E86A17

float sd_round_box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float sd_segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.00001), 0.0, 1.0);
  return length(pa - ba * h);
}

// Crisp SDF vector glyphs in normalized [-1, 1] tile coordinates (Y-down)
float sd_dock_glyph(vec2 q, int gid) {
  if (gid == 0) {
    // Markdown Studio: M chevron + split text bar
    float lStem = sd_segment(q, vec2(-0.38, 0.24), vec2(-0.38, -0.24));
    float lDiag = sd_segment(q, vec2(-0.38, -0.24), vec2(-0.08, 0.04));
    float rDiag = sd_segment(q, vec2(-0.08, 0.04), vec2(0.22, -0.24));
    float rStem = sd_segment(q, vec2(0.22, -0.24), vec2(0.22, 0.24));
    float arrow = sd_segment(q, vec2(0.40, -0.18), vec2(0.40, 0.22));
    float tipL = sd_segment(q, vec2(0.30, 0.11), vec2(0.40, 0.23));
    float tipR = sd_segment(q, vec2(0.50, 0.11), vec2(0.40, 0.23));
    float d = min(min(min(lStem, lDiag), min(rDiag, rStem)), min(arrow, min(tipL, tipR)));
    return d - 0.052;
  } else if (gid == 1) {
    // PDF Workbench: document outline + page stack bars
    float box = abs(sd_round_box(q - vec2(-0.04, 0.0), vec2(0.30, 0.39), 0.05)) - 0.042;
    float line1 = sd_segment(q, vec2(-0.18, -0.15), vec2(0.10, -0.15)) - 0.036;
    float line2 = sd_segment(q, vec2(-0.18,  0.02), vec2(0.10,  0.02)) - 0.036;
    float line3 = sd_segment(q, vec2(-0.18,  0.19), vec2(0.02,  0.19)) - 0.036;
    float backR = sd_segment(q, vec2(0.35, -0.26), vec2(0.35, 0.36)) - 0.032;
    float backB = sd_segment(q, vec2(-0.18, 0.45), vec2(0.35, 0.45)) - 0.032;
    return min(min(box, min(line1, min(line2, line3))), min(backR, backB));
  } else if (gid == 2) {
    // Image & EXIF Bench: picture frame + mountain peaks + sun dot
    float frame = abs(sd_round_box(q, vec2(0.40, 0.31), 0.06)) - 0.042;
    float p1 = sd_segment(q, vec2(-0.30, 0.18), vec2(-0.08, -0.06)) - 0.040;
    float p2 = sd_segment(q, vec2(-0.08, -0.06), vec2(0.08, 0.10)) - 0.040;
    float p3 = sd_segment(q, vec2(0.02, 0.04), vec2(0.16, -0.09)) - 0.040;
    float p4 = sd_segment(q, vec2(0.16, -0.09), vec2(0.32, 0.18)) - 0.040;
    float sun = length(q - vec2(-0.17, -0.14)) - 0.055;
    return min(min(frame, sun), min(min(p1, p2), min(p3, p4)));
  } else if (gid == 3) {
    // Crypto & Encoding: padlock body + shackle arc + keyhole
    float body = abs(sd_round_box(q - vec2(0.0, 0.14), vec2(0.31, 0.25), 0.06)) - 0.044;
    float shL = sd_segment(q, vec2(-0.17, -0.11), vec2(-0.17, -0.25)) - 0.042;
    float shR = sd_segment(q, vec2( 0.17, -0.11), vec2( 0.17, -0.25)) - 0.042;
    vec2 sp = q - vec2(0.0, -0.25);
    float arc = max(abs(length(sp) - 0.17) - 0.042, sp.y);
    float hole = length(q - vec2(0.0, 0.12)) - 0.058;
    float stem = sd_segment(q, vec2(0.0, 0.14), vec2(0.0, 0.25)) - 0.036;
    return min(min(body, min(hole, stem)), min(min(shL, shR), arc));
  } else if (gid == 4) {
    // Binary / Hex Inspector: 3x3 matrix dots framed by crisp side brackets
    float d = 10.0;
    for (int r = -1; r <= 1; r++) {
      for (int c = -1; c <= 1; c++) {
        vec2 dp = vec2(float(c) * 0.20, float(r) * 0.22);
        d = min(d, length(q - dp) - 0.054);
      }
    }
    float lb = sd_segment(q, vec2(-0.42, -0.34), vec2(-0.42, 0.34)) - 0.036;
    float lbt = sd_segment(q, vec2(-0.42, -0.34), vec2(-0.32, -0.34)) - 0.036;
    float lbb = sd_segment(q, vec2(-0.42,  0.34), vec2(-0.32,  0.34)) - 0.036;
    float rb = sd_segment(q, vec2( 0.42, -0.34), vec2( 0.42,  0.34)) - 0.036;
    float rbt = sd_segment(q, vec2( 0.42, -0.34), vec2( 0.32, -0.34)) - 0.036;
    float rbb = sd_segment(q, vec2( 0.42,  0.34), vec2( 0.32,  0.34)) - 0.036;
    return min(d, min(min(lb, min(lbt, lbb)), min(rb, min(rbt, rbb))));
  } else if (gid == 5) {
    // Offline QR Generator: 3 finder squares + bottom-right data dots
    float fTL = abs(sd_round_box(q - vec2(-0.22, -0.22), vec2(0.16, 0.16), 0.03)) - 0.038;
    float fTR = abs(sd_round_box(q - vec2( 0.22, -0.22), vec2(0.16, 0.16), 0.03)) - 0.038;
    float fBL = abs(sd_round_box(q - vec2(-0.22,  0.22), vec2(0.16, 0.16), 0.03)) - 0.038;
    float cTL = sd_round_box(q - vec2(-0.22, -0.22), vec2(0.055, 0.055), 0.01);
    float cTR = sd_round_box(q - vec2( 0.22, -0.22), vec2(0.055, 0.055), 0.01);
    float cBL = sd_round_box(q - vec2(-0.22,  0.22), vec2(0.055, 0.055), 0.01);
    float d1 = sd_round_box(q - vec2(0.14, 0.14), vec2(0.055, 0.055), 0.01);
    float d2 = sd_round_box(q - vec2(0.32, 0.14), vec2(0.055, 0.055), 0.01);
    float d3 = sd_round_box(q - vec2(0.14, 0.32), vec2(0.055, 0.055), 0.01);
    float d4 = sd_round_box(q - vec2(0.32, 0.32), vec2(0.055, 0.055), 0.01);
    float finders = min(min(fTL, fTR), min(fBL, min(cTL, min(cTR, cBL))));
    float data = min(min(d1, d2), min(d3, d4));
    return min(finders, data);
  } else if (gid == 6) {
    // Converter: crisp opposing transfer arrows (Anything -> PDF)
    float topBar = sd_segment(q, vec2(-0.34, -0.17), vec2(0.32, -0.17));
    float topTipA = sd_segment(q, vec2(0.16, -0.33), vec2(0.34, -0.17));
    float topTipB = sd_segment(q, vec2(0.16, -0.01), vec2(0.34, -0.17));
    float botBar = sd_segment(q, vec2(-0.32, 0.17), vec2(0.34, 0.17));
    float botTipA = sd_segment(q, vec2(-0.16, 0.01), vec2(-0.34, 0.17));
    float botTipB = sd_segment(q, vec2(-0.16, 0.33), vec2(-0.34, 0.17));
    float dTop = min(topBar, min(topTipA, topTipB));
    float dBot = min(botBar, min(botTipA, botTipB));
    return min(dTop, dBot) - 0.052;
  } else {
    float outer = (abs(q.x) + abs(q.y) - 0.42) * 0.7071;
    float inner = (abs(q.x) + abs(q.y) - 0.24) * 0.7071;
    return max(outer, -inner);
  }
}

void main() {
  vec2 size = max(u_res, vec2(1.0));
  vec2 uv = vec2(gl_FragCoord.x / size.x, 1.0 - gl_FragCoord.y / size.y);
  float aspect = size.x / size.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float px = 1.15 / max(size.y, 1.0);

  int count = clamp(u_count, 1, 12);
  float countF = float(count);

  // Dynamic N-item responsive scaling (byte-identical to hitTestDock in TS)
  // Desktop aspect (~5.8) clamps to 1.0; mobile narrow screens (360-430px) fit cleanly without clipping.
  float dock_scale = min(1.0, aspect / max(countF * 0.52, 2.2));
  float mx = (u_mouse.x - 0.5) * aspect;
  float hover = u_mouse.z;
  float click_hop = sin(clamp(u_mouse.w, 0.0, 1.0) * PI);

  float base_sz = 0.33 * dock_scale;
  float gap = 0.086 * dock_scale;
  float base_span = base_sz + gap;
  float sigma = max(0.58 * dock_scale, 0.001);

  float scales[12];
  float total_w = 0.0;
  int best_idx = -1;
  float best_scale = 1.0;

  for (int i = 0; i < 12; i++) {
    if (i >= count) {
      scales[i] = 1.0;
      continue;
    }
    float rest_x = (float(i) - (countF - 1.0) * 0.5) * base_span;
    float dist = (mx - rest_x) / sigma;
    float sc = 1.0 + 0.58 * hover * exp(-dist * dist);
    scales[i] = sc;
    total_w += base_sz * sc;
    if (sc > best_scale) {
      best_scale = sc;
      best_idx = i;
    }
  }
  total_w += gap * max(countF - 1.0, 0.0);

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  float tray_cy = 0.175;
  vec2 tray_half = vec2(total_w * 0.5 + 0.14 * dock_scale, 0.215 * dock_scale);
  float tray_r = 0.15 * dock_scale;
  float d_tray = sd_round_box(p - vec2(0.0, tray_cy), tray_half, tray_r);

  // 1. Soft analytical shadow beneath the matte slate dock tray
  float d_tray_sh = sd_round_box(p - vec2(0.0, tray_cy + 0.042), tray_half, tray_r);
  float tray_sh = exp(-max(d_tray_sh, 0.0) * 14.0) * 0.52;
  alpha = max(alpha, tray_sh * 0.85);
  col = mix(col, vec3(0.01, 0.015, 0.025), tray_sh * 0.85);

  // 2. Matte dark slate dock tray + #E86A17 pointer border spotlight
  float tray_mask = smoothstep(px, -px, d_tray);
  float ty = clamp((p.y - tray_cy) * 2.2 + 0.5, 0.0, 1.0);
  vec3 tray_grad = mix(vec3(0.102, 0.118, 0.145), vec3(0.068, 0.080, 0.102), ty);
  vec2 mp = vec2(mx, u_mouse.y - 0.5);
  float tray_spot = exp(-length(p - mp) * 2.2) * (0.14 + 0.86 * hover);
  vec3 tray_col = tray_grad + AMBER * tray_spot * 0.08;

  float tray_rim = smoothstep(px * 1.9, 0.0, abs(d_tray));
  vec3 idle_rim = vec3(0.20, 0.24, 0.30);
  vec3 lit_rim = mix(idle_rim, AMBER, clamp(tray_spot * 1.15, 0.0, 1.0));
  tray_col = mix(tray_col, lit_rim, tray_rim * 0.9);

  float tray_a = tray_mask * 0.95;
  col = mix(col, tray_col, tray_a);
  alpha = max(alpha, tray_a);

  // 3. Matte dark slate squircle tiles with SDF glyphs & #E86A17 active indicator
  float x_cursor = -total_w * 0.5;
  int hop_target = (u_clicked_idx >= 0) ? u_clicked_idx : best_idx;

  for (int i = 0; i < 12; i++) {
    if (i >= count) break;

    float sc = scales[i];
    float sz = base_sz * sc;
    float half_s = sz * 0.5;
    float cx = x_cursor + half_s;
    float hop = (i == hop_target) ? (click_hop * 0.12 * dock_scale) : 0.0;
    float lift = (sc - 1.0) * 0.13 * dock_scale + hop;
    float cy = tray_cy + 0.13 * dock_scale - half_s - lift;
    bool is_sel = (i == u_selected);
    bool is_mag = (i == best_idx && hover > 0.15);

    // Tile drop shadow
    float d_sh = sd_round_box(
      p - vec2(cx, cy + 0.045 + lift * 0.32),
      vec2(half_s * 0.92),
      half_s * 0.44
    );
    float sh_a = exp(-max(d_sh, 0.0) * 22.0) * (0.42 + (sc - 1.0) * 0.16);
    col = mix(col, vec3(0.015, 0.02, 0.03), sh_a * (1.0 - smoothstep(px, -px, d_sh) * 0.35));
    alpha = max(alpha, sh_a * 0.85);

    vec2 lp = p - vec2(cx, cy);
    float rad = half_s * 0.46;
    float d_tile = sd_round_box(lp, vec2(half_s), rad);
    float tile_m = smoothstep(px, -px, d_tile);

    if (is_sel) {
      float ang = atan(lp.y, lp.x + 0.00001) / TAU;
      float sweep = 0.55 + 0.45 * cos(TAU * (ang - u_phase));
      float sel_halo = exp(-max(d_tile, 0.0) * 26.0) * 0.48 * sweep;
      col += AMBER * sel_halo;
      alpha = max(alpha, sel_halo * 0.8);
    }

    if (tile_m > 0.001) {
      float t_y = clamp(lp.y / max(sz, 0.001) + 0.5, 0.0, 1.0);
      vec3 top_col = is_sel
        ? vec3(0.185, 0.212, 0.255)
        : (is_mag ? vec3(0.172, 0.200, 0.242) : vec3(0.145, 0.168, 0.206));
      vec3 bot_col = is_sel
        ? vec3(0.118, 0.136, 0.168)
        : vec3(0.095, 0.112, 0.140);
      vec3 tc = mix(top_col, bot_col, t_y);

      float top_bevel = smoothstep(0.0, -half_s * 0.9, lp.y) * smoothstep(-half_s * 0.26, 0.0, d_tile);
      tc += vec3(0.92, 0.95, 1.0) * top_bevel * 0.085;

      if (i == hop_target && u_mouse.w > 0.01) {
        tc = mix(tc, AMBER, clamp(u_mouse.w * 0.42, 0.0, 0.42));
      }

      vec2 gq = lp / max(half_s, 0.001);
      float d_g = sd_dock_glyph(gq, u_glyphs[i]);
      float g_px = px / max(half_s, 0.001) * 1.15;
      float glyph_m = smoothstep(g_px, -g_px, d_g);
      vec3 glyph_col = is_sel
        ? vec3(0.945, 0.955, 0.970)
        : (is_mag ? vec3(0.910, 0.930, 0.955) : vec3(0.680, 0.725, 0.790));
      tc = mix(tc, glyph_col, glyph_m * 0.96);

      float rim = smoothstep(px * 1.5, 0.0, abs(d_tile + px * 0.8));
      vec3 rim_col = is_sel
        ? AMBER
        : (is_mag ? mix(vec3(0.42, 0.47, 0.55), AMBER, 0.45) : vec3(0.32, 0.37, 0.44));
      tc = mix(tc, rim_col, rim * (is_sel ? 0.92 : 0.52));

      col = mix(col, tc, tile_m);
      alpha = max(alpha, tile_m);
    }

    if (is_sel || sc > 1.22) {
      float dot_a = is_sel ? 1.0 : smoothstep(1.22, 1.46, sc) * 0.85;
      float pill_w = (is_sel ? 0.072 : 0.026) * dock_scale;
      float d_dot = sd_round_box(
        p - vec2(cx, tray_cy + 0.174 * dock_scale),
        vec2(pill_w, 0.017 * dock_scale),
        0.015 * dock_scale
      );
      float dot_m = smoothstep(px, -px, d_dot);
      vec3 dot_col = is_sel ? mix(AMBER, vec3(1.0), 0.14) : AMBER;
      col = mix(col, dot_col, dot_m * dot_a);
      float dot_glow = exp(-max(d_dot, 0.0) * 32.0) * dot_a * 0.45;
      col += AMBER * dot_glow;
      alpha = max(alpha, max(dot_m * dot_a, dot_glow * 0.65));
    }

    x_cursor += sz + gap;
  }

  alpha = clamp(alpha, 0.0, 1.0);
  fragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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

/**
 * Exact TypeScript mirror of the GLSL Gaussian wave geometry for pixel-accurate hit-testing.
 */
export function hitTestDock(
  uvX: number,
  uvY: number,
  width: number,
  height: number,
  mouseUvX: number,
  hover: number,
  count: number
): number | null {
  const n = Math.max(1, Math.min(MAX_ITEMS, count));
  const aspect = Math.max(width, 1) / Math.max(height, 1);
  const px = (uvX - 0.5) * aspect;
  const py = uvY - 0.5;
  const mx = (mouseUvX - 0.5) * aspect;

  const dockScale = Math.min(1.0, aspect / Math.max(n * 0.52, 2.2));
  const baseSz = 0.33 * dockScale;
  const gap = 0.086 * dockScale;
  const baseSpan = baseSz + gap;
  const sigma = Math.max(0.58 * dockScale, 0.001);

  const scales = new Float32Array(n);
  let totalW = 0;
  for (let i = 0; i < n; i += 1) {
    const restX = (i - (n - 1) * 0.5) * baseSpan;
    const dist = (mx - restX) / sigma;
    const sc = 1.0 + 0.58 * hover * Math.exp(-dist * dist);
    scales[i] = sc;
    totalW += baseSz * sc;
  }
  totalW += gap * Math.max(n - 1, 0);

  const trayCy = 0.175;
  let xCursor = -totalW * 0.5;
  for (let i = 0; i < n; i += 1) {
    const sc = scales[i];
    const sz = baseSz * sc;
    const halfS = sz * 0.5;
    const cx = xCursor + halfS;
    const lift = (sc - 1.0) * 0.13 * dockScale;
    const cy = trayCy + 0.13 * dockScale - halfS - lift;

    if (
      Math.abs(px - cx) <= halfS + gap * 0.48 &&
      py >= cy - halfS - 0.06 &&
      py <= trayCy + 0.23 * dockScale
    ) {
      return i;
    }
    xCursor += sz + gap;
  }
  return null;
}

export function createWaveDock(options: WaveDockOptions): WaveDockHandle {
  const { canvas, items, onSelect, onHoverChange } = options;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const count = Math.max(1, Math.min(MAX_ITEMS, items.length));

  const glyphs = new Int32Array(MAX_ITEMS);
  for (let i = 0; i < count; i += 1) {
    glyphs[i] = items[i].glyphId;
  }

  let selectedIdx = clamp(options.initialIndex, 0, count - 1);
  let hoveredIdx: number | null = null;
  let clickedIdx = -1;

  let mouseUvX = 0.5;
  let mouseUvY = 0.5;
  let targetUvX = 0.5;
  let targetUvY = 0.5;
  let hover = 0;
  let hovered = false;
  let clickPulse = 0;
  let phase = 0;

  let running = false;
  let rafId = 0;
  let lastNow = 0;

  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: 'default',
  });
  let program: WebGLProgram | null = null;
  let vao: WebGLVertexArrayObject | null = null;
  let uRes: WebGLUniformLocation | null = null;
  let uMouse: WebGLUniformLocation | null = null;
  let uPhase: WebGLUniformLocation | null = null;
  let uCount: WebGLUniformLocation | null = null;
  let uSelected: WebGLUniformLocation | null = null;
  let uGlyphs: WebGLUniformLocation | null = null;
  let uClickedIdx: WebGLUniformLocation | null = null;
  let ctx2d: CanvasRenderingContext2D | null = null;

  if (gl) {
    program = createProgram(gl);
    vao = gl.createVertexArray();
    if (program && vao) {
      uRes = gl.getUniformLocation(program, 'u_res');
      uMouse = gl.getUniformLocation(program, 'u_mouse');
      uPhase = gl.getUniformLocation(program, 'u_phase');
      uCount = gl.getUniformLocation(program, 'u_count');
      uSelected = gl.getUniformLocation(program, 'u_selected');
      uGlyphs = gl.getUniformLocation(program, 'u_glyphs');
      uClickedIdx = gl.getUniformLocation(program, 'u_clicked_idx');
    } else {
      program = null;
      vao = null;
    }
  }
  if (!program) {
    ctx2d = canvas.getContext('2d');
  }

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(rect.width * dpr);
    const ph = Math.round(rect.height * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
  };

  const drawFallback2d = () => {
    if (!ctx2d || canvas.width === 0 || canvas.height === 0) return;
    const w = canvas.width;
    const h = canvas.height;
    const aspect = w / Math.max(h, 1);
    ctx2d.clearRect(0, 0, w, h);

    const effHover = reducedMotionQuery.matches ? 0 : hover;
    const dockScale = Math.min(1.0, aspect / Math.max(count * 0.52, 2.2));
    const baseSz = 0.33 * dockScale;
    const gap = 0.086 * dockScale;
    const baseSpan = baseSz + gap;
    const sigma = Math.max(0.58 * dockScale, 0.001);
    const mx = (mouseUvX - 0.5) * aspect;

    const scales: number[] = [];
    let totalW = 0;
    for (let i = 0; i < count; i += 1) {
      const restX = (i - (count - 1) * 0.5) * baseSpan;
      const dist = (mx - restX) / sigma;
      const sc = 1.0 + 0.58 * effHover * Math.exp(-dist * dist);
      scales.push(sc);
      totalW += baseSz * sc;
    }
    totalW += gap * Math.max(count - 1, 0);

    const trayCy = 0.175;
    const toX = (lx: number) => (lx / aspect + 0.5) * w;
    const toY = (ly: number) => (ly + 0.5) * h;

    const trayW = (totalW + 0.28 * dockScale) * h;
    const trayH = 0.43 * dockScale * h;
    const trayX = w * 0.5 - trayW * 0.5;
    const trayY = toY(trayCy) - trayH * 0.5;

    ctx2d.fillStyle = 'rgba(20, 24, 30, 0.94)';
    ctx2d.strokeStyle = 'rgba(64, 73, 87, 0.85)';
    ctx2d.lineWidth = Math.max(1, h * 0.011);
    ctx2d.beginPath();
    ctx2d.roundRect(trayX, trayY, trayW, trayH, Math.min(trayH * 0.36, 18 * (h / 124)));
    ctx2d.fill();
    ctx2d.stroke();

    let xCursor = -totalW * 0.5;
    for (let i = 0; i < count; i += 1) {
      const sc = scales[i];
      const sz = baseSz * sc;
      const halfS = sz * 0.5;
      const cx = xCursor + halfS;
      const hop = i === clickedIdx ? Math.sin(clamp(clickPulse, 0, 1) * PI) * 0.12 * dockScale : 0;
      const lift = (sc - 1.0) * 0.13 * dockScale + hop;
      const cy = trayCy + 0.13 * dockScale - halfS - lift;
      const isSel = i === selectedIdx;

      const tilePx = sz * h;
      const tx = toX(cx) - tilePx * 0.5;
      const ty = toY(cy) - tilePx * 0.5;

      ctx2d.fillStyle = isSel ? '#2C333E' : '#1E242D';
      ctx2d.strokeStyle = isSel ? '#E86A17' : '#3A4352';
      ctx2d.lineWidth = Math.max(1, h * 0.018);
      ctx2d.beginPath();
      ctx2d.roundRect(tx, ty, tilePx, tilePx, tilePx * 0.24);
      ctx2d.fill();
      ctx2d.stroke();

      ctx2d.fillStyle = isSel ? '#EEF1F4' : '#9AA6B8';
      ctx2d.font = `600 ${Math.round(tilePx * 0.34)}px "JetBrains Mono", monospace`;
      ctx2d.textAlign = 'center';
      ctx2d.textBaseline = 'middle';
      ctx2d.fillText(items[i].label.slice(0, 2).toUpperCase(), toX(cx), toY(cy));

      if (isSel) {
        const pillW = 0.14 * dockScale * h;
        const pillH = 0.042 * dockScale * h;
        ctx2d.fillStyle = '#E86A17';
        ctx2d.beginPath();
        ctx2d.roundRect(
          toX(cx) - pillW * 0.5,
          toY(trayCy + 0.232 * dockScale) - pillH * 0.5,
          pillW,
          pillH,
          pillH * 0.5
        );
        ctx2d.fill();
      }
      xCursor += sz + gap;
    }
  };

  const renderFrame = () => {
    if (canvas.width === 0 || canvas.height === 0) return;
    if (gl && program && vao) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform4f(
        uMouse,
        mouseUvX,
        mouseUvY,
        reducedMotionQuery.matches ? 0 : hover,
        reducedMotionQuery.matches ? 0 : clickPulse
      );
      gl.uniform1f(uPhase, phase);
      gl.uniform1i(uCount, count);
      gl.uniform1i(uSelected, selectedIdx);
      gl.uniform1iv(uGlyphs, glyphs);
      gl.uniform1i(uClickedIdx, clickedIdx);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      drawFallback2d();
    }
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
    if (!running || document.hidden || reducedMotionQuery.matches) {
      lastNow = 0;
      return;
    }
    const dt = lastNow ? clamp((now - lastNow) / 1000, 0.0005, 0.05) : 0.016;
    lastNow = now;

    const targetHover = hovered ? 1 : 0;
    hover += (targetHover - hover) * (1 - Math.exp(-dt * 12.0));
    const follow = 1 - Math.exp(-dt * 18.0);
    mouseUvX += (targetUvX - mouseUvX) * follow;
    mouseUvY += (targetUvY - mouseUvY) * follow;
    clickPulse = Math.max(0, clickPulse - dt * 2.8);
    if (clickPulse <= 0.001) {
      clickedIdx = -1;
    }

    const omega = 0.24 + 0.34 * hover;
    phase = (phase + dt * omega) % 1.0;

    renderFrame();
    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!running || document.hidden) return;
    syncSize();
    if (reducedMotionQuery.matches) {
      stopLoop();
      hover = 0;
      clickPulse = 0;
      clickedIdx = -1;
      renderFrame();
      return;
    }
    renderFrame();
    if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const setHovered = (next: number | null) => {
    if (next !== hoveredIdx) {
      hoveredIdx = next;
      canvas.style.cursor = next !== null ? 'pointer' : 'default';
      onHoverChange(next);
    }
  };

  let isScrubbing = false;
  let scrubPointerId = -1;
  let lastScrubIdx: number | null = null;

  const updatePointer = (clientX: number, clientY: number, useTargetX = false): number | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const uvX = clamp((clientX - rect.left) / rect.width, 0, 1);
    const uvY = clamp((clientY - rect.top) / rect.height, 0, 1);
    hovered = true;
    targetUvX = uvX;
    targetUvY = uvY;
    const effHover = reducedMotionQuery.matches ? 0 : Math.max(hover, useTargetX ? 0.85 : 0);
    const effMouseX = reducedMotionQuery.matches ? 0.5 : useTargetX ? uvX : mouseUvX;
    const idx = hitTestDock(uvX, uvY, rect.width, rect.height, effMouseX, effHover, count);
    setHovered(idx);
    return idx;
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (isScrubbing && e.pointerId === scrubPointerId) {
      const idx = updatePointer(e.clientX, e.clientY, true);
      if (idx !== null) {
        lastScrubIdx = idx;
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    updatePointer(e.clientX, e.clientY, false);
  };

  const handlePointerLeave = () => {
    if (isScrubbing) return;
    hovered = false;
    setHovered(null);
  };

  const handlePointerDown = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (e.pointerType !== 'mouse') {
      isScrubbing = true;
      scrubPointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture errors
      }
      const idx = updatePointer(e.clientX, e.clientY, true);
      lastScrubIdx = idx;
      return;
    }

    const uvX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const uvY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    hovered = true;
    targetUvX = uvX;
    targetUvY = uvY;
    const effHover = reducedMotionQuery.matches ? 0 : hover;
    const effMouseX = reducedMotionQuery.matches ? 0.5 : mouseUvX;
    const idx = hitTestDock(uvX, uvY, rect.width, rect.height, effMouseX, effHover, count);
    if (idx !== null) {
      clickedIdx = idx;
      clickPulse = 1.0;
      selectedIdx = idx;
      onSelect(idx);
      if (reducedMotionQuery.matches) renderFrame();
    }
  };

  const handlePointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    if (isScrubbing && e.pointerId === scrubPointerId) {
      const rect = canvas.getBoundingClientRect();
      let idx = lastScrubIdx;
      if (rect.width > 0 && rect.height > 0) {
        const uvX = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const uvY = clamp((e.clientY - rect.top) / rect.height, 0, 1);
        const hit = hitTestDock(uvX, uvY, rect.width, rect.height, uvX, reducedMotionQuery.matches ? 0 : 0.85, count);
        if (hit !== null) idx = hit;
      }
      if (idx !== null) {
        clickedIdx = idx;
        clickPulse = reducedMotionQuery.matches ? 0 : 1.0;
        selectedIdx = idx;
        onSelect(idx);
        if (reducedMotionQuery.matches) renderFrame();
      }
      isScrubbing = false;
      scrubPointerId = -1;
      lastScrubIdx = null;
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }
    hovered = false;
    setHovered(null);
  };

  const handlePointerCancel = () => {
    isScrubbing = false;
    scrubPointerId = -1;
    lastScrubIdx = null;
    hovered = false;
    setHovered(null);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectedIdx = (selectedIdx + 1) % count;
      clickedIdx = selectedIdx;
      clickPulse = reducedMotionQuery.matches ? 0 : 1.0;
      onSelect(selectedIdx);
      renderFrame();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectedIdx = (selectedIdx - 1 + count) % count;
      clickedIdx = selectedIdx;
      clickPulse = reducedMotionQuery.matches ? 0 : 1.0;
      onSelect(selectedIdx);
      renderFrame();
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectedIdx = 0;
      onSelect(selectedIdx);
      renderFrame();
    } else if (e.key === 'End') {
      e.preventDefault();
      selectedIdx = count - 1;
      onSelect(selectedIdx);
      renderFrame();
    } else if (e.key >= '1' && e.key <= '9') {
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < count) {
        e.preventDefault();
        selectedIdx = idx;
        clickedIdx = idx;
        clickPulse = reducedMotionQuery.matches ? 0 : 1.0;
        onSelect(selectedIdx);
        renderFrame();
      }
    }
  };

  const handleReducedChange = () => {
    if (!running) return;
    startLoop();
  };

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerenter', handlePointerMove);
  canvas.addEventListener('pointerleave', handlePointerLeave);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerCancel);
  canvas.addEventListener('keydown', handleKeyDown);
  reducedMotionQuery.addEventListener('change', handleReducedChange);

  return {
    start() {
      running = true;
      startLoop();
    },
    stop() {
      running = false;
      hovered = false;
      setHovered(null);
      stopLoop();
    },
    resize() {
      syncSize();
      if (running) renderFrame();
    },
    setSelectedIndex(index: number) {
      selectedIdx = clamp(index, 0, count - 1);
      if (running) renderFrame();
    },
    destroy() {
      running = false;
      stopLoop();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerenter', handlePointerMove);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerCancel);
      canvas.removeEventListener('keydown', handleKeyDown);
      reducedMotionQuery.removeEventListener('change', handleReducedChange);
    },
  };
}
