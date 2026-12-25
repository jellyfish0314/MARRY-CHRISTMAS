import {
  CHAMPAGNE_GOLD,
  clamp,
  createCanvasLayer,
  drawGlint,
  drawGlow,
  drawMote,
  mix,
  PEARL,
  random,
  RGB,
  SceneBox,
  SceneState,
  SkyFireEvent,
  smooth,
  TAU,
} from './constants';

// Fireworks palette balanced for Frost Helix (ice silver, champagne gold, sapphire, blush rose, ruby)
export const emberInks: RGB[] = [
  [255, 192, 112],
  [255, 224, 168],
  [248, 250, 255],
  [235, 146, 118],
  [255, 112, 152],
  [255, 186, 208],
  [255, 226, 236],
  [196, 142, 212],
  [112, 186, 248],
  [168, 226, 255],
  [226, 244, 255],
  [158, 178, 244],
  [128, 230, 216],
  [222, 194, 166],
  [255, 222, 144],
  [255, 134, 112],
];

const emberKind = { grain: 0, glint: 1, bokeh: 2, heart: 3, star: 4, haze: 5, head: 6, silk: 7 };

export const fireStyles = [
  {
    shape: 'willow',
    body: [1, 1, 0],
    accent: 2,
    arms: 32,
    radius: 0.27,
    curl: 0.36,
    gravity: 0.10,
    burn: 2.05,
    life: 7.2,
    motif: 'star',
    count: 4,
  },
  {
    shape: 'blush',
    body: [5, 4, 5],
    accent: 1,
    arms: 35,
    radius: 0.238,
    curl: 0.22,
    gravity: 0.052,
    burn: 1.45,
    life: 6.4,
    motif: 'heart',
    count: 7,
  },
  {
    shape: 'sapphire',
    body: [9, 8, 9],
    accent: 10,
    arms: 32,
    radius: 0.275,
    curl: 0.28,
    gravity: 0.064,
    burn: 1.72,
    life: 6.8,
    motif: 'star',
    count: 5,
  },
  {
    shape: 'stardust',
    body: [1, 14, 1],
    accent: 12,
    arms: 28,
    radius: 0.246,
    curl: 0.40,
    gravity: 0.075,
    burn: 1.58,
    life: 6.8,
    motif: 'star',
    count: 8,
  },
  {
    shape: 'camellia',
    body: [3, 15, 3],
    accent: 2,
    arms: 34,
    radius: 0.26,
    curl: 0.30,
    gravity: 0.054,
    burn: 1.52,
    life: 6.3,
    motif: null,
    count: 0,
  },
];

export function makeSkyFire(
  x: number,
  y: number,
  time: number,
  sequence: number,
  variation: number
): SkyFireEvent {
  const style = sequence % fireStyles.length;
  const recipe = fireStyles[style];
  const seed = (Math.floor(variation * 0xffffff) + sequence * 571) >>> 0;
  const depth = [0.98, 0.72, 0.90, 0.68, 0.92][style];
  const fire: SkyFireEvent = {
    x,
    y,
    time,
    style,
    shape: recipe.shape,
    seed,
    depth,
    life: recipe.life,
    radius: recipe.radius * (0.9 + 0.18 * variation) * (0.86 + depth * 0.16),
    echo: null,
  };
  if (sequence % 3 === 0 && (x < 0.37 || x > 0.63)) {
    const farStyle = style === 0 ? 2 : 0;
    fire.echo = {
      x: x < 0.5 ? 0.8 + 0.07 * variation : 0.2 - 0.07 * variation,
      y: clamp(y - 0.1 + (variation - 0.5) * 0.15, 0.14, 0.52),
      time: time + 0.58 + 0.36 * variation,
      style: farStyle,
      shape: fireStyles[farStyle].shape,
      seed: seed ^ 0x67412,
      depth: 0.24,
      life: 4.6,
      radius: fire.radius * (0.42 + 0.08 * variation),
      distant: true,
    };
  }
  return fire;
}

const emberStride = 16;

function firePath(
  h: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    drag: number;
    curl: number;
    wind: number;
    gravity: number;
  },
  t: number
) {
  const damp = Math.exp(-h.drag * t);
  const f = (1 - damp) / h.drag;
  const bend = h.curl * f * f;
  const turn = 2 * h.curl * f * damp;
  return {
    x: h.x + h.vx * f - h.vy * bend + h.wind * t * t,
    y: h.y + h.vy * f + h.vx * bend + h.gravity * t * t,
    vx: h.vx * damp - h.vy * turn + 2 * h.wind * t,
    vy: h.vy * damp + h.vx * turn + 2 * h.gravity * t,
  };
}

export function emberCloud(fire: SkyFireEvent): Float32Array {
  if (fire.particles) return fire.particles;
  const r = random(fire.seed + 4117);
  const spec = fire.recipe || fireStyles[fire.style];
  const data: number[] = [];
  const far = !!fire.distant;
  const k = emberKind;
  const range = (lo: number, hi: number) => lo + (hi - lo) * r();
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const jitter = () => r() + r() - 1;
  const wind = range(-0.012, 0.012);
  const twist = (r() < 0.5 ? -1 : 1) * spec.curl;
  const skew = range(-0.3, 0.3);
  const tilt = range(-0.4, -0.18);
  const rotation = r() * TAU;

  const emit = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    birth: number,
    life: number,
    drag: number,
    gravity: number,
    size: number,
    kind: number,
    ink: number,
    power: number,
    breeze = wind,
    wobble = 0.002,
    curl = 0
  ) => {
    life = Math.min(life, fire.life - birth);
    if (life <= 0) return;
    data.push(
      x,
      y,
      vx,
      vy,
      birth,
      life,
      drag,
      gravity,
      size,
      kind,
      ink,
      r(),
      power,
      breeze,
      wobble,
      curl
    );
  };

  const spray = (h: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    at: number;
    drag: number;
    gravity: number;
    burn: number;
    curl: number;
    wind: number;
    ink: number;
    fore: number;
    feather?: boolean;
    inner?: boolean;
  }) => {
    const intensity = far ? 0.62 : 0.85 + 0.22 * h.fore;
    const headSize = (far ? 9 : 18) * (h.inner ? 0.76 : 1) * (0.84 + 0.28 * h.fore);
    emit(h.x, h.y, h.vx, h.vy, h.at, h.burn, h.drag, h.gravity, headSize, k.head, h.ink, 1.35 * intensity, h.wind, 0, h.curl);

    const steps = far ? 14 : Math.ceil(h.burn * (h.inner ? 15 : 22));
    const emberPhase = r() * TAU;
    for (let i = 0; i < steps; i++) {
      const t = (h.burn * (i + 0.5)) / steps;
      const p = firePath(h, t);
      const pulse = 0.5 + 0.5 * Math.sin(i * 0.57 + emberPhase);
      if (pulse < (h.feather ? 0.12 : 0.34) && i % 5 !== 1) continue;
      const speed = Math.hypot(p.vx, p.vy);
      const thermal = far ? 0.28 : h.feather ? 0.44 : 0.26;
      const stroke = range(9, 14) * (1 + 0.26 * speed) * (h.inner ? 0.79 : 1);
      emit(
        p.x,
        p.y,
        p.vx * 0.028,
        p.vy * 0.028,
        h.at + t,
        thermal + range(0, 0.17),
        1.2,
        0.012,
        stroke,
        k.silk,
        h.ink,
        (0.3 + 0.49 * pulse) * intensity,
        0,
        0,
        Math.atan2(p.vy, p.vx)
      );
    }

    const knots = Math.floor(range(far ? 8 : 13, far ? 12 : 20)) * (h.inner ? 0.75 : 1);
    let phase = r();
    for (let j = 0; j < knots; j++) {
      const at = h.burn * Math.pow((j + 0.12 + r() * 0.67) / knots, 1.24);
      const bead = firePath(h, at);
      const speed = Math.hypot(bead.vx, bead.vy) || 1;
      const nx = -bead.vy / speed;
      const ny = bead.vx / speed;
      phase += range(0.9, 2.1);
      const fringe = (h.feather ? 0.02 : 0.007) * (0.4 + at) * Math.sin(phase);
      const spread = range(0.006, 0.018) * (1 + at);
      const count = h.feather && !far ? Math.floor(range(5, 10)) : Math.floor(range(2, 5));
      for (let j2 = 0; j2 < count; j2++) {
        const dt = j2 === 0 ? 0 : range(-0.055, 0.08);
        const along = firePath(h, Math.max(0, at + dt));
        const lateral = (fringe + jitter() * spread) * (j2 === 0 ? 0.1 : 1);
        const hot = j2 === 0 && r() > 0.18;
        const carry = range(0.015, 0.11);
        const color =
          hot && r() < 0.29
            ? spec.accent
            : fire.recipe && at > 0.68 * h.burn && j2 === 1
              ? (fire.recipe.rim ?? spec.accent)
              : h.ink;
        emit(
          along.x + nx * lateral,
          along.y + ny * lateral,
          along.vx * carry + nx * jitter() * 0.023,
          along.vy * carry + ny * jitter() * 0.023,
          h.at + at + dt,
          hot ? range(0.8, 1.68) : range(1.1, 4.2),
          range(0.95, 1.8),
          range(0.013, 0.04),
          hot ? range(5, 8.6) : range(2.6, 6.4),
          k.grain,
          color,
          range(0.88, 1.48) * intensity
        );
      }
      if (!far && (j === 2 || j % 7 === 4) && h.feather) {
        emit(bead.x, bead.y, bead.vx * 0.07, bead.vy * 0.07, h.at + at + 0.05, range(0.45, 1.15), 1.35, 0.018, range(8, 14), k.glint, spec.accent, 0.94);
      }
    }
  };

  emit(0, 0, 0, 0, 0, 0.42, 1, 0, far ? 24 : 54, k.grain, 2, 1.2, 0, 0);
  emit(0, 0, 0, 0, 0, far ? 0.62 : 0.74, 1, 0, far ? 70 : 114, k.haze, 1, far ? 0.24 : 0.48, 0, 0);
  emit(0, 0, 0, 0, 0.015, 0.5, 1, 0, far ? 24 : 44, k.glint, 2, 1.3, 0, 0);

  const outer: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    at: number;
    drag: number;
    gravity: number;
    burn: number;
    curl: number;
    wind: number;
    ink: number;
    fore: number;
    feather?: boolean;
  }> = [];
  const arms = far ? 18 + Math.floor(r() * 4) : spec.arms;
  for (let i = 0; i < arms; i++) {
    const a = rotation + (TAU * (i + range(-0.27, 0.27))) / arms;
    const z = range(-0.86, 0.92);
    const projection = Math.sqrt(1 - z * z);
    const speed = range(1.65, 2.07) * (far ? 0.94 : 1);
    const lateral = Math.cos(a) * projection;
    const up = Math.sin(a) * projection;
    const dx = lateral * speed;
    const dy = (up * Math.cos(tilt) + z * Math.sin(tilt) - 0.2) * speed;
    const fore = (z + 1) * 0.5;
    const ink = i % 7 === 2 ? spec.accent : pick(spec.body);
    const h = {
      x: 0,
      y: 0,
      vx: dx * Math.cos(skew) - dy * Math.sin(skew),
      vy: (dy * Math.cos(skew) + dx * Math.sin(skew)) * 0.9,
      at: range(0.045, 0.18),
      drag: range(1.34, 1.67),
      gravity: spec.gravity * range(0.75, 1.18),
      burn: spec.burn * range(0.77, 1.22) * (far ? 0.79 : 1),
      curl: twist * range(0.5, 1.35),
      wind,
      ink,
      fore,
      feather: !far && (i % 3 === 0 || i % 7 === 4),
    };
    outer.push(h);
    spray(h);
  }

  if (!far) {
    const innerCount = spec.shape === 'sapphire' ? 14 : 12;
    for (let i = 0; i < innerCount; i++) {
      const a = rotation + (TAU * (i + r() * 0.65)) / innerCount;
      const speed = range(0.64, 1.08);
      spray({
        x: 0,
        y: 0,
        vx: Math.cos(a) * speed,
        vy: (Math.sin(a) - 0.08) * speed * 0.88,
        at: range(0.31, 0.55),
        drag: 1.55,
        gravity: 0.044,
        burn: range(0.88, 1.44),
        wind,
        curl: -twist * range(0.8, 1.24),
        ink: i % 3 ? spec.accent : pick(spec.body),
        fore: 0.6,
        inner: true,
      });
    }
    if (spec.motif && spec.count > 0) {
      for (let i = 0; i < spec.count; i++) {
        const h = outer[Math.floor(((i + 0.15 + 0.69 * r()) / spec.count) * arms)];
        const at = h.burn * range(0.58, 0.87);
        const p = firePath(h, at);
        emit(
          p.x,
          p.y,
          p.vx * 0.35,
          p.vy * 0.23,
          h.at + at,
          range(2.6, 4.0),
          1.25,
          range(0.011, 0.025),
          range(12, 18),
          k[spec.motif as 'heart' | 'star'],
          spec.motif === 'heart' ? 5 : spec.accent,
          range(0.72, 1.0)
        );
      }
    }
    for (let i = 0; i < 20; i++) {
      const h = pick(outer);
      const at = range(0.28, h.burn * 0.96);
      const p = firePath(h, at);
      emit(
        p.x + jitter() * 0.026,
        p.y + jitter() * 0.026,
        p.vx * 0.1,
        p.vy * 0.1,
        h.at + at,
        range(0.95, 2.5),
        1.1,
        0.02,
        range(4.5, 13),
        k.bokeh,
        h.ink,
        range(0.22, 0.45)
      );
    }
  }

  fire.particles = new Float32Array(data);
  return fire.particles;
}

const festivalScore: SkyFireEvent[] = (() => {
  const recipes = [
    { ...fireStyles[0], arms: 42, body: [1, 1, 0, 2], accent: 2, rim: 14, gravity: 0.14, curl: 0.16, count: 4 },
    { ...fireStyles[1], arms: 40, body: [5, 4, 5, 1, 6], accent: 1, rim: 6, curl: 0.21, count: 5 },
    { ...fireStyles[2], arms: 46, body: [9, 8, 9, 10], accent: 2, rim: 10, curl: 0.11, gravity: 0.088 },
    { ...fireStyles[3], arms: 34, body: [1, 2, 14], accent: 10, rim: 12, count: 5 },
  ];
  return (
    [
      [1.2, 0.78, 0.30, 0.11, 2, 0.75],
      [1.8, 0.18, 0.25, 0.14, 0, 0.80],
      [2.5, 0.84, 0.22, 0.12, 1, 0.74],
      [3.3, 0.22, 0.36, 0.19, 2, 0.82],
      [4.1, 0.78, 0.28, 0.20, 0, 0.84],
      [5.0, 0.14, 0.22, 0.14, 3, 0.78],
      [5.8, 0.82, 0.34, 0.22, 1, 0.86],
      [6.4, 0.20, 0.27, 0.24, 2, 0.92],
      [7.1, 0.76, 0.21, 0.23, 0, 0.92],
    ] as Array<[number, number, number, number, number, number]>
  ).map(([at, x, y, radius, style, light], i) => {
    const distant = radius < 0.14;
    return {
      at,
      time: 0,
      x,
      y,
      radius,
      style,
      shape: recipes[style].shape,
      light,
      distant,
      recipe: recipes[style],
      seed: (71931 + i * 19237) >>> 0,
      depth: clamp(radius / 0.24),
      life: distant ? 3.5 : 5.4,
      ascent: 0.55 + radius * 1.25 + (i % 3) * 0.08,
      lean: (x < 0.5 ? 1 : -1) * (0.045 + 0.025 * Math.sin(i * 71.5)),
      hue: emberInks[recipes[style].body[0]],
      tint: emberInks[[0, 4, 8, 14][style]],
    };
  });
})();

const festivalGPU = new WeakMap<SceneState, number>();

export function festivalActive(state: SceneState, seconds: number) {
  return state.motion >= 0.5 && seconds > 0.3 && seconds < 12.6 && !(state.scatter > 0.72);
}

export function festivalProjection(box: SceneBox, state: SceneState, f: SkyFireEvent) {
  const { w, h, camera } = box;
  const age = state.crown ? state.time - state.crown.time - (f.at || 0) : 0;
  const weight = camera?.weight || 0;
  const span = Math.min(h, w * 1.12);
  const mobile = 1 - smooth(0.6, 1.48, w / h);
  const parallax = weight * (0.5 + 0.5 * f.depth);
  const along = Math.sin((camera?.yaw || 0) * 0.73);
  const x = w * (0.5 + (f.x - 0.5) * (1 + 0.14 * mobile) + parallax * 0.06 * along);
  const y = h * (f.y + parallax * ((camera?.rise || 0) - 0.41) * 0.14);
  const radius = f.radius * span * (1 + parallax * 0.22);
  const scale = clamp(span / 760, 0.7, 1.72) * mix(0.54, 0.98, f.depth) * (1 + 0.14 * parallax);
  const treeWidth = Math.min(box.tall * (box.xScale || 1) * 0.42, w * 0.35);
  const power =
    ((f.light || 0.8) *
      (1 - 0.86 * (camera?.inside || 0)) *
      (1 - smooth(0.015, 0.72, state.scatter || 0)) *
      (1 - smooth(f.life * 0.63, f.life, age))) /
    (1 + 0.22 * state.fires.length);
  return { x, y, radius, scale, treeWidth, power };
}

export function fireProjection(box: SceneBox, state: SceneState, fire: SkyFireEvent) {
  if (fire.recipe) return festivalProjection(box, state, fire);
  const depth = fire.depth ?? 1;
  const motion = state.motion;
  const crowd = Math.sqrt(1 + 0.16 * Math.max(0, state.fires.length - 1));
  const scale = clamp(box.tall / 560, 0.72, 1.66);
  const fieldLight = 1 - 0.92 * smooth(0.03, 0.7, state.scatter || 0);
  const treeWidth = box.tall * (box.xScale || 1) * 0.38;
  const x = fire.x * box.w;
  const pitch = box.pitch ?? 0.095;
  return {
    x,
    y: box.h * fire.y + (pitch - 0.095) * (1 - depth) * box.tall * 0.15,
    radius: Math.min(box.tall * fire.radius, box.w * (fire.distant ? 0.24 : 0.38)) * (0.56 + 0.44 * motion),
    scale: scale * (0.68 + 0.32 * depth),
    power: ((fire.distant ? 0.52 : 0.96) * fieldLight) / crowd,
    treeWidth,
  };
}

function fireTreeLight(box: SceneBox, x: number, y: number, width: number) {
  const section = (y - box.top) / box.tall;
  const d = Math.abs(x - box.cx) / width;
  const inside = smooth(-0.04, 0.03, section) * (1 - smooth(0.98, 1.08, section));
  return 1 - 0.78 * inside * (1 - smooth(0.035 + 0.95 * clamp(section), 0.22 + 0.95 * clamp(section), d));
}

const emberCell = 96;
let emberAtlas: Uint8Array | null = null;
const fallbackEmbers = new Map<number, HTMLCanvasElement>();

function sparkAtlas(): Uint8Array {
  if (emberAtlas) return emberAtlas;
  const n = emberCell;
  const atlas = new Uint8Array(8 * n * n * 4);
  const mask = createCanvasLayer(n, n);
  const ctx = mask.getContext('2d', { willReadFrequently: true })!;

  const silhouette = (kind: number) => {
    ctx.setTransform(n / 2, 0, 0, n / 2, n / 2, n / 2);
    ctx.clearRect(-1, -1, 2, 2);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    if (kind === emberKind.heart) {
      ctx.moveTo(0, 0.67);
      ctx.bezierCurveTo(-0.13, 0.52, -0.67, 0.19, -0.67, -0.16);
      ctx.bezierCurveTo(-0.67, -0.56, -0.23, -0.69, 0, -0.31);
      ctx.bezierCurveTo(0.25, -0.71, 0.68, -0.55, 0.68, -0.17);
      ctx.bezierCurveTo(0.68, 0.17, 0.27, 0.42, 0, 0.67);
    } else {
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 ? 0.335 : 0.74;
        if (i) ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
    }
    ctx.closePath();
    ctx.fill();
    return ctx.getImageData(0, 0, n, n).data;
  };
  const heart = silhouette(emberKind.heart);
  const star = silhouette(emberKind.star);

  for (let k = 0; k < 8; k++) {
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) * 2) / n - 1;
        const y = ((j + 0.5) * 2) / n - 1;
        const sq = x * x + y * y;
        const rad = Math.sqrt(sq);
        const edge = 1 - smooth(0.81, 0.985, rad);
        let light = 0;
        let white = 0;
        if (k === emberKind.grain) {
          light = 0.97 * Math.exp(-7.8 * sq) + 0.14 * Math.exp(-2.5 * sq);
          white = 0.16 * Math.exp(-29 * sq);
        } else if (k === emberKind.glint) {
          const rays = (Math.exp(-44 * Math.abs(y)) + 0.78 * Math.exp(-40 * Math.abs(x))) * Math.exp(-2.9 * rad);
          const diag = 0.17 * Math.exp(-33 * Math.min(Math.abs(x - y), Math.abs(x + y))) * Math.exp(-4 * rad);
          light = Math.exp(-31 * sq) + 0.15 * Math.exp(-3.8 * sq) + rays + diag;
          white = 0.73 * Math.exp(-86 * sq) + rays * 0.23;
        } else if (k === emberKind.bokeh) {
          light = (1 - smooth(0.32, 0.86, rad)) * (0.66 + 0.16 * Math.exp(-85 * Math.pow(rad - 0.39, 2)));
          white = 0.06 * Math.exp(-6 * sq);
        } else if (k === emberKind.heart || k === emberKind.star) {
          const cover = (k === emberKind.heart ? heart : star)[(j * n + i) * 4 + 3] / 255;
          light = 0.84 * cover + 0.34 * Math.exp(-3.4 * sq);
          white = cover * (0.08 + 0.38 * Math.exp(-6 * (Math.pow(x + 0.18, 2) + Math.pow(y + 0.24, 2))));
        } else if (k === emberKind.haze) {
          const ripple = Math.sin(x * 9.4 + 2.2 * Math.sin(6 * y)) * Math.sin(y * 8.7 + 1.4 * Math.cos(8 * x));
          const folds = 0.5 + 0.5 * Math.sin(13 * x + 4 * Math.sin(y * 5) - 3 * y);
          light = Math.exp(-3.35 * sq) * (0.47 + 0.22 * ripple + 0.15 * folds);
          white = 0;
        } else if (k === emberKind.silk) {
          const taper = Math.exp(-3.1 * x * x);
          light = taper * (0.94 * Math.exp(-65 * y * y) + 0.16 * Math.exp(-9 * y * y));
          white = taper * 0.14 * Math.exp(-135 * y * y);
        } else {
          const tip = Math.pow(x - 0.22, 2) + Math.pow(y * 1.05, 2);
          const tail = Math.exp(-3.4 * Math.pow(x + 0.12, 2) - 32 * y * y) * (1 - smooth(0.18, 0.58, x));
          light = 0.9 * Math.exp(-16 * tip) + 0.75 * tail + 0.09 * Math.exp(-4 * sq);
          white = 0.73 * Math.exp(-44 * tip) + 0.16 * tail;
        }
        const at = (j * 8 * n + k * n + i) * 4;
        atlas[at] = Math.round(255 * clamp(light * edge));
        atlas[at + 1] = Math.round(255 * clamp(white * edge));
        atlas[at + 3] = 255;
      }
    }
  }
  emberAtlas = atlas;
  return atlas;
}

function canvasEmber(kind: number, ink: number): HTMLCanvasElement {
  const key = ink * 8 + kind;
  const cached = fallbackEmbers.get(key);
  if (cached) return cached;
  const c = createCanvasLayer(emberCell, emberCell);
  const raw = sparkAtlas();
  const hue = emberInks[ink] || emberInks[0];
  const ctx = c.getContext('2d')!;
  const image = ctx.createImageData(emberCell, emberCell);
  for (let y = 0; y < emberCell; y++) {
    for (let x = 0; x < emberCell; x++) {
      const at = (y * emberCell + x) * 4;
      const src = (y * 8 * emberCell + kind * emberCell + x) * 4;
      const tinted = raw[src] / 255;
      const white = raw[src + 1];
      const alpha = Math.min(255, Math.max(hue[0], hue[1], hue[2]) * tinted + white);
      if (!alpha) continue;
      for (let k = 0; k < 3; k++) {
        image.data[at + k] = Math.min(255, ((hue[k] * tinted + white) * 255) / alpha);
      }
      image.data[at + 3] = alpha;
    }
  }
  ctx.putImageData(image, 0, 0);
  fallbackEmbers.set(key, c);
  return c;
}

const SPARK_VERTEX = `
precision highp float;
attribute vec4 aPath, aClock, aLook, aGlow;
uniform vec2 uView, uOrigin;
uniform float uAge, uRadius, uScale, uMotion, uLight;
uniform vec3 uInks[16];
uniform vec4 uTree;
varying vec3 vHue;
varying float vPower, vKind, vTilt;
void main() {
  float t = uAge - aClock.x, span = aClock.y;
  vKind = aLook.y; vPower = 0.; vTilt = 0.; vHue = uInks[int(aLook.z + .5)];
  if(t < 0. || t >= span) {
    gl_Position = vec4(3., 3., 0., 1.); gl_PointSize = 1.; return;
  }
  float u = t / span, seed = aLook.w, life = clamp(t, 0., 1.);
  float damp = exp(-aClock.z * t), fly = (1. - damp) / aClock.z;
  vec2 turn = vec2(-aPath.w, aPath.z) * aGlow.w * (1. - step(6.5, vKind));
  vec2 wobble = vec2(sin(seed * 18. + t * 2.1) - sin(seed * 18.), cos(seed * 14. + t * 1.63) - cos(seed * 14.));
  vec2 pos = uOrigin + uRadius * (aPath.xy + aPath.zw * fly + turn * fly * fly + vec2(aGlow.y, aClock.w) * t * t + wobble * aGlow.z * life);
  gl_Position = vec4(2. * pos.x / uView.x - 1., 1. - 2. * pos.y / uView.y, 0., 1.);
  float motif = step(2.5, vKind) * (1. - step(4.5, vKind));
  float haze = step(4.5, vKind) * (1. - step(5.5, vKind));
  float slow = max(motif, haze);
  float fadeIn = mix(.045, .34, slow);
  float fade = smoothstep(0., fadeIn, t) * (1. - smoothstep(mix(.47, .64, motif), 1., u));
  float shimmer = sin(seed * 149. + t * (4.5 + seed * 4.8));
  float flick = mix(.77 + .23 * shimmer, .38 + .62 * (.5 + .5 * shimmer) * (.5 + .5 * shimmer), smoothstep(.39, .91, u));
  flick = mix(flick, 1., max(slow, step(5.5, vKind)) * .82);
  float section = (pos.y - uTree.y) / uTree.z, width = .95 * clamp(section, 0., 1.);
  float inside = smoothstep(-.04, .03, section) * (1. - smoothstep(.98, 1.08, section));
  float edge = smoothstep(.035 + width, .22 + width, abs(pos.x - uTree.x) / uTree.w);
  vPower = uLight * aGlow.x * fade * mix(1., flick, uMotion) * (1. - .76 * inside * (1. - edge));
  vec2 velocity = aPath.zw * damp + 2. * turn * fly * damp + 2. * vec2(aGlow.y, aClock.w) * t;
  vTilt = (seed - .5) * (.65 + uMotion * t * (.35 + .36 * motif));
  if(vKind > 5.5 && dot(velocity, velocity) > .000001) vTilt = atan(velocity.y, velocity.x);
  if(vKind > 6.5) vTilt = aGlow.w;
  float size = aLook.x * uScale * (1. - .24 * smoothstep(.58, 1., u)) * (1. + haze * t * .13);
  gl_PointSize = max(1., size);
}`;

const SPARK_FRAGMENT = `
precision mediump float;
uniform sampler2D uEmbers;
varying vec3 vHue;
varying float vPower, vKind, vTilt;
void main() {
  vec2 p = gl_PointCoord * 2. - 1.;
  float co = cos(vTilt), si = sin(vTilt);
  vec2 uv = vec2(co * p.x + si * p.y, -si * p.x + co * p.y) * .5 + .5;
  if(uv.x <= 0. || uv.x >= 1. || uv.y <= 0. || uv.y >= 1.) discard;
  vec2 light = texture2D(uEmbers, vec2((uv.x + vKind) / 8., uv.y)).rg;
  vec3 rgb = (vHue * light.r + vec3(1., .985, .966) * light.g) * vPower;
  gl_FragColor = vec4(rgb, max(max(rgb.r, rgb.g), rgb.b));
}`;

export class SkyFireField {
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private buffers = new Map<SkyFireEvent, { buffer: WebGLBuffer; count: number }>();
  private u: Record<string, WebGLUniformLocation | null> = {};
  private atlas: WebGLTexture;

  constructor(gl: WebGLRenderingContext) {
    this.gl = gl;
    const program = gl.createProgram()!;
    const shaders: WebGLShader[] = [];
    for (const [type, src] of [
      [gl.VERTEX_SHADER, SPARK_VERTEX],
      [gl.FRAGMENT_SHADER, SPARK_FRAGMENT],
    ] as Array<[number, string]>) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader) || 'Firework shader error');
      }
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    ['aPath', 'aClock', 'aLook', 'aGlow'].forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    for (const s of shaders) gl.deleteShader(s);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Firework link error');
    }
    this.program = program;
    for (const name of ['View', 'Origin', 'Age', 'Radius', 'Scale', 'Motion', 'Embers', 'Light', 'Tree', 'Inks[0]']) {
      this.u[name] = gl.getUniformLocation(program, 'u' + name);
    }
    gl.useProgram(program);
    gl.uniform3fv(
      this.u['Inks[0]'],
      new Float32Array(emberInks.flat().map((c) => c / 255))
    );
    gl.uniform1i(this.u.Embers, 1);
    gl.activeTexture(gl.TEXTURE1);
    this.atlas = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, emberCell * 8, emberCell, 0, gl.RGBA, gl.UNSIGNED_BYTE, sparkAtlas());
    gl.activeTexture(gl.TEXTURE0);
  }

  draw(box: SceneBox, state: SceneState, pixelRatio: number): boolean {
    const gl = this.gl;
    const u = this.u;
    const fires: SkyFireEvent[] = state.fires.flatMap((f) => (f.echo ? [f, f.echo] : [f]));
    const cueTime = state.crown ? state.time - state.crown.time : -1;
    if (state.crown && festivalActive(state, cueTime)) {
      festivalGPU.set(state, state.time);
      for (const cue of festivalScore) {
        const age = cueTime - (cue.at || 0);
        if (age >= 0 && age < cue.life) fires.push(cue);
      }
    }
    for (const [f, entry] of this.buffers) {
      if (!fires.includes(f)) {
        gl.deleteBuffer(entry.buffer);
        this.buffers.delete(f);
      }
    }
    if (!fires.length) return false;
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.uniform1i(u.Embers, 1);
    gl.uniform2f(u.View, box.w, box.h);
    gl.uniform1f(u.Motion, state.motion);
    for (let at = 0; at < 4; at++) gl.enableVertexAttribArray(at);

    for (const f of fires) {
      const age = f.recipe ? cueTime - (f.at || 0) : state.time - f.time;
      if (age < 0 || age >= f.life) continue;
      const projection = fireProjection(box, state, f);
      gl.uniform1f(u.Light, projection.power);
      gl.uniform1f(u.Scale, projection.scale * pixelRatio);
      gl.uniform4f(u.Tree, box.cx, box.top, box.tall, projection.treeWidth);
      let entry = this.buffers.get(f);
      if (!entry) {
        const points = emberCloud(f);
        entry = { buffer: gl.createBuffer()!, count: points.length / emberStride };
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
        this.buffers.set(f, entry);
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
      }
      for (let at = 0; at < 4; at++) {
        gl.vertexAttribPointer(at, 4, gl.FLOAT, false, emberStride * 4, at * 16);
      }
      gl.uniform2f(u.Origin, projection.x, projection.y);
      gl.uniform1f(u.Radius, projection.radius);
      gl.uniform1f(u.Age, age);
      gl.drawArrays(gl.POINTS, 0, entry.count);
    }
    for (let at = 0; at < 4; at++) gl.disableVertexAttribArray(at);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }
}

export function drawSkyFire2D(
  ctx: CanvasRenderingContext2D,
  box: SceneBox,
  state: SceneState,
  fire: SkyFireEvent,
  age = state.time - fire.time
) {
  if (fire.echo) drawSkyFire2D(ctx, box, state, fire.echo);
  if (age < 0 || age >= fire.life) return;
  const p = emberCloud(fire);
  const { x: ox, y: oy, radius, scale, power, treeWidth } = fireProjection(box, state, fire);
  const stride = fire.recipe ? 4 : state.fires.length > 6 ? 3 : 2;
  const transform = ctx.getTransform();
  ctx.save();
  for (let i = 0; i < p.length; i += emberStride) {
    const t = age - p[i + 4];
    const span = p[i + 5];
    const kind = p[i + 9];
    const seed = p[i + 11];
    if (t < 0 || t >= span || (kind === emberKind.grain && (i / emberStride) % stride)) continue;
    const u = t / span;
    const fly = -Math.expm1(-p[i + 6] * t) / p[i + 6];
    const drift = p[i + 14] * Math.min(t, 1);
    const curl = kind === emberKind.silk ? 0 : p[i + 15];
    const x =
      ox +
      radius *
        (p[i] +
          p[i + 2] * fly -
          p[i + 3] * curl * fly * fly +
          p[i + 13] * t * t +
          (Math.sin(seed * 18 + t * 2.1) - Math.sin(seed * 18)) * drift);
    const y =
      oy +
      radius *
        (p[i + 1] +
          p[i + 3] * fly +
          p[i + 2] * curl * fly * fly +
          p[i + 7] * t * t +
          (Math.cos(seed * 14 + t * 1.63) - Math.cos(seed * 14)) * drift);
    const motif = kind === emberKind.heart || kind === emberKind.star;
    const slow = motif || kind === emberKind.haze;
    const fade = smooth(0, slow ? 0.34 : 0.045, t) * (1 - smooth(motif ? 0.64 : 0.47, 1, u));
    const tw = Math.sin(seed * 149 + t * (4.5 + seed * 4.8));
    let flick = mix(0.77 + 0.23 * tw, 0.38 + 0.62 * Math.pow(0.5 + 0.5 * tw, 2), smooth(0.39, 0.91, u));
    if (slow || kind >= emberKind.head) flick = mix(flick, 1, 0.82);
    const alpha = power * fireTreeLight(box, x, y, treeWidth) * p[i + 12] * fade * mix(1, flick, state.motion);
    if (alpha < 0.02) continue;
    const size = p[i + 8] * scale * (1 - 0.24 * smooth(0.58, 1, u)) * (kind === emberKind.haze ? 1 + t * 0.13 : 1);
    const sprite = canvasEmber(kind, p[i + 10]);
    ctx.globalAlpha = Math.min(1, alpha);
    if (motif || kind === emberKind.glint || kind === emberKind.haze || kind >= emberKind.head) {
      ctx.translate(x, y);
      let angle = (seed - 0.5) * (0.65 + state.motion * t * (motif ? 0.71 : 0.35));
      if (kind === emberKind.head) {
        const damp = Math.exp(-p[i + 6] * t);
        const turn = 2 * p[i + 15] * fly * damp;
        angle = Math.atan2(
          p[i + 3] * damp + p[i + 2] * turn + 2 * p[i + 7] * t,
          p[i + 2] * damp - p[i + 3] * turn + 2 * p[i + 13] * t
        );
      }
      if (kind === emberKind.silk) angle = p[i + 15];
      ctx.rotate(angle);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.setTransform(transform);
    } else {
      ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
    }
  }
  ctx.restore();
}

const festivalIce = (() => {
  const r = random(917006);
  return Array.from({ length: 64 }, () => ({
    dx: r() + r() - 1,
    depth: r(),
    phase: TAU * r(),
    size: Math.pow(r(), 3),
  }));
})();

export function drawFestivalGlow(
  ctx: CanvasRenderingContext2D,
  b: SceneBox,
  s: SceneState,
  seconds: number,
  gpuActive = false
) {
  if (!festivalActive(s, seconds) || !s.crown) return;
  const gpu = gpuActive || festivalGPU.get(s) === s.time;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const cue of festivalScore) {
    const age = seconds - (cue.at || 0);
    if (age < -(cue.ascent || 0.6) || age >= cue.life) continue;
    const p = festivalProjection(b, s, cue);
    if (p.power < 0.01) continue;
    if (age < 0.3) {
      const u = 1 + age / (cue.ascent || 0.6);
      const lift = b.h * 0.72 - p.y;
      const lean = (cue.lean || 0) * b.w;
      const n = cue.distant ? 28 : 44;
      for (let i = 0; i < n; i++) {
        const q = i / n;
        const v = u - q * q * 0.45;
        if (v < 0 || v > 1) continue;
        const t = 1 - v;
        const heat = (1 - q) * smooth(0, 0.14, v) * (1 - smooth(-0.02, 0.3, age)) * p.power;
        const dx = p.x + lean * t * (1.48 - 0.48 * t);
        const dy = p.y + lift * t * (0.57 + 0.43 * t);
        drawMote(ctx, dx, dy, (i === 0 ? 16 : 2 + 4 * (1 - q)) * p.scale, i % 5 ? (cue.hue || CHAMPAGNE_GOLD) : CHAMPAGNE_GOLD, heat * (i < 3 ? 0.85 : 0.55));
        if (i === 0) drawGlint(ctx, dx, dy, p.scale * 9, PEARL, heat, 0.06);
      }
    }
    if (!cue.particles) emberCloud(cue);
    if (age < 0) continue;
    const pulse = smooth(0, 0.09, age) * Math.exp(-age * 3.6);
    const plume = smooth(0, 0.28, age) * (1 - smooth(0.62, 2.8, age));
    const brightness = p.power * (0.34 * pulse + 0.11 * plume);
    if (brightness > 0.004) {
      const span = p.radius * (0.64 + 0.72 * smooth(0, 1.18, age));
      drawGlow(ctx, p.x, p.y, span * 1.25, span, cue.hue || CHAMPAGNE_GOLD, brightness);
      if (!cue.distant) {
        drawGlint(ctx, p.x, p.y, p.radius * 0.24, PEARL, 0.92 * pulse, 0.08);
        // Reflection on glittering floor
        const floorY = b.base + b.tall * 0.06;
        drawGlow(ctx, p.x, floorY, p.radius * 0.9, b.h * 0.05, cue.tint || CHAMPAGNE_GOLD, brightness * 0.45);
        for (const g of festivalIce) {
          const rx = p.x + p.radius * g.dx * (0.4 + g.depth * 0.55);
          const ry = floorY + b.h * 0.12 * g.depth;
          if (ry > b.h) continue;
          drawMote(ctx, rx, ry, (2.4 + g.size * 5) * p.scale, cue.hue || CHAMPAGNE_GOLD, brightness * (1 - g.depth) * 0.6);
        }
      }
    }
    if (!gpu) drawSkyFire2D(ctx, b, s, cue, age);
  }
  ctx.restore();
}
