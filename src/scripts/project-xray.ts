export type ProjectSchematicId =
  | 'aegis-bio'
  | 'spycom'
  | 'arcview'
  | 'finance-ledger'
  | 'open-adisyon'
  | 'aetherium-rust-ui'
  | 'scribes-ledger'
  | 'operation-marvin';

interface XrayNode {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub: string;
  accent?: boolean;
}

interface XrayEdge {
  from: [number, number];
  to: [number, number];
  label?: string;
  accent?: boolean;
  dashed?: boolean;
  bidir?: boolean;
}

interface XraySpec {
  caption: string;
  nodes: XrayNode[];
  edges: XrayEdge[];
  footer: string;
}

const LOGICAL_W = 960;
const LOGICAL_H = 540;
const AMBER = '#E86A17';
const FONT_MONO = '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace';
const FONT_SANS = '"DM Sans", system-ui, -apple-system, sans-serif';
const FONT_DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';

const XRAY_SPECS: Record<ProjectSchematicId, XraySpec> = {
  'aegis-bio': {
    caption: 'AEGIS-BIO · ARCHITECTURE',
    nodes: [
      { x: 52, y: 185, w: 188, h: 112, title: 'BIOMETRIC SENSORS', sub: 'HR · SpO2 · Temp · ECG' },
      { x: 294, y: 185, w: 196, h: 112, title: 'tokio RUNTIME', sub: 'Async mpsc Channels', accent: true },
      { x: 554, y: 118, w: 184, h: 98, title: 'egui CONSOLE', sub: 'Immediate-Mode UI' },
      { x: 554, y: 266, w: 184, h: 98, title: 'rusqlite DB', sub: 'Embedded SQLite WAL' },
      { x: 786, y: 118, w: 122, h: 98, title: 'ALERTS', sub: 'Threshold Watch' },
      { x: 786, y: 266, w: 122, h: 98, title: 'REPLAY', sub: 'Offline Review' },
    ],
    edges: [
      { from: [240, 241], to: [294, 241], label: 'RAW' },
      { from: [490, 220], to: [554, 167], label: 'STATE', accent: true },
      { from: [490, 262], to: [554, 315], label: 'WRITE' },
      { from: [738, 167], to: [786, 167], accent: true },
      { from: [738, 315], to: [786, 315], dashed: true },
    ],
    footer: 'PURE RUST CORE  ·  SHARED DESKTOP & MOBILE BINARY  ·  ZERO WEB BRIDGE',
  },
  spycom: {
    caption: 'SPYCOM · ZERO-KNOWLEDGE P2P',
    nodes: [
      { x: 52, y: 185, w: 184, h: 112, title: 'ANDROID NDK / UI', sub: 'Native FFI Binding' },
      { x: 298, y: 175, w: 214, h: 132, title: 'RUST CORE', sub: 'AEAD · Wi-Fi P2P', accent: true },
      { x: 580, y: 112, w: 196, h: 98, title: 'redb STORE', sub: 'ACID Key-Value DB' },
      { x: 580, y: 274, w: 196, h: 98, title: 'LOCAL-ONLY KEYS', sub: 'Device Custody Only', accent: true },
      { x: 822, y: 175, w: 94, h: 132, title: 'PEER', sub: 'Direct LAN' },
    ],
    edges: [
      { from: [236, 241], to: [298, 241], label: 'JNI', bidir: true },
      { from: [512, 214], to: [580, 161], label: 'ENC' },
      { from: [512, 268], to: [580, 323], label: 'SIGN', accent: true },
      { from: [776, 241], to: [822, 241], dashed: true },
      { from: [512, 241], to: [822, 241], label: 'P2P E2EE', accent: true, bidir: true },
    ],
    footer: 'ZERO CENTRAL RELAYS  ·  NO CLOUD ACCOUNTS  ·  KEYS NEVER LEAVE DEVICE',
  },
  arcview: {
    caption: 'ARCVIEW · CRATE TOPOLOGY',
    nodes: [
      { x: 52, y: 190, w: 174, h: 108, title: 'IFC / BIM FILES', sub: 'Local Structural Model' },
      { x: 282, y: 158, w: 204, h: 172, title: 'crates/engine', sub: 'IFC Parser · Geometry\nRule Tree Pre-Check', accent: true },
      { x: 548, y: 118, w: 184, h: 104, title: 'crates/viewer', sub: 'Bevy 3D Pipeline' },
      { x: 548, y: 266, w: 184, h: 104, title: 'egui OVERLAY', sub: 'Clash Diagnostics' },
      { x: 782, y: 190, w: 126, h: 108, title: 'REPORT', sub: 'Flagged Nodes' },
    ],
    edges: [
      { from: [226, 244], to: [282, 244], label: 'PARSE' },
      { from: [486, 210], to: [548, 170], label: 'MESH', accent: true },
      { from: [486, 278], to: [548, 318], label: 'RULES' },
      { from: [732, 170], to: [782, 226], dashed: true },
      { from: [732, 318], to: [782, 262], accent: true },
    ],
    footer: 'AIR-GAPPED WORKSTATION  ·  DETERMINISTIC CHECKS + DECISION RULES',
  },
  'finance-ledger': {
    caption: 'FINANCE LEDGER · RENDER & DATA',
    nodes: [
      { x: 52, y: 185, w: 180, h: 112, title: 'FLUTTER UI', sub: 'Dart Widget Tree' },
      { x: 292, y: 118, w: 206, h: 100, title: 'GLSL SHADERS', sub: 'FragmentProgram GPU', accent: true },
      { x: 292, y: 266, w: 206, h: 100, title: 'TAKSIT ENGINE', sub: 'Statement Projection' },
      { x: 562, y: 185, w: 188, h: 112, title: 'LOCAL SQLITE', sub: 'Accounts & Installments' },
      { x: 794, y: 185, w: 114, h: 112, title: 'LEDGER', sub: 'Offline Truth' },
    ],
    edges: [
      { from: [232, 214], to: [292, 168], label: 'DRAW', accent: true },
      { from: [232, 268], to: [292, 316], label: 'POST' },
      { from: [498, 168], to: [562, 218], dashed: true },
      { from: [498, 316], to: [562, 264], label: 'COMMIT', accent: true },
      { from: [750, 241], to: [794, 241] },
    ],
    footer: 'OFFLINE-FIRST MOBILE  ·  NO CLOUD SYNC  ·  CUSTOM FRAGMENT SHADERS',
  },
  'open-adisyon': {
    caption: 'OPEN ADISYON · KMP LAN POS',
    nodes: [
      { x: 52, y: 118, w: 194, h: 98, title: 'ANDROID CLIENT', sub: 'Compose Waiter UI' },
      { x: 52, y: 266, w: 194, h: 98, title: 'DESKTOP JVM', sub: 'Compose Counter POS' },
      { x: 312, y: 175, w: 212, h: 132, title: 'KMP SHARED CORE', sub: 'Orders · Split Checks\nTable State Machine', accent: true },
      { x: 590, y: 118, w: 184, h: 98, title: 'LAN PEER SYNC', sub: 'Local Socket Mesh' },
      { x: 590, y: 266, w: 184, h: 98, title: 'LOCAL TAB STORE', sub: 'Active Check Ledger' },
      { x: 816, y: 190, w: 94, h: 108, title: 'SETTLE', sub: 'Receipt' },
    ],
    edges: [
      { from: [246, 167], to: [312, 218], label: 'UI' },
      { from: [246, 315], to: [312, 264], label: 'UI' },
      { from: [524, 218], to: [590, 167], label: 'DIFF', accent: true, bidir: true },
      { from: [524, 264], to: [590, 315], label: 'STATE' },
      { from: [774, 315], to: [816, 262], dashed: true },
    ],
    footer: 'KOTLIN MULTIPLATFORM  ·  OFFLINE VENUE LAN  ·  SHARED COMPOSE TREE',
  },
  'aetherium-rust-ui': {
    caption: 'AETHERIUM · GPU SHADER PIPELINE',
    nodes: [
      { x: 52, y: 185, w: 178, h: 112, title: 'ICED 0.13 UI', sub: 'Custom Widget Tree' },
      { x: 282, y: 185, w: 196, h: 112, title: 'SPRING STATE', sub: 'Uniforms + Phase Int.', accent: true },
      { x: 530, y: 185, w: 190, h: 112, title: 'wgpu / WGSL', sub: 'Fragment Pipeline' },
      { x: 772, y: 185, w: 136, h: 112, title: 'SWAPCHAIN', sub: 'Native GPU Out' },
    ],
    edges: [
      { from: [230, 241], to: [282, 241], label: 'EVENTS' },
      { from: [478, 241], to: [530, 241], label: 'UBO', accent: true },
      { from: [720, 241], to: [772, 241], label: 'DRAW' },
    ],
    footer: 'ZERO ELECTRON  ·  DETERMINISTIC PHASE INTEGRATION  ·  120 FPS TARGET',
  },
  'scribes-ledger': {
    caption: 'THE SCRIBE’S LEDGER · DOCUMENT ENGINE',
    nodes: [
      { x: 52, y: 185, w: 182, h: 112, title: 'NATIVE RUST UI', sub: '3-Pane Studio Shell' },
      { x: 298, y: 118, w: 204, h: 98, title: 'OUTLINE TREE', sub: 'Chapters & Scenes' },
      { x: 298, y: 266, w: 204, h: 98, title: 'SPAN BUFFER', sub: 'Rich Text Attributes', accent: true },
      { x: 566, y: 185, w: 186, h: 112, title: 'COMPILER', sub: 'Ordered Merge Pass', accent: true },
      { x: 800, y: 185, w: 108, h: 112, title: 'MANUSCRIPT', sub: 'Export' },
    ],
    edges: [
      { from: [234, 218], to: [298, 167], label: 'INDEX' },
      { from: [234, 264], to: [298, 315], label: 'EDIT', accent: true },
      { from: [502, 167], to: [566, 218], dashed: true },
      { from: [502, 315], to: [566, 264], label: 'SPANS' },
      { from: [752, 241], to: [800, 241], accent: true },
    ],
    footer: 'NATIVE DESKTOP  ·  EXPLICIT SPAN MODEL  ·  SINGLE-PASS COMPILATION',
  },
  'operation-marvin': {
    caption: 'OPERATION MARVIN · LOCAL AI PIPELINE',
    nodes: [
      { x: 52, y: 118, w: 174, h: 98, title: 'AUDIO CAPTURE', sub: 'Live Mic Stream' },
      { x: 52, y: 266, w: 174, h: 98, title: 'SCREEN CAPTURE', sub: 'Local Frame Buffer' },
      { x: 290, y: 156, w: 256, h: 172, title: 'marvin-core', sub: 'ONNX STT  ·  GGUF VLM\nLocal TTS Synthesis', accent: true },
      { x: 614, y: 185, w: 170, h: 112, title: 'marvin-hud', sub: 'Native Status Overlay' },
      { x: 826, y: 185, w: 84, h: 112, title: 'AUDIO', sub: 'Out' },
    ],
    edges: [
      { from: [226, 167], to: [290, 212], label: 'PCM', accent: true },
      { from: [226, 315], to: [290, 272], label: 'IMG' },
      { from: [546, 241], to: [614, 241], label: 'STATE', accent: true },
      { from: [784, 241], to: [826, 241], dashed: true },
    ],
    footer: '100% LOCAL INFERENCE  ·  GGUF + ONNX RUNTIMES  ·  ZERO CLOUD CALLS',
  },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawSurfaceChrome(ctx: CanvasRenderingContext2D, title: string, rightTag: string): void {
  ctx.fillStyle = '#0F1216';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Subtle architectural header bar
  ctx.fillStyle = '#151920';
  ctx.fillRect(0, 0, LOGICAL_W, 44);
  ctx.fillStyle = '#252B36';
  ctx.fillRect(0, 44, LOGICAL_W, 1);

  // Minimal window status indicator
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.arc(24, 22, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EEF1F4';
  ctx.font = `600 13px ${FONT_MONO}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(title.toUpperCase(), 40, 23);

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(rightTag, LOGICAL_W - 22, 23);
  ctx.textAlign = 'left';
}

function drawSurfaceAegisBio(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'NOMINAL  ·  TELEMETRY LIVE');

  // Left vitals column
  const vitals = [
    { label: 'HEART RATE', value: '72', unit: 'BPM', accent: true },
    { label: 'SpO2 SAT', value: '99', unit: '%', accent: false },
    { label: 'CORE TEMP', value: '36.8', unit: '°C', accent: false },
    { label: 'O2 RESERVE', value: '94', unit: '%', accent: false },
  ];

  vitals.forEach((v, idx) => {
    const y = 68 + idx * 102;
    ctx.fillStyle = '#151920';
    drawRoundRect(ctx, 28, y, 250, 86, 4);
    ctx.fill();
    ctx.strokeStyle = v.accent ? 'rgba(232, 106, 23, 0.55)' : '#252B36';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#848E9D';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillText(v.label, 46, y + 24);

    ctx.fillStyle = '#EEF1F4';
    ctx.font = `700 38px ${FONT_DISPLAY}`;
    ctx.fillText(v.value, 46, y + 59);

    ctx.fillStyle = v.accent ? AMBER : '#848E9D';
    ctx.font = `500 12px ${FONT_MONO}`;
    ctx.fillText(v.unit, 128, y + 62);
  });

  // Main ECG telemetry graph panel
  ctx.fillStyle = '#11151B';
  drawRoundRect(ctx, 304, 68, 628, 250, 4);
  ctx.fill();
  ctx.strokeStyle = '#252B36';
  ctx.stroke();

  ctx.strokeStyle = 'rgba(132, 142, 157, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 354; gx < 932; gx += 52) {
    ctx.moveTo(gx, 68);
    ctx.lineTo(gx, 318);
  }
  for (let gy = 118; gy < 318; gy += 50) {
    ctx.moveTo(304, gy);
    ctx.lineTo(932, gy);
  }
  ctx.stroke();

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText('LEAD II ECG  ·  250 HZ SAMPLE', 324, 92);

  // Crisp ECG trace
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  const baseY = 205;
  for (let x = 324; x <= 912; x += 2) {
    const phase = ((x - 324) % 146) / 146;
    let y = baseY;
    if (phase > 0.14 && phase < 0.24) {
      y -= Math.sin(((phase - 0.14) / 0.1) * Math.PI) * 14;
    } else if (phase > 0.31 && phase < 0.35) {
      y += ((phase - 0.31) / 0.04) * 16;
    } else if (phase >= 0.35 && phase < 0.4) {
      y -= Math.sin(((phase - 0.35) / 0.05) * Math.PI) * 86;
    } else if (phase >= 0.4 && phase < 0.44) {
      y += ((0.44 - phase) / 0.04) * 26;
    } else if (phase > 0.56 && phase < 0.72) {
      y -= Math.sin(((phase - 0.56) / 0.16) * Math.PI) * 22;
    }
    if (x === 324) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Event log table
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 304, 338, 628, 124, 4);
  ctx.fill();
  ctx.strokeStyle = '#252B36';
  ctx.lineWidth = 1;
  ctx.stroke();

  const logs = [
    ['00:14:22', 'CREW-01', 'Nominal cardiac rhythm locked', 'OK'],
    ['00:14:19', 'SENSOR-A', 'SQLite WAL checkpoint committed', 'SYNC'],
    ['00:14:04', 'EVA-2', 'Ambient pressure delta within margin', 'OK'],
  ];
  logs.forEach((row, i) => {
    const ry = 368 + i * 32;
    ctx.fillStyle = '#6D7787';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillText(row[0], 324, ry);
    ctx.fillStyle = '#A2AAB6';
    ctx.fillText(row[1], 418, ry);
    ctx.fillStyle = '#EEF1F4';
    ctx.font = `400 12px ${FONT_SANS}`;
    ctx.fillText(row[2], 516, ry);
    ctx.fillStyle = i === 0 ? AMBER : '#848E9D';
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(row[3], 910, ry);
    ctx.textAlign = 'left';
  });
}

function drawSurfaceSpycom(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'LOCAL KEYS ONLY  ·  NO RELAY');

  // Peer sidebar
  ctx.fillStyle = '#13171D';
  ctx.fillRect(0, 45, 276, LOGICAL_H - 45);
  ctx.fillStyle = '#252B36';
  ctx.fillRect(276, 45, 1, LOGICAL_H - 45);

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('VERIFIED PEERS (LAN)', 22, 74);

  const peers = [
    { name: 'node-kestrel', fp: 'A8:4F · VERIFIED', active: true },
    { name: 'node-bastion', fp: '19:D2 · VERIFIED', active: false },
    { name: 'node-tundra', fp: 'C4:0B · DIRECT', active: false },
  ];
  peers.forEach((p, i) => {
    const py = 96 + i * 74;
    if (p.active) {
      ctx.fillStyle = '#1C222B';
      drawRoundRect(ctx, 14, py, 248, 62, 4);
      ctx.fill();
      ctx.fillStyle = AMBER;
      ctx.fillRect(14, py + 12, 3, 38);
    }
    ctx.fillStyle = p.active ? '#EEF1F4' : '#A2AAB6';
    ctx.font = `600 14px ${FONT_SANS}`;
    ctx.fillText(p.name, 32, py + 24);
    ctx.fillStyle = p.active ? AMBER : '#6D7787';
    ctx.font = `500 10px ${FONT_MONO}`;
    ctx.fillText(p.fp, 32, py + 44);
  });

  // Key custody summary box at bottom of sidebar
  ctx.fillStyle = '#101419';
  drawRoundRect(ctx, 18, 428, 240, 82, 4);
  ctx.fill();
  ctx.strokeStyle = '#2A323F';
  ctx.stroke();
  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('IDENTITY CUSTODY', 34, 452);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillText('Ed25519 · On-Device', 34, 474);
  ctx.fillStyle = '#6D7787';
  ctx.font = `400 11px ${FONT_MONO}`;
  ctx.fillText('redb encrypted store', 34, 494);

  // Message thread
  const bubbles = [
    { side: 'in', text: 'Direct Wi-Fi handshake complete. No relay detected.', meta: '14:02 · AEAD' },
    { side: 'out', text: 'Key fingerprint verified out-of-band. Sending build notes.', meta: '14:03 · E2EE' },
    { side: 'in', text: 'Frame received. Persisted locally in redb.', meta: '14:03 · AEAD' },
  ];

  let by = 92;
  for (const b of bubbles) {
    const bw = 468;
    const bh = 74;
    const bx = b.side === 'in' ? 316 : 922 - bw;
    ctx.fillStyle = b.side === 'out' ? '#1E242D' : '#151920';
    drawRoundRect(ctx, bx, by, bw, bh, 4);
    ctx.fill();
    ctx.strokeStyle = b.side === 'out' ? 'rgba(232, 106, 23, 0.5)' : '#28303D';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#EEF1F4';
    ctx.font = `400 14px ${FONT_SANS}`;
    ctx.fillText(b.text, bx + 20, by + 30);

    ctx.fillStyle = b.side === 'out' ? AMBER : '#6D7787';
    ctx.font = `500 10px ${FONT_MONO}`;
    ctx.fillText(b.meta, bx + 20, by + 54);
    by += 98;
  }

  // Message composer
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 316, 452, 606, 54, 4);
  ctx.fill();
  ctx.strokeStyle = '#2D3542';
  ctx.stroke();
  ctx.fillStyle = '#6D7787';
  ctx.font = `400 13px ${FONT_MONO}`;
  ctx.fillText('Encrypted peer message...', 336, 479);
  ctx.fillStyle = AMBER;
  drawRoundRect(ctx, 826, 463, 84, 32, 3);
  ctx.fill();
  ctx.fillStyle = '#0E1012';
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('SEND', 868, 480);
  ctx.textAlign = 'left';
}

function drawSurfaceArcView(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'BEVY 3D  ·  IFC PRE-CHECK');

  // 3D viewport background
  ctx.fillStyle = '#10141A';
  ctx.fillRect(0, 45, 650, LOGICAL_H - 45);

  // Subtle floor perspective grid
  ctx.strokeStyle = 'rgba(132, 142, 157, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -4; i <= 4; i += 1) {
    ctx.moveTo(325 + i * 68, 490);
    ctx.lineTo(325 + i * 32, 270);
  }
  for (let j = 0; j < 6; j += 1) {
    const y = 290 + j * 36;
    ctx.moveTo(80, y);
    ctx.lineTo(570, y);
  }
  ctx.stroke();

  // Isometric structural frame (slabs + columns)
  ctx.fillStyle = 'rgba(40, 49, 62, 0.8)';
  ctx.strokeStyle = '#738196';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(154, 174);
  ctx.lineTo(362, 118);
  ctx.lineTo(518, 176);
  ctx.lineTo(310, 232);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower slab
  ctx.fillStyle = 'rgba(28, 34, 44, 0.88)';
  ctx.beginPath();
  ctx.moveTo(154, 346);
  ctx.lineTo(362, 290);
  ctx.lineTo(518, 348);
  ctx.lineTo(310, 404);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Structural columns
  const cols: Array<[number, number, number, boolean]> = [
    [164, 178, 342, false],
    [358, 126, 286, false],
    [506, 180, 344, false],
    [310, 232, 404, true],
  ];
  for (const [cx, y1, y2, clash] of cols) {
    ctx.strokeStyle = clash ? AMBER : '#9AA6B8';
    ctx.lineWidth = clash ? 5 : 4;
    ctx.beginPath();
    ctx.moveTo(cx, y1);
    ctx.lineTo(cx, y2);
    ctx.stroke();
    if (clash) {
      ctx.strokeStyle = 'rgba(232, 106, 23, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, 250, 28, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = AMBER;
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillText('CLASH #B4 · CLEARANCE -42mm', 348, 250);

  // Right inspector panel
  ctx.fillStyle = '#151920';
  ctx.fillRect(650, 45, 310, LOGICAL_H - 45);
  ctx.fillStyle = '#252B36';
  ctx.fillRect(650, 45, 1, LOGICAL_H - 45);

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('STRUCTURAL RULE CHECKS', 676, 78);

  const checks = [
    { name: 'Column Load Axis', status: 'PASS', ok: true },
    { name: 'Beam-Duct Clearance', status: 'CLASH', ok: false },
    { name: 'Slab Thickness >= 200mm', status: 'PASS', ok: true },
    { name: 'Shear Wall Continuity', status: 'PASS', ok: true },
    { name: 'Cantilever Ratio', status: 'PASS', ok: true },
  ];
  checks.forEach((c, i) => {
    const cy = 104 + i * 68;
    ctx.fillStyle = c.ok ? '#11151B' : 'rgba(232, 106, 23, 0.1)';
    drawRoundRect(ctx, 672, cy, 266, 54, 4);
    ctx.fill();
    ctx.strokeStyle = c.ok ? '#252B36' : 'rgba(232, 106, 23, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#EEF1F4';
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.fillText(c.name, 688, cy + 28);

    ctx.fillStyle = c.ok ? '#848E9D' : AMBER;
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(c.status, 922, cy + 28);
    ctx.textAlign = 'left';
  });
}

function drawSurfaceFinanceLedger(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'FLUTTER  ·  GLSL SHADERS');

  // Centered matte mobile phone frame showcasing offline taksit dashboard
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 322, 62, 316, 456, 22);
  ctx.fill();
  ctx.strokeStyle = '#384150';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Phone screen background
  ctx.fillStyle = '#0D1014';
  drawRoundRect(ctx, 336, 76, 288, 428, 16);
  ctx.fill();

  // GLSL-lit dark metallic balance card
  const grad = ctx.createLinearGradient(352, 98, 608, 224);
  grad.addColorStop(0, '#1F2530');
  grad.addColorStop(0.52, '#2B2320');
  grad.addColorStop(1, '#14181F');
  ctx.fillStyle = grad;
  drawRoundRect(ctx, 352, 100, 256, 118, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 106, 23, 0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#9BA4B2';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('NEXT STATEMENT CYCLE', 370, 126);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `700 38px ${FONT_DISPLAY}`;
  ctx.fillText('₺14,820.00', 370, 166);
  ctx.fillStyle = AMBER;
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText('4 ACTIVE INSTALLMENTS', 370, 198);

  // Installment rows
  const items = [
    { name: 'Hardware Lab Parts', term: '3 / 6', amt: '₺2,450' },
    { name: 'Flight Ticket', term: '2 / 9', amt: '₺1,180' },
    { name: 'Workstation Monitor', term: '5 / 12', amt: '₺1,890' },
  ];
  items.forEach((it, i) => {
    const ry = 240 + i * 58;
    ctx.fillStyle = '#151920';
    drawRoundRect(ctx, 352, ry, 256, 48, 6);
    ctx.fill();
    ctx.fillStyle = '#EEF1F4';
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.fillText(it.name, 366, ry + 20);
    ctx.fillStyle = AMBER;
    ctx.font = `500 10px ${FONT_MONO}`;
    ctx.fillText(`TAKSIT ${it.term}`, 366, ry + 36);
    ctx.fillStyle = '#EEF1F4';
    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(it.amt, 594, ry + 25);
    ctx.textAlign = 'left';
  });

  // Projection mini bars at bottom of screen
  const heights = [42, 62, 54, 34, 24, 16];
  heights.forEach((h, i) => {
    const bx = 362 + i * 40;
    ctx.fillStyle = i === 1 ? AMBER : '#2D3542';
    ctx.fillRect(bx, 476 - h, 26, h);
  });

  // Side specification callouts on dark canvas
  ctx.fillStyle = '#848E9D';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText('LOCAL LEDGER', 84, 176);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `600 16px ${FONT_SANS}`;
  ctx.fillText('Zero cloud dependency', 84, 200);
  ctx.fillStyle = '#848E9D';
  ctx.font = `400 13px ${FONT_SANS}`;
  ctx.fillText('Statement dates computed', 84, 224);
  ctx.fillText('strictly on-device.', 84, 244);

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText('GPU SURFACE PASS', 686, 300);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `600 16px ${FONT_SANS}`;
  ctx.fillText('Custom GLSL shaders', 686, 324);
  ctx.fillStyle = '#848E9D';
  ctx.font = `400 13px ${FONT_SANS}`;
  ctx.fillText('60/120 Hz metallic card', 686, 348);
  ctx.fillText('and transition surfaces.', 686, 368);
}

function drawSurfaceOpenAdisyon(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'KMP COMPOSE  ·  LAN POS');

  // Table grid (left)
  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('FLOOR PLAN  ·  MAIN HALL', 32, 76);

  const tables = [
    { id: 'T01', state: 'OPEN', occ: false },
    { id: 'T02', state: '₺480', occ: true },
    { id: 'T03', state: 'OPEN', occ: false },
    { id: 'T04', state: '₺920', occ: true },
    { id: 'T05', state: 'OPEN', occ: false },
    { id: 'T06', state: '₺245', occ: true },
    { id: 'T07', state: 'OPEN', occ: false },
    { id: 'T08', state: 'OPEN', occ: false },
    { id: 'T09', state: '₺610', occ: true },
  ];

  tables.forEach((t, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const tx = 32 + col * 176;
    const ty = 98 + row * 132;
    ctx.fillStyle = t.occ ? '#1D222B' : '#14181E';
    drawRoundRect(ctx, tx, ty, 158, 114, 4);
    ctx.fill();
    ctx.strokeStyle = t.id === 'T04' ? AMBER : t.occ ? '#4A5568' : '#232A34';
    ctx.lineWidth = t.id === 'T04' ? 2 : 1;
    ctx.stroke();

    ctx.fillStyle = '#EEF1F4';
    ctx.font = `700 28px ${FONT_DISPLAY}`;
    ctx.fillText(t.id, tx + 18, ty + 42);
    ctx.fillStyle = t.occ ? AMBER : '#6D7787';
    ctx.font = `600 12px ${FONT_MONO}`;
    ctx.fillText(t.state, tx + 18, ty + 88);
  });

  // Active adisyon check (right)
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 578, 72, 350, 434, 4);
  ctx.fill();
  ctx.strokeStyle = '#2A323F';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = AMBER;
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillText('TABLE T04  ·  ACTIVE TAB', 602, 102);

  const lines = [
    ['2× Filter Coffee', '₺180'],
    ['1× Flat White', '₺115'],
    ['2× Sourdough Toast', '₺340'],
    ['1× Basque Cheesecake', '₺285'],
  ];
  lines.forEach(([name, price], i) => {
    const ly = 152 + i * 44;
    ctx.fillStyle = '#EEF1F4';
    ctx.font = `400 14px ${FONT_SANS}`;
    ctx.fillText(name, 602, ly);
    ctx.fillStyle = '#A2AAB6';
    ctx.font = `500 13px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(price, 904, ly);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#222833';
    ctx.fillRect(602, ly + 16, 302, 1);
  });

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText('TOTAL DUE', 602, 390);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `700 36px ${FONT_DISPLAY}`;
  ctx.textAlign = 'right';
  ctx.fillText('₺920.00', 904, 392);
  ctx.textAlign = 'left';

  ctx.fillStyle = AMBER;
  drawRoundRect(ctx, 602, 434, 302, 46, 4);
  ctx.fill();
  ctx.fillStyle = '#0E1012';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('SETTLE / SPLIT CHECK', 753, 458);
  ctx.textAlign = 'left';
}

function drawSurfaceAetherium(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'ICED 0.13  ·  WGPU WGSL');

  // Shader stage preview
  ctx.fillStyle = '#0D1015';
  drawRoundRect(ctx, 32, 72, 578, 428, 6);
  ctx.fill();
  ctx.strokeStyle = '#2A323F';
  ctx.stroke();

  // Metallic radial optical disk preview
  const disk = ctx.createRadialGradient(288, 250, 12, 320, 284, 152);
  disk.addColorStop(0, 'rgba(232, 106, 23, 0.72)');
  disk.addColorStop(0.28, 'rgba(98, 114, 138, 0.35)');
  disk.addColorStop(0.68, 'rgba(25, 31, 40, 0.9)');
  disk.addColorStop(1, 'rgba(13, 16, 21, 0)');
  ctx.fillStyle = disk;
  ctx.beginPath();
  ctx.arc(320, 284, 152, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(320, 284, 104, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#536073';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(320, 284, 62, 0, Math.PI * 2);
  ctx.stroke();

  // Right uniform controls
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 636, 72, 292, 428, 4);
  ctx.fill();
  ctx.strokeStyle = '#2A323F';
  ctx.stroke();

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('FRAME PACING', 662, 102);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `700 32px ${FONT_DISPLAY}`;
  ctx.fillText('120 FPS · 0.8 ms', 662, 136);

  const sliders = [
    { name: 'SPRING K', val: 0.72, text: '268.0' },
    { name: 'DAMPING C', val: 0.48, text: '14.5' },
    { name: 'SPECULAR', val: 0.64, text: '0.64' },
    { name: 'ANISOTROPY', val: 0.82, text: '0.82' },
  ];
  sliders.forEach((s, i) => {
    const sy = 200 + i * 68;
    ctx.fillStyle = '#A2AAB6';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillText(s.name, 662, sy);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#EEF1F4';
    ctx.fillText(s.text, 902, sy);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#252D38';
    ctx.fillRect(662, sy + 18, 240, 4);
    ctx.fillStyle = AMBER;
    ctx.fillRect(662, sy + 18, 240 * s.val, 4);
    ctx.fillRect(662 + 240 * s.val - 5, sy + 12, 10, 16);
  });
}

function drawSurfaceScribesLedger(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'NATIVE RUST  ·  MANUSCRIPT');

  // Left outline pane
  ctx.fillStyle = '#13171D';
  ctx.fillRect(0, 45, 224, LOGICAL_H - 45);
  ctx.fillStyle = '#252B36';
  ctx.fillRect(224, 45, 1, LOGICAL_H - 45);

  const tree = [
    { t: 'PART I · GLASS HARBOR', active: false, indent: 0 },
    { t: 'Chapter 01 — Low Tide', active: false, indent: 10 },
    { t: 'Chapter 02 — The Ledger', active: true, indent: 10 },
    { t: '  Scene A · Archive', active: false, indent: 18 },
    { t: '  Scene B · Departure', active: false, indent: 18 },
    { t: 'Chapter 03 — Signals', active: false, indent: 10 },
  ];
  tree.forEach((node, i) => {
    const ny = 82 + i * 38;
    if (node.active) {
      ctx.fillStyle = '#1E242E';
      ctx.fillRect(10, ny - 16, 204, 30);
      ctx.fillStyle = AMBER;
      ctx.fillRect(10, ny - 16, 3, 30);
    }
    ctx.fillStyle = node.active ? '#EEF1F4' : '#8E98A8';
    ctx.font = `500 12px ${FONT_SANS}`;
    ctx.fillText(node.t, 22 + node.indent, ny);
  });

  // Center prose pane
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `700 32px ${FONT_DISPLAY}`;
  ctx.fillText('Chapter 02 — The Ledger', 274, 108);

  const lines = [
    'Before dawn the brass barometer tapped twice against',
    'the timber bulkhead. Mara laid the oilskin folio flat',
    'beneath the lamp and traced the salt-faded margins.',
    '',
    'Every entry had been written in dry iron-gall ink,',
    'indexed by tide height rather than calendar month.',
  ];
  lines.forEach((ln, i) => {
    const ly = 166 + i * 32;
    if (i === 1) {
      ctx.fillStyle = 'rgba(232, 106, 23, 0.16)';
      ctx.fillRect(390, ly - 16, 212, 24);
    }
    ctx.fillStyle = '#C4CBD6';
    ctx.font = `400 15px ${FONT_SANS}`;
    ctx.fillText(ln, 274, ly);
  });

  // Right inspector pane
  ctx.fillStyle = '#13171D';
  ctx.fillRect(720, 45, 240, LOGICAL_H - 45);
  ctx.fillStyle = '#252B36';
  ctx.fillRect(720, 45, 1, LOGICAL_H - 45);

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('MANUSCRIPT METRICS', 746, 82);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `700 34px ${FONT_DISPLAY}`;
  ctx.fillText('48,210', 746, 122);
  ctx.fillStyle = '#6D7787';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.fillText('WORDS COMPILED', 746, 146);

  ctx.fillStyle = '#252B36';
  ctx.fillRect(746, 174, 188, 1);

  ctx.fillStyle = '#848E9D';
  ctx.fillText('SPAN MODEL', 746, 206);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillText('Explicit Byte Spans', 746, 228);

  ctx.fillStyle = AMBER;
  drawRoundRect(ctx, 746, 444, 188, 40, 4);
  ctx.fill();
  ctx.fillStyle = '#0E1012';
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('COMPILE DRAFT', 840, 464);
  ctx.textAlign = 'left';
}

function drawSurfaceMarvin(ctx: CanvasRenderingContext2D, title: string): void {
  drawSurfaceChrome(ctx, title, 'LOCAL GGUF / ONNX  ·  0 CLOUD');

  // Audio capture bar
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 32, 72, 896, 98, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 106, 23, 0.48)';
  ctx.stroke();

  ctx.fillStyle = AMBER;
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.fillText('STT CAPTURE · ONNX ACTIVE', 56, 98);

  for (let i = 0; i < 48; i += 1) {
    const amp = 8 + Math.abs(Math.sin(i * 0.42)) * 34 + Math.abs(Math.cos(i * 0.9)) * 14;
    const x = 56 + i * 17;
    ctx.fillStyle = i % 3 === 0 ? AMBER : '#4C586B';
    ctx.fillRect(x, 128 - amp * 0.5, 9, amp);
  }

  // Left transcript stream
  ctx.fillStyle = '#13171D';
  drawRoundRect(ctx, 32, 194, 520, 290, 4);
  ctx.fill();
  ctx.strokeStyle = '#252B36';
  ctx.stroke();

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('TRANSCRIPT & RESPONSE', 56, 224);

  ctx.fillStyle = '#A2AAB6';
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillText('YOU', 56, 266);
  ctx.fillStyle = '#EEF1F4';
  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.fillText('Summarize the compiler warning on screen.', 56, 290);

  ctx.fillStyle = AMBER;
  ctx.font = `500 12px ${FONT_MONO}`;
  ctx.fillText('MARVIN (VLM · LOCAL)', 56, 344);
  ctx.fillStyle = '#C9D0DC';
  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.fillText('Line 142 borrows value mutably after immutable ref.', 56, 368);
  ctx.fillText('Move the read outside the write scope to resolve.', 56, 392);

  // Right VLM frame card
  ctx.fillStyle = '#151920';
  drawRoundRect(ctx, 576, 194, 352, 290, 4);
  ctx.fill();
  ctx.strokeStyle = '#252B36';
  ctx.stroke();

  ctx.fillStyle = '#848E9D';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('VLM CONTEXT FRAME', 600, 224);

  ctx.fillStyle = '#0D1014';
  ctx.fillRect(600, 246, 304, 166);
  ctx.strokeStyle = '#2A323F';
  ctx.strokeRect(600, 246, 304, 166);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(634, 286, 196, 62);

  ctx.fillStyle = '#6D7787';
  ctx.font = `500 10px ${FONT_MONO}`;
  ctx.fillText('ATTN REGION · 18ms LOCAL', 600, 444);
  ctx.fillStyle = '#EEF1F4';
  ctx.fillText('GGUF Q4_K_M · TTS READY', 600, 464);
}

export function renderSurfaceLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  schematicId: ProjectSchematicId,
  title: string,
  screenshotImg: HTMLImageElement | null
): void {
  ctx.save();
  if (screenshotImg && screenshotImg.naturalWidth > 0 && screenshotImg.naturalHeight > 0) {
    // Aspect-cover real screenshot when present
    const imgRatio = screenshotImg.naturalWidth / screenshotImg.naturalHeight;
    const canvasRatio = w / Math.max(h, 1);
    let drawW = w;
    let drawH = h;
    let dx = 0;
    let dy = 0;
    if (imgRatio > canvasRatio) {
      drawW = h * imgRatio;
      dx = (w - drawW) * 0.5;
    } else {
      drawH = w / imgRatio;
      dy = (h - drawH) * 0.5;
    }
    ctx.fillStyle = '#0E1012';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(screenshotImg, dx, dy, drawW, drawH);
    ctx.strokeStyle = 'rgba(232, 106, 23, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    ctx.restore();
    return;
  }

  ctx.scale(w / LOGICAL_W, h / LOGICAL_H);
  switch (schematicId) {
    case 'aegis-bio':
      drawSurfaceAegisBio(ctx, title);
      break;
    case 'spycom':
      drawSurfaceSpycom(ctx, title);
      break;
    case 'arcview':
      drawSurfaceArcView(ctx, title);
      break;
    case 'finance-ledger':
      drawSurfaceFinanceLedger(ctx, title);
      break;
    case 'open-adisyon':
      drawSurfaceOpenAdisyon(ctx, title);
      break;
    case 'aetherium-rust-ui':
      drawSurfaceAetherium(ctx, title);
      break;
    case 'scribes-ledger':
      drawSurfaceScribesLedger(ctx, title);
      break;
    case 'operation-marvin':
      drawSurfaceMarvin(ctx, title);
      break;
  }
  ctx.restore();
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  dashed?: boolean,
  bidir?: boolean
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 7;
  const drawHead = (x: number, y: number, ang: number) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - head * Math.cos(ang - 0.45), y - head * Math.sin(ang - 0.45));
    ctx.lineTo(x - head * Math.cos(ang + 0.45), y - head * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
  };
  drawHead(x2, y2, angle);
  if (bidir) {
    drawHead(x1, y1, angle + Math.PI);
  }
  ctx.restore();
}

export function renderXrayLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  schematicId: ProjectSchematicId,
  _title: string
): void {
  const spec = XRAY_SPECS[schematicId];
  ctx.save();
  ctx.scale(w / LOGICAL_W, h / LOGICAL_H);

  // Deep Tektronix X-Ray blueprint field
  ctx.fillStyle = '#070B10';
  ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Calibrated blueprint grid
  ctx.strokeStyle = 'rgba(116, 152, 198, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let gx = 32; gx < LOGICAL_W; gx += 32) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, LOGICAL_H);
  }
  for (let gy = 32; gy < LOGICAL_H; gy += 32) {
    ctx.moveTo(0, gy);
    ctx.lineTo(LOGICAL_W, gy);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(116, 152, 198, 0.16)';
  ctx.beginPath();
  for (let gx = 128; gx < LOGICAL_W; gx += 128) {
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, LOGICAL_H);
  }
  for (let gy = 128; gy < LOGICAL_H; gy += 128) {
    ctx.moveTo(0, gy);
    ctx.lineTo(LOGICAL_W, gy);
  }
  ctx.stroke();

  // Corner reticle ticks
  ctx.strokeStyle = 'rgba(232, 106, 23, 0.55)';
  ctx.lineWidth = 1.6;
  const pad = 20;
  const arm = 18;
  ctx.beginPath();
  ctx.moveTo(pad, pad + arm);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + arm, pad);
  ctx.moveTo(LOGICAL_W - pad - arm, pad);
  ctx.lineTo(LOGICAL_W - pad, pad);
  ctx.lineTo(LOGICAL_W - pad, pad + arm);
  ctx.moveTo(pad, LOGICAL_H - pad - arm);
  ctx.lineTo(pad, LOGICAL_H - pad);
  ctx.lineTo(pad + arm, LOGICAL_H - pad);
  ctx.moveTo(LOGICAL_W - pad - arm, LOGICAL_H - pad);
  ctx.lineTo(LOGICAL_W - pad, LOGICAL_H - pad);
  ctx.lineTo(LOGICAL_W - pad, LOGICAL_H - pad - arm);
  ctx.stroke();

  // Top X-Ray schematic label
  ctx.fillStyle = AMBER;
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`X-RAY INTERNALS  ·  ${spec.caption}`, 48, 52);

  // Edges (drawn behind module boxes)
  for (const edge of spec.edges) {
    const color = edge.accent ? AMBER : '#6882A3';
    drawArrow(
      ctx,
      edge.from[0],
      edge.from[1],
      edge.to[0],
      edge.to[1],
      color,
      edge.dashed,
      edge.bidir
    );
    if (edge.label) {
      const mx = (edge.from[0] + edge.to[0]) * 0.5;
      const my = (edge.from[1] + edge.to[1]) * 0.5 - 12;
      ctx.fillStyle = '#070B10';
      const tw = ctx.measureText(edge.label).width + 10;
      ctx.fillRect(mx - tw * 0.5, my - 8, tw, 16);
      ctx.fillStyle = edge.accent ? AMBER : '#9AB0CC';
      ctx.font = `600 10px ${FONT_MONO}`;
      ctx.textAlign = 'center';
      ctx.fillText(edge.label, mx, my);
      ctx.textAlign = 'left';
    }
  }

  // Architecture module boxes
  for (const node of spec.nodes) {
    ctx.fillStyle = node.accent ? 'rgba(232, 106, 23, 0.08)' : 'rgba(14, 22, 32, 0.95)';
    drawRoundRect(ctx, node.x, node.y, node.w, node.h, 4);
    ctx.fill();
    ctx.strokeStyle = node.accent ? AMBER : '#5A7596';
    ctx.lineWidth = node.accent ? 1.8 : 1.3;
    ctx.stroke();

    // Top pin notch
    ctx.fillStyle = node.accent ? AMBER : '#5A7596';
    ctx.fillRect(node.x + 12, node.y, 26, 2.5);

    ctx.fillStyle = '#EEF1F4';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    const centerX = node.x + node.w * 0.5;
    const subLines = node.sub.split('\n');
    const titleY = subLines.length > 1 ? node.y + node.h * 0.34 : node.y + node.h * 0.42;
    ctx.fillText(node.title, centerX, titleY);

    ctx.fillStyle = node.accent ? '#F2A36D' : '#8FA6C2';
    ctx.font = `400 11px ${FONT_MONO}`;
    subLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, titleY + 24 + idx * 17);
    });
    ctx.textAlign = 'left';
  }

  // Footer engineering line
  ctx.fillStyle = 'rgba(116, 152, 198, 0.18)';
  ctx.fillRect(48, LOGICAL_H - 64, LOGICAL_W - 96, 1);
  ctx.fillStyle = '#8FA6C2';
  ctx.font = `500 11px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(spec.footer, LOGICAL_W * 0.5, LOGICAL_H - 42);
  ctx.textAlign = 'left';

  ctx.restore();
}
