import { useEffect, useRef } from 'react';

interface CodeOverlayProps {
  visible: boolean;
  progress: number;
}

const CODE_LINES = [
  '/* FrostHelix.ts — Crystal Snowflake & Golden Helix */',
  'import { RenderPipeline, bloom, helix } from "frost/tsl";',
  'import { CRYSTALS, SNOWFLAKES, FIREWORKS } from "./scene";',
  '',
  'const PALETTE = { ice: "#98D6FC", gold: "#FFD48A", ruby: "#FF587C" };',
  'const PARTICLES = 26_000; // layered snowflake + bokeh canopy',
  'const ATLAS = loadAtlas("/crystal-snowflakes.png", { grid: "4x2" });',
  '',
  '// Act I — pitch-black abyss & golden horizon beam',
  'const sky = AbyssSky.mount({ grain: 0.02, stars: 120 });',
  'HorizonGlow.draw({ color: PALETTE.gold, crisp: true });',
  'FrostField.scroll({',
  '  flakes: ATLAS.snowflakes, perspective: true, shimmer: 0.92',
  '});',
  '',
  '// Act II — 4.75-turn golden helix climbs & ignites crystal tree',
  'const tree = CrystalCone.build({',
  '  tiers: 13, radius: 0.338, snowflakes: 0.68, sparks: 0.32',
  '});',
  'GoldenHelix.climb({ turns: 4.75, comet: true }).onHeight((y) => {',
  '  tree.igniteTier(y, { bloom: 2.1, tint: PALETTE.ice });',
  '  helix.shedSparks(y, { color: PALETTE.gold });',
  '});',
  '',
  '// Act III — starburst crown halo & interactive fireworks',
  'StarTopper.ignite({ rays: 8, snowflakeHalo: 76, burst: 190 });',
  'SkyFireworks.choreograph([',
  '  "willow", "blushPeony", "sapphire", "stardust"',
  '], { reflectOnFloor: true });',
  '',
  '// Dedicated with warmth for Xiang Jiayan',
  'export const wish = "项佳燕 圣诞快乐!要一直开开心心的哦";',
  '',
  'function spiralAt(rise: number, angle: number) {',
  '  const y = 1 - rise;',
  '  const theta = rise * 4.75 * Math.PI * 2 + 0.65 - angle;',
  '  const r = 0.375 * Math.pow(y, 0.96) + 0.004;',
  '  return { x: Math.cos(theta) * r, y, z: Math.sin(theta) * r };',
  '}',
  '',
  'function paintKeepsake(id: KeepsakeId) {',
  '  switch (id) {',
  '    case "snowman": return wireSnowman({ scarf: "ruby" });',
  '    case "giftRuby": return wireGift({ ribbon: "gold" });',
  '    case "balloon": return rubyBalloon({ float: true });',
  '    default: return hexCrystal({ arms: 6 });',
  '  }',
  '}',
  '',
  'GalaxyMode.bindPointer({',
  '  elasticRibbon: true,',
  '  returnImpulse: 4.8,',
  '  palette: [PALETTE.ice, "#DAEFFF", PALETTE.gold]',
  '});',
];

export function CodeOverlay({ visible, progress }: CodeOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !visible) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 440;
    const h = 760;
    canvas.width = w * 2;
    canvas.height = h * 2;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const scrollOffset = progress * 140;
    const lineH = 16;

    for (let i = 0; i < CODE_LINES.length; i++) {
      const line = CODE_LINES[i];
      const y = 42 + i * lineH - scrollOffset;
      if (y < -20 || y > h + 20) continue;

      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(130, 165, 198, 0.34)';
      ctx.fillText(String(i + 1), 28, y);

      ctx.textAlign = 'left';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      if (line.trim().startsWith('//') || line.trim().startsWith('/*')) {
        ctx.fillStyle = 'rgba(138, 178, 212, 0.38)';
        ctx.fillText(line, 38, y);
        continue;
      }

      const tokens = line.match(/"[^"]*"|'[^']*'|[a-zA-Z_$][\w$]*|\d*\.\d+|\d+|=>|\S|\s+/g) || [];
      let x = 38;
      for (const tok of tokens) {
        if (/^(const|let|import|from|export|function|return|switch|case|default)$/.test(tok)) {
          ctx.fillStyle = 'rgba(148, 212, 255, 0.62)';
        } else if (/^["']/.test(tok)) {
          ctx.fillStyle = 'rgba(255, 214, 142, 0.62)';
        } else if (/^\d/.test(tok)) {
          ctx.fillStyle = 'rgba(255, 168, 188, 0.56)';
        } else if (/^[A-Z]/.test(tok)) {
          ctx.fillStyle = 'rgba(182, 232, 255, 0.60)';
        } else {
          ctx.fillStyle = 'rgba(196, 216, 236, 0.44)';
        }
        ctx.fillText(tok, x, y);
        x += ctx.measureText(tok).width;
      }
    }
  }, [visible, progress]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-3 top-14 z-[5] hidden h-[72dvh] w-[min(34vw,380px)] overflow-hidden md:block"
      style={{
        maskImage:
          'linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.62) 66%, transparent 100%), linear-gradient(180deg, transparent 0%, black 12%, black 80%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(90deg, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.62) 66%, transparent 100%)',
        maskComposite: 'intersect',
        WebkitMaskComposite: 'source-in',
      }}
    >
      <canvas ref={canvasRef} className="h-full w-full opacity-75" />
    </div>
  );
}
