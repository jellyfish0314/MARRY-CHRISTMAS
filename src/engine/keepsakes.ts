import {
  CHAMPAGNE_GOLD,
  createCanvasLayer,
  drawGlint,
  drawGlow,
  drawMote,
  FROST_WHITE,
  ICE_BLUE,
  KEEPSAKE_MAP,
  KeepsakeId,
  PEARL,
  random,
  rgba,
  TAU,
} from './constants';

// Intricate 6-arm snowflake crystal drawing helper
function drawCrystalSnowflake(
  ctx: CanvasRenderingContext2D,
  radius: number,
  variant: number,
  lineWidth = 1.6,
  strokeStyle: string | CanvasGradient = '#ffffff',
  fillStyle?: string
) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const branches = variant % 3 === 0 ? 6 : variant % 3 === 1 ? 6 : 6;
  for (let i = 0; i < branches; i++) {
    ctx.save();
    ctx.rotate((i * TAU) / branches);

    // Main shaft
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius * 0.94);
    ctx.stroke();

    if (variant === 0) {
      // Classic fernlike dendrite snowflake
      for (const [h, len, ang] of [
        [0.34, 0.28, 0.72],
        [0.58, 0.25, 0.68],
        [0.78, 0.15, 0.65],
      ]) {
        const y = -radius * h;
        const l = radius * len;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(-Math.sin(ang) * l, y - Math.cos(ang) * l);
        ctx.moveTo(0, y);
        ctx.lineTo(Math.sin(ang) * l, y - Math.cos(ang) * l);
        ctx.stroke();
      }
      // Center hexagon
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.22);
      ctx.lineTo(radius * 0.19, -radius * 0.11);
      ctx.stroke();
    } else if (variant === 1) {
      // Stellar plate with diamond tips
      const y1 = -radius * 0.42;
      const y2 = -radius * 0.68;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.22, y1 - radius * 0.14);
      ctx.lineTo(0, y1);
      ctx.lineTo(radius * 0.22, y1 - radius * 0.14);
      ctx.moveTo(-radius * 0.18, y2 - radius * 0.12);
      ctx.lineTo(0, y2);
      ctx.lineTo(radius * 0.18, y2 - radius * 0.12);
      ctx.stroke();

      // Tiny crystal diamond near tip
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.96);
      ctx.lineTo(radius * 0.09, -radius * 0.84);
      ctx.lineTo(0, -radius * 0.72);
      ctx.lineTo(-radius * 0.09, -radius * 0.84);
      ctx.closePath();
      if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
      }
      ctx.stroke();
    } else if (variant === 2) {
      // Delicate icy lace star
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.30);
      ctx.lineTo(radius * 0.22, -radius * 0.50);
      ctx.lineTo(0, -radius * 0.62);
      ctx.lineTo(-radius * 0.22, -radius * 0.50);
      ctx.closePath();
      if (fillStyle) {
        ctx.fillStyle = fillStyle;
        ctx.fill();
      }
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-radius * 0.16, -radius * 0.82);
      ctx.lineTo(0, -radius * 0.72);
      ctx.lineTo(radius * 0.16, -radius * 0.82);
      ctx.stroke();
    } else {
      // Sharp starburst crystal
      ctx.beginPath();
      ctx.moveTo(-radius * 0.14, -radius * 0.38);
      ctx.lineTo(0, -radius * 0.26);
      ctx.lineTo(radius * 0.14, -radius * 0.38);
      ctx.moveTo(-radius * 0.24, -radius * 0.64);
      ctx.lineTo(0, -radius * 0.48);
      ctx.lineTo(radius * 0.24, -radius * 0.64);
      ctx.moveTo(-radius * 0.11, -radius * 0.86);
      ctx.lineTo(0, -radius * 0.76);
      ctx.lineTo(radius * 0.11, -radius * 0.86);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Luminous core dot
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.11, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
  ctx.restore();
}

// 4x2 atlas texture for WebGL snowflake & bokeh particles
// Row 0 (v 0..0.5): 4 intricate white snowflake crystals (colorized in shader!)
// Row 1 (v 0.5..1): 4 luminous light shapes (soft bokeh orb, crisp core dot, 4-pt star glint, misty glow)
let cachedAtlasCanvas: HTMLCanvasElement | null = null;
export function getSnowflakeAtlas(): HTMLCanvasElement {
  if (cachedAtlasCanvas) return cachedAtlasCanvas;
  const cell = 96;
  const canvas = createCanvasLayer(cell * 4, cell * 2);
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Row 0: 4 bright, razor-crisp lacy snowflake crystal variants (NO wide milky fog disk!)
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(i * cell + cell / 2, cell / 2);
    // Crisp jewel-like inner core glow so crystals sparkle brightly without fogging neighbors
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 0.30);
    halo.addColorStop(0, 'rgba(255,255,255,0.42)');
    halo.addColorStop(0.48, 'rgba(255,255,255,0.12)');
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.30, 0, TAU);
    ctx.fill();

    drawCrystalSnowflake(ctx, cell * 0.43, i, 2.65, 'rgba(255,255,255,0.96)', 'rgba(255,255,255,0.34)');
    drawCrystalSnowflake(ctx, cell * 0.43, i, 1.15, 'rgba(255,255,255,1)');
    ctx.restore();
  }

  // Row 1, Cell 0: Crisp pinpoint luminous bokeh spark (golden fairy light & icy stardust)
  {
    const cx = cell * 0.5;
    const cy = cell * 1.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.44);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.14, 'rgba(255,255,255,0.82)');
    g.addColorStop(0.32, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.025)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, cell, cell, cell);
  }

  // Row 1, Cell 1: Sharp 4-point star glint
  {
    const cx = cell * 1.5;
    const cy = cell * 1.5;
    ctx.save();
    ctx.translate(cx, cy);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, cell * 0.46);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.52)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      const rg = ctx.createLinearGradient(0, 0, 0, -cell * 0.46);
      rg.addColorStop(0, 'rgba(255,255,255,0.96)');
      rg.addColorStop(0.45, 'rgba(255,255,255,0.38)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(-2.5, 0);
      ctx.lineTo(0, -cell * 0.46);
      ctx.lineTo(2.5, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  // Row 1, Cell 2: Soft translucent wide glow/haze
  {
    const cx = cell * 2.5;
    const cy = cell * 1.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.48);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cell * 2, cell, cell, cell);
  }

  // Row 1, Cell 3: Ground soft flat bokeh disk
  {
    const cx = cell * 3.5;
    const cy = cell * 1.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.48);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.48, 'rgba(255,255,255,0.52)');
    g.addColorStop(0.82, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cell * 3, cell, cell, cell);
  }

  cachedAtlasCanvas = canvas;
  return canvas;
}

// Cached 2D snowflake sprite in any tint color
const flakeSpriteCache = new Map<string, HTMLCanvasElement>();
export function getSnowflakeSprite(variant: number, rgb: [number, number, number]): HTMLCanvasElement {
  const key = `${variant % 4}:${rgb.join(',')}`;
  const existing = flakeSpriteCache.get(key);
  if (existing) return existing;
  const size = 64;
  const c = createCanvasLayer(size, size);
  const ctx = c.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  drawGlow(ctx, 0, 0, size * 0.36, size * 0.36, rgb, 0.26);
  drawCrystalSnowflake(
    ctx,
    size * 0.43,
    variant % 4,
    2.1,
    rgba(rgb, 0.96),
    rgba(rgb, 0.26)
  );
  drawCrystalSnowflake(ctx, size * 0.43, variant % 4, 0.92, 'rgba(244,252,255,0.96)');
  flakeSpriteCache.set(key, c);
  return c;
}

// Glowing dotted/wireframe keepsake painters modeled directly on Image 2's luminous ornaments!
function sparkleStroke(
  ctx: CanvasRenderingContext2D,
  path: Path2D,
  rgb: [number, number, number],
  width = 0.048,
  dashed = false
) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (dashed) ctx.setLineDash([0.04, 0.065]);
  // Outer soft halo
  ctx.strokeStyle = rgba(rgb, 0.42);
  ctx.lineWidth = width * 2.5;
  ctx.stroke(path);
  // Crisp tinted edge
  ctx.strokeStyle = rgba(rgb, 0.92);
  ctx.lineWidth = width * 1.1;
  ctx.stroke(path);
  // White-hot filigree core
  ctx.strokeStyle = 'rgba(255,252,246,0.95)';
  ctx.lineWidth = width * 0.42;
  ctx.stroke(path);
  ctx.restore();
}

function sparklePoints(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  rgb: [number, number, number],
  size = 0.032
) {
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    ctx.beginPath();
    ctx.arc(x, y, size * (i % 3 === 0 ? 1.45 : 1), 0, TAU);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.98)' : rgba(rgb, 0.95);
    ctx.fill();
  }
}

function paintWireGift(
  ctx: CanvasRenderingContext2D,
  rgb: [number, number, number],
  ribbonRgb: [number, number, number],
  seed: number
) {
  const rng = random(seed);
  // Subtle glowing glass body fill
  const body = new Path2D('M-.70 -.28 L.02 -.54 .74 -.28 .74 .58 .02 .86 -.70 .58 Z');
  const g = ctx.createLinearGradient(-0.7, -0.5, 0.74, 0.86);
  g.addColorStop(0, rgba(rgb, 0.28));
  g.addColorStop(0.5, rgba(rgb, 0.08));
  g.addColorStop(1, rgba(rgb, 0.24));
  ctx.fillStyle = g;
  ctx.fill(body);

  // Box edges (wireframe sparkle style from Image 2)
  sparkleStroke(
    ctx,
    new Path2D('M-.70 -.28 L.02 -.54 .74 -.28 .74 .58 .02 .86 -.70 .58 Z M-.70 -.28 L.02 -.02 .74 -.28 M.02 -.02 L.02 .86'),
    rgb,
    0.044
  );

  // Ribbon stripes
  sparkleStroke(
    ctx,
    new Path2D('M-.34 -.15 L-.34 .72 M.38 -.15 L.38 .72 M-.34 -.15 L.38 -.41 M.38 -.15 L-.34 -.41 M-.70 .15 L.02 .42 .74 .15'),
    ribbonRgb,
    0.036
  );

  // Luminous bow on top
  sparkleStroke(
    ctx,
    new Path2D('M.02 -.30 C-.42 -.46 -.52 -.82 -.26 -.74 C-.06 -.68 .02 -.30 .02 -.30 C.12 -.66 .40 -.84 .56 -.62 C.68 -.44 .28 -.32 .02 -.30 Z'),
    ribbonRgb,
    0.042
  );

  // Sparkling crystal dust speckles along box facets
  const dots: Array<[number, number]> = [];
  for (let i = 0; i < 24; i++) {
    dots.push([(rng() - 0.5) * 1.32, (rng() - 0.35) * 1.25]);
  }
  sparklePoints(ctx, dots, rgb, 0.024);
}

function paintWireSnowman(ctx: CanvasRenderingContext2D) {
  const rng = random(4207);
  // Lower body circle (sparkle dotted wireframe like Image 2)
  const lower = new Path2D();
  lower.arc(0, 0.36, 0.54, 0, TAU);
  ctx.fillStyle = 'rgba(218,242,255,0.10)';
  ctx.fill(lower);
  sparkleStroke(ctx, lower, [235, 248, 255], 0.048, true);

  // Upper head circle
  const head = new Path2D();
  head.arc(0, -0.32, 0.34, 0, TAU);
  ctx.fillStyle = 'rgba(235,248,255,0.14)';
  ctx.fill(head);
  sparkleStroke(ctx, head, [255, 255, 255], 0.045, true);

  // Ruby Santa scarf & stripes
  sparkleStroke(ctx, new Path2D('M-.28 -.05 Q0 .09 .28 -.05 M.12 .01 L.22 .42'), [255, 88, 114], 0.056);
  // Ruby Santa hat
  const hat = new Path2D('M-.32 -.52 Q0 -.68 .32 -.52 L.04 -1.04 Q-.14 -.88 -.32 -.52 Z');
  ctx.fillStyle = 'rgba(255,78,108,0.28)';
  ctx.fill(hat);
  sparkleStroke(ctx, hat, [255, 92, 122], 0.044);
  sparkleStroke(ctx, new Path2D('M-.34 -.52 Q0 -.64 .34 -.52'), [255, 255, 255], 0.068);
  // Hat pompom
  sparklePoints(ctx, [[0.06, -1.04]], [255, 255, 255], 0.08);
  // Eyes & buttons & carrot nose
  sparklePoints(
    ctx,
    [
      [-0.12, -0.36],
      [0.12, -0.36],
      [0, 0.22],
      [0, 0.40],
      [0, 0.58],
    ],
    [255, 212, 146],
    0.036
  );
  sparkleStroke(ctx, new Path2D('M0 -.28 L.16 -.24'), [255, 162, 82], 0.04);

  // Twig arms
  sparkleStroke(ctx, new Path2D('M-.42 .18 L-.78 -.04 M-.64 .04 L-.72 -.18 M.42 .18 L.78 -.04 M.64 .04 L.72 -.18'), [255, 214, 152], 0.03);

  // Internal twinkling dust inside snowman silhouette
  const dust: Array<[number, number]> = [];
  for (let i = 0; i < 36; i++) {
    const isTop = i < 12;
    const rad = isTop ? 0.28 : 0.46;
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * rad;
    dust.push([Math.cos(a) * r, (isTop ? -0.32 : 0.36) + Math.sin(a) * r]);
  }
  sparklePoints(ctx, dust, [255, 128, 152], 0.024);
}

function paintWireBalloon(ctx: CanvasRenderingContext2D) {
  const rng = random(9917);
  const rgb: [number, number, number] = [255, 102, 132];
  // Balloon body
  const orb = new Path2D('M0 -.92 C-.58 -.92 -.66 -.22 -.42 .18 Q-.18 .50 0 .54 Q.18 .50 .42 .18 C.66 -.22 .58 -.92 0 -.92 Z');
  const g = ctx.createRadialGradient(-0.18, -0.45, 0.05, 0, -0.22, 0.8);
  g.addColorStop(0, 'rgba(255,212,222,0.52)');
  g.addColorStop(0.55, 'rgba(255,92,126,0.22)');
  g.addColorStop(1, 'rgba(255,70,108,0.08)');
  ctx.fillStyle = g;
  ctx.fill(orb);
  sparkleStroke(ctx, orb, rgb, 0.044);

  // Swirling inner ribbon curves
  sparkleStroke(ctx, new Path2D('M-.24 -.76 Q-.42 -.34 -.20 .22 M.18 -.78 Q.36 -.32 .16 .24'), [255, 224, 200], 0.024, true);

  // Knot & delicate string
  sparkleStroke(ctx, new Path2D('M-.08 .54 L.08 .54 L.03 .64 -.03 .64 Z M0 .64 Q-.14 .96 .12 1.24'), [255, 218, 156], 0.032);

  const dots: Array<[number, number]> = [];
  for (let i = 0; i < 28; i++) {
    const a = rng() * TAU;
    const rx = Math.sqrt(rng()) * 0.44;
    const ry = Math.sqrt(rng()) * 0.62;
    dots.push([Math.cos(a) * rx, -0.24 + Math.sin(a) * ry]);
  }
  sparklePoints(ctx, dots, [255, 232, 238], 0.024);
}

export function paintLightKeepsake(ctx: CanvasRenderingContext2D, id: KeepsakeId) {
  const spec = KEEPSAKE_MAP.get(id);
  const color = spec?.rgb || CHAMPAGNE_GOLD;

  if (id === 'giftCyan') {
    paintWireGift(ctx, [142, 222, 255], [240, 252, 255], 1101);
    return;
  }
  if (id === 'giftRuby') {
    paintWireGift(ctx, [255, 92, 122], [255, 216, 152], 1202);
    return;
  }
  if (id === 'giftGold') {
    paintWireGift(ctx, [255, 210, 124], [255, 246, 222], 1303);
    return;
  }
  if (id === 'snowman') {
    paintWireSnowman(ctx);
    return;
  }
  if (id === 'balloon') {
    paintWireBalloon(ctx);
    return;
  }
  if (id === 'crystal') {
    drawCrystalSnowflake(ctx, 0.94, 0, 0.075, rgba(color, 0.55));
    drawCrystalSnowflake(ctx, 0.94, 0, 0.042, 'rgba(255,255,255,0.96)', rgba(color, 0.28));
    return;
  }

  const silk = ctx.createLinearGradient(-0.72, -0.82, 0.78, 0.92);
  silk.addColorStop(0, rgba(color, 0.42));
  silk.addColorStop(0.45, rgba(color, 0.12));
  silk.addColorStop(1, rgba(color, 0.34));

  switch (id) {
    case 'bell':
      sparkleStroke(
        ctx,
        new Path2D('M0 -.71 C-.34 -.7 -.46 -.44 -.49 -.21 Q-.55 .12 -.74 .29 Q0 .57 .74 .29 Q.52 .09 .48 -.23 C.44 -.48 .29 -.72 0 -.71 Z'),
        color,
        0.048
      );
      ctx.fillStyle = silk;
      ctx.fill(new Path2D('M0 -.71 C-.34 -.7 -.46 -.44 -.49 -.21 Q-.55 .12 -.74 .29 Q0 .57 .74 .29 Q.52 .09 .48 -.23 C.44 -.48 .29 -.72 0 -.71 Z'));
      sparkleStroke(
        ctx,
        new Path2D('M-.13 -.70 Q-.23 -.94 0 -.94 Q.21 -.93 .11 -.71 M-.72 .29 Q.01 .11 .71 .29 M-.12 .47 Q0 .73 .15 .46'),
        CHAMPAGNE_GOLD,
        0.036
      );
      break;
    case 'bow':
      ctx.fillStyle = silk;
      ctx.fill(new Path2D('M-.08 -.02 C-.40 -.56 -.79 -.79 -.99 -.48 Q-1.22 .04 -.76 .17 Q-.57 .23 -.10 .08 M.08 -.02 C.37 -.62 .84 -.75 .98 -.43 Q1.17 .09 .75 .17 Q.56 .22 .10 .08'));
      sparkleStroke(
        ctx,
        new Path2D('M-.08 -.02 C-.40 -.56 -.79 -.79 -.99 -.48 Q-1.22 .04 -.76 .17 Q-.57 .23 -.10 .08 M.08 -.02 C.37 -.62 .84 -.75 .98 -.43 Q1.17 .09 .75 .17 Q.56 .22 .10 .08'),
        color,
        0.046
      );
      sparkleStroke(
        ctx,
        new Path2D('M-.15 .08 Q-.29 .43 -.76 .83 L-.44 .75 -.40 .98 Q-.09 .60 -.01 .13 M.07 .11 Q.28 .62 .63 .87 L.60 .62 .86 .65 Q.51 .28 .15 .04'),
        color,
        0.036
      );
      break;
    case 'cane':
      ctx.save();
      ctx.rotate(0.28);
      sparkleStroke(
        ctx,
        new Path2D('M-.49 -.45 C-.50 -.94 .19 -1 .27 -.51 L.27 .88 Q.40 .98 .53 .86 L.53 -.51 C.49 -1.29 -.65 -1.28 -.74 -.49 Q-.65 -.33 -.49 -.45 Z'),
        [255, 245, 242],
        0.044
      );
      sparkleStroke(
        ctx,
        new Path2D('M.28 .66 L.51 .56 M.29 .35 L.51 .24 M.28 .04 L.51 -.07 M.29 -.27 L.50 -.40 M-.06 -.88 L.04 -1.04 M-.37 -.77 L-.52 -.94'),
        [255, 92, 118],
        0.068
      );
      ctx.restore();
      break;
    case 'prism':
      ctx.fillStyle = silk;
      ctx.fill(new Path2D('M0 -.82 L.48 -.42 .36 .32 0 .99 -.41 .32 -.51 -.42 Z'));
      sparkleStroke(ctx, new Path2D('M0 -.82 L.48 -.42 .36 .32 0 .99 -.41 .32 -.51 -.42 Z'), color, 0.048);
      sparkleStroke(ctx, new Path2D('M0 -.82 L-.19 -.36 0 .99 .19 -.35 Z M-.51 -.42 L-.19 -.36 .19 -.35 .48 -.42'), FROST_WHITE, 0.028);
      break;
    case 'starlet':
    default: {
      const verts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 ? 0.42 : 0.96;
        verts.push(`${i === 0 ? 'M' : 'L'}${(Math.cos(a) * r).toFixed(3)} ${(Math.sin(a) * r).toFixed(3)}`);
      }
      const starPath = new Path2D(verts.join(' ') + ' Z');
      ctx.fillStyle = silk;
      ctx.fill(starPath);
      sparkleStroke(ctx, starPath, color, 0.046);
      break;
    }
  }
}

const keepsakeSpriteCache = new Map<KeepsakeId, HTMLCanvasElement>();
export function drawKeepsake(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  id: KeepsakeId,
  opacity = 1,
  tilt = 0
) {
  let tile = keepsakeSpriteCache.get(id);
  if (!tile) {
    tile = createCanvasLayer(128, 128);
    const ink = tile.getContext('2d')!;
    ink.translate(64, 64);
    ink.scale(34, 34);
    paintLightKeepsake(ink, id);
    keepsakeSpriteCache.set(id, tile);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.globalAlpha = opacity;
  const spec = KEEPSAKE_MAP.get(id);
  const drawR = r * (spec?.baseScale ?? 1);
  // Subtle halo behind keepsake
  if (spec) {
    drawGlow(ctx, 0, 0, drawR * 1.45, drawR * 1.45, spec.rgb, 0.34);
  }
  ctx.drawImage(tile, -drawR * 1.88, -drawR * 1.88, drawR * 3.76, drawR * 3.76);
  ctx.restore();
}

// Delicate airy star topper halo matching Image 3 (sharp golden-white starburst + subtle sparse crystal sparks)
const crownFlakes = (() => {
  const rng = random(20261225);
  return Array.from({ length: 42 }, (_, i) => {
    const a = rng() * TAU;
    const radial = 0.26 + Math.pow(rng(), 0.92) * 0.92;
    const isGold = rng() < 0.32;
    const isSpark = rng() < 0.48;
    const variant = i % 4;
    const size = isSpark ? 0.032 + rng() * 0.048 : 0.07 + Math.pow(rng(), 2.2) * 0.13;
    const phase = rng() * TAU;
    const speed = 0.16 + rng() * 0.42;
    const delay = (radial - 0.24) * 0.34 + rng() * 0.16;
    return { a, radial, isGold, isSpark, variant, size, phase, speed, delay };
  });
})();

export function drawTopStarburst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  brightness = 1,
  toneRgb: [number, number, number] = CHAMPAGNE_GOLD,
  time = 0,
  haloPulse = 0,
  bloomProgress = 1
) {
  if (brightness < 0.008 || bloomProgress < 0.008) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const easeBloom = 1 - Math.pow(1 - Math.min(1, bloomProgress), 3);
  const scale = 0.38 + 0.62 * easeBloom;
  const haloSpan = radius * (2.6 + haloPulse * 0.45) * scale;

  // Soft golden-amber outer veil (Image 3's warm crown aura, NO blown-out white sphere!)
  drawGlow(ctx, x, y, haloSpan * 1.15, haloSpan * 0.95, [245, 192, 108], brightness * easeBloom * 0.24);
  drawGlow(ctx, x, y, haloSpan * 0.62, haloSpan * 0.56, toneRgb, brightness * easeBloom * 0.28);

  // Sparse twinkling snowflakes & warm sparks floating gently around the star
  for (const f of crownFlakes) {
    const localBloom = Math.max(0, Math.min(1, (bloomProgress - f.delay) / (1 - f.delay + 0.01)));
    if (localBloom <= 0.01) continue;
    const easeLocal = 1 - Math.pow(1 - localBloom, 2.5);
    const angle = f.a + time * 0.028 * (f.isGold ? -1 : 1) + Math.sin(time * 0.3 + f.phase) * 0.025;
    const rDist = haloSpan * f.radial * (0.35 + 0.65 * easeLocal);
    const fx = x + Math.cos(angle) * rDist;
    const fy = y + Math.sin(angle) * rDist * 0.92;
    const twinkle = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(time * (1.2 + f.speed * 1.5) + f.phase));
    const flAlpha = brightness * easeLocal * twinkle * Math.max(0.14, 1 - f.radial * 0.62);
    const tint: [number, number, number] = f.isGold ? CHAMPAGNE_GOLD : ICE_BLUE;

    if (f.isSpark) {
      drawMote(ctx, fx, fy, haloSpan * f.size * 1.8, tint, flAlpha * 0.72);
      continue;
    }

    const sz = haloSpan * f.size * (0.6 + 0.4 * easeLocal);
    const sprite = getSnowflakeSprite(f.variant, tint);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(angle + time * 0.14 * (f.variant % 2 ? 1 : -1));
    ctx.globalAlpha = Math.max(0, Math.min(1, flAlpha * 0.62));
    ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }

  // Razor-sharp elegant 8-ray starburst matching Image 3's golden-white star topper
  const rayLong = radius * (2.55 + haloPulse * 0.25) * scale;
  const rayDiag = radius * 1.48 * scale;
  const rayColor: [number, number, number] = [255, 224, 158];

  // Primary cross spikes (vertical slightly taller)
  drawGlow(ctx, x, y, rayLong * 0.85, radius * 0.085 * scale, rayColor, brightness * 0.88);
  drawGlow(ctx, x, y, radius * 0.085 * scale, rayLong * 1.12, rayColor, brightness * 0.92);
  // Crisp thin white filament cross
  drawGlow(ctx, x, y, rayLong * 0.72, Math.max(0.9, radius * 0.032 * scale), [255, 250, 236], brightness * 0.95);
  drawGlow(ctx, x, y, Math.max(0.9, radius * 0.032 * scale), rayLong * 0.96, [255, 250, 236], brightness * 0.98);
  // Diagonal secondary star rays
  drawGlint(ctx, x, y, rayDiag, rayColor, brightness * 0.82, Math.PI / 4 + Math.sin(time * 0.16) * 0.03);
  drawGlint(ctx, x, y, rayLong * 0.86, toneRgb, brightness * 0.78, Math.sin(time * 0.12) * 0.02);

  // Compact jewel-like white-gold star heart (no giant blown-out snowball!)
  drawGlow(ctx, x, y, radius * 0.95 * scale, radius * 0.95 * scale, rayColor, brightness * 0.72);
  drawMote(ctx, x, y, radius * 1.25 * scale, [255, 252, 240], brightness * 0.96);
  ctx.restore();
}

export function drawSimpleTopStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  brightness = 1,
  tint: [number, number, number] = CHAMPAGNE_GOLD
) {
  ctx.save();
  ctx.globalAlpha = brightness;
  drawMote(ctx, x, y, r * 4.6, tint, brightness * 0.58);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  const stops: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.38 : r;
    stops.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = rgba(i % 2 ? tint : PEARL, (i % 2 ? 0.65 : 0.98) * brightness);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(stops[i][0], stops[i][1]);
    ctx.lineTo(stops[(i + 1) % 10][0], stops[(i + 1) % 10][1]);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  drawGlint(ctx, x, y, r * 1.75, tint, 0.75 * brightness, 0.08);
  ctx.restore();
}
