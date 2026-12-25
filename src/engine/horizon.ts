import {
  ceremonyClock,
  CHAMPAGNE_GOLD,
  clamp,
  createCanvasLayer,
  drawGlint,
  drawGlow,
  drawMote,
  FROST_WHITE,
  ICE_BLUE,
  PALETTE,
  random,
  RGB,
  SceneBox,
  SceneState,
  smooth,
  TAU,
} from './constants';
import { getSnowflakeSprite } from './keepsakes';

const GRAIN_VERTEX = `
  precision highp float;
  attribute vec4 seed;
  uniform vec4 view, clock, orbit;
  uniform float ratio;
  uniform vec3 pigment;
  varying vec3 color;
  varying float flare, defocus;
  void main() {
    float wind = fract(seed.x * 3.0);
    float band = floor(seed.x * 3.0);
    float sheet = 1. - step(.355, wind);
    float radius = 2.65 * pow(max(0., (wind - .355) / .645), .64) + .022;
    float gather = clock.z * (.42 + .32 * seed.w);
    float a = seed.y * 6.2831853 + orbit.x + gather * 1.32;
    vec2 uv = radius * vec2(cos(a), sin(a)) * (1. - gather);

    float f = clock.x;
    if (sheet > .5) {
      float width = clamp(view.x / view.y, .74, 1.85);
      float u = (seed.y - .5) * 2.55 * width + sin(f * .22 + seed.w * 2.) * .04;
      float path = .085 * sin(u * 4.7 / width + band * 2.36 + f * .25) + .03 * cos(u * 10.5 + f * .21);
      float v = (wind / .355 - .5) * 2.;
      float z = -.10 + .34 * band + path + .09 * v * (abs(v) * .91 + .1) + .032 * (seed.w - .5);
      float angle = orbit.x + gather * 1.32;
      float c = cos(angle), d = sin(angle);
      uv = vec2(c * u - d * z, c * z + d * u) * (1. - gather);
      radius = length(uv);
      a = u * 2.;
    }
    float k = 1. / max(.12, 1. - uv.y * .61);
    float phase = 6.28 * seed.w;
    float swirl = radius * 14. - f * .48 + sin(a * 3. + f * .19) * 1.83;
    float roll = sin(uv.x * 6.2 + uv.y * 8. - f * .38) + .7 * sin(uv.y * 23. - uv.x * 4.8 + f * .27);
    float lip = sin(swirl + roll * .66);
    float shock = exp(-pow(abs(radius - orbit.z) * 13., 2.)) * orbit.w;
    float relief = (.008 * roll + .007 * lip) * (1. - .61 * sheet) + .006 * seed.z - .028 * shock;
    vec2 p = vec2(view.z, view.w) + vec2(uv.x, .185 * uv.y + .018 - relief) * orbit.y * k;
    gl_Position = vec4(p.x / view.x * 2. - 1., 1. - p.y / view.y * 2., 0., 1.);
    float horizonNorm = view.w / view.y - .035;
    float fade = (1. - smoothstep(1.96, 2.68, radius)) * smoothstep(horizonNorm - .02, horizonNorm + .06, p.y / view.y);
    float crest = smoothstep(.50, 1., lip);
    float ice = smoothstep(.66, 1., cos(uv.y * 38. + roll * 2. - f * .32));
    float lane = exp(-abs(uv.x) * 5.8) * (.45 + .55 * sin(uv.y * 74. + roll * 4. + f * .42));
    float pulse = .5 + .5 * sin(f * (.66 + 1.78 * seed.z) + phase * 13.);
    float twinkle = pow(pulse, 6.);
    float glint = pow(seed.z, 15.);
    float nearEye = smoothstep(.48, 1.7, k);
    float warm = clamp(.14 + .52 * crest + .42 * lane + gather + shock - .24 * ice, 0., 1.);
    if (sheet > .5) warm = clamp(.02 + mod(band, 2.) * .92 + .18 * crest + .30 * lane + .22 * shock + gather, 0., 1.);
    vec3 frostBlue = vec3(.38, .78, 1.0);
    vec3 champagne = vec3(1.0, .70, .28);
    vec3 hue = mix(frostBlue, champagne, warm);
    hue = mix(hue, pigment, step(.72, seed.w) * .42 * lane);
    hue += vec3(.18, .22, .26) * twinkle;
    float flux = .10 + .28 * ice + .42 * crest + .34 * lane + .66 * shock + .18 * gather;
    float pool = .44 + .56 * sin(uv.x * 7.1 + f * .34 + band);
    if (sheet > .5) flux = (.12 + .22 * pool + .18 * twinkle + .32 * shock + .10 * gather) * (.76 + .62 * nearEye);
    defocus = step(.984, seed.z) * smoothstep(.80, 1.48, k);
    color = hue * fade * flux * (.60 + .86 * twinkle + glint * 0.95) * (.78 + .82 * nearEye) * clock.w;
    flare = step(.958, seed.z);
    float size = (.78 + seed.w * .78 + glint * 1.0) * (.48 + 1.20 * nearEye) * ratio;
    gl_PointSize = max(1., size * (1. + flare * (3.1 + twinkle * 2.6) + defocus * 3.2));
    color *= min(1., size * size);
  }
`;

const LENS_FRAGMENT = `
  precision mediump float;
  varying vec3 color;
  varying float flare, defocus;
  void main() {
    vec2 pt = gl_PointCoord * 2. - 1.;
    float r = dot(pt, pt);
    float light = mix(max(0., 1. - r), exp(-r * 44.) * 1.7 + .32 * exp(-r * 5.), flare);
    float bokeh = .16 * (1. - smoothstep(.18, .66, r)) + .05 * exp(-r * 2.7);
    light = mix(light, bokeh, defocus);
    gl_FragColor = vec4(color * light, clamp(max(color.r, max(color.g, color.b)) * light, 0., 1.));
  }
`;

export class FrostHorizon {
  private glCanvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private dust: Array<[number, number, number, number]>;
  private flakes: Array<{
    x: number;
    z: number;
    size: number;
    variant: number;
    isGold: boolean;
    phase: number;
    bokeh: boolean;
  }>;

  constructor() {
    this.glCanvas = createCanvasLayer(1, 1);
    const rng = random(88244);
    this.dust = Array.from({ length: 1400 }, () => [rng(), rng(), rng(), rng()]);
    // Bright crisp icy-blue perspective snowflakes & glowing frost ripples across dark floor
    this.flakes = Array.from({ length: 148 }, (_, i) => ({
      x: (rng() - 0.5) * 3.1,
      z: -0.35 + rng() * 1.48,
      size: 0.44 + Math.pow(rng(), 1.75) * 1.38,
      variant: i % 4,
      isGold: rng() < 0.22,
      phase: rng() * TAU,
      bokeh: rng() < 0.22,
    })).sort((a, b) => a.z - b.z);
    this.initGL();
  }

  private initGL() {
    try {
      const gl = this.glCanvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
      });
      if (!gl) return;
      const program = gl.createProgram()!;
      for (const [type, src] of [
        [gl.VERTEX_SHADER, GRAIN_VERTEX],
        [gl.FRAGMENT_SHADER, LENS_FRAGMENT],
      ] as Array<[number, string]>) {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader) || 'Horizon shader compile error');
        }
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Horizon link error');
      }
      gl.useProgram(program);
      this.program = program;
      this.uniforms = {
        view: gl.getUniformLocation(program, 'view'),
        clock: gl.getUniformLocation(program, 'clock'),
        orbit: gl.getUniformLocation(program, 'orbit'),
        pigment: gl.getUniformLocation(program, 'pigment'),
        ratio: gl.getUniformLocation(program, 'ratio'),
      };
      const rng = random(403500);
      const count = 110000;
      const points = Float32Array.from({ length: count * 4 }, rng);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      const seedLoc = gl.getAttribLocation(program, 'seed');
      gl.enableVertexAttribArray(seedLoc);
      gl.vertexAttribPointer(seedLoc, 4, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      this.gl = gl;
    } catch {
      this.gl = null;
    }
  }

  drawBackground(ctx: CanvasRenderingContext2D, b: SceneBox, s: SceneState) {
    const { w, h, cx, base, tall, camera } = b;
    const t = s.time * (s.motion || 1);
    const at = ceremonyClock(s.growth) * 9;
    const awaken = smooth(0.0, 0.24, s.growth);
    const gain = 1 - 0.90 * (s.scatter || 0);
    const pull = smooth(0, 1.34, at) * (1 - smooth(1.43, 3.2, at));
    const surge = smooth(5.8, 6.8, at) * (1 - smooth(7.4, 8.5, at));
    const ring = 0.12 + 1.98 * smooth(6.4, 8.4, at);
    const hue: RGB = PALETTE[s.drops[s.drops.length - 1]?.color]?.rgb || ICE_BLUE;

    // 1. Pure pitch-black obsidian abyss matching Image 1 strictly
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // Subtle deep quiet stars floating in pitch black (visible softly even on Welcome screen!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 110; i++) {
      const [sx, sy, sz, sp] = this.dust[i];
      const px = sx * w;
      const py = sy * (base - h * 0.04);
      if (py < 0) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * (0.32 + 0.9 * sz) + sp * 42);
      const lum = (0.06 + 0.36 * Math.pow(pulse, 4)) * gain * (0.45 + 0.55 * awaken);
      const starHue: RGB = i % 4 === 0 ? CHAMPAGNE_GOLD : FROST_WHITE;
      drawMote(ctx, px, py, 2.0 + Math.pow(sz, 3) * 4.8, starHue, lum);
    }

    // 2. Soft Warm Amber Atmospheric Horizon Mist (matching Image 3 — no harsh laser line!)
    const horizonY = base - tall * 0.125;
    const beamAlpha = gain * (0.06 + 0.94 * smooth(0.01, 0.24, s.growth));
    const beamSpan = w * (0.24 + 0.76 * smooth(0.0, 0.30, s.growth));
    if (beamAlpha > 0.02 && horizonY > 0 && horizonY < h) {
      drawGlow(ctx, cx, horizonY, beamSpan * 0.62, tall * 0.036, [196, 114, 42], beamAlpha * 0.34);
      drawGlow(ctx, cx, horizonY, beamSpan * 0.46, tall * 0.011, [242, 168, 78], beamAlpha * 0.38);
      drawGlow(ctx, cx, horizonY, beamSpan * 0.30, tall * 0.004, [255, 206, 128], beamAlpha * 0.28);
    }

    // 3. Dark Mirror Crystal Floor dotted with distinct icy-blue snowflakes & warm amber glitter sparks
    const floorLight = gain * (0.08 + 0.92 * smooth(0.0, 0.32, s.growth));
    if (base < h + tall * 0.25 && floorLight > 0.02) {
      const light = floorLight * (1 - 0.55 * (camera?.rise || 0) * (camera?.weight || 0));
      drawGlow(ctx, cx, base + tall * 0.03, tall * 0.42, tall * 0.036, [224, 148, 62], light * (0.10 + 0.08 * pull + 0.10 * surge));
      drawGlow(ctx, cx, base + tall * 0.12, tall * 0.38, tall * 0.11, [72, 148, 198], light * 0.07);

      let usedGL = false;
      if (this.gl && !this.gl.isContextLost()) {
        const gl = this.gl;
        const scale = clamp(ctx.canvas.width / w, 0.75, 1.4);
        const pw = Math.round(w * scale);
        const ph = Math.round(h * scale);
        const strip = Math.max(1, Math.round(0.45 * ph));
        if (this.glCanvas.width !== pw || this.glCanvas.height !== strip) {
          this.glCanvas.width = pw;
          this.glCanvas.height = strip;
        }
        gl.viewport(0, 0, pw, ph);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform4f(this.uniforms.view, w, h, cx, base);
        gl.uniform4f(this.uniforms.clock, t, 0, pull, light);
        gl.uniform4f(this.uniforms.orbit, camera?.yaw || 0, tall, ring, surge);
        gl.uniform1f(this.uniforms.ratio, scale * clamp(h / 800, 0.76, 1.25));
        gl.uniform3f(this.uniforms.pigment, hue[0] / 255, hue[1] / 255, hue[2] / 255);
        const drawCount = Math.floor(clamp((w / h) * 48000, 38000, 76000));
        gl.drawArrays(gl.POINTS, 0, drawCount);
        const range = (h * strip) / ph;
        ctx.drawImage(this.glCanvas, 0, h - range, w, range);
        usedGL = true;
      }

      if (!usedGL) {
        const yaw = (camera?.yaw || 0) + pull * 0.7;
        const cs = Math.cos(yaw);
        const sn = Math.sin(yaw);
        for (let i = 0; i < this.dust.length; i++) {
          const [x, y, z, p] = this.dust[i];
          const a = y * TAU + yaw;
          const r = (0.06 + 1.55 * x) * (1 - pull * (0.35 + 0.3 * z));
          const forward = r * Math.sin(a);
          const side = r * Math.cos(a);
          const k = tall / Math.max(0.15, 1 - 0.56 * forward);
          const shock = surge * Math.exp(-Math.pow(r - ring, 2) * 110);
          const px = cx + (cs * side - sn * forward * 0.1) * k;
          const py = base + k * (0.02 + 0.18 * forward + 0.01 * Math.sin(r * 16 + a * 2 - t * 0.4) - 0.025 * shock);
          if (px < 0 || px > w || py > h || py < horizonY) continue;
          const strength = 0.34 + 0.56 * Math.pow(Math.sin(t * 0.7 + p * 39), 6) + shock * 0.48;
          drawMote(
            ctx,
            px,
            py,
            (2.2 + Math.pow(z, 3) * 7.8 + shock * 2) * (k / tall),
            p > 0.56 ? CHAMPAGNE_GOLD : ICE_BLUE,
            light * strength
          );
        }
      }

      // 4. Flat perspective luminous icy-blue snowflakes & white-cyan bokeh pools (Image 1!)
      const yaw = (camera?.yaw || 0) * 0.5 + (s.angle || 0) * 0.25;
      const cs = Math.cos(yaw * 0.22);
      const sn = Math.sin(yaw * 0.22);
      const unit = clamp(tall / 540, 0.68, 1.48);
      for (const f of this.flakes) {
        const rx = f.x * cs - f.z * sn * 0.2;
        const rz = f.z;
        const k = 1 / Math.max(0.28, 1 - rz * 0.48);
        const px = cx + rx * tall * 0.62 * k;
        const py = base + tall * (0.015 + rz * 0.16) * k;
        if (px < -60 || px > w + 60 || py < horizonY + 2 || py > h + 30) continue;
        const depth = clamp((rz + 0.35) / 1.48);
        const pulse = 0.55 + 0.45 * Math.sin(t * 1.1 + f.phase);
        const alpha = light * (0.42 + depth * 0.58) * pulse;
        const sz = f.size * 30 * unit * (0.50 + 0.90 * depth);
        if (f.bokeh) {
          drawGlow(ctx, px, py, sz * 0.96, sz * 0.16, f.isGold ? [255, 188, 92] : [132, 212, 255], alpha * 0.56);
          drawGlow(ctx, px, py, sz * 0.42, sz * 0.08, f.isGold ? [255, 228, 162] : [224, 246, 255], alpha * 0.68);
        } else {
          const sprite = getSnowflakeSprite(f.variant, f.isGold ? [255, 206, 118] : [148, 222, 255]);
          ctx.save();
          ctx.translate(px, py);
          ctx.scale(1, 0.27 + 0.07 * depth);
          ctx.rotate(f.phase + t * 0.02);
          ctx.globalAlpha = clamp(alpha * 0.96);
          ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
          if (pulse > 0.78 && !f.isGold && depth > 0.42) {
            drawGlint(ctx, px, py, sz * 0.24, FROST_WHITE, alpha * (pulse - 0.68) * 2.2, 0.08);
          }
        }
      }
    }

    ctx.restore();
  }
}
