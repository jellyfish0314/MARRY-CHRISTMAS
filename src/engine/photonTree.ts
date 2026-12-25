import {
  ceremonyClock,
  ceremonyRise,
  CHAMPAGNE_GOLD,
  clamp,
  createCanvasLayer,
  drawMote,
  ICE_BLUE,
  mix,
  PALETTE,
  projectPoint,
  random,
  SceneBox,
  SceneState,
  smooth,
  TAU,
} from './constants';
import { SkyFireField } from './fireworks';
import { GALAXY_EXTRA, GalaxyPointOut, WinterSky } from './galaxy';
import { getSnowflakeAtlas, getSnowflakeSprite } from './keepsakes';

function createPhotonCloud(): Float32Array {
  const rand = random(771209);
  const count = 9600;
  const points = new Float32Array(count * 8);
  const tiers = 11;
  const fuzz = () => rand() + rand() + rand() - 1.5;

  for (let i = 0; i < points.length; i += 8) {
    const tier = Math.min(tiers - 1, Math.floor(tiers * Math.pow(rand(), 0.68)));
    const height = (tier + 0.56) / tiers;
    // Sculpted conifer branch arms with airy pitch-black gaps between tiers (matching Image 3!)
    const arms = 6 + Math.floor(tier * 0.55);
    const branchIndex = Math.floor(rand() * arms);
    const a = ((branchIndex + fuzz() * 0.38) * TAU) / arms + tier * 2.39996;
    const tip = Math.cos((a - tier * 2.39996) * arms);
    const u = 0.16 + 0.86 * Math.pow(rand(), 0.52);
    const droop = 0.032 * u * u;
    const crest = Math.sin(a * 3.0 + tier * 4.2);
    let y =
      height +
      (u - 0.68) * (0.042 + 0.032 * height) +
      droop +
      0.006 * crest +
      fuzz() * (0.011 + height * 0.008);
    let r = (0.005 + 0.335 * Math.pow(height, 0.94)) * u * (1 + 0.065 * crest + 0.095 * tip);
    // Keep only sparse 10% inner dust so the center stays deep, starry and translucent like Image 3
    if (rand() < 0.10) {
      y = 0.015 + 0.96 * Math.pow(rand(), 0.58);
      r = (0.004 + 0.255 * Math.pow(y, 0.95)) * Math.pow(rand(), 0.62);
    }
    if (y < 0.048) r *= 0.24 + 0.76 * smooth(0, 0.048, y);

    points[i] = r * Math.cos(a);
    points[i + 1] = clamp(y, 0.012, 0.998);
    points[i + 2] = r * Math.sin(a);
    points[i + 3] = rand(); // phase/id
    points[i + 4] = rand(); // type selector (snowflake vs golden fairy spark)
    points[i + 5] = rand(); // size variance
    points[i + 6] = rand(); // tint selector / rotation
    points[i + 7] = rand(); // dye mix threshold
  }
  return points;
}

function makeStarRain(): Float32Array {
  const r = random(84229);
  const count = 9200;
  const points = new Float32Array(count * 8);
  for (let i = 0; i < points.length; i += 8) {
    points[i] = r();
    points[i + 1] = (r() - 0.5) * 0.095;
    points[i + 2] = r();
    points[i + 3] = 0.016 + 0.046 * Math.pow(r(), 1.8);
    for (let j = 4; j < 8; j++) points[i + j] = r();
  }
  return points;
}

const PHOTON_VERTEX = `
precision highp float;
attribute vec4 aPose;
attribute vec4 aFlair;
uniform vec2 uView;
uniform vec3 uBox;
uniform vec2 uTurn;
uniform float uTime, uGrowth, uPixel, uMotion, uHalo, uField, uDust, uPitch, uWidthScale;
uniform vec3 uRitualHue;
uniform vec4 uDive;
uniform vec3 uLook;
uniform vec2 uLens;
uniform float uClock, uRise;
uniform sampler2D uPigments;
uniform vec3 uPalette[9];
uniform float uScatter;

varying vec3 vHue;
varying float vLight, vFlare, vShape, vRot;

vec2 canopyView(inout vec2 px, vec3 p) {
  if(uDive.w <= 0.) return vec2(1.);
  vec2 v = vec2(p.y - uDive.x, uDive.y - p.z);
  float d = dot(v, vec2(-uLook.y, uLook.x));
  vec2 pinhole = uView * vec2(.5, uLook.z) + vec2(p.x, dot(v, uLook.xy)) * uDive.z / max(.014, d);
  px = mix(px, pinhole, uDive.w);
  float size = mix(1., clamp(.31 / max(.04, d), .82, 4.8), uDive.w);
  return vec2(size, smoothstep(.014, .063, d));
}

${WinterSky.vertexGLSL}

vec3 pigmentAt(vec4 soft, vec4 jewel, float berry, float sampleAt) {
  float edge = 0.;
  for (int i = 0; i < 4; i++) {
    edge += soft[i]; if (sampleAt < edge) return uPalette[i];
  }
  for (int i = 0; i < 4; i++) {
    edge += jewel[i]; if (sampleAt < edge) return uPalette[i + 4];
  }
  return berry > 0. ? uPalette[8] : uRitualHue;
}

void main() {
  vRot = aFlair.z * 6.283185 + uTime * (aPose.w - .5) * .35 * uMotion;

  // Field 5: Galaxy Extra Stars
  if (uField > 4.5) {
    ${WinterSky.dustGLSL}
  }

  // Field 3 & 4: Delicate 4.75-turn Warm Amber-Gold Spiral Helix Sparks (matching Image 3!)
  if (uField > 2.5) {
    float rise = aPose.z, y = 1. - rise, tick = uRise;
    float delta = tick - rise;
    float written = smoothstep(-.008, .022, delta);
    float crest = smoothstep(-.008, .008, delta) * exp(-pow(abs(delta) / .055, 2.)) * (1. - smoothstep(.80, .96, uGrowth));
    float ribbon = written * exp(-max(0., delta) * 2.6) * (1. - smoothstep(.84, .99, uGrowth));
    float life = smoothstep(.02, .12, uClock) * (1. - smoothstep(.0, .55, uScatter));
    float tube = (aFlair.x + aFlair.z - 1.) * (.022 + .048 * crest);
    float a = rise * 29.845 + 0.65 + aPose.y * 0.90 + tube;
    float plait = sin(rise * 52. + aFlair.x * 3.2 + uTime * .88 * uMotion);
    tube += .007 * plait * sqrt(y);
    float rad = (.375 * pow(y, .94) + .010) * (1. + tube * 1.1);
    float dx = cos(a) * uTurn.x + sin(a) * uTurn.y;
    float dz = sin(a) * uTurn.x - cos(a) * uTurn.y;
    float back = step(dz, 0.);
    if (abs(back - (uField > 3.5 ? 0. : 1.)) > .5 || life < .001 || delta < -.10) {
      gl_Position = vec4(3., 3., 0., 1.); gl_PointSize = 1.; vLight = 0.; vHue = vec3(0.); vFlare = 0.; vShape = 4.; return;
    }
    vec2 px = vec2(uBox.x + dx * rad * uBox.z * uWidthScale,
      uBox.y + (y + dz * rad * (uPitch + .082) + tube * .24 * sqrt(y)) * uBox.z);
    vec2 eye = vec2(uBox.x, uBox.y + uBox.z * uLens.y);
    px = eye + (px - eye) / (1. - dz * rad * uLens.x);
    vec2 focus = canopyView(px, vec3(dx * rad, y, dz * rad));
    gl_Position = vec4(px.x / uView.x * 2. - 1., 1. - px.y / uView.y * 2., 0., 1.);
    vec3 champagne = mix(vec3(1., .56, .16), vec3(1., .86, .56), aFlair.y);
    vHue = mix(champagne, vec3(1., .95, .80), .38 * crest);
    float flick = .68 + .32 * pow(.5 + .5 * sin(uTime * 2.2 + rise * 92. + aFlair.y * 9.), 2.);
    vLight = life * (1. - .72 * back) * flick * (written * (.24 + .32 * aFlair.x) + ribbon * (.18 + .26 * aFlair.y) + crest * (.32 + .52 * aFlair.y));
    float size = 1.2 + 1.8 * aFlair.y + pow(aFlair.z, 16.) * 6.0 + crest * (1.0 + 3.2 * pow(aFlair.y, 5.));
    vLight *= focus.y;
    vShape = step(.965, aFlair.z) > .5 ? 5. : 4.;
    gl_PointSize = clamp(size * focus.x * uPixel * clamp(uBox.z / 540., .74, 1.50), 1., 34.);
    vFlare = step(.97, aFlair.z);
    return;
  }

  // Field 1: Bright, Crisp Falling Snowflakes in Pitch-Black Sky (clearly visible on Welcome & Main stage!)
  if (uField > .5 && uField < 1.5) {
    float grain = aFlair.x, depth = aFlair.y, spark = aFlair.z;
    float wind = uTime * (.06 + .94 * uMotion);
    float f = fract(aPose.z + wind * aPose.w * .68);
    float yy = -.06 + 1.02 * f;
    float xx = fract(1. + aPose.x + f * aPose.y * 1.3 + (.012 + .022 * depth) * sin(f * 5.6 + grain * 9.));
    float section = clamp((yy * uView.y - uBox.y) / uBox.z, 0., 1.);
    float gap = (.02 + .35 * section) * uBox.z;
    float clear = mix(1., smoothstep(gap * .6, gap + .10 * uBox.z, abs(xx * uView.x - uBox.x)), smoothstep(-.05, .04, (yy * uView.y - uBox.y) / uBox.z));
    // During welcome screen (uGrowth=0), allow snowflakes softly across the whole dark void
    float openSky = mix(1., clear, smoothstep(0.05, 0.35, uGrowth));
    float gate = smoothstep(0., .08, f) * (1. - smoothstep(.82, .99, f)) * openSky;
    float flick = .68 + .32 * pow(.5 + .5 * sin(wind * (.75 + depth) + grain * 28.), 3.);
    bool isFlake = spark > .81;
    vec3 ice = mix(vec3(.42, .78, 1.0), vec3(.86, .96, 1.0), aFlair.w);
    vec3 hue = mix(ice, vec3(1., .76, .34), smoothstep(.78, .94, grain));
    float size = isFlake ? (8.5 + depth * 12.5) : (1.8 + depth * 3.0 + pow(spark, 16.) * 5.6);
    float light = gate * flick * (isFlake ? (.56 + .58 * depth) : (.34 + .52 * depth * depth + .48 * pow(spark, 14.))) * uDust * 0.55;
    gl_Position = vec4(xx * 2. - 1., 1. - 2. * yy, 0., 1.);
    gl_PointSize = clamp(size * clamp(uBox.z / 550., .78, 1.52) * uPixel, 1., 38.);
    vHue = hue;
    vLight = light;
    vShape = isFlake ? floor(grain * 4.) : 4.;
    vFlare = 0.;
    return;
  }

  // Field 0 (Tree) & Field 2 (Reflection)
  // At uGrowth == 0 (Welcome screen), NO tree appears yet!
  if (uGrowth < .002 && uScatter < .001) {
    gl_Position = vec4(3., 3., 0., 1.); gl_PointSize = 1.; vLight = 0.; vHue = vec3(0.); vFlare = 0.; vShape = 4.; return;
  }

  float y = aPose.y;
  float band = clamp(y + (aFlair.z - .5) * .12, 0., 1.);
  vec4 soft = texture2D(uPigments, vec2(band, 1./6.));
  vec4 jewel = texture2D(uPigments, vec2(band, .5));
  float berry = texture2D(uPigments, vec2(band, 5./6.)).r;
  float total = dot(soft + jewel, vec4(1.)) + berry;

  // Swirling Micro-Light Condensation Progress per Particle (bottom-to-top organic vortex!)
  float delay = (1. - y) * 0.42 + aPose.w * 0.22;
  float condense = smoothstep(delay * 0.65, delay * 0.65 + 0.46, uClock + 0.02);
  float easeC = condense * condense * (3. - 2. * condense);
  float birthFade = smoothstep(0.0, 0.14, uClock + (1. - delay) * 0.08);
  float arrival = birthFade * smoothstep(0.0, 0.92, condense);
  if (arrival < .001 || (uHalo > .5 && aFlair.y < .94)) {
    gl_Position = vec4(3., 3., 0., 1.); gl_PointSize = 1.; vLight = 0.; vHue = vec3(0.); vFlare = 0.; vShape = 4.; return;
  }

  vec3 p = aPose.xyz;
  float phase = aFlair.w * 6.283185;
  float bloom = smoothstep(.08, .96, uGrowth);

  // Micro-light vortex origins scattered wide across the sky & rising from the floor
  if (easeC < .999) {
    float scatterR = (0.45 + 1.35 * aFlair.x) * (1. - easeC);
    float swirlA = phase + (1. - easeC) * (3.2 + 2.4 * aPose.w) + y * 5.0;
    float riseFromFloor = (1. - easeC) * (0.28 + 0.45 * (aFlair.y - 0.35));
    vec3 cloudPos = vec3(
      p.x + cos(swirlA) * scatterR,
      clamp(p.y + riseFromFloor, -0.35, 1.35),
      p.z + sin(swirlA) * scatterR
    );
    p = mix(cloudPos, p, easeC);
  }

  p.xz *= .94 + .08 * bloom;
  float pulse = exp(-pow(abs(y - smoothstep(.66, .88, uClock)) / .11, 2.)) * smoothstep(.63, .69, uClock) * (1. - smoothstep(.84, .95, uClock));
  p.xz *= 1. + .048 * pulse;
  p.x += sin(uTime * .46 + phase + y * 10.) * .0014 * uMotion;
  p.z += cos(uTime * .51 + phase) * .0014 * uMotion;

  float depth = p.z * uTurn.x - p.x * uTurn.y;
  float xx = (p.x * uTurn.x + p.z * uTurn.y) * (1. + depth * .12);
  vec2 px = vec2(uBox.x + xx * uBox.z * uWidthScale, uBox.y + (p.y + depth * uPitch) * uBox.z);
  vec2 eye = vec2(uBox.x, uBox.y + uBox.z * uLens.y);
  px = eye + (px - eye) / (1. - depth * uLens.x);
  vec2 focus = canopyView(px, vec3(p.x * uTurn.x + p.z * uTurn.y, p.y, depth));

  // Galaxy scatter morph
  float driftOut = 0.;
  float layer = aFlair.y * aFlair.y;
  vec2 farSky = vec2(0.);
  float galacticDepth = 0.;
  float tide = 0.;
  if (uScatter > .0001) {
    vec3 orbit = starPosition(aSky);
    farSky = orbit.xy;
    tide = bendSky(farSky, aFlair.x, aFlair.z);
    galacticDepth = orbit.z;
    float launch = .03 + .17 * aPose.w + .095 * (1. - aPose.y);
    driftOut = smoothstep(launch, .76 + .23 * layer, uScatter);
    float lift = sin(driftOut * 3.14159) * uMotion;
    vec2 radial = farSky - uCentre.xy;
    float sweepAngle = (1. - driftOut) * (.64 + .95 * aPose.w) * uMotion;
    vec2 wave = mat2(cos(sweepAngle), sin(sweepAngle), -sin(sweepAngle), cos(sweepAngle)) * radial;
    vec2 flight = uCentre.xy + wave * (1. + .26 * lift);
    vec2 start = mix(px / uView, uCentre.xy, lift * .43);
    px = uView * (mix(start, flight, driftOut) + lift * vec2((aFlair.w - .5) * .046, -.053 * layer));
  }

  gl_Position = vec4(px.x / uView.x * 2. - 1., 1. - px.y / uView.y * 2., 0., 1.);

  // STRICT IMAGE 3 PALETTE (vivid sweet spot): Luminous icy-blue 6-pointed snowflakes + warm amber-gold fairy bokeh!
  bool isGoldenSpark = aFlair.x > .84;
  bool isCrystalFlake = !isGoldenSpark && (aFlair.y > .765);
  vec3 iceBase = mix(vec3(.32, .70, .95), vec3(.76, .93, 1.0), aFlair.z);
  vec3 warmGold = mix(vec3(1.0, .60, .18), vec3(1.0, .86, .48), smoothstep(.18, .92, aFlair.z));
  vec3 baseHue = isGoldenSpark ? warmGold : iceBase;

  // Apply user's pigment dye waves smoothly on top
  float slot = fract(aPose.w * 17.17 + aFlair.z * .41);
  vec3 pigment = pigmentAt(soft, jewel, berry, slot);
  float coverage = total <= 0. ? 0. : min(.92, .20 + 1.25 * total);
  float tinted = step(aFlair.w, coverage);
  vHue = mix(baseHue, mix(baseHue, pigment, .82), tinted);
  vHue = mix(vHue, vec3(.90, .97, 1.0), smoothstep(.90, 1., aFlair.y) * .28);
  // Delicate shimmer right as each particle condenses into place
  float lockFlash = sin(condense * 3.14159) * (1. - easeC * 0.55);
  vHue = mix(vHue, vec3(1., .92, .72), lockFlash * 0.36);

  float twinkle = .70 + .30 * sin(uTime * (.75 + 2.1 * aPose.w) + phase * 3.);
  float facets = pow(.5 + .5 * sin(uTime * 2.2 + phase * 11. + y * 44.), 8.);
  twinkle += facets * .65 * smoothstep(.68, 1., aFlair.y);
  float front = clamp(.30 + (depth + .35) * 1.18, .28, 1.18);
  vLight = arrival * twinkle * front * (.60 + aFlair.z * .32 + lockFlash * .72 + pulse * .64);
  vHue = mix(vHue, vec3(1., .88, .62), pulse * .28);

  if (uScatter > .001) {
    float glowTime = uOrbit.x;
    float nearLight = pow(aFlair.y, 14.);
    float visibility = (1. - smoothstep(.64, .88, farSky.y));
    float flash = pow(.5 + .5 * sin(glowTime * (1.36 + 1.51 * aPose.w) + phase * 3.), 6.);
    vec3 sky = dustTint(aSky.x, aSky.y, aFlair.x);
    sky = mix(sky, pigment, tinted * .38);
    sky = mix(sky, vec3(1., .97, .96), .16 + .44 * flash);
    float nearDepth = clamp(.91 + .54 * galacticDepth, .45, 1.44);
    float light = visibility * (.22 + .44 * layer + .56 * nearLight) * (.56 + .52 * twinkle + flash * 1.1) * nearDepth;
    vLight = mix(vLight, light, driftOut) * (1. + .60 * sin(driftOut * 3.14159));
    vHue = mix(vHue, sky, driftOut);
    vLight *= (1. + .53 * tide) * (1. - .72 * smoothstep(.39, 1., tide) * uTide.z);
  }

  float s;
  if (isCrystalFlake && easeC > 0.30) {
    // Bright, crisp, luminous ice-blue 6-pointed snowflake crystals matching the close-up detail
    vShape = floor(aFlair.z * 4.);
    float crystalGrow = smoothstep(0.30, 0.94, easeC);
    s = mix(2.6, 9.6 + pow((aFlair.y - 0.765) / 0.235, 1.45) * 15.8, crystalGrow) + pulse * 3.0;
    vLight *= .92;
  } else if (isGoldenSpark) {
    // Distinct warm amber-gold fairy bokeh dots glowing warmly through the icy boughs
    vShape = aFlair.y > .92 ? 5. : 4.;
    s = 2.4 + pow(aFlair.y, 2.2) * 4.4 + pow(aFlair.y, 16.) * 6.8 + pulse * 2.4 + lockFlash * 2.2;
    vLight *= .96;
  } else {
    // Subtle icy-blue micro-stardust pinpoints preserving rich black negative space between boughs
    vShape = 4.;
    s = 1.3 + pow(aFlair.y, 2.4) * 2.2 + pow(aFlair.y, 22.) * 4.4 + lockFlash * 1.5;
    vLight *= .36;
  }

  if (uHalo > .5) {
    vShape = 6.;
    vHue = mix(vec3(.18, .50, .82), vHue, .42);
    s = 17. + aFlair.z * 28.;
    vLight *= (.018 + .022 * aFlair.z) * (1. - driftOut * .4) * easeC;
  }

  if (uScatter > .05) {
    s = mix(s, (1.6 + layer * 2.0 + pow(aFlair.y, 18.) * 4.4 + (isCrystalFlake ? 5.0 : 0.)) * (1. + galacticDepth * .32), driftOut);
  }

  vFlare = step(.98, aFlair.y);
  // Subtle icy-silver reflection shimmer below tree base
  if (uField > 1.5) {
    float range = clamp((uBox.y + uBox.z * 1.04 - px.y) / uBox.z, 0., 1.2);
    float x = (px.x - uBox.x) / uBox.z;
    float t = uTime * uMotion;
    float drift = sin(range * 90. + x * 5. - t * .5) * .56;
    px.x += uBox.z * (.004 + .02 * range) * (drift + (aFlair.z - .5) * 1.6);
    px.y = uBox.y + uBox.z * (1. + range * .32 + .018 + drift * .005);
    gl_Position = vec4(px.x / uView.x * 2. - 1., 1. - px.y / uView.y * 2., 0., 1.);
    vLight *= exp(-range * 5.8) * .11 * (1. - smoothstep(0., .25, uScatter)) * easeC;
    vShape = 7.;
    s = 3.2 + s * .62;
  }

  gl_PointSize = clamp(s * clamp(uBox.z / 530., .78, 1.52) * uPixel * (.92 + depth * .24) * focus.x, 1., 46.);
}
`;

const PHOTON_FRAGMENT = `
precision mediump float;
uniform sampler2D uAtlas;
varying vec3 vHue;
varying float vLight, vFlare, vShape, vRot;

void main() {
  if (vLight < .004) discard;
  vec2 uv = gl_PointCoord;
  float col = mod(vShape, 4.);
  float row = floor(vShape / 4.);

  // Gently rotate intricate snowflake crystals (row 0)
  if (row < .5) {
    vec2 centered = uv - .5;
    float c = cos(vRot), s = sin(vRot);
    uv = vec2(c * centered.x - s * centered.y, s * centered.x + c * centered.y) + .5;
    if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) discard;
  }

  vec2 atlasUV = vec2((col + uv.x) * .25, (row + uv.y) * .5);
  vec4 tex = texture2D(uAtlas, atlasUV);
  float power = tex.a * vLight;
  if (power < .004) discard;
  vec3 finalHue = mix(vHue, vec3(.95, .99, 1.0), tex.r * .28 * (1. - row));
  gl_FragColor = vec4(finalHue * power, power);
}
`;

export class PhotonTree {
  public canvas: HTMLCanvasElement;
  public gl: WebGLRenderingContext | null = null;
  public maxSkirt = 0;
  public skyOrbits: Float32Array;
  public fireField: SkyFireField | null = null;
  private points: Float32Array;
  private starRain: Float32Array;
  private skyStart: number;
  private dyes: Uint8Array;
  private lastField = '';
  private program: WebGLProgram | null = null;
  private treeBuffer: WebGLBuffer | null = null;
  private orbitBuffer: WebGLBuffer | null = null;
  private treeAttributes: number[] = [];
  private orbitAttribute = -1;
  private pigmentTexture: WebGLTexture | null = null;
  private atlasTexture: WebGLTexture | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private fallbackCanvas: HTMLCanvasElement | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private listening = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.points = createPhotonCloud();
    for (let i = 0; i < this.points.length; i += 8) {
      this.maxSkirt = Math.max(this.maxSkirt, Math.hypot(this.points[i], this.points[i + 2]));
    }
    this.starRain = makeStarRain();
    this.skyStart = (this.points.length + this.starRain.length) / 8;
    this.skyOrbits = WinterSky.create(this.skyStart + GALAXY_EXTRA);
    this.dyes = new Uint8Array(64 * 4 * Math.ceil(PALETTE.length / 4));
    this.setup();
    if (!this.gl) this.setupFallback();
  }

  private setupFallback() {
    if (!this.fallbackCanvas) {
      this.fallbackCanvas = createCanvasLayer(this.canvas.width || 1, this.canvas.height || 1);
      this.fallbackCanvas.className = this.canvas.className;
      if (this.canvas.parentNode) this.canvas.after(this.fallbackCanvas);
    }
    this.fallbackCanvas.width = this.canvas.width;
    this.fallbackCanvas.height = this.canvas.height;
    this.fallbackCtx = this.fallbackCanvas.getContext('2d');
  }

  private setup() {
    try {
      const gl = this.canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
      });
      if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 1) return;

      const compile = (type: number, code: string) => {
        const shader = gl.createShader(type)!;
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader) || 'Photon shader error');
        }
        return shader;
      };
      const program = gl.createProgram()!;
      gl.attachShader(program, compile(gl.VERTEX_SHADER, PHOTON_VERTEX));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, PHOTON_FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'Photon link error');
      }
      gl.useProgram(program);
      this.program = program;

      const buffer = gl.createBuffer()!;
      this.treeBuffer = buffer;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const grains = WinterSky.fineSeeds(GALAXY_EXTRA);
      gl.bufferData(gl.ARRAY_BUFFER, (this.skyStart + GALAXY_EXTRA) * 32, gl.STATIC_DRAW);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.points);
      gl.bufferSubData(gl.ARRAY_BUFFER, this.points.byteLength, this.starRain);
      gl.bufferSubData(gl.ARRAY_BUFFER, this.skyStart * 32, grains);

      this.orbitBuffer = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.orbitBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, this.skyOrbits, gl.STATIC_DRAW);
      this.orbitAttribute = gl.getAttribLocation(program, 'aSky');
      this.treeAttributes = ['aPose', 'aFlair'].map((n) => gl.getAttribLocation(program, n));
      this.bindTree(gl);

      for (const key of [
        'View',
        'Box',
        'Turn',
        'Time',
        'Growth',
        'Clock',
        'Rise',
        'Lens',
        'Dive',
        'Look',
        'Pixel',
        'Motion',
        'Pitch',
        'WidthScale',
        'Pigments',
        'Atlas',
        'Halo',
        'Field',
        'Dust',
        'Scatter',
        'Orbit',
        'Centre',
        'SkyHue',
        'Tide',
        'Pick',
        'RitualHue',
      ]) {
        this.u[key] = gl.getUniformLocation(program, 'u' + key);
      }

      gl.uniform3fv(
        gl.getUniformLocation(program, 'uPalette[0]'),
        new Float32Array(PALETTE.flatMap((c) => c.pigment.map((v) => v / 255)))
      );

      // Pigment texture on TEXTURE0
      gl.activeTexture(gl.TEXTURE0);
      this.pigmentTexture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.pigmentTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        64,
        Math.ceil(PALETTE.length / 4),
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        this.dyes
      );
      gl.uniform1i(this.u.Pigments, 0);

      // Snowflake crystal atlas on TEXTURE2
      gl.activeTexture(gl.TEXTURE2);
      this.atlasTexture = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, getSnowflakeAtlas());
      gl.uniform1i(this.u.Atlas, 2);
      gl.activeTexture(gl.TEXTURE0);

      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.clearColor(0, 0, 0, 0);
      this.gl = gl;

      try {
        this.fireField = new SkyFireField(gl);
      } catch {
        this.fireField = null;
      } finally {
        gl.activeTexture(gl.TEXTURE0);
        this.bindTree(gl);
      }

      if (!this.listening) {
        this.listening = true;
        this.canvas.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          this.gl = null;
          this.setupFallback();
        });
        this.canvas.addEventListener('webglcontextrestored', () => {
          this.setup();
          if (this.gl) {
            this.fallbackCanvas?.remove();
            this.fallbackCanvas = null;
            this.lastField = '';
          }
        });
      }
    } catch {
      this.gl = null;
    }
  }

  private bindTree(gl: WebGLRenderingContext) {
    if (!this.program) return;
    gl.useProgram(this.program);
    for (let i = 0; i < 4; i++) {
      gl.disableVertexAttribArray(i);
    }
    if (this.orbitAttribute >= 0 && this.orbitBuffer) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.orbitBuffer);
      gl.enableVertexAttribArray(this.orbitAttribute);
      gl.vertexAttribPointer(this.orbitAttribute, 4, gl.FLOAT, false, 16, 0);
    }
    if (this.treeBuffer) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.treeBuffer);
      this.treeAttributes.forEach((loc, i) => {
        if (loc >= 0) {
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, i * 16);
        }
      });
    }
    if (this.pigmentTexture) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.pigmentTexture);
      gl.uniform1i(this.u.Pigments, 0);
    }
    if (this.atlasTexture) {
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTexture);
      gl.uniform1i(this.u.Atlas, 2);
      gl.activeTexture(gl.TEXTURE0);
    }
  }

  resize(w: number, h: number) {
    this.canvas.width = w;
    this.canvas.height = h;
    if (this.fallbackCanvas) {
      this.fallbackCanvas.width = w;
      this.fallbackCanvas.height = h;
    }
  }

  updateDyes(drops: SceneState['drops'], time: number, growth: number) {
    const tick = drops
      .map((d) => `${d.color}:${d.y.toFixed(2)}:${Math.round(clamp((time - d.time) / 2.2) * 32)}`)
      .join(',');
    const key = `${tick}/${Math.round(growth * 24)}`;
    if (key === this.lastField) return;
    this.lastField = key;

    const acc = new Float32Array(this.dyes.length);
    for (const d of drops) {
      const age = time - d.time;
      if (!PALETTE[d.color] || age <= 0) continue;
      const row = (d.color >> 2) * 256;
      const channel = d.color % 4;
      for (let j = 0; j < 64; j++) {
        const dist = Math.abs(j / 63 - d.y);
        const local = Math.exp(-Math.pow(dist / (0.16 + 0.06 * growth), 2) * 0.72);
        const arrival = smooth(0.14, 0.78, age - dist * 0.95);
        const wash = smooth(0.38, 1.55, age - dist * 0.75);
        acc[row + 4 * j + channel] += 0.55 * local * arrival + 0.85 * wash;
      }
    }
    for (let j = 0; j < 64; j++) {
      let sum = 0;
      for (let c = 0; c < PALETTE.length; c++) {
        sum += acc[(c >> 2) * 256 + 4 * j + (c % 4)];
      }
      const scale = 255 / (sum + 2.8);
      for (let c = 0; c < PALETTE.length; c++) {
        const at = (c >> 2) * 256 + 4 * j + (c % 4);
        this.dyes[at] = Math.round(acc[at] * scale);
      }
    }
    if (this.gl && this.pigmentTexture) {
      this.gl.activeTexture(this.gl.TEXTURE0);
      this.gl.bindTexture(this.gl.TEXTURE_2D, this.pigmentTexture);
      this.gl.texSubImage2D(
        this.gl.TEXTURE_2D,
        0,
        0,
        0,
        64,
        Math.ceil(PALETTE.length / 4),
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        this.dyes
      );
    }
  }

  dustStrength(state: SceneState) {
    return (0.78 + (state.streamLight || 0) * 0.22) * (1 - 0.80 * (state.scatter || 0));
  }

  render(box: SceneBox, state: SceneState) {
    const { time, growth, angle, drops, motion } = state;
    this.updateDyes(drops, time, growth);
    if (!this.gl) {
      this.renderFallback(box, state);
      return;
    }
    const gl = this.gl;
    const u = this.u;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (this.fireField?.draw(box, state, this.canvas.width / box.w)) {
      this.bindTree(gl);
    } else {
      this.bindTree(gl);
    }

    gl.uniform2f(u.View, box.w, box.h);
    gl.uniform3f(u.Box, box.cx, box.top, box.tall);
    gl.uniform2f(u.Turn, Math.cos(angle), Math.sin(angle));
    gl.uniform1f(u.Time, time);
    gl.uniform1f(u.Growth, growth);
    const clock = ceremonyClock(growth);
    gl.uniform1f(u.Clock, clock);
    gl.uniform1f(u.Rise, ceremonyRise(clock));
    gl.uniform2f(u.Lens, box.camera?.lens || 0, box.camera?.pivot || 0);
    const lens = box.camera;
    gl.uniform4f(u.Dive, lens?.cy || 0, lens?.cz || 0, lens?.focal || 0, lens?.dive || 0);
    gl.uniform3f(u.Look, lens?.cs ?? 1, lens?.sn ?? 0, lens?.aim ?? 0.49);
    gl.uniform1f(u.Scatter, state.scatter || 0);
    gl.uniform1f(u.Pixel, this.canvas.width / box.w);
    gl.uniform1f(u.Motion, motion);
    gl.uniform1f(u.Pitch, box.pitch ?? 0.095);
    gl.uniform1f(u.WidthScale, box.xScale ?? 1);
    const dust = this.dustStrength(state);
    const hue = PALETTE[drops[drops.length - 1]?.color]?.rgb || ICE_BLUE;
    gl.uniform3f(u.RitualHue, hue[0] / 255, hue[1] / 255, hue[2] / 255);
    gl.uniform1f(u.Dust, dust);

    if (state.scatter > 0) {
      const cam = WinterSky.view(box, state);
      const f = state.flow;
      if (f) {
        gl.uniform4f(u.Tide, f.x, f.y, f.power * (f.lift || 1), (f.wave || 0) * (f.lift || 1));
        gl.uniform4f(u.Pick, f.ox, f.oy, f.hover * (f.lift || 1) * 0.46, f.age);
      } else {
        gl.uniform4f(u.Tide, 0, 0, 0, 0);
        gl.uniform4f(u.Pick, 0, 0, 0, 0);
      }
      gl.uniform4f(u.Orbit, cam.t, cam.turn, cam.tilt, cam.roll);
      gl.uniform3f(u.Centre, cam.x, cam.y, cam.phone);
      const colors = drops.length ? drops.map((d) => PALETTE[d.color].rgb) : [ICE_BLUE, CHAMPAGNE_GOLD];
      const tone = [0, 1, 2].map((ch) => colors.reduce((sum, c) => sum + c[ch], 0) / (colors.length * 255));
      gl.uniform3fv(u.SkyHue, tone);
      if (state.scatter > 0.16) {
        gl.uniform1f(u.Field, 5);
        gl.drawArrays(gl.POINTS, this.skyStart, GALAXY_EXTRA);
      }
    }

    if (dust > 0.01) {
      gl.uniform1f(u.Field, 1);
      gl.drawArrays(gl.POINTS, this.points.length / 8, this.starRain.length / 8);
    }

    // Back half of golden spiral helix
    if (growth > 0.01) {
      gl.uniform1f(u.Field, 3);
      gl.drawArrays(gl.POINTS, this.points.length / 8, this.starRain.length / 8);
    }

    // Tree reflection
    if (box.base < box.h && state.scatter < 0.25) {
      gl.uniform1f(u.Field, 2);
      gl.uniform1f(u.Halo, 0);
      gl.drawArrays(gl.POINTS, 0, this.points.length / 8);
    }

    // Main snowflake tree soft halo pass + crisp crystal pass
    gl.uniform1f(u.Field, 0);
    gl.uniform1f(u.Halo, 1);
    gl.drawArrays(gl.POINTS, 0, this.points.length / 8);
    gl.uniform1f(u.Halo, 0);
    gl.drawArrays(gl.POINTS, 0, this.points.length / 8);

    // Front half of golden spiral helix sparks
    if (growth > 0.01) {
      gl.uniform1f(u.Field, 4);
      gl.drawArrays(gl.POINTS, this.points.length / 8, this.starRain.length / 8);
    }
  }

  private renderFallback(box: SceneBox, state: SceneState) {
    const ctx = this.fallbackCtx;
    if (!ctx || !this.fallbackCanvas) return;
    const { w, h, tall } = box;
    const { time, growth, angle } = state;
    const px = this.fallbackCanvas.width / w;
    ctx.setTransform(px, 0, 0, this.fallbackCanvas.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    const skyView = WinterSky.view(box, state);
    const skyPt: GalaxyPointOut = { x: 0, y: 0, depth: 0, r: 0, k: 0 };
    const p = this.points;

    for (let i = 0; i < p.length; i += 24) {
      const x = p[i];
      const y = p[i + 1];
      const z = p[i + 2];
      const pt = projectPoint(box, x, y, z, angle);
      if (state.scatter > 0.001) {
        const orb = WinterSky.project(box, skyView, this.skyOrbits, i / 2, skyPt);
        const blend = smooth(0.02 + 0.18 * p[i + 3], 0.72 + 0.25 * p[i + 5], state.scatter);
        pt.x = mix(pt.x, orb.x, blend);
        pt.y = mix(pt.y, orb.y, blend);
      }
      const isGold = p[i + 4] > 0.72;
      const isFlake = !isGold && p[i + 5] > 0.6;
      const sz = (isFlake ? 12 + p[i + 5] * 14 : 4 + p[i + 5] * 6) * clamp(tall / 540, 0.72, 1.35);
      const hue = isGold ? CHAMPAGNE_GOLD : ICE_BLUE;
      const alpha = (0.45 + 0.45 * Math.sin(time + p[i + 3] * 18)) * smooth(0.01, 0.35, growth);
      if (isFlake && state.scatter < 0.35) {
        const sprite = getSnowflakeSprite(Math.floor(p[i + 6] * 4), hue);
        ctx.globalAlpha = alpha * 0.85;
        ctx.drawImage(sprite, pt.x - sz / 2, pt.y - sz / 2, sz, sz);
      } else {
        drawMote(ctx, pt.x, pt.y, sz, hue, alpha);
      }
    }
  }

  get output(): HTMLCanvasElement {
    return this.gl ? this.canvas : this.fallbackCanvas || this.canvas;
  }
}
