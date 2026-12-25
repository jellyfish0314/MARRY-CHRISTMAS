import { useEffect, useRef } from 'react';
import {
  Code2,
  Eye,
  EyeOff,
  Gift,
  Hand,
  Heart,
  Palette,
  RotateCcw,
  Sparkles,
  Star,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  CROWN_TONES,
  KEEPSAKES,
  KeepsakeId,
  PALETTE,
  PaletteSpec,
} from '../engine/constants';
import { paintLightKeepsake } from '../engine/keepsakes';

export type StudioMode = 'view' | 'ornament' | 'color' | 'crown';

interface DecorationDockProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  selectedOrnament: KeepsakeId;
  onSelectOrnament: (id: KeepsakeId) => void;
  selectedColor: number;
  onSelectColor: (index: number, triggerSplash?: boolean) => void;
  crownTone: string;
  onSelectCrownTone: (id: string) => void;
  galaxyOpen: boolean;
  onToggleGalaxy: () => void;
  onReplay: () => void;
  onFirework: () => void;
  onShowWish: () => void;
  onUndo: () => void;
  onClearOrnaments: () => void;
  canUndo: boolean;
  ornamentCount: number;
  showCode: boolean;
  onToggleCode: () => void;
  uiHidden: boolean;
  onToggleUiHidden: () => void;
}

function KeepsakeThumb({ id }: { id: KeepsakeId }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.translate(c.width / 2, c.height / 2);
    ctx.scale(c.width * 0.34, c.height * 0.34);
    paintLightKeepsake(ctx, id);
  }, [id]);
  return <canvas ref={ref} width={64} height={64} className="h-8 w-8 shrink-0" />;
}

export function DecorationDock({
  mode,
  onModeChange,
  selectedOrnament,
  onSelectOrnament,
  selectedColor,
  onSelectColor,
  crownTone,
  onSelectCrownTone,
  galaxyOpen,
  onToggleGalaxy,
  onReplay,
  onFirework,
  onShowWish,
  onUndo,
  onClearOrnaments,
  canUndo,
  ornamentCount,
  showCode,
  onToggleCode,
  uiHidden,
  onToggleUiHidden,
}: DecorationDockProps) {
  if (uiHidden) {
    return (
      <button
        type="button"
        onClick={onToggleUiHidden}
        aria-label="显示控制栏"
        className="fixed bottom-[max(14px,env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#030712]/70 px-3.5 py-2 text-xs text-[#e8f2fc] backdrop-blur-md transition hover:border-[#ffd48a]/50 hover:text-[#ffe3ad] focus-visible:outline-2 focus-visible:outline-[#ffd48a]"
      >
        <Eye className="h-3.5 w-3.5" />
        <span className="font-en-italic text-sm">Controls</span>
      </button>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[max(10px,env(safe-area-inset-bottom))] z-30 flex flex-col items-center gap-2 px-3">
      {/* Contextual Decoration Tray (slides cleanly above the dock when decorating) */}
      {!galaxyOpen && mode === 'ornament' && (
        <div className="pointer-events-auto flex w-full max-w-[780px] flex-col gap-1.5 rounded-2xl border border-white/12 bg-[#030712]/80 px-3 py-2.5 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-baseline gap-2 text-xs text-[#d6e6f5]/85">
              <span>轻点圣诞树即可挂上</span>
              <span className="font-en-italic text-sm text-[#98d6fc]">Tap tree to decorate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] tabular-nums text-[#a8c4de]/75">
                {ornamentCount} 件
              </span>
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#d8e8f8] transition hover:bg-white/10 disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span>撤销</span>
              </button>
              <button
                type="button"
                onClick={onClearOrnaments}
                disabled={ornamentCount === 0}
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#fca8b8] transition hover:bg-white/10 disabled:opacity-35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空</span>
              </button>
            </div>
          </div>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {KEEPSAKES.map((k) => {
              const active = selectedOrnament === k.id;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => onSelectOrnament(k.id)}
                  className={`flex min-w-[68px] shrink-0 flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 transition ${
                    active
                      ? 'bg-[#98d6fc]/18 ring-1 ring-[#98d6fc]/70 text-white'
                      : 'text-[#c9dced]/80 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <KeepsakeThumb id={k.id} />
                  <span className="whitespace-nowrap text-[11px] leading-tight">{k.name}</span>
                  <span className="font-en-italic whitespace-nowrap text-[11px] leading-none text-[#a8cbe8]/75">
                    {k.enName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!galaxyOpen && mode === 'color' && (
        <div className="pointer-events-auto flex w-full max-w-[700px] flex-col gap-1.5 rounded-2xl border border-white/12 bg-[#030712]/80 px-3 py-2.5 backdrop-blur-xl shadow-2xl">
          <div className="flex items-baseline justify-between gap-2 px-1">
            <div className="flex items-baseline gap-2 text-xs text-[#d6e6f5]/85">
              <span>选择光色并轻点树身染灯</span>
              <span className="font-en-italic text-sm text-[#ffd48a]">Starlight Pigment</span>
            </div>
          </div>
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            {PALETTE.map((p: PaletteSpec, idx: number) => {
              const active = selectedColor === idx;
              const swatch = `rgb(${p.rgb[0]},${p.rgb[1]},${p.rgb[2]})`;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectColor(idx, true)}
                  className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 transition ${
                    active
                      ? 'bg-white/14 ring-1 ring-white/55 text-white'
                      : 'bg-white/4 text-[#cfe0f0] hover:bg-white/10'
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full"
                    style={{
                      backgroundColor: swatch,
                      boxShadow: `0 0 12px ${swatch}`,
                    }}
                  />
                  <div className="flex flex-col items-start leading-tight">
                    <span className="whitespace-nowrap text-[11px]">{p.name}</span>
                    <span className="font-en-italic whitespace-nowrap text-[11px] text-[#b4cde6]/80">
                      {p.enName}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!galaxyOpen && mode === 'crown' && (
        <div className="pointer-events-auto flex w-full max-w-[540px] flex-col gap-1.5 rounded-2xl border border-white/12 bg-[#030712]/80 px-3 py-2.5 backdrop-blur-xl shadow-2xl">
          <div className="flex items-baseline gap-2 px-1 text-xs text-[#d6e6f5]/85">
            <span>树顶星芒色泽</span>
            <span className="font-en-italic text-sm text-[#ffe2a6]">Crown Starburst</span>
          </div>
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
            {CROWN_TONES.map((tone) => {
              const active = crownTone === tone.id;
              const col = `rgb(${tone.rgb[0]},${tone.rgb[1]},${tone.rgb[2]})`;
              return (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => onSelectCrownTone(tone.id)}
                  className={`flex flex-1 min-w-[105px] items-center justify-center gap-2 rounded-xl px-3 py-2 transition ${
                    active
                      ? 'bg-white/15 ring-1 ring-[#ffd48a]/70 text-white'
                      : 'bg-white/5 text-[#d4e4f4] hover:bg-white/10'
                  }`}
                >
                  <Star
                    className="h-4 w-4 shrink-0"
                    style={{ color: col, fill: col, filter: `drop-shadow(0 0 6px ${col})` }}
                  />
                  <div className="flex flex-col items-start leading-tight">
                    <span className="whitespace-nowrap text-[11px]">{tone.name}</span>
                    <span className="font-en-italic whitespace-nowrap text-[11px] text-[#b4cde6]/80">
                      {tone.enName}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Main Control Bar */}
      <nav
        aria-label="圣诞树互动工具栏"
        className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/12 bg-[#030712]/78 px-2 py-1.5 backdrop-blur-xl shadow-2xl"
      >
        <button
          type="button"
          onClick={() => {
            if (galaxyOpen) onToggleGalaxy();
            onModeChange('view');
          }}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition min-h-[40px] ${
            !galaxyOpen && mode === 'view'
              ? 'bg-[#98d6fc]/20 text-white ring-1 ring-[#98d6fc]/55'
              : 'text-[#cde0f0] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Hand className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">赏树</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (galaxyOpen) onToggleGalaxy();
            onModeChange(mode === 'ornament' ? 'view' : 'ornament');
          }}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition min-h-[40px] ${
            !galaxyOpen && mode === 'ornament'
              ? 'bg-[#ffd48a]/20 text-[#ffe6b4] ring-1 ring-[#ffd48a]/55'
              : 'text-[#cde0f0] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Gift className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">挂件</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (galaxyOpen) onToggleGalaxy();
            onModeChange(mode === 'color' ? 'view' : 'color');
          }}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition min-h-[40px] ${
            !galaxyOpen && mode === 'color'
              ? 'bg-[#98d6fc]/20 text-white ring-1 ring-[#98d6fc]/55'
              : 'text-[#cde0f0] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Palette className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">染灯</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (galaxyOpen) onToggleGalaxy();
            onModeChange(mode === 'crown' ? 'view' : 'crown');
          }}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition min-h-[40px] ${
            !galaxyOpen && mode === 'crown'
              ? 'bg-[#ffd48a]/20 text-[#ffe6b4] ring-1 ring-[#ffd48a]/55'
              : 'text-[#cde0f0] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Star className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">顶星</span>
        </button>

        <div className="mx-0.5 h-5 w-px shrink-0 bg-white/12" aria-hidden="true" />

        <button
          type="button"
          onClick={onFirework}
          className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs text-[#ffe3ad] transition hover:bg-white/10 min-h-[40px]"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">烟花</span>
        </button>

        <button
          type="button"
          onClick={onToggleGalaxy}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition min-h-[40px] ${
            galaxyOpen
              ? 'bg-[#98d6fc]/25 text-white ring-1 ring-[#98d6fc]/65'
              : 'text-[#b8daf8] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Wand2 className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">{galaxyOpen ? '收起星河' : '星河'}</span>
        </button>

        <button
          type="button"
          onClick={onShowWish}
          aria-label="再看圣诞祝福"
          className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs text-[#ffe8dc] transition hover:bg-white/10 min-h-[40px]"
        >
          <Heart className="h-3.5 w-3.5 shrink-0 text-[#f9c5d1]" />
          <span className="whitespace-nowrap">祝福</span>
        </button>

        <button
          type="button"
          onClick={onReplay}
          className="flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs text-[#cde0f0] transition hover:bg-white/10 hover:text-white min-h-[40px]"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">重播</span>
        </button>

        <button
          type="button"
          onClick={onToggleCode}
          aria-label="切换代码幕布"
          className={`hidden shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs transition md:flex min-h-[40px] ${
            showCode
              ? 'bg-white/14 text-[#d8ecff]'
              : 'text-[#9cb6ce] hover:bg-white/10 hover:text-white'
          }`}
        >
          <Code2 className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">代码</span>
        </button>

        <button
          type="button"
          onClick={onToggleUiHidden}
          aria-label="隐藏界面"
          className="flex shrink-0 items-center rounded-xl px-2 py-2 text-[#9cb6ce] transition hover:bg-white/10 hover:text-white min-h-[40px]"
        >
          <EyeOff className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}
