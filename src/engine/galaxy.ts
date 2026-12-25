import {
  CHAMPAGNE_GOLD,
  clamp,
  drawGlint,
  drawGlow,
  drawMote,
  ICE_BLUE,
  mix,
  PALETTE,
  PEARL,
  random,
  RGB,
  SceneBox,
  SceneState,
  smooth,
  TAU,
  TideState,
} from './constants';

export interface GalaxyCamera {
  t: number;
  turn: number;
  tilt: number;
  roll: number;
  phone: number;
  x: number;
  y: number;
}

export interface GalaxyPointOut {
  x: number;
  y: number;
  depth: number;
  r: number;
  k: number;
}

export const GALAXY_EXTRA = 52000;

export const WinterSky = {
  extra: GALAXY_EXTRA,

  create(count: number): Float32Array {
    const rng = random(612242);
    const jitter = () => rng() + rng() + rng() + rng() - 2;
    const cloud = new Float32Array(count * 4);
    const knots = Array.from({ length: 120 }, () => {
      const r = 0.062 + 0.70 * Math.pow(rng(), 0.83);
      const a = rng() * TAU;
      return [r, a, jitter() * 0.027, 0.007 + 0.065 * rng() * rng(), rng()];
    });

    for (let n = 0; n < count; n++) {
      const i = n * 4;
      const fine = n >= count - GALAXY_EXTRA;
      let r: number;
      let a: number;
      let z: number;
      let group: number;
      const u = rng();

      if (u < (fine ? 0.025 : 0.30)) {
        r = 0.025 + 0.99 * Math.sqrt(rng());
        a = TAU * rng();
        z = jitter() * 0.65;
        group = -0.2 - rng();
      } else if (u < (fine ? 0.095 : 0.335)) {
        r = 0.002 + 0.174 * Math.pow(rng(), 1.43);
        a = TAU * rng();
        z = jitter() * (0.007 + 0.17 * r);
        group = 1.5;
      } else {
        if (u < (fine ? 0.37 : 0.46)) {
          r = 0.017 + 0.78 * Math.pow(rng(), 1.18);
          const strand = Math.floor(rng() * 13);
          const side = rng() < 0.48 ? 0 : 3.37;
          const curve = Math.sin(10 * r + 0.18 * strand);
          a =
            side -
            3.91 +
            0.11 * curve +
            0.28 * Math.sin(strand * 3.6 + r * 2) +
            jitter() * (0.034 + 0.012 * (strand % 5));
          z = (0.003 + 0.011 * rng()) * jitter() + 0.01 * Math.cos(strand * 3.4 + 0.6 + 23 * r);
          group = 0.34 + 0.66 * rng();
        } else if (u < (fine ? 0.69 : 0.71)) {
          const [radius, az, height, scale, family] =
            knots[Math.floor(rng() * knots.length)];
          const wide = 0.45 + rng();
          r = Math.abs(radius + jitter() * scale * wide);
          a = az + (jitter() * scale * wide * 1.93) / (radius + 0.065);
          z = height + jitter() * (0.007 + 0.26 * scale) * wide;
          group = family;
        } else {
          r = 0.02 + 0.86 * Math.pow(rng(), 0.8);
          const band = Math.floor(rng() * 7);
          a = band * 2.39996 + 0.19 * Math.sin(3.7 * band + r * 9) + jitter() * (0.095 + 0.14 * rng());
          if (rng() < 0.41) a = rng() * TAU;
          z = jitter() * (0.016 + 0.135 * Math.pow(rng(), 3));
          group = rng();
        }
        a += 2.65 * Math.log(1 + r * 4.25);
        const slope =
          0.016 * Math.sin(3 * a + 12 * r) +
          0.013 * Math.cos(6 * a - 7 * r) +
          0.009 * Math.sin(11 * a + 16 * r);
        z += slope + 0.006 * Math.sin(24 * a + 47 * r) + 0.003 * Math.cos(73 * a - 16 * r);
        r += 0.012 * Math.sin(4 * a + 11 * r) * Math.min(1, r * 14);
      }
      cloud[i] = r;
      cloud[i + 1] = a;
      cloud[i + 2] = z;
      cloud[i + 3] = group;
    }
    return cloud;
  },

  fineSeeds(count = GALAXY_EXTRA): Float32Array {
    const values = new Float32Array(count * 8);
    const r = random(118338);
    for (let i = 0; i < values.length; i++) values[i] = r();
    return values;
  },

  view(box: SceneBox, state: SceneState): GalaxyCamera {
    const turn = state.skyTurn || 0;
    const t = state.skyTime || 0;
    const phone = clamp((1.17 - box.w / box.h) / 0.65);
    const tilt = 0.26 + 0.10 * Math.sin(turn * 0.87 + 0.087 * t) + 0.04 * phone;
    const roll = -0.38 - 0.22 * phone + 0.20 * Math.sin(0.95 * turn + 0.105 * t);
    return {
      t,
      turn,
      tilt,
      roll,
      phone,
      x: 0.48 + 0.03 * Math.sin(turn + 0.08 * t),
      y: 0.40 + 0.025 * Math.sin(0.11 * t - 0.7 * turn),
    };
  },

  project(
    box: SceneBox,
    cam: GalaxyCamera,
    cloud: Float32Array,
    i: number,
    out: GalaxyPointOut
  ): GalaxyPointOut {
    const r = cloud[i];
    const h = cloud[i + 2];
    const group = cloud[i + 3];
    const speed = group < 0 ? 0.033 + 0.036 * (1 + group) : 0.069 + 0.153 / (1 + 5.7 * r);
    const phase =
      group < 0 ? cam.t * speed : 0.097 * cam.t + (speed - 0.097) * 6 * Math.sin(cam.t / 6);
    const a = cloud[i + 1] - cam.turn * (group < 0 ? 0.51 + 0.46 * (1 + group) : 1) - phase;
    const u = r * Math.cos(a);
    const d = r * Math.sin(a);
    const scl = 1 / (1 - 0.32 * d);
    const x = u * scl;
    out.x = (cam.x + x * (1 + 0.52 * cam.phone)) * box.w;
    out.y = (cam.y + (d * cam.tilt + h + u * cam.roll) * scl) * box.h;
    out.depth = d;
    out.r = r;
    out.k = group;
    return out;
  },

  advance(field: TideState | null | undefined, state: SceneState, dt: number): TideState | null {
    const input = state.tide;
    if (!state.expanded || !input) return null;
    const f: TideState =
      field || {
        x: input.x,
        y: input.y,
        ox: input.x,
        oy: input.y,
        age: 4,
        power: 0,
        held: false,
        hover: 0,
      };
    const ease = 1 - Math.exp(-dt * 26);
    if (input.held && !f.held) {
      f.ox = f.x = input.x;
      f.oy = f.y = input.y;
      f.power = 0;
      f.age = 4;
    }
    if (!input.held && f.held) {
      f.age = 0;
      f.pulse = f.power;
    }
    f.held = input.held;
    f.hover = mix(f.hover, input.active ? 1 : 0, 1 - Math.exp(-dt * 10));
    if (f.held || (f.age > 1.18 && input.active)) {
      f.x = mix(f.x, input.x, ease);
      f.y = mix(f.y, input.y, ease);
    }
    if (f.held) f.power = mix(f.power, 1, 1 - Math.exp(-dt * 5.7));
    else {
      f.age += dt;
      f.power = (f.pulse || 0) * (1 - smooth(0, 0.8, f.age));
    }
    f.wave = (f.pulse || 0) * smooth(0, 0.14, f.age) * (1 - smooth(0.24, 1.19, f.age));
    f.lift = state.motion * smooth(0.36, 0.96, state.scatter);
    return f;
  },

  bend(
    b: SceneBox,
    f: TideState | null | undefined,
    pt: { x: number; y: number },
    seed: number,
    phase: number
  ) {
    if (!f || (f.power < 0.001 && (f.wave || 0) < 0.001)) return;
    const span = Math.min(b.h, b.w * 1.12);
    const dx = pt.x - f.ox;
    const dy = pt.y - f.oy;
    const local = 1 - smooth(0.018, 0.43, Math.hypot(dx, dy) / span);
    const k = (0.18 + 0.82 * local) * (f.lift || 0);
    const pull = f.power * k;
    const blast = (f.wave || 0) * k;
    const a = phase * TAU + 3.6 * pull;
    const arm = span * (0.008 + 0.071 * seed * seed + 0.39 * blast);
    const w = clamp((pull + 0.82 * blast) * (1.2 - 0.35 * seed));
    pt.x = mix(pt.x, f.x + Math.cos(a) * arm, w);
    pt.y = mix(pt.y, f.y + Math.sin(a) * arm * 0.79, w);
  },

  // GLSL vertex snippet matching Frost Helix palette (ice-blue, silver, champagne gold)
  vertexGLSL: `
    attribute vec4 aSky;
    uniform vec4 uOrbit;
    uniform vec3 uCentre;
    uniform vec3 uSkyHue;
    uniform vec4 uTide;
    uniform vec4 uPick;
    float bendSky(inout vec2 uv, float seed, float strand) {
      if(uTide.z+uTide.w+uPick.z<.001)return 0.;
      float span=min(uView.y,uView.x*1.12);
      vec2 p=uv*uView, diff=(p-uPick.xy)/span;
      float dist=length(diff), neighbour=1.-smoothstep(.025,.41,dist);
      float activeGroup=smoothstep(.66,.93,seed);
      float select=max(neighbour*(.64+.36*seed),activeGroup*.45);
      vec2 around=(p-uTide.xy)/span;
      float wave=uTide.w*select;
      float pull=uTide.z*select;
      float hover=(1.-smoothstep(.0,.17,length(around)))*uPick.z;
      float r=fract(13.7*strand+.39*seed);
      float a=(floor(4.*strand)*1.5708+r*4.7+uOrbit.x*2.8+seed*.38);
      float lift=.008+.084*r*r;
      vec2 swirl=vec2(cos(a)*1.17,sin(a)*.77-.34*cos(a));
      vec2 locus=uTide.xy+swirl*span*lift;
      float amount=smoothstep(.0,.86,pull*(1.35-.48*r)+.49*wave);
      float turn=pull*(1.-amount)*2.6+hover*.28;
      vec2 wrapped=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*around;
      p=mix(uTide.xy+wrapped*span,locus,amount);
      float flight=(1.-exp(-uPick.w*5.5));
      float phi=seed*78.+r*.36+flight*.57;
      vec2 dir=vec2(cos(phi),sin(phi));
      p+=dir*span*wave*flight*(.12+.70*r);
      uv=p/uView;
      return amount+.56*hover+.56*wave;
    }
    vec3 starPosition(vec4 orbit) {
      float r=orbit.x, k=orbit.w;
      float speed=k<0.?.033+.036*(1.+k):.069+.153/(1.+5.7*r);
      float spin=k<0. ? uOrbit.x*speed : .097*uOrbit.x+(speed-.097)*6.*sin(uOrbit.x/6.);
      float a=orbit.y-uOrbit.y*(k<0.?.51+.46*(1.+k):1.)-spin;
      float u=r*cos(a), d=r*sin(a);
      vec2 xy=vec2(u*(1.+.52*uCentre.z),d*uOrbit.z+orbit.z+u*uOrbit.w);
      return vec3(uCentre.xy+xy/(1.-.32*d),d);
    }
    vec3 dustTint(float r,float az,float seed) {
      float w=.5+.23*cos(az*3.+r*13.)+.16*sin(az*5.-r*11.)+.29*seed;
      float core=1.-smoothstep(.03,.28,r);
      vec3 frostBlue=vec3(.32,.72,1.);
      vec3 crystalSilver=vec3(.78,.91,1.);
      vec3 champagne=vec3(1.,.78,.42);
      vec3 tint=mix(frostBlue,crystalSilver,smoothstep(.42,.86,w));
      tint=mix(tint,champagne,max(core,smoothstep(.90,1.12,w)));
      return mix(tint,uSkyHue,.14+.08*seed);
    }`,

  dustGLSL: `
    vec3 position=starPosition(aSky);
    float r=aSky.x;
    float show=smoothstep(.16+.22*min(r,1.),.76+.21*aFlair.w,uScatter);
    float travel=sin(show*3.14159)*uMotion;
    vec2 dest=position.xy-uCentre.xy;
    vec2 xy=uCentre.xy+dest*(.11+.89*show)+travel*vec2(-dest.y,dest.x)*.27;
    float tide=bendSky(xy,aFlair.x,aFlair.z);
    gl_Position=vec4(xy.x*2.-1.,1.-2.*xy.y,0.,1.);
    float fade=(1.-smoothstep(.64,.88,xy.y))*(1.-smoothstep(.64,.90,r));
    float pulse=.54+.46*pow(.5+.5*sin(uOrbit.x*1.62+aFlair.z*49.+r*12.),3.);
    float cluster=.58+.42*smoothstep(.13,.83,aSky.w);
    float core=1.-smoothstep(.0,.22,r);
    float light=fade*show*show*(.95+position.z*.25)*(1.+travel*.58);
    float scale=clamp(sqrt(uView.x*uView.y/1430000.),.58,1.72)*uPixel;
    float size=1.45+aFlair.x*2.1;
    vHue=dustTint(r,aSky.y,aFlair.z);
    vLight=light*pulse*(.14+.48*cluster)*(1.22-.48*core);
    vFlare=0.;
    vShape=4.;
    if(aFlair.y>.953){
      size=20.+aFlair.x*58.;
      vLight=light*cluster*(.032+.012*pulse)*(1.-.72*core);
      vShape=6.;
    } else if(aFlair.y>.90) {
      size=4.2+aFlair.w*7.2;
      vLight=light*pulse*.28*(1.-.52*core);
      vShape=step(.94,aFlair.y)*floor(aFlair.z*4.);
      if(aFlair.y<=.94) vShape=5.;
    } else {
      vHue=mix(vHue,vec3(.92,.97,1.),.15+.50*aFlair.w);
    }
    vHue=mix(vHue,vec3(1.,.90,.74),.32*tide);
    vLight*=(1.+.72*tide)*(1.-.58*smoothstep(.47,1.,tide)*uTide.z);
    gl_PointSize=clamp(size*scale,1.,128.);
    return;
  `,
};

export function drawNearGalaxyStars(
  ctx: CanvasRenderingContext2D,
  b: SceneBox,
  s: SceneState,
  cloud: Float32Array
) {
  if (s.scatter < 0.09) return;
  const { w, h } = b;
  const cam = WinterSky.view(b, s);
  const pt: GalaxyPointOut = { x: 0, y: 0, depth: 0, r: 0, k: 0 };
  const t = cam.t;
  const lift = smooth(0.16, 0.92, s.scatter);
  const scale = clamp(Math.sqrt(w * h) / 1140, 0.6, 1.56);
  const x = mix(b.cx, w * cam.x, lift);
  const y = mix(b.top + 0.37 * b.tall, h * cam.y, lift);
  const hit = Math.pow(Math.sin(Math.PI * smooth(0.08, 0.84, s.scatter)), 4) * s.motion;
  const tint: RGB = s.drops.length ? PALETTE[s.drops[0].color].rgb : ICE_BLUE;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(cam.roll * h, w * (1 + cam.phone * 0.52)));
  const band = clamp(0.56 + 1.74 * cam.tilt, 0.8, 1.45);
  const flare = lift * (0.9 + 0.1 * Math.sin(t * 1.61)) + hit * 0.66;
  drawGlow(ctx, 0, 0, 348 * scale, 120 * scale * band, ICE_BLUE, flare * 0.18);
  drawGlow(ctx, 0, 0, 195 * scale, 64 * scale * band, tint, flare * 0.24);
  drawGlow(ctx, 0, 0, 82 * scale, 34 * scale * band, CHAMPAGNE_GOLD, flare * 0.42);
  drawGlow(ctx, 0, 0, 36 * scale, 13 * scale * band, PEARL, flare * 0.68);
  ctx.restore();

  drawGlow(ctx, x, y, (98 + hit * 240) * scale, (1.4 + hit * 3) * scale, PEARL, flare * 0.72);
  drawMote(ctx, x, y, (44 + hit * 106) * scale, CHAMPAGNE_GOLD, flare * 0.85);
  drawGlint(ctx, x, y, (16 + hit * 54) * scale, PEARL, flare, 0.12);

  const count = w < 640 ? 110 : 190;
  for (let i = 0; i < count; i++) {
    const j = 4 * ((i * 137 + 8) % Math.floor(cloud.length / 4));
    WinterSky.project(b, cam, cloud, j, pt);
    WinterSky.bend(b, s.flow, pt, (i * 0.711) % 1, (i * 0.634) % 1);
    const u = mix(b.cx, pt.x, lift);
    const v = mix(b.top + b.tall * ((i * 0.618) % 1), pt.y, lift);
    if (v < 0 || v > h * 0.84 || u < 0 || u > w) continue;
    const ink: RGB =
      i % 5 === 0 ? PEARL : i % 6 === 1 ? CHAMPAGNE_GOLD : i % 3 === 0 ? ICE_BLUE : tint;
    const gleam = Math.pow(0.5 + 0.5 * Math.cos(t * (0.96 + 1.21 * ((i * 0.737) % 1)) + i * 32.3), 6);
    const fade = lift * (1 - smooth(0.66, 0.84, v / h)) * (0.28 + 0.72 * gleam);
    const radius = (4.5 + 10 * Math.pow((i * 0.374) % 1, 4)) * scale * (1 + 0.38 * pt.depth);
    drawMote(ctx, u, v, radius * 4.2, ink, fade * 0.55);
    drawMote(ctx, u, v, radius * 1.15, PEARL, fade);
    if (gleam > 0.24 || i % 9 === 0)
      drawGlint(ctx, u, v, radius * (0.68 + gleam * 0.76), ink, fade, 0.14);
  }
  ctx.restore();
}

export function drawGatheredStars(
  ctx: CanvasRenderingContext2D,
  b: SceneBox,
  s: SceneState,
  seeds: Array<{ a: number; x: number; y: number; z: number; v: number }>
) {
  const f = s.flow;
  if (!f) return;
  const intensity = (f.power + (f.wave || 0) * 0.68) * smooth(0.28, 0.86, s.scatter);
  if (intensity < 0.006) return;
  const span = Math.min(b.w * 1.12, b.h);
  const scale = clamp(span / 810, 0.54, 1.68);
  const tint: RGB[] = s.drops.length ? s.drops.map((d) => PALETTE[d.color].rgb) : [ICE_BLUE, CHAMPAGNE_GOLD];
  const flight = f.held ? 0 : 1 - Math.exp(-f.age * 4.8);
  const flash = f.held ? 0 : (f.wave || 0) * (1 - smooth(0.08, 0.51, f.age));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hot = 0.44 * f.power + 0.41 * flash;
  drawGlow(ctx, f.x, f.y, span * 0.15, span * 0.09, tint[0], hot * 0.72);
  drawGlow(ctx, f.x, f.y, span * (0.09 + 0.19 * flash), scale * 2.6, PEARL, hot);
  drawMote(ctx, f.x, f.y, scale * (42 + flash * 90), tint[tint.length - 1], hot);
  drawGlint(ctx, f.x, f.y, scale * (22 + flash * 46), PEARL, hot, 0.14);

  for (let i = 0; i < seeds.length; i++) {
    const v = seeds[i];
    const ink = i % 5 ? tint[i % tint.length] : PEARL;
    const a = v.a + 1.38 * s.skyTime * (1 + v.z * 0.62);
    const direction = v.a + 0.56 * flight;
    const speed = (0.08 + 0.36 * v.z) * s.motion;
    for (let k = 0; k < 4; k++) {
      const delay = k * 0.026;
      const q = flight > 0 ? Math.max(0, flight - delay) : 0;
      const r = span * (0.002 + v.v * v.v * 0.08 + delay * 0.068);
      const x =
        f.x + r * Math.cos(a + delay * 4.8) + span * speed * q * Math.cos(direction);
      const y =
        f.y +
        r * (0.67 * Math.sin(a + delay * 4.8) - 0.37 * Math.cos(a + delay * 4.8)) +
        span * speed * q * (Math.sin(direction) + 0.135 * q);
      const light = intensity * (0.74 - 0.15 * k) * (0.35 + 0.74 * v.x);
      drawMote(ctx, x, y, (2.2 + Math.pow(v.y, 3) * 8.2) * scale, ink, light);
      if (!k && v.y > 0.83) drawGlint(ctx, x, y, (5 + 8 * v.z) * scale, ink, light, 0.21);
    }
  }
  ctx.restore();
}
