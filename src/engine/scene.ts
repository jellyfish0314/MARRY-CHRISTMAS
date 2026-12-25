import {
  ceremonyClock,
  ceremonyRise,
  CHAMPAGNE_GOLD,
  clamp,
  computeLayout,
  CROWN_TONES,
  drawGlint,
  drawGlow,
  drawMote,
  FROST_WHITE,
  ICE_BLUE,
  KEEPSAKE_MAP,
  mix,
  PALETTE,
  PEARL,
  projectPoint,
  random,
  RGB,
  SceneBox,
  SceneState,
  smooth,
  spiralAt,
  TAU,
} from './constants';
import { drawFestivalGlow, drawSkyFire2D } from './fireworks';
import { drawGatheredStars, drawNearGalaxyStars, WinterSky } from './galaxy';
import { FrostHorizon } from './horizon';
import { drawKeepsake, drawSimpleTopStar, drawTopStarburst } from './keepsakes';
import { PhotonTree } from './photonTree';

function cometGrains(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  rgb: RGB,
  alpha: number,
  t: number,
  grains: Array<{ x: number; y: number; z: number; v: number; a: number }>,
  key: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  drawGlow(ctx, -width * 0.08, -length * 0.27, width * 0.52, length * 0.63, rgb, alpha * 0.16);
  for (let i = 0; i < 40; i++) {
    const grain = grains[(i * 13 + key) % grains.length];
    const p = (grain.x + t * (0.31 + 0.15 * grain.v)) % 1;
    const envelope = Math.pow(1 - p, 1.2);
    const braid = Math.sin(p * 4.1 + key * 0.19) * width * p * 0.44;
    const side = ((i % 3) - 1) * braid + (grain.y - 0.5) * width * (0.14 + p * 0.9);
    const yy = -length * (0.024 + p);
    const radius = (2.0 + 5.2 * Math.pow(grain.z, 2.6)) * (0.7 + envelope * 0.41);
    const light = alpha * (0.25 + 0.75 * grain.v) * (0.18 + 0.76 * envelope);
    const ink = i % 6 === 0 ? PEARL : rgb;
    drawMote(ctx, side, yy, radius, ink, light);
    if (i % 14 === 0 && p < 0.58) {
      drawGlint(ctx, side, yy, 3.2 + grain.z * 3.1, ink, light * 0.85, 0.22);
    }
  }
  drawMote(ctx, 0, 0, width * 1.24, rgb, alpha * 0.42);
  drawMote(ctx, 0, 0, 7 + width * 0.3, rgb, alpha);
  drawGlint(ctx, 0, 0, Math.max(5, width * 0.28), rgb, alpha * 0.88, 0.14);
  ctx.restore();
}

// Crisp luminous golden spiral helix ribbon matching Image 1 & 2!
function drawGoldenHelixRibbon(
  ctx: CanvasRenderingContext2D,
  b: SceneBox,
  s: SceneState,
  front: boolean,
  dust: Array<{ x: number; y: number; a: number; z: number; v: number }>
) {
  if (s.growth <= 0.01 || s.scatter > 0.92) return;
  const clock = ceremonyClock(s.growth);
  const rise = ceremonyRise(clock);
  const live = smooth(0.01, 0.12, clock) * (1 - smooth(0.02, 0.58, s.scatter || 0));
  if (live < 0.005) return;

  const unit = clamp(b.tall / 580, 0.68, 1.65);
  const steps = b.w < 640 ? 280 : 420;
  const maxStep = Math.floor(steps * rise);
  const goldGlow: RGB = [255, 198, 102];
  const whiteGold: RGB = [255, 246, 218];
  const hot = 1 - smooth(0.68, 0.90, clock);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Continuous luminous helix segments split cleanly into back vs front of tree
  const flushSegment = (pts: Array<{ x: number; y: number; d: number }>) => {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    const baseAlpha = live * (front ? 0.86 : 0.28);
    // Warm amber outer glow
    ctx.strokeStyle = `rgba(255,148,46,${(baseAlpha * 0.22).toFixed(3)})`;
    ctx.lineWidth = 5.4 * unit;
    ctx.stroke();
    // Rich champagne-gold filament
    ctx.strokeStyle = `rgba(255,196,98,${(baseAlpha * 0.64).toFixed(3)})`;
    ctx.lineWidth = 1.9 * unit;
    ctx.stroke();
    // Fine warm-white sparkle thread
    ctx.strokeStyle = `rgba(255,240,204,${(baseAlpha * 0.88).toFixed(3)})`;
    ctx.lineWidth = 0.9 * unit;
    ctx.stroke();
  };

  let segment: Array<{ x: number; y: number; d: number }> = [];
  for (let i = 0; i <= maxStep; i++) {
    const u = i / steps;
    const pt = spiralAt(b, u, s.angle);
    const isFront = pt.depth >= 0;
    if (isFront === front) {
      segment.push({ x: pt.x, y: pt.y, d: pt.depth });
    } else if (segment.length > 0) {
      flushSegment(segment);
      segment = [];
    }
  }
  if (segment.length > 0) flushSegment(segment);

  // Sparkling pinpoint jewel beads & delicate diamond flares along the sweeping bends
  const beadEvery = front ? 16 : 28;
  for (let i = 0; i <= maxStep; i += beadEvery) {
    const u = i / steps;
    const pt = spiralAt(b, u, s.angle);
    if ((pt.depth >= 0) !== front) continue;
    const d = dust[i % dust.length];
    const pulse = 0.52 + 0.48 * Math.pow(Math.sin(s.time * 1.9 + u * 36 + d.a), 2);
    const alpha = live * (front ? 0.88 : 0.30) * pulse;
    drawMote(ctx, pt.x, pt.y, (7.5 + 9.0 * d.z) * unit, goldGlow, alpha * 0.42);
    drawMote(ctx, pt.x, pt.y, (2.2 + 2.0 * d.v) * unit, whiteGold, alpha * 0.92);
    if (front && (i % 48 === 0 || pulse > 0.90)) {
      drawGlint(ctx, pt.x, pt.y, (5.5 + 6.5 * d.z) * unit, whiteGold, alpha * 0.88, 0.14);
    }
  }

  // Traveling luminous comet head during climbing ceremony
  if (front && hot > 0.01 && rise > 0.01 && rise < 0.995) {
    const head = spiralAt(b, rise, s.angle);
    const power = hot * live * (0.65 + 0.35 * smooth(-0.35, 0.15, head.depth));
    drawGlow(ctx, head.x, head.y, 44 * unit, 40 * unit, goldGlow, power * 0.65);
    drawGlow(ctx, head.x, head.y, 68 * unit, 3.5 * unit, whiteGold, power * 0.85);
    drawSimpleTopStar(ctx, head.x, head.y, 14 * unit, power, whiteGold);
  }

  ctx.restore();
}

export class FrostTreeScene {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private airCanvas: HTMLCanvasElement;
  private airCtx: CanvasRenderingContext2D;
  private horizon: FrostHorizon;
  public photon: PhotonTree;
  public box: SceneBox;
  private ratio = 1;
  private dust: Array<{ x: number; y: number; a: number; z: number; v: number }>;
  private streaks: Array<{ x: number; y: number; a: number; z: number; v: number }>;
  private lastTime = 0;
  private skyClock = 0;
  private flow: SceneState['flow'] = null;

  constructor(bgCanvas: HTMLCanvasElement, treeCanvas: HTMLCanvasElement, airCanvas: HTMLCanvasElement) {
    this.bgCanvas = bgCanvas;
    this.bgCtx = bgCanvas.getContext('2d', { alpha: false })!;
    this.airCanvas = airCanvas;
    this.airCtx = airCanvas.getContext('2d')!;
    this.horizon = new FrostHorizon();
    this.photon = new PhotonTree(treeCanvas);
    this.box = computeLayout(1280, 720);

    const rand = random(31224);
    this.dust = Array.from({ length: 120 }, () => ({
      x: rand(),
      y: rand(),
      a: rand() * TAU,
      z: rand(),
      v: rand(),
    }));
    this.streaks = Array.from({ length: 96 }, () => ({
      x: rand(),
      y: rand(),
      a: rand() * TAU,
      z: rand(),
      v: rand(),
    }));
  }

  resize(w: number, h: number, ratio = 1) {
    this.box = computeLayout(w, h);
    this.box.xScale = Math.min(1, (w * 0.42) / (this.box.tall * Math.max(0.32, this.photon.maxSkirt) * 1.15));
    this.ratio = ratio;
    const pw = Math.max(1, Math.round(w * ratio));
    const ph = Math.max(1, Math.round(h * ratio));
    this.bgCanvas.width = pw;
    this.bgCanvas.height = ph;
    this.photon.resize(pw, ph);
    this.airCanvas.width = pw;
    this.airCanvas.height = ph;
  }

  private drawDyeRain(ctx: CanvasRenderingContext2D, b: SceneBox, s: SceneState) {
    for (const d of s.drops) {
      const age = s.time - d.time;
      if (age < 0 || age > 2.6) continue;
      const rgb = PALETTE[d.color].rgb;
      const x = b.cx + (d.side || 0) * b.tall * 0.14;
      const y = b.top + d.y * b.tall;
      const fromX = d.from.x * b.w;
      const fromY = d.from.y * b.h;
      const distance = Math.hypot(fromX - x, fromY - y);
      const flight = clamp(distance / b.tall, 0.08, 0.52);
      const bend = Math.min(distance * 0.2, b.tall * 0.095);

      if (age < flight + 0.05) {
        const u = clamp(age / flight);
        const handoff = smooth(0, 0.1, u) * (1 - smooth(0.75, 1, u));
        const atX = mix(fromX, x, u);
        const atY = mix(fromY, y, u) - Math.sin(Math.PI * u) * bend;
        const tangent = -Math.atan2(x - fromX, y - fromY - Math.cos(u * Math.PI) * bend * Math.PI);
        cometGrains(ctx, atX, atY, tangent, 36 + Math.min(68, distance * 0.24), 19, rgb, handoff, s.time, this.streaks, d.seed);
      }

      const landed = age - flight;
      if (landed < 0) continue;
      const flash = smooth(0, 0.09, landed) * (1 - smooth(0.15, 0.65, landed));
      drawMote(ctx, x, y, b.tall * 0.11, rgb, flash * 0.85);
      drawGlint(ctx, x, y, b.tall * 0.036, PEARL, flash * 0.92, 0.18);

      for (let i = 0; i < 64; i++) {
        const grain = this.streaks[(i + d.seed) % this.streaks.length];
        const t = (landed - grain.x * 0.36) / (0.95 + grain.z * 1.0);
        if (t <= 0 || t >= 1) continue;
        const up = i % 3 === 0;
        const span = up ? 0.08 + 0.48 * d.y : 0.14 + (1 - d.y) * 0.45;
        const level = clamp(d.y + (up ? -1 : 1) * span * t, 0.06, 0.98);
        const a = (i % 3) * 0.38 + (d.side || 0) * 0.8 + t * (5.6 + 2.0 * grain.v);
        const radius = b.tall * (0.048 + 0.30 * level) * (1 + (grain.y - 0.4) * 0.26);
        const settle = smooth(0.02, 0.32, t);
        const gx = mix(x, b.cx + Math.sin(a) * radius, settle);
        const gy = mix(y, b.top + level * b.tall + Math.cos(a) * radius * 0.2, settle);
        const v = (0.5 + grain.v * 0.65) * smooth(0, 0.14, t) * (1 - smooth(0.56, 1, t));
        drawMote(ctx, gx, gy, 2.8 + grain.z * grain.z * 7.8, i % 6 === 0 ? PEARL : rgb, v);
        if (i % 14 === 0) drawGlint(ctx, gx, gy, 5.2, rgb, v * 0.8, -0.26);
      }
    }
  }

  private drawStarBurstWave(ctx: CanvasRenderingContext2D, b: SceneBox, s: SceneState) {
    if (!s.crown || s.scatter > 0.85) return;
    const toneRgb = CROWN_TONES.find((t) => t.id === s.tone)?.rgb || FROST_WHITE;
    const age = s.time - s.crown.time;
    if (age < 0 || age > 4.2 || s.motion < 0.5) return;
    const alive = (1 - smooth(0.02, 0.55, s.scatter || 0)) * (1 - smooth(2.6, 4.2, age));
    if (alive < 0.01) return;

    const unit = clamp(b.tall / 620, 0.65, 1.55);
    const count = b.w < 640 ? 110 : 190;
    for (let k = 0; k < count; k++) {
      const p = this.dust[k % this.dust.length];
      const f = this.dust[(k * 29 + 5) % this.dust.length];
      const t = age - 0.16 * p.v;
      const life = 1.4 + f.z * 1.9;
      if (t <= 0 || t >= life) continue;
      const a = k * 2.39996 + 0.3 * p.z;
      const r = (0.045 + 0.34 * f.y) * (1 - Math.exp(-2.3 * t));
      const xx = b.cx + Math.cos(a) * r * b.tall * (b.xScale || 1);
      const yy = b.top + (Math.sin(a) * r * 0.78 + 0.058 * Math.pow(t, 1.75)) * b.tall;
      const light = alive * smooth(0, 0.12, t) * (1 - smooth(0.4, 1, t / life));
      const ink: RGB = k % 5 === 0 ? PEARL : k % 3 === 0 ? toneRgb : k % 2 === 0 ? ICE_BLUE : CHAMPAGNE_GOLD;
      drawMote(ctx, xx, yy, unit * (3.2 + 8.5 * Math.pow(p.x, 3)), ink, light);
      if (k % 22 === 0) drawGlint(ctx, xx, yy, unit * 8.5, ink, light, 0.24);
    }
  }

  draw(state: SceneState) {
    const dt = Math.min(0.1, Math.max(0, state.time - (this.lastTime || state.time)));
    this.lastTime = state.time;
    this.skyClock = state.scatter > 0 ? this.skyClock + dt * state.motion : 0;
    const s: SceneState = { ...state, skyTime: this.skyClock };
    s.flow = this.flow = WinterSky.advance(this.flow, s, dt);

    const b = this.box;
    b.spread = 0.90 + 0.18 * smooth(0.04, 0.95, s.growth);

    // 1. Background Canvas: Pitch-black sky + Golden Horizon Beam + WebGL glittering floor + perspective snowflakes
    this.bgCtx.save();
    this.bgCtx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    this.horizon.drawBackground(this.bgCtx, b, s);
    if (s.crown) {
      drawFestivalGlow(
        this.bgCtx,
        b,
        s,
        s.time - s.crown.time,
        Boolean(this.photon.gl && this.photon.fireField)
      );
    }
    drawGoldenHelixRibbon(this.bgCtx, b, s, false, this.dust);
    this.bgCtx.restore();

    // 2. WebGL Tree + Fireworks + Snowfall + Galaxy Scatter Canvas
    this.photon.render(b, s);

    // 3. Air Foreground Canvas: Crisp golden helix front + ornaments + starburst snowflake halo + pointer trail
    const ctx = this.airCtx;
    ctx.save();
    ctx.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    ctx.clearRect(0, 0, b.w, b.h);

    // Canvas2D fallback for manual fireworks if WebGL fireField is unavailable
    if (!this.photon.gl || !this.photon.fireField) {
      ctx.globalCompositeOperation = 'lighter';
      for (const fire of s.fires) {
        drawSkyFire2D(ctx, b, s, fire);
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // Galaxy foreground glow & interactive ribbon burst
    if (s.scatter > 0.08) {
      drawNearGalaxyStars(ctx, b, s, this.photon.skyOrbits);
    }
    if (s.flow) {
      drawGatheredStars(ctx, b, s, this.streaks);
    }

    // Front half of crisp golden spiral helix
    drawGoldenHelixRibbon(ctx, b, s, true, this.dust);

    // Interactive color dye comets & splash spirals
    ctx.globalCompositeOperation = 'lighter';
    this.drawDyeRain(ctx, b, s);
    this.drawStarBurstWave(ctx, b, s);

    // Star topper with billowing white-silver core & 124 orbiting snowflake crystals (Image 1!)
    // Remains invisible until particles condense and golden helix climbs near apex
    const toneRgb = CROWN_TONES.find((v) => v.id === s.tone)?.rgb || FROST_WHITE;
    const bloomProgress = smooth(0.58, 0.94, s.growth);
    const starVis = (1 - smooth(0.02, 0.65, s.scatter || 0)) * smooth(0.56, 0.72, s.growth);
    const unit = clamp(b.tall / 540, 0.7, 1.48);
    const haloPulse = s.crown
      ? Math.exp(-Math.max(0, s.time - s.crown.time) * 1.1) * 0.55 + Math.sin(s.time * 1.15) * 0.06
      : 0;
    drawTopStarburst(ctx, b.cx, b.top, 22 * unit, starVis, toneRgb, s.time, haloPulse, bloomProgress);

    // Keepsakes & glowing wireframe ornaments (gifts, snowman, balloon, snowflakes, bells, bows...)
    ctx.globalCompositeOperation = 'source-over';
    const ornamentFade = 1 - smooth(0.04, 0.58, s.scatter || 0);
    if (ornamentFade > 0.02) {
      const projected = s.ornaments.map((o, idx) => ({
        o,
        idx,
        pt: projectPoint(b, o.x, o.y, o.z, s.angle),
      }));
      // Sort back-to-front by Z depth so foreground gifts/snowman cleanly overlap background ones
      projected.sort((a, z) => a.pt.z - z.pt.z);

      for (const { o, idx, pt } of projected) {
        const age = s.time - (o.time ?? -10);
        if (age < 0) continue;
        const u = clamp(age / (o.duration || 0.75));
        const ease = smooth(0, 1, u);
        const spec = KEEPSAKE_MAP.get(o.id);
        const hue = spec?.rgb || ICE_BLUE;

        let drawX = pt.x;
        let drawY = pt.y;
        if (o.from && u < 1) {
          const sx = o.from.x * b.w;
          const sy = o.from.y * b.h;
          drawX = mix(sx, pt.x, ease);
          drawY = mix(sy, pt.y, ease) - Math.sin(Math.PI * u) * b.tall * 0.09;
          drawMote(ctx, drawX, drawY, 24 * unit, hue, Math.sin(Math.PI * u) * 0.85);
        }

        const depth = smooth(-0.28, 0.32, pt.z);
        const opacity = ornamentFade * (0.42 + 0.58 * depth) * smooth(0.05, 0.65, u);
        const baseR = clamp(b.tall * 0.024, 10, 20) * (o.scale ?? 1);
        const size = baseR * (0.76 + 0.34 * depth);
        const sway =
          o.id === 'balloon'
            ? Math.sin(s.time * 1.15 + idx) * 0.1
            : o.id === 'snowman'
              ? Math.sin(s.time * 0.9 + idx) * 0.03
              : Math.sin(s.time * 0.68 + o.y * 24 + idx) * 0.065;
        const floatY = o.id === 'balloon' ? Math.sin(s.time * 1.3 + idx) * 4.5 * unit : 0;

        drawKeepsake(ctx, drawX, drawY + floatY, size, o.id, opacity, sway);

        // Placement sparkle arrival burst
        if (o.from && age < 1.15) {
          const burst = smooth(0, 0.14, age) * (1 - smooth(0.28, 1.1, age));
          drawGlint(ctx, drawX, drawY, size * 1.4, PEARL, burst * 0.9, 0.15);
          for (let j = 0; j < 6; j++) {
            const ang = idx + (TAU * j) / 6;
            const spread = age * 28 * unit;
            drawMote(
              ctx,
              drawX + Math.cos(ang) * spread,
              drawY + Math.sin(ang) * spread * 0.72,
              4.2 * unit,
              hue,
              burst * 0.8
            );
          }
        }
      }
    }

    // Hover preview ghost when in decorate mode
    if (s.hoverOrnament && ornamentFade > 0.3) {
      drawKeepsake(
        ctx,
        s.hoverOrnament.x,
        s.hoverOrnament.y,
        clamp(b.tall * 0.024, 10, 20),
        s.hoverOrnament.id,
        0.52,
        Math.sin(s.time * 1.8) * 0.05
      );
    }

    // Sparkling pointer trail
    ctx.globalCompositeOperation = 'lighter';
    for (const dot of s.trail) {
      const age = s.time - dot.time;
      if (age < 0 || age > 0.48) continue;
      const life = 1 - age / 0.48;
      drawMote(
        ctx,
        dot.x + Math.sin(dot.phase + age * 5) * age * 9,
        dot.y + age * age * 26,
        (2.8 + dot.size * 4.2) * life,
        dot.rgb,
        life * 0.85
      );
    }

    ctx.restore();
  }
}
