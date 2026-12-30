import type { SurfaceTelemetry } from '@capgo/capacitor-native-surface';

import type { BuiltIn3DModel } from './definitions';

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Triangle {
  a: number;
  b: number;
  c: number;
  normal: Vec3;
  twoSided?: boolean;
  accent?: boolean;
}

interface Mesh {
  vertices: Vec3[];
  triangles: Triangle[];
}

export interface Web3DRenderState {
  model: BuiltIn3DModel;
  autoRotate: boolean;
  alpha: boolean;
  yaw: number;
  pitch: number;
  distance: number;
  metalness: number;
  roughness: number;
  colorHex: string;
  wireframe: boolean;
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function faceNormal(verts: Vec3[], a: number, b: number, c: number): Vec3 {
  return normalize(cross(sub(verts[b], verts[a]), sub(verts[c], verts[a])));
}

function parseHexColor(hex: string): [number, number, number] {
  const cleaned = hex.trim().replace(/^#/, '');
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  } else if (cleaned.length >= 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return [0.22, 0.74, 0.97];
}

function buildTorusMesh(): Mesh {
  const majorSegs = 32;
  const minorSegs = 16;
  const majorR = 1.0;
  const minorR = 0.36;
  const vertices: Vec3[] = [];
  const triangles: Triangle[] = [];

  for (let i = 0; i < majorSegs; i++) {
    const u = (i / majorSegs) * Math.PI * 2;
    const cu = Math.cos(u);
    const su = Math.sin(u);
    for (let j = 0; j < minorSegs; j++) {
      const v = (j / minorSegs) * Math.PI * 2;
      const cv = Math.cos(v);
      const sv = Math.sin(v);
      const ring = majorR + minorR * cv;
      vertices.push({ x: ring * cu, y: minorR * sv, z: ring * su });
    }
  }

  for (let i = 0; i < majorSegs; i++) {
    const nextI = (i + 1) % majorSegs;
    for (let j = 0; j < minorSegs; j++) {
      const nextJ = (j + 1) % minorSegs;
      const a = i * minorSegs + j;
      const b = nextI * minorSegs + j;
      const c = nextI * minorSegs + nextJ;
      const d = i * minorSegs + nextJ;
      triangles.push({ a, b, c, normal: faceNormal(vertices, a, b, c) });
      triangles.push({ a, b: c, c: d, normal: faceNormal(vertices, a, c, d) });
    }
  }

  return { vertices, triangles };
}

function buildIcosahedronMesh(): Mesh {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    { x: -1, y: t, z: 0 },
    { x: 1, y: t, z: 0 },
    { x: -1, y: -t, z: 0 },
    { x: 1, y: -t, z: 0 },
    { x: 0, y: -1, z: t },
    { x: 0, y: 1, z: t },
    { x: 0, y: -1, z: -t },
    { x: 0, y: 1, z: -t },
    { x: t, y: 0, z: -1 },
    { x: t, y: 0, z: 1 },
    { x: -t, y: 0, z: -1 },
    { x: -t, y: 0, z: 1 },
  ];
  const scale = 1.22;
  const vertices = raw.map((v) => {
    const n = normalize(v);
    return { x: n.x * scale, y: n.y * scale, z: n.z * scale };
  });
  const faces: [number, number, number][] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  const triangles = faces.map(([a, b, c]) => ({
    a,
    b,
    c,
    normal: faceNormal(vertices, a, b, c),
  }));
  return { vertices, triangles };
}

function buildProductBoxMesh(): Mesh {
  const vertices: Vec3[] = [];
  const triangles: Triangle[] = [];
  const half = 0.88;
  const bevel = 0.14;
  const steps = 4;

  const projectChamfer = (x: number, y: number, z: number): Vec3 => {
    const inner = half - bevel;
    const cx = Math.max(-inner, Math.min(inner, x));
    const cy = Math.max(-inner, Math.min(inner, y));
    const cz = Math.max(-inner, Math.min(inner, z));
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-5) return { x, y, z };
    const k = bevel / len;
    return { x: cx + dx * k, y: cy + dy * k, z: cz + dz * k };
  };

  const addFace = (uAxis: Vec3, vAxis: Vec3, nAxis: Vec3) => {
    const base = vertices.length;
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * 2 - 1;
      for (let j = 0; j <= steps; j++) {
        const v = (j / steps) * 2 - 1;
        const px = (nAxis.x + uAxis.x * u + vAxis.x * v) * half;
        const py = (nAxis.y + uAxis.y * u + vAxis.y * v) * half;
        const pz = (nAxis.z + uAxis.z * u + vAxis.z * v) * half;
        vertices.push(projectChamfer(px, py, pz));
      }
    }
    const stride = steps + 1;
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < steps; j++) {
        const a = base + i * stride + j;
        const b = base + (i + 1) * stride + j;
        const c = base + (i + 1) * stride + (j + 1);
        const d = base + i * stride + (j + 1);
        triangles.push({ a, b, c, normal: faceNormal(vertices, a, b, c) });
        triangles.push({ a, b: c, c: d, normal: faceNormal(vertices, a, c, d) });
      }
    }
  };

  addFace({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 });
  addFace({ x: -1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: -1 });
  addFace({ x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 }, { x: 1, y: 0, z: 0 });
  addFace({ x: 0, y: 0, z: 1 }, { x: 0, y: 1, z: 0 }, { x: -1, y: 0, z: 0 });
  addFace({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 });
  addFace({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: -1, z: 0 });

  return { vertices, triangles };
}

function buildPlanetarySphereMesh(): Mesh {
  const latSegs = 16;
  const lonSegs = 24;
  const radius = 0.92;
  const vertices: Vec3[] = [];
  const triangles: Triangle[] = [];

  for (let i = 0; i <= latSegs; i++) {
    const theta = (i / latSegs) * Math.PI;
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    for (let j = 0; j < lonSegs; j++) {
      const phi = (j / lonSegs) * Math.PI * 2;
      vertices.push({
        x: radius * st * Math.cos(phi),
        y: radius * ct,
        z: radius * st * Math.sin(phi),
      });
    }
  }

  for (let i = 0; i < latSegs; i++) {
    for (let j = 0; j < lonSegs; j++) {
      const nextJ = (j + 1) % lonSegs;
      const a = i * lonSegs + j;
      const b = (i + 1) * lonSegs + j;
      const c = (i + 1) * lonSegs + nextJ;
      const d = i * lonSegs + nextJ;
      if (i > 0) triangles.push({ a, b, c, normal: faceNormal(vertices, a, b, c) });
      if (i < latSegs - 1) triangles.push({ a, b: c, c: d, normal: faceNormal(vertices, a, c, d) });
    }
  }

  // Tilted orbital ring
  const ringSegs = 36;
  const innerR = 1.24;
  const outerR = 1.68;
  const tilt = 0.36;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const ringBase = vertices.length;

  for (let i = 0; i < ringSegs; i++) {
    const ang = (i / ringSegs) * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const x1 = innerR * ca;
    const z1 = innerR * sa;
    const x2 = outerR * ca;
    const z2 = outerR * sa;
    vertices.push({ x: x1, y: -z1 * st, z: z1 * ct });
    vertices.push({ x: x2, y: -z2 * st, z: z2 * ct });
  }

  for (let i = 0; i < ringSegs; i++) {
    const nextI = (i + 1) % ringSegs;
    const a = ringBase + i * 2;
    const b = ringBase + i * 2 + 1;
    const c = ringBase + nextI * 2 + 1;
    const d = ringBase + nextI * 2;
    triangles.push({ a, b, c, normal: faceNormal(vertices, a, b, c), twoSided: true, accent: true });
    triangles.push({ a, b: c, c: d, normal: faceNormal(vertices, a, c, d), twoSided: true, accent: true });
  }

  return { vertices, triangles };
}

function parseObjMesh(source: string): Mesh | null {
  const vertices: Vec3[] = [];
  const triangles: Triangle[] = [];
  const lines = source.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith('v ')) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        const x = Number(parts[1]);
        const y = Number(parts[2]);
        const z = Number(parts[3]);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          vertices.push({ x, y, z });
        }
      }
    } else if (line.startsWith('f ')) {
      const parts = line.split(/\s+/).slice(1);
      const idxs: number[] = [];
      for (const token of parts) {
        const rawIdx = parseInt(token.split('/')[0], 10);
        if (Number.isFinite(rawIdx) && rawIdx !== 0) {
          const idx = rawIdx > 0 ? rawIdx - 1 : vertices.length + rawIdx;
          if (idx >= 0 && idx < vertices.length) {
            idxs.push(idx);
          }
        }
      }
      for (let i = 1; i + 1 < idxs.length; i++) {
        const a = idxs[0];
        const b = idxs[i];
        const c = idxs[i + 1];
        triangles.push({ a, b, c, normal: faceNormal(vertices, a, b, c), twoSided: true });
      }
    }
  }

  if (vertices.length === 0 || triangles.length === 0) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const v of vertices) {
    minX = Math.min(minX, v.x);
    minY = Math.min(minY, v.y);
    minZ = Math.min(minZ, v.z);
    maxX = Math.max(maxX, v.x);
    maxY = Math.max(maxY, v.y);
    maxZ = Math.max(maxZ, v.z);
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;
  const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.001);
  const normScale = 2.1 / extent;
  for (const v of vertices) {
    v.x = (v.x - cx) * normScale;
    v.y = (v.y - cy) * normScale;
    v.z = (v.z - cz) * normScale;
  }

  return { vertices, triangles };
}

function buildBuiltInMesh(model: BuiltIn3DModel): Mesh {
  switch (model) {
    case 'crystal-icosahedron':
      return buildIcosahedronMesh();
    case 'product-box':
      return buildProductBoxMesh();
    case 'planetary-sphere':
      return buildPlanetarySphereMesh();
    case 'metallic-torus':
    default:
      return buildTorusMesh();
  }
}

/**
 * Interactive Canvas2D 3D PBR-shaded + wireframe fallback renderer for desktop browsers.
 */
export class Web3DFallbackRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly onTelemetry?: (stats: SurfaceTelemetry) => void;
  private state: Web3DRenderState;
  private mesh: Mesh;

  private rafId: number | null = null;
  private running = false;
  private lastFrameMs = 0;
  private lastStatsMs = 0;
  private frameCount = 0;
  private frameSeq = 0;

  private cleanupInput: (() => void) | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private dragging = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialState: Web3DRenderState,
    onTelemetry?: (stats: SurfaceTelemetry) => void,
  ) {
    this.canvas = canvas;
    this.state = { ...initialState };
    this.onTelemetry = onTelemetry;
    this.mesh = buildBuiltInMesh(initialState.model);
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.syncCanvasSize();
    this.attachInteraction();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.syncCanvasSize());
      this.resizeObserver.observe(this.canvas);
    }

    this.lastFrameMs = performance.now();
    this.lastStatsMs = this.lastFrameMs;
    const tick = (now: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameMs) / 1000));
      this.lastFrameMs = now;
      if (this.state.autoRotate && !this.dragging) {
        this.state.yaw += dt * 0.72;
      }
      this.renderFrame();
      this.emitTelemetry(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.cleanupInput?.();
    this.cleanupInput = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  public setModel(builtIn?: BuiltIn3DModel, url?: string, autoRotate?: boolean): void {
    if (typeof autoRotate === 'boolean') {
      this.state.autoRotate = autoRotate;
    }
    if (builtIn) {
      this.state.model = builtIn;
      this.mesh = buildBuiltInMesh(builtIn);
    }
    if (url && /\.obj(\?|$)/i.test(url) && typeof fetch === 'function') {
      void fetch(url)
        .then((res) => (res.ok ? res.text() : null))
        .then((text) => {
          if (!text) return;
          const parsed = parseObjMesh(text);
          if (parsed) this.mesh = parsed;
        })
        .catch(() => undefined);
    }
  }

  public setCamera(yaw?: number, pitch?: number, distance?: number): void {
    if (typeof yaw === 'number' && Number.isFinite(yaw)) {
      this.state.yaw = yaw;
    }
    if (typeof pitch === 'number' && Number.isFinite(pitch)) {
      this.state.pitch = Math.max(-1.35, Math.min(1.35, pitch));
    }
    if (typeof distance === 'number' && Number.isFinite(distance)) {
      this.state.distance = Math.max(1.6, Math.min(9.0, distance));
    }
  }

  public setMaterial(metalness?: number, roughness?: number, colorHex?: string): void {
    if (typeof metalness === 'number' && Number.isFinite(metalness)) {
      this.state.metalness = Math.max(0, Math.min(1, metalness));
    }
    if (typeof roughness === 'number' && Number.isFinite(roughness)) {
      this.state.roughness = Math.max(0.04, Math.min(1, roughness));
    }
    if (typeof colorHex === 'string' && colorHex.trim().length > 0) {
      this.state.colorHex = colorHex.trim();
    }
  }

  public setAlpha(alpha: boolean): void {
    this.state.alpha = alpha;
  }

  private syncCanvasSize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(128, Math.round((rect.width || 320) * dpr));
    const h = Math.max(128, Math.round((rect.height || 240) * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  private attachInteraction(): void {
    const pointers = new Map<number, { x: number; y: number }>();
    let lastX = 0;
    let lastY = 0;
    let pinchStartDist = 0;
    let pinchBaseDistance = this.state.distance;

    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.canvas.setPointerCapture?.(e.pointerId);
      if (pointers.size === 1) {
        this.dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
      } else if (pointers.size === 2) {
        const pts = Array.from(pointers.values());
        pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchBaseDistance = this.state.distance;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && pinchStartDist > 4) {
        const pts = Array.from(pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.state.distance = Math.max(1.6, Math.min(9.0, pinchBaseDistance / Math.max(0.25, dist / pinchStartDist)));
      } else if (this.dragging) {
        const r = this.canvas.getBoundingClientRect();
        const dx = (e.clientX - lastX) / Math.max(120, r.width);
        const dy = (e.clientY - lastY) / Math.max(120, r.height);
        lastX = e.clientX;
        lastY = e.clientY;
        this.state.yaw += dx * Math.PI * 2.2;
        this.state.pitch = Math.max(-1.35, Math.min(1.35, this.state.pitch + dy * Math.PI * 1.4));
      }
    };

    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        this.dragging = false;
      }
      if (pointers.size < 2) {
        pinchStartDist = 0;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY * 0.003;
      this.state.distance = Math.max(1.6, Math.min(9.0, this.state.distance + delta));
    };

    this.canvas.addEventListener('pointerdown', onDown);
    this.canvas.addEventListener('pointermove', onMove);
    this.canvas.addEventListener('pointerup', onUp);
    this.canvas.addEventListener('pointercancel', onUp);
    this.canvas.addEventListener('wheel', onWheel, { passive: false });

    this.cleanupInput = () => {
      this.canvas.removeEventListener('pointerdown', onDown);
      this.canvas.removeEventListener('pointermove', onMove);
      this.canvas.removeEventListener('pointerup', onUp);
      this.canvas.removeEventListener('pointercancel', onUp);
      this.canvas.removeEventListener('wheel', onWheel);
    };
  }

  private renderFrame(): void {
    const ctx = this.canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (!this.state.alpha) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0a1020');
      grad.addColorStop(1, '#111a2e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      const step = Math.max(24, Math.min(w, h) / 10);
      ctx.beginPath();
      for (let gx = step; gx < w; gx += step) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = step; gy < h; gy += step) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();
    }

    const cy = Math.cos(this.state.yaw);
    const sy = Math.sin(this.state.yaw);
    const cp = Math.cos(this.state.pitch);
    const sp = Math.sin(this.state.pitch);
    const dist = this.state.distance;
    const fov = Math.min(w, h) * 1.08;
    const halfW = w * 0.5;
    const halfH = h * 0.5;

    const transformed: Vec3[] = new Array(this.mesh.vertices.length);
    const projected: { x: number; y: number; z: number }[] = new Array(this.mesh.vertices.length);

    for (let i = 0; i < this.mesh.vertices.length; i++) {
      const v = this.mesh.vertices[i];
      const rx = v.x * cy + v.z * sy;
      const rz1 = -v.x * sy + v.z * cy;
      const ry = v.y * cp - rz1 * sp;
      const rz = v.y * sp + rz1 * cp;
      transformed[i] = { x: rx, y: ry, z: rz };
      const depth = dist - rz;
      const inv = depth > 0.2 ? fov / depth : fov / 0.2;
      projected[i] = { x: halfW + rx * inv, y: halfH - ry * inv, z: rz };
    }

    const [baseR, baseG, baseB] = parseHexColor(this.state.colorHex);
    const metal = this.state.metalness;
    const rough = Math.max(0.05, this.state.roughness);
    const shininess = 6 + (1 - rough) * (1 - rough) * 90;

    const keyLight = normalize({ x: 0.55, y: 0.72, z: 0.65 });
    const rimLight = normalize({ x: -0.75, y: 0.25, z: -0.45 });
    const fillLight = normalize({ x: -0.35, y: -0.6, z: 0.6 });
    const viewDir: Vec3 = { x: 0, y: 0, z: 1 };

    const drawList: {
      ax: number;
      ay: number;
      bx: number;
      by: number;
      cx: number;
      cy: number;
      z: number;
      fill: string;
      stroke: string;
    }[] = [];

    for (const tri of this.mesh.triangles) {
      const pa = projected[tri.a];
      const pb = projected[tri.b];
      const pc = projected[tri.c];

      const ta = transformed[tri.a];
      const tb = transformed[tri.b];
      const tc = transformed[tri.c];
      let n = normalize(cross(sub(tb, ta), sub(tc, ta)));
      if (tri.twoSided && n.z < 0) {
        n = { x: -n.x, y: -n.y, z: -n.z };
      } else if (!tri.twoSided && n.z <= -0.02) {
        continue;
      }

      const ndotl1 = Math.max(0, dot(n, keyLight));
      const ndotl2 = Math.max(0, dot(n, fillLight));
      const ndotl3 = Math.max(0, dot(n, rimLight));

      const halfKey = normalize({ x: keyLight.x + viewDir.x, y: keyLight.y + viewDir.y, z: keyLight.z + viewDir.z });
      const spec1 = Math.pow(Math.max(0, dot(n, halfKey)), shininess) * (0.35 + (1 - rough) * 1.15);
      const fresnel = Math.pow(1 - Math.max(0, dot(n, viewDir)), 3) * (0.25 + metal * 0.65);

      // Studio environment reflection band for convincing PBR metallic sheen
      const reflY = 2 * dot(n, viewDir) * n.y - viewDir.y;
      const envBand = Math.max(0, Math.min(1, 0.5 + 0.5 * Math.sin(reflY * 3.8 + n.x * 2.2)));
      const envBoost = metal * (0.35 + envBand * 0.65) * (1 - rough * 0.65);

      const accentScale = tri.accent ? 1.15 : 1.0;
      const ar = Math.min(1, baseR * accentScale);
      const ag = Math.min(1, baseG * accentScale);
      const ab = Math.min(1, baseB * accentScale);

      const diffWeight = (1 - metal * 0.68) * (0.22 + ndotl1 * 0.85 + ndotl2 * 0.3);
      const specR = 1 - metal + metal * ar;
      const specG = 1 - metal + metal * ag;
      const specB = 1 - metal + metal * ab;

      const rr = Math.min(1, ar * (diffWeight + envBoost * 0.72) + specR * spec1 + 0.35 * ndotl3 + 0.55 * fresnel);
      const gg = Math.min(1, ag * (diffWeight + envBoost * 0.78) + specG * spec1 + 0.65 * ndotl3 + 0.75 * fresnel);
      const bb = Math.min(1, ab * (diffWeight + envBoost * 0.88) + specB * spec1 + 0.95 * ndotl3 + 0.95 * fresnel);

      const rByte = Math.round(rr * 255);
      const gByte = Math.round(gg * 255);
      const bByte = Math.round(bb * 255);

      drawList.push({
        ax: pa.x,
        ay: pa.y,
        bx: pb.x,
        by: pb.y,
        cx: pc.x,
        cy: pc.y,
        z: (ta.z + tb.z + tc.z) / 3,
        fill: `rgb(${rByte},${gByte},${bByte})`,
        stroke: this.state.wireframe ? 'rgba(226,232,240,0.45)' : `rgba(${rByte},${gByte},${bByte},0.9)`,
      });
    }

    drawList.sort((u, v) => u.z - v.z);

    ctx.lineJoin = 'round';
    ctx.lineWidth = this.state.wireframe ? 1.1 : 0.7;
    for (const tri of drawList) {
      ctx.beginPath();
      ctx.moveTo(tri.ax, tri.ay);
      ctx.lineTo(tri.bx, tri.by);
      ctx.lineTo(tri.cx, tri.cy);
      ctx.closePath();
      ctx.fillStyle = tri.fill;
      ctx.fill();
      ctx.strokeStyle = tri.stroke;
      ctx.stroke();
    }

    this.frameCount += 1;
    this.frameSeq += 1;
  }

  private emitTelemetry(now: number): void {
    const dt = now - this.lastStatsMs;
    if (dt < 500) return;
    const fps = Math.round((this.frameCount / (dt / 1000)) * 10) / 10;
    this.onTelemetry?.({
      fps,
      nativeEncodeMs: 0,
      webDecodeMs: 0,
      bitrateMbps: 0,
      frameSeq: this.frameSeq,
      droppedFrames: 0,
      width: this.canvas.width,
      height: this.canvas.height,
      stackedAlpha: this.state.alpha,
      rendererMode: 'web-fallback',
      codec: 'web-canvas2d-3d',
    });
    this.frameCount = 0;
    this.lastStatsMs = now;
  }
}
