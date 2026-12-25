import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CodeOverlay } from './components/CodeOverlay';
import { DecorationDock, StudioMode } from './components/DecorationDock';
import {
  CHAMPAGNE_GOLD,
  clamp,
  ColorDrop,
  getInitialOrnaments,
  ICE_BLUE,
  KEEPSAKE_MAP,
  KeepsakeId,
  mix,
  OrnamentPlacement,
  PALETTE,
  SceneState,
  SkyFireEvent,
  smooth,
  TideInput,
  TrailDot,
} from './engine/constants';
import { makeSkyFire } from './engine/fireworks';
import { FrostTreeScene } from './engine/scene';

const STORAGE_KEY = 'frost_helix_xiangjiayan_v2';

interface SavedTree {
  ornaments: OrnamentPlacement[];
  tone: string;
}

function loadSavedTree(): SavedTree | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedTree;
    if (Array.isArray(parsed.ornaments) && typeof parsed.tone === 'string') {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export default function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const treeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const airCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<FrostTreeScene | null>(null);

  const initialSaved = useRef<SavedTree | null>(loadSavedTree());

  const [entered, setEntered] = useState<boolean>(false);
  const [wishVisible, setWishVisible] = useState<boolean>(false);
  const [wishRunId, setWishRunId] = useState<number>(0);
  const [mode, setMode] = useState<StudioMode>('view');
  const [selectedOrnament, setSelectedOrnament] = useState<KeepsakeId>('giftRuby');
  const [selectedColor, setSelectedColor] = useState<number>(0);
  const [crownTone, setCrownTone] = useState<string>(initialSaved.current?.tone || 'frost');
  const [galaxyOpen, setGalaxyOpen] = useState<boolean>(false);
  const [showCode, setShowCode] = useState<boolean>(false);
  const [uiHidden, setUiHidden] = useState<boolean>(false);
  const [codeProgress, setCodeProgress] = useState<number>(0);
  const [ornamentCount, setOrnamentCount] = useState<number>(
    initialSaved.current?.ornaments.length ?? getInitialOrnaments().length
  );
  const [canUndo, setCanUndo] = useState<boolean>(false);
  const [hintText, setHintText] = useState<string | null>(null);

  // Live animation state kept in ref for silky 60fps rendering without React re-renders per frame
  const simRef = useRef<{
    time: number;
    angle: number;
    velocity: number;
    growth: number;
    growing: boolean;
    wishTriggered: boolean;
    tone: string;
    scatter: number;
    expanded: boolean;
    skyTurn: number;
    drops: ColorDrop[];
    ornaments: OrnamentPlacement[];
    ornamentHistory: OrnamentPlacement[][];
    fires: SkyFireEvent[];
    fireSeq: number;
    trail: TrailDot[];
    crown: { x: number; y: number; time: number } | null;
    motion: number;
    tide: TideInput;
    hoverOrnament: { x: number; y: number; id: KeepsakeId } | null;
    pointerDown: boolean;
    pointerStartX: number;
    pointerStartY: number;
    pointerLastX: number;
    pointerMoved: boolean;
  }>({
    time: 0,
    angle: 0,
    velocity: 0,
    growth: 0,
    growing: false,
    wishTriggered: false,
    tone: initialSaved.current?.tone || 'frost',
    scatter: 0,
    expanded: false,
    skyTurn: 0.12,
    drops: [],
    ornaments: initialSaved.current?.ornaments ?? getInitialOrnaments(),
    ornamentHistory: [],
    fires: [],
    fireSeq: 0,
    trail: [],
    crown: null,
    motion: 1,
    tide: { x: 0, y: 0, held: false, active: false },
    hoverOrnament: null,
    pointerDown: false,
    pointerStartX: 0,
    pointerStartY: 0,
    pointerLastX: 0,
    pointerMoved: false,
  });

  // Sync mode/selection into refs so pointer handlers always see latest values
  const enteredRef = useRef<boolean>(entered);
  const modeRef = useRef<StudioMode>(mode);
  const ornamentRef = useRef<KeepsakeId>(selectedOrnament);
  const colorRef = useRef<number>(selectedColor);
  const showCodeRef = useRef<boolean>(showCode);

  useEffect(() => {
    enteredRef.current = entered;
  }, [entered]);
  useEffect(() => {
    modeRef.current = mode;
    if (mode !== 'ornament') {
      simRef.current.hoverOrnament = null;
    }
  }, [mode]);
  useEffect(() => {
    ornamentRef.current = selectedOrnament;
  }, [selectedOrnament]);
  useEffect(() => {
    colorRef.current = selectedColor;
  }, [selectedColor]);
  useEffect(() => {
    showCodeRef.current = showCode;
  }, [showCode]);

  const showToast = useCallback((msg: string) => {
    setHintText(msg);
  }, []);

  const triggerWish = useCallback(() => {
    setWishRunId((n) => n + 1);
    setWishVisible(true);
  }, []);

  useEffect(() => {
    if (!wishVisible) return;
    const t = window.setTimeout(() => setWishVisible(false), 7100);
    return () => window.clearTimeout(t);
  }, [wishVisible, wishRunId]);

  useEffect(() => {
    if (!hintText) return;
    const t = window.setTimeout(() => setHintText(null), 2200);
    return () => window.clearTimeout(t);
  }, [hintText]);

  const persist = useCallback(() => {
    try {
      const payload: SavedTree = {
        ornaments: simRef.current.ornaments,
        tone: simRef.current.tone,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, []);

  // Initialize FrostTreeScene and main requestAnimationFrame loop
  useEffect(() => {
    const stage = stageRef.current;
    const bg = bgCanvasRef.current;
    const tree = treeCanvasRef.current;
    const air = airCanvasRef.current;
    if (!stage || !bg || !tree || !air) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    simRef.current.motion = prefersReduced ? 0.3 : 1;

    const scene = new FrostTreeScene(bg, tree, air);
    sceneRef.current = scene;

    const handleResize = () => {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(320, rect.width);
      const h = Math.max(320, rect.height);
      const isMobile = w < 640;
      const ratio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
      scene.resize(w, h, ratio);
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    // Keep tree completely hidden on the welcome screen until the user enters
    simRef.current.growth = 0;
    simRef.current.growing = false;
    simRef.current.wishTriggered = false;
    simRef.current.crown = null;

    let raf = 0;
    let lastNow = performance.now();
    let codeTimer = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const sim = simRef.current;
      sim.time += dt;

      // Dreamy micro-light particle condensation & spiral ignition (~6.8 seconds)
      if (sim.growing) {
        sim.growth = Math.min(1, sim.growth + dt / 6.8);
        if (sim.growth >= 0.68 && !sim.crown) {
          sim.crown = { x: 0.5, y: scene.box.top / scene.box.h, time: sim.time };
        }
        if (sim.growth >= 0.88 && !sim.wishTriggered) {
          sim.wishTriggered = true;
          triggerWish();
        }
        if (sim.growth >= 1) {
          sim.growing = false;
        }
      }

      // Smooth tree auto-rotation + drag inertia
      if (!sim.pointerDown) {
        sim.velocity *= Math.exp(-dt * 4.2);
        sim.angle += sim.velocity * dt + dt * (sim.expanded ? 0.04 : 0.14) * sim.motion;
      }

      // Smooth galaxy scatter transition
      const targetScatter = sim.expanded ? 1 : 0;
      sim.scatter = mix(sim.scatter, targetScatter, 1 - Math.exp(-dt * (sim.expanded ? 2.6 : 3.2)));
      if (sim.expanded) {
        sim.skyTurn += dt * 0.085 * sim.motion;
      }

      // Trim expired fireworks & trail dots
      if (sim.fires.length > 0) {
        sim.fires = sim.fires.filter((f) => sim.time - f.time < f.life + 1);
      }
      if (sim.trail.length > 0) {
        sim.trail = sim.trail.filter((d) => sim.time - d.time < 0.52);
      }
      if (sim.drops.length > 10) {
        sim.drops = sim.drops.slice(-10);
      }

      const state: SceneState = {
        time: sim.time,
        angle: sim.angle,
        growth: smooth(0, 1, sim.growth),
        tone: sim.tone,
        motion: sim.motion,
        scatter: sim.scatter,
        expanded: sim.expanded,
        skyTurn: sim.skyTurn,
        skyTime: 0,
        drops: sim.drops,
        ornaments: sim.ornaments,
        fires: sim.fires,
        trail: sim.trail,
        crown: sim.crown,
        streamLight: sim.growing ? 1 : 0.25,
        tide: sim.tide,
        hoverOrnament: sim.hoverOrnament,
      };

      scene.draw(state);

      if (showCodeRef.current) {
        codeTimer += dt;
        if (codeTimer > 0.12) {
          codeTimer = 0;
          setCodeProgress((sim.time * 0.025) % 1);
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
    };
  }, [triggerWish]);

  const handleStartExperience = useCallback(() => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setEntered(true);
    setWishVisible(false);

    const sim = simRef.current;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      sim.growth = 1;
      sim.growing = false;
      sim.wishTriggered = true;
      if (sceneRef.current) {
        sim.crown = { x: 0.5, y: sceneRef.current.box.top / sceneRef.current.box.h, time: sim.time - 2.5 };
      }
      triggerWish();
    } else {
      sim.growth = 0.005;
      sim.growing = true;
      sim.wishTriggered = false;
      sim.crown = null;
    }
  }, [triggerWish]);

  const launchFireworkAt = useCallback((normX: number, normY: number) => {
    const sim = simRef.current;
    const seq = sim.fireSeq++;
    const fire = makeSkyFire(clamp(normX, 0.08, 0.92), clamp(normY, 0.12, 0.58), sim.time, seq, Math.random());
    sim.fires.push(fire);
    if (sim.fires.length > 8) sim.fires.shift();
  }, []);

  const triggerFireworkSalvo = useCallback(() => {
    if (simRef.current.expanded) {
      setGalaxyOpen(false);
      simRef.current.expanded = false;
    }
    const pts: Array<[number, number]> = [
      [0.2, 0.26],
      [0.8, 0.24],
      [0.28, 0.4],
      [0.74, 0.36],
    ];
    pts.forEach(([x, y], i) => {
      window.setTimeout(() => launchFireworkAt(x, y), i * 240);
    });
    showToast('烟花绽放中');
  }, [launchFireworkAt, showToast]);

  const handleSelectColor = useCallback((idx: number, triggerSplash = false) => {
    setSelectedColor(idx);
    if (triggerSplash && sceneRef.current) {
      const sim = simRef.current;
      const b = sceneRef.current.box;
      const side = Math.random() > 0.5 ? 1 : -1;
      const drop: ColorDrop = {
        color: idx,
        y: 0.25 + Math.random() * 0.52,
        side: side * (0.2 + Math.random() * 0.3),
        time: sim.time,
        seed: Math.floor(Math.random() * 900),
        from: { x: side > 0 ? 0.85 : 0.15, y: clamp((b.top + b.tall * 0.35) / b.h, 0.15, 0.6) },
      };
      sim.drops.push(drop);
      showToast(`已点亮「${PALETTE[idx].name}」光晕`);
    }
  }, [showToast]);

  const handleSelectCrownTone = useCallback(
    (id: string) => {
      setCrownTone(id);
      simRef.current.tone = id;
      simRef.current.crown = { x: 0.5, y: sceneRef.current ? sceneRef.current.box.top / sceneRef.current.box.h : 0.2, time: simRef.current.time };
      persist();
      showToast('已点亮新的树顶星芒');
    },
    [persist, showToast]
  );

  const handleToggleGalaxy = useCallback(() => {
    setGalaxyOpen((prev) => {
      const next = !prev;
      simRef.current.expanded = next;
      showToast(next ? '已展开星河，拖动可牵引星流' : '星尘汇聚为圣诞树');
      return next;
    });
  }, [showToast]);

  const handleReplay = useCallback(() => {
    setGalaxyOpen(false);
    setWishVisible(false);
    const sim = simRef.current;
    sim.expanded = false;
    sim.growth = 0.005;
    sim.growing = true;
    sim.wishTriggered = false;
    sim.crown = null;
    sim.fires = [];
    showToast('星光重聚 · 重播凝聚动画');
  }, [showToast]);

  const handleUndo = useCallback(() => {
    const sim = simRef.current;
    if (sim.ornamentHistory.length === 0) return;
    sim.ornaments = sim.ornamentHistory.pop()!;
    setOrnamentCount(sim.ornaments.length);
    setCanUndo(sim.ornamentHistory.length > 0);
    persist();
    showToast('已撤销上一步装饰');
  }, [persist, showToast]);

  const handleClearOrnaments = useCallback(() => {
    const sim = simRef.current;
    if (sim.ornaments.length === 0) return;
    sim.ornamentHistory.push([...sim.ornaments]);
    sim.ornaments = [];
    setOrnamentCount(0);
    setCanUndo(true);
    persist();
    showToast('已清空全部挂件');
  }, [persist, showToast]);

  // Pointer interaction on the interactive stage
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enteredRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const sim = simRef.current;
    sim.pointerDown = true;
    sim.pointerStartX = x;
    sim.pointerStartY = y;
    sim.pointerLastX = x;
    sim.pointerMoved = false;

    if (sim.expanded) {
      sim.tide = { x, y, held: true, active: true };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const sim = simRef.current;

    if (sim.expanded) {
      sim.tide = { x, y, held: sim.pointerDown, active: true };
    }

    // Sparkle pointer trail
    const trailHue =
      modeRef.current === 'color'
        ? PALETTE[colorRef.current].rgb
        : modeRef.current === 'ornament'
          ? KEEPSAKE_MAP.get(ornamentRef.current)?.rgb || ICE_BLUE
          : CHAMPAGNE_GOLD;
    if (sim.pointerDown || Math.random() < 0.45) {
      sim.trail.push({
        x,
        y,
        time: sim.time,
        size: 0.4 + Math.random() * 0.8,
        phase: Math.random() * 6.28,
        rgb: trailHue,
      });
    }

    // Hover preview for ornament placement
    if (enteredRef.current && !sim.expanded && modeRef.current === 'ornament') {
      sim.hoverOrnament = { x, y, id: ornamentRef.current };
    } else {
      sim.hoverOrnament = null;
    }

    if (sim.pointerDown) {
      const dx = x - sim.pointerLastX;
      const dist = Math.hypot(x - sim.pointerStartX, y - sim.pointerStartY);
      if (dist > 6) sim.pointerMoved = true;
      if (!sim.expanded) {
        sim.angle += dx * 0.0085;
        sim.velocity = dx * 0.14;
      } else {
        sim.skyTurn += dx * 0.003;
      }
      sim.pointerLastX = x;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!enteredRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const sim = simRef.current;
    const wasTap = !sim.pointerMoved;
    sim.pointerDown = false;

    if (sim.expanded) {
      sim.tide = { x, y, held: false, active: true };
      return;
    }

    if (!wasTap || !sceneRef.current) return;

    const b = sceneRef.current.box;
    const normY = clamp((y - b.top) / b.tall, 0.06, 1.02);
    const coneRadiusPx = Math.max(24, (0.04 + 0.36 * normY) * b.tall * (b.xScale || 1));
    const dxFromCenter = x - b.cx;
    const insideTree =
      y >= b.top - 24 && y <= b.base + b.tall * 0.08 && Math.abs(dxFromCenter) <= coneRadiusPx * 1.45;

    if (modeRef.current === 'ornament') {
      const spec = KEEPSAKE_MAP.get(ornamentRef.current);
      const placedY = spec?.floorOnly ? clamp(normY, 0.86, 0.99) : clamp(normY, 0.12, 0.98);
      const maxR = (0.04 + 0.33 * placedY) * (b.xScale || 1);
      const screenNormX = clamp(dxFromCenter / (b.tall * (b.xScale || 1)), -maxR * 1.15, maxR * 1.15);
      // Convert clicked screen X into tree local 3D (x, z) on the front facing hemisphere
      const depth = Math.sqrt(Math.max(0.01, maxR * maxR - screenNormX * screenNormX * 0.65));
      const cs = Math.cos(-sim.angle);
      const sn = Math.sin(-sim.angle);
      const localX = screenNormX * cs + depth * sn;
      const localZ = depth * cs - screenNormX * sn;

      sim.ornamentHistory.push([...sim.ornaments]);
      if (sim.ornamentHistory.length > 30) sim.ornamentHistory.shift();

      const item: OrnamentPlacement = {
        uid: `orn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        id: ornamentRef.current,
        x: localX,
        y: placedY,
        z: localZ,
        scale: spec?.floorOnly ? 1.06 : 0.82 + Math.random() * 0.34,
        time: sim.time,
        duration: 0.55,
        from: { x: x / b.w, y: Math.min(0.95, y / b.h + 0.12) },
      };
      sim.ornaments = [...sim.ornaments, item];
      setOrnamentCount(sim.ornaments.length);
      setCanUndo(true);
      persist();
      showToast(`已挂上「${spec?.name || '挂件'}」`);
      return;
    }

    if (modeRef.current === 'color') {
      const side = clamp(dxFromCenter / Math.max(40, coneRadiusPx), -0.6, 0.6);
      const drop: ColorDrop = {
        color: colorRef.current,
        y: clamp(normY, 0.1, 0.94),
        side,
        time: sim.time,
        seed: Math.floor(Math.random() * 900),
        from: { x: x / b.w, y: Math.min(0.96, y / b.h) },
      };
      sim.drops.push(drop);
      showToast(`「${PALETTE[colorRef.current].name}」星尘已洒落`);
      return;
    }

    // View mode: tapping sky launches fireworks, tapping tree sends a gentle golden comet pulse!
    if (insideTree) {
      const drop: ColorDrop = {
        color: colorRef.current,
        y: clamp(normY, 0.14, 0.92),
        side: clamp(dxFromCenter / Math.max(40, coneRadiusPx), -0.5, 0.5),
        time: sim.time,
        seed: Math.floor(Math.random() * 900),
        from: { x: x / b.w, y: Math.min(0.96, y / b.h) },
      };
      sim.drops.push(drop);
    } else {
      launchFireworkAt(x / b.w, y / b.h);
    }
  };

  const handlePointerLeave = () => {
    simRef.current.pointerDown = false;
    simRef.current.hoverOrnament = null;
    if (simRef.current.expanded) {
      simRef.current.tide = { ...simRef.current.tide, held: false, active: false };
    }
  };

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden bg-[#000000] text-[#eef4fa]">
      {/* Full-viewport Interactive 3-Layer Canvas Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className="absolute inset-0 touch-none cursor-grab active:cursor-grabbing"
        style={{
          cursor: !entered
            ? 'default'
            : mode === 'ornament' && !galaxyOpen
              ? 'crosshair'
              : mode === 'color' && !galaxyOpen
                ? 'pointer'
                : undefined,
        }}
      >
        <canvas ref={bgCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        <canvas ref={treeCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
        <canvas ref={airCanvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>

      {/* Subtle Optional Left-side Frost Code Scroll Backdrop */}
      <CodeOverlay visible={entered && showCode && !galaxyOpen} progress={codeProgress} />

      {/* Dreamy Opening Merry Christmas Welcome Screen (Tree hidden until user enters) */}
      <div
        aria-hidden={entered}
        onClick={handleStartExperience}
        className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-all duration-1000 ease-out ${
          entered ? 'pointer-events-none opacity-0 scale-105' : 'opacity-100 scale-100 cursor-pointer'
        }`}
      >
        <div className="relative flex max-w-xl flex-col items-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-24 rounded-full bg-[radial-gradient(circle,rgba(160,220,255,0.09)_0%,rgba(255,212,138,0.04)_42%,transparent_72%)] blur-2xl"
          />
          <p className="font-en-italic relative text-xs tracking-[0.26em] text-[#b4d6f4]/80 sm:text-sm">
            A Winter Crystal Gift &middot; For Xiang Jiayan
          </p>
          <h1 className="font-en-script welcome-title-glow animate-ethereal-float relative mt-3 text-[clamp(3.6rem,13vw,6.8rem)] leading-[1.06] select-none">
            Merry Christmas
          </h1>
          <div
            aria-hidden="true"
            className="relative my-5 h-px w-36 bg-gradient-to-r from-transparent via-[#cfe9ff]/65 to-transparent"
          />
          <p className="font-zh-editorial relative text-sm tracking-[0.24em] text-[#e6f2fc]/78 sm:text-base">
            雪落星辰 · 静待为你凝聚点亮
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleStartExperience();
            }}
            className="animate-soft-pulse relative mt-9 flex flex-col items-center gap-0.5 rounded-full border border-[#d8f0ff]/35 bg-[#040914]/55 px-9 py-3 text-[#f6fbff] backdrop-blur-md transition duration-300 hover:scale-[1.03] hover:border-[#ffe2a6]/65 hover:bg-[#0a1426]/75 focus-visible:outline-2 focus-visible:outline-[#ffd48a]"
          >
            <span className="flex items-center gap-2 text-sm tracking-[0.2em] text-[#fff6e6]">
              <Sparkles className="h-4 w-4 text-[#ffd992]" />
              <span>点亮圣诞树</span>
            </span>
            <span className="font-en-italic text-[11px] tracking-[0.18em] text-[#a9d4f7]/80">
              Light the Tree
            </span>
          </button>
        </div>
      </div>

      {/* Whisper-subtle Persistent Ornate Italic Header after entering */}
      <header
        className={`pointer-events-none fixed inset-x-0 top-[max(14px,env(safe-area-inset-top))] z-20 flex flex-col items-center px-4 text-center transition-opacity duration-1000 ${
          entered ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <p className="font-en-italic text-[10px] tracking-[0.26em] text-[#a9c8e4]/58 sm:text-[11px]">
          Frost Helix &middot; Winter Crystal Edition
        </p>
        <p className="font-en-script title-ice-glow mt-0.5 text-[clamp(1.7rem,4.4vw,2.65rem)] leading-[1.06] text-[#eef7ff]/88">
          Merry Christmas
        </p>
      </header>

      {/* Fleeting Poetic Blessing Reveal — Appears gracefully, then fades away */}
      {entered && wishVisible && (
        <section
          key={wishRunId}
          aria-label="圣诞祝福"
          onAnimationEnd={() => setWishVisible(false)}
          className={`animate-wish-fleeting pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4 ${
            uiHidden
              ? 'bottom-[max(42px,env(safe-area-inset-bottom))]'
              : mode !== 'view' && !galaxyOpen
                ? 'bottom-[max(198px,calc(env(safe-area-inset-bottom)+190px))] sm:bottom-[max(190px,calc(env(safe-area-inset-bottom)+182px))]'
                : 'bottom-[max(84px,calc(env(safe-area-inset-bottom)+76px))]'
          }`}
        >
          <div className="flex max-w-[92vw] flex-col items-center rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.86)_0%,rgba(0,0,0,0.58)_56%,rgba(0,0,0,0)_88%)] px-8 py-3.5 text-center sm:px-14 sm:py-4">
            <p className="font-zh-wish wish-glow text-[clamp(1.28rem,4.2vw,2.2rem)] leading-snug">
              项佳燕 圣诞快乐!要一直开开心心的哦
            </p>
            <span className="font-en-italic wish-sub-glow mt-1 text-xs tracking-[0.18em] text-[#d8ecff] sm:text-sm">
              May your winter sparkle with endless joy &amp; starlight
            </span>
          </div>
        </section>
      )}

      {/* Subtle Transient Feedback Toast */}
      {entered && hintText && (
        <div
          role="status"
          className="pointer-events-none fixed left-1/2 top-[max(84px,calc(env(safe-area-inset-top)+76px))] z-40 -translate-x-1/2 rounded-full border border-white/15 bg-[#040914]/82 px-4 py-1.5 text-xs text-[#ffe7b8] backdrop-blur-md shadow-lg"
        >
          {hintText}
        </div>
      )}

      {/* Responsive Interactive Decoration & Effects Studio Dock (fades in after entering) */}
      <div
        className={`transition-opacity duration-1000 ${
          entered ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <DecorationDock
          mode={mode}
          onModeChange={setMode}
          selectedOrnament={selectedOrnament}
          onSelectOrnament={setSelectedOrnament}
          selectedColor={selectedColor}
          onSelectColor={handleSelectColor}
          crownTone={crownTone}
          onSelectCrownTone={handleSelectCrownTone}
          galaxyOpen={galaxyOpen}
          onToggleGalaxy={handleToggleGalaxy}
          onReplay={handleReplay}
          onFirework={triggerFireworkSalvo}
          onShowWish={triggerWish}
          onUndo={handleUndo}
          onClearOrnaments={handleClearOrnaments}
          canUndo={canUndo}
          ornamentCount={ornamentCount}
          showCode={showCode}
          onToggleCode={() => setShowCode((v) => !v)}
          uiHidden={uiHidden}
          onToggleUiHidden={() => setUiHidden((v) => !v)}
        />
      </div>
    </main>
  );
}
