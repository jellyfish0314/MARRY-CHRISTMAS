export type RGB = [number, number, number];

export interface PaletteSpec {
  id: string;
  name: string;
  enName: string;
  rgb: RGB;
  pigment: RGB;
}

export type KeepsakeId =
  | 'crystal'
  | 'giftGold'
  | 'giftRuby'
  | 'giftCyan'
  | 'snowman'
  | 'balloon'
  | 'bow'
  | 'bell'
  | 'cane'
  | 'prism'
  | 'starlet';

export interface KeepsakeSpec {
  id: KeepsakeId;
  name: string;
  enName: string;
  rgb: RGB;
  baseScale: number;
  floorOnly?: boolean;
}

export interface CrownToneSpec {
  id: string;
  name: string;
  enName: string;
  rgb: RGB;
}

export interface OrnamentPlacement {
  uid: string;
  id: KeepsakeId;
  x: number;
  y: number;
  z: number;
  scale?: number;
  time?: number;
  duration?: number;
  from?: { x: number; y: number };
  arc?: number;
}

export interface ColorDrop {
  color: number;
  y: number;
  side: number;
  time: number;
  seed: number;
  from: { x: number; y: number };
}

export interface SkyFireEvent {
  x: number;
  y: number;
  time: number;
  style: number;
  shape: string;
  seed: number;
  depth: number;
  life: number;
  radius: number;
  distant?: boolean;
  overhead?: boolean;
  particles?: Float32Array;
  echo?: SkyFireEvent | null;
  recipe?: {
    shape: string;
    body: number[];
    accent: number;
    rim?: number;
    arms: number;
    radius: number;
    curl: number;
    gravity: number;
    burn: number;
    life: number;
    motif: string | null;
    count: number;
  };
  at?: number;
  ascent?: number;
  lean?: number;
  light?: number;
  hue?: RGB;
  tint?: RGB;
}

export interface CameraRig {
  weight: number;
  yaw: number;
  rise: number;
  zoom: number;
  lens: number;
  pivot: number;
  dive?: number;
  inside?: number;
  aim?: number;
  cy?: number;
  cz?: number;
  focal?: number;
  cs?: number;
  sn?: number;
  seconds?: number;
}

export interface SceneBox {
  w: number;
  h: number;
  cx: number;
  top: number;
  base: number;
  tall: number;
  halfSpan: number;
  xScale: number;
  spread: number;
  pitch?: number;
  camera?: CameraRig;
}

export interface ProjectedPoint {
  x: number;
  y: number;
  z: number;
  visibility?: number;
  distance?: number;
}

export interface TrailDot {
  x: number;
  y: number;
  time: number;
  size: number;
  phase: number;
  rgb: RGB;
}

export interface TideState {
  x: number;
  y: number;
  ox: number;
  oy: number;
  age: number;
  power: number;
  held: boolean;
  hover: number;
  pulse?: number;
  wave?: number;
  lift?: number;
}

export interface TideInput {
  x: number;
  y: number;
  held: boolean;
  active: boolean;
}

export interface SceneState {
  time: number;
  angle: number;
  growth: number;
  tone: string;
  motion: number;
  scatter: number;
  expanded: boolean;
  skyTurn: number;
  skyTime: number;
  drops: ColorDrop[];
  ornaments: OrnamentPlacement[];
  fires: SkyFireEvent[];
  trail: TrailDot[];
  crown: { x: number; y: number; time: number } | null;
  streamLight: number;
  tide?: TideInput;
  flow?: TideState | null;
  hoverOrnament?: { x: number; y: number; id: KeepsakeId } | null;
  pointer?: { x: number; y: number; active: boolean } | null;
}

export const TAU = Math.PI * 2;

export const clamp = (value: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, value));

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function smooth(a: number, b: number, value: number): number {
  const t = clamp((value - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const ICE_BLUE: RGB = [152, 214, 246];
export const FROST_WHITE: RGB = [235, 247, 255];
export const CHAMPAGNE_GOLD: RGB = [255, 212, 138];
export const WARM_AMBER: RGB = [255, 178, 86];
export const PEARL: RGB = [245, 248, 255];
export const RUBY_RED: RGB = [255, 102, 128];

// Pigment palette tuned to match the Frost Helix pitch-black + ice-blue + gold images
export const PALETTE: PaletteSpec[] = [
  { id: 'frost', name: '冰晶蓝', enName: 'Ice Crystal', rgb: [148, 216, 252], pigment: [110, 202, 255] },
  { id: 'amber', name: '香槟金', enName: 'Champagne Gold', rgb: [255, 210, 128], pigment: [255, 184, 88] },
  { id: 'silver', name: '月光银', enName: 'Moon Silver', rgb: [218, 236, 255], pigment: [212, 234, 255] },
  { id: 'rose', name: '玫瑰粉', enName: 'Rose Quartz', rgb: [252, 168, 194], pigment: [255, 138, 176] },
  { id: 'aqua', name: '极光青', enName: 'Aurora Mint', rgb: [122, 236, 224], pigment: [82, 228, 214] },
  { id: 'iris', name: '鸢尾紫', enName: 'Frost Iris', rgb: [188, 172, 246], pigment: [168, 146, 252] },
  { id: 'ruby', name: '红宝石', enName: 'Ruby Glow', rgb: [255, 88, 124], pigment: [252, 62, 106] },
  { id: 'apricot', name: '暖琥珀', enName: 'Warm Amber', rgb: [255, 168, 124], pigment: [255, 142, 92] },
  { id: 'jade', name: '松霜绿', enName: 'Frost Pine', rgb: [124, 232, 182], pigment: [68, 224, 152] },
];

export const KEEPSAKES: KeepsakeSpec[] = [
  { id: 'crystal', name: '六角雪花', enName: 'Snowflake', rgb: [192, 234, 255], baseScale: 1.05 },
  { id: 'giftCyan', name: '冰晶礼盒', enName: 'Frost Gift', rgb: [168, 226, 255], baseScale: 1.38 },
  { id: 'giftRuby', name: '红绒礼盒', enName: 'Ruby Gift', rgb: [255, 108, 126], baseScale: 1.42 },
  { id: 'giftGold', name: '流金礼盒', enName: 'Gold Gift', rgb: [255, 212, 134], baseScale: 1.36 },
  { id: 'snowman', name: '发光雪人', enName: 'Snowman', rgb: [240, 248, 255], baseScale: 1.82, floorOnly: true },
  { id: 'balloon', name: '星光气球', enName: 'Ruby Balloon', rgb: [255, 118, 138], baseScale: 1.48 },
  { id: 'starlet', name: '五角小星', enName: 'Starlet', rgb: [255, 226, 158], baseScale: 1.24 },
  { id: 'bell', name: '金丝铃铛', enName: 'Golden Bell', rgb: [248, 214, 148], baseScale: 1.15 },
  { id: 'bow', name: '丝绒结', enName: 'Velvet Bow', rgb: [245, 166, 184], baseScale: 1.18 },
  { id: 'prism', name: '冰棱水晶', enName: 'Ice Prism', rgb: [176, 218, 255], baseScale: 1.18 },
  { id: 'cane', name: '拐杖糖', enName: 'Candy Cane', rgb: [255, 168, 158], baseScale: 1.16 },
];

export const CROWN_TONES: CrownToneSpec[] = [
  { id: 'frost', name: '冰白星芒', enName: 'Pure Frost', rgb: [236, 248, 255] },
  { id: 'gold', name: '香槟金', enName: 'Champagne Gold', rgb: [255, 214, 134] },
  { id: 'ice', name: '冰川蓝', enName: 'Glacier Blue', rgb: [132, 222, 255] },
  { id: 'rose', name: '玫瑰金', enName: 'Rose Gold', rgb: [255, 162, 194] },
];

export const KEEPSAKE_MAP = new Map<KeepsakeId, KeepsakeSpec>(
  KEEPSAKES.map((k) => [k.id, k])
);

export const rgba = (rgb: RGB, alpha: number) =>
  `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(alpha).toFixed(4)})`;

export function createCanvasLayer(w = 1, h = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rgb: RGB,
  alpha: number
) {
  if (alpha <= 0.002 || rx <= 0.1 || ry <= 0.1) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgba(rgb, alpha));
  g.addColorStop(0.24, rgba(rgb, alpha * 0.62));
  g.addColorStop(0.62, rgba(rgb, alpha * 0.16));
  g.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

const moteSpriteCache = new Map<string, HTMLCanvasElement>();
export function getMoteSprite(rgb: RGB): HTMLCanvasElement {
  const key = rgb.join(',');
  const existing = moteSpriteCache.get(key);
  if (existing) return existing;
  const c = createCanvasLayer(64, 64);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgb(255,253,248)');
  g.addColorStop(0.11, rgba(rgb, 0.96));
  g.addColorStop(0.24, rgba(rgb, 0.50));
  g.addColorStop(0.46, rgba(rgb, 0.14));
  g.addColorStop(0.76, rgba(rgb, 0.032));
  g.addColorStop(1, rgba(rgb, 0));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  moteSpriteCache.set(key, c);
  return c;
}

export function drawMote(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rgb: RGB,
  opacity = 1
) {
  if (size < 0.25 || opacity < 0.01) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * clamp(opacity);
  ctx.drawImage(getMoteSprite(rgb), x - size / 2, y - size / 2, size, size);
  ctx.globalAlpha = prev;
}

export function drawGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgb: RGB,
  alpha = 1,
  angle = 0.06
) {
  if (radius < 0.5 || alpha < 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  for (let k = 0; k < 4; k++) {
    const len = radius * (k % 2 ? 0.64 : 1);
    const w = Math.max(0.48, radius * 0.056);
    const g = ctx.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, rgba(PEARL, 0.98 * alpha));
    g.addColorStop(0.32, rgba(rgb, 0.58 * alpha));
    g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w, 0);
    ctx.quadraticCurveTo(-0.35, -len * 0.18, 0, -len);
    ctx.quadraticCurveTo(0.35, -len * 0.18, w, 0);
    ctx.fill();
    ctx.rotate(Math.PI * 0.5);
  }
  ctx.restore();
}

export function computeLayout(w: number, h: number): SceneBox {
  const isPortrait = h > w * 1.1;
  const tall = isPortrait
    ? Math.min(h * 0.49, w * 1.02)
    : Math.min(h * 0.61, w * 0.80);
  const base = isPortrait ? h * 0.72 : h * 0.79;
  const cx = w * 0.5;
  const halfSpan = Math.min(w * 0.36, tall * 0.56);
  return { w, h, cx, top: base - tall, base, tall, halfSpan, xScale: 1, spread: 1 };
}

export function ceremonyClock(growth: number): number {
  if (growth <= 0 || growth >= 1) return clamp(growth);
  return 0.5 - Math.sin(Math.asin(1 - 2 * growth) / 3);
}

export function ceremonyRise(time: number): number {
  // Pause softly while micro-light particles gather from the sky, then climb gracefully to ignite the crown
  const x = clamp((time - 0.14) / 0.62);
  return x * x * (3 - 2 * x) * 0.58 + x * 0.42;
}

export function throughCanopy(
  b: SceneBox,
  p: ProjectedPoint,
  x: number,
  y: number,
  z: number
): ProjectedPoint {
  const c = b.camera;
  if (!c?.dive) return p;
  const dy = y - (c.cy ?? 0);
  const dz = (c.cz ?? 0) - z;
  const cs = c.cs ?? 1;
  const sn = c.sn ?? 0;
  const distance = dz * cs - dy * sn;
  const scale = (c.focal ?? b.h) / Math.max(0.014, distance);
  p.visibility = smooth(0.014, 0.063, distance);
  p.distance = distance;
  p.x = mix(p.x, b.w * 0.5 + x * scale, c.dive);
  p.y = mix(p.y, b.h * (c.aim ?? 0.49) + (dy * cs + dz * sn) * scale, c.dive);
  return p;
}

export function projectPoint(
  box: SceneBox,
  x: number,
  y: number,
  z: number,
  angle: number
): ProjectedPoint {
  const cs = Math.cos(angle);
  const sn = Math.sin(angle);
  const spread = box.spread || 1;
  const depth = (z * cs - x * sn) * spread;
  const rx = (x * cs + z * sn) * spread;
  const p: ProjectedPoint = {
    x: box.cx + rx * (box.xScale || 1) * box.tall * (1 + depth * 0.12),
    y: box.top + (y + depth * (box.pitch ?? 0.095)) * box.tall,
    z: depth,
  };
  if (box.camera) {
    const factor = 1 / (1 - p.z * box.camera.lens);
    const eyeY = box.top + box.tall * box.camera.pivot;
    p.x = box.cx + (p.x - box.cx) * factor;
    p.y = eyeY + (p.y - eyeY) * factor;
  }
  return throughCanopy(box, p, rx, y, depth);
}

export function spiralAt(b: SceneBox, rise: number, angle: number) {
  const y = 1 - rise;
  // Graceful 4.75-turn warm amber-gold spiral matching Image 3 closely
  const turns = 4.75 * TAU;
  const a = rise * turns + 0.65 - angle;
  const rad = (0.375 * Math.pow(y, 0.94) + 0.010) * b.tall;
  const depth = Math.sin(a);
  const distance = (rad / b.tall) * depth;
  const focus = b.camera?.pivot || 0;
  const k = 1 / (1 - distance * (b.camera?.lens || 0));
  const point: ProjectedPoint = {
    x: b.cx + Math.cos(a) * rad * (b.xScale || 1) * k,
    y: b.top + (focus + (y - focus + distance * ((b.pitch ?? 0.095) + 0.082)) * k) * b.tall,
    z: depth,
  };
  return { ...throughCanopy(b, point, (Math.cos(a) * rad) / b.tall, y, distance), depth };
}

// Start with a pure, uncluttered Frost Helix snowflake tree matching Image 1!
// Users can freely add ornaments themselves from the dock.
export function getInitialOrnaments(): OrnamentPlacement[] {
  return [];
}
