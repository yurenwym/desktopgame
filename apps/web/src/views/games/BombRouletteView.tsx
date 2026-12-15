import { useEffect, useRef, useState } from 'react';
import {
  Bomb,
  Check,
  Flame,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { BombRouletteView as BombViewType, WheelWedge } from '@desktopgame/shared';
import type { SoundTone } from '../../lib/sound';

interface BombRouletteViewProps {
  view: BombViewType;
  myPlayerId: string;
  isLocal?: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: SoundTone) => void;
}

const SPIN_DURATION_MS = 2700;

function getWedgeFill(wedge: WheelWedge, index: number): string {
  if (wedge.tone === 'safe') return '#3b7a57'; // 松绿：幸运免喝
  if (wedge.tone === 'drink') {
    if (wedge.sips >= 3) return '#a8443d'; // 暗绯红：半杯/重罚
    return index % 2 === 0 ? '#b78345' : '#9b6b35'; // 暖琥珀：饮酒
  }
  return index % 2 === 0 ? '#36302a' : '#474038'; // 深暖灰：社交惩罚
}

function RouletteWheelSvg({
  wedges,
  angle,
  spinning,
  sizeClass = 'h-72 w-72 sm:h-80 sm:w-80',
}: {
  wedges: WheelWedge[];
  angle: number;
  spinning: boolean;
  sizeClass?: string;
}) {
  const count = wedges.length;
  const sliceDeg = 360 / count;

  return (
    <div className="relative flex items-center justify-center select-none">
      {/* Top Pointer Needle */}
      <div
        className={`absolute -top-3 z-20 flex flex-col items-center ${
          spinning ? 'animate-pulse' : ''
        }`}
      >
        <div className="h-3 w-3 rounded-full border-2 border-[#f8f3ea] bg-[#d4a36a] shadow-md" />
        <div className="-mt-1 h-0 w-0 border-x-[9px] border-t-[18px] border-x-transparent border-t-[#d4a36a] drop-shadow-md" />
      </div>

      {/* Wheel Body */}
      <svg
        viewBox="0 0 260 260"
        className={`${sizeClass} drop-shadow-xl`}
        style={{
          transform: `rotate(${angle}deg)`,
          transition: `transform ${SPIN_DURATION_MS}ms cubic-bezier(0.14, 0.86, 0.24, 1)`,
        }}
      >
        {/* Outer Brushed Brass Rim */}
        <circle cx="130" cy="130" r="126" fill="#1e1b17" stroke="#d4a36a" strokeWidth="3" />

        {wedges.map((w, i) => {
          const startRad = ((i * sliceDeg - 90) * Math.PI) / 180;
          const endRad = (((i + 1) * sliceDeg - 90) * Math.PI) / 180;
          const x1 = 130 + 118 * Math.cos(startRad);
          const y1 = 130 + 118 * Math.sin(startRad);
          const x2 = 130 + 118 * Math.cos(endRad);
          const y2 = 130 + 118 * Math.sin(endRad);
          const largeArc = sliceDeg > 180 ? 1 : 0;
          const midDeg = i * sliceDeg + sliceDeg / 2;

          // Rim peg position at each divider
          const pegX = 130 + 121 * Math.cos(startRad);
          const pegY = 130 + 121 * Math.sin(startRad);

          return (
            <g key={w.id}>
              <path
                d={`M130,130 L${x1},${y1} A118,118 0 ${largeArc},1 ${x2},${y2} Z`}
                fill={getWedgeFill(w, i)}
                stroke="rgba(255,248,236,0.22)"
                strokeWidth="1.2"
              />
              {/* Readable Label along radius */}
              <text
                x="130"
                y="45"
                fill="#faf6ef"
                fontSize={count > 9 ? '9.5' : '11'}
                fontWeight="600"
                textAnchor="middle"
                transform={`rotate(${midDeg} 130 130)`}
              >
                {w.label.slice(0, 8)}
              </text>
              {w.sips > 0 && (
                <text
                  x="130"
                  y="60"
                  fill="rgba(250,246,239,0.78)"
                  fontSize="8.5"
                  textAnchor="middle"
                  transform={`rotate(${midDeg} 130 130)`}
                >
                  {w.sips >= 3 ? '半杯' : `${w.sips}口`}
                </text>
              )}
              <circle cx={pegX} cy={pegY} r="2.2" fill="#f3e5cc" />
            </g>
          );
        })}

        {/* Center Hub */}
        <circle cx="130" cy="130" r="24" fill="#171512" stroke="#d4a36a" strokeWidth="2.5" />
        <circle cx="130" cy="130" r="7" fill="#d4a36a" />
      </svg>
    </div>
  );
}

export function BombRouletteView({
  view,
  myPlayerId,
  isLocal,
  onAction,
  onTone,
}: BombRouletteViewProps) {
  const [editingWheel, setEditingWheel] = useState(false);
  const [newWedgeLabel, setNewWedgeLabel] = useState('');
  const [newWedgeSips, setNewWedgeSips] = useState(1);
  const [autoWheelOnBoom, setAutoWheelOnBoom] = useState(true);

  // Zero-spoiler spin state
  const initialSpinIdRef = useRef<number>(view.lastSpin?.spinId ?? 0);
  const lastHandledSpinIdRef = useRef<number>(view.lastSpin?.spinId ?? 0);
  const prevExplodedRef = useRef<number | null>(view.explodedIndex);

  const [displayAngle, setDisplayAngle] = useState<number>(view.lastSpin?.angle ?? 0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [settledSpin, setSettledSpin] = useState<BombViewType['lastSpin']>(
    view.lastSpin?.spinId ? view.lastSpin : null,
  );
  const [shakingGrid, setShakingGrid] = useState(false);
  const [showPunishModal, setShowPunishModal] = useState(false);

  // Handle wheel spins & bomb->wheel linkage cleanly without spoiling result mid-spin
  useEffect(() => {
    const spin = view.lastSpin;
    const explodedNow =
      view.explodedIndex !== null &&
      view.explodedIndex >= 0 &&
      prevExplodedRef.current === null;
    prevExplodedRef.current = view.explodedIndex;

    if (!spin || spin.spinId === lastHandledSpinIdRef.current) {
      return;
    }
    lastHandledSpinIdRef.current = spin.spinId;

    // Ignore stale spin present on initial mount
    if (spin.spinId === initialSpinIdRef.current) {
      setDisplayAngle(spin.angle);
      setSettledSpin(spin);
      return;
    }

    const startWheelTransition = () => {
      setIsSpinning(true);
      setSettledSpin(null);
      onTone('wheel');
      // Defer angle update 1 frame so newly mounted modal wheel animates from prev angle
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setDisplayAngle(spin.angle);
        });
      });

      const stopTimer = setTimeout(() => {
        setIsSpinning(false);
        setSettledSpin(spin);
        onTone(spin.wedge.tone === 'safe' ? 'win' : 'clink');
      }, SPIN_DURATION_MS + 60);

      return () => clearTimeout(stopTimer);
    };

    if (explodedNow && view.mode === 'grid') {
      setShakingGrid(true);
      onTone('boom');
      const shakeTimer = setTimeout(() => setShakingGrid(false), 580);

      if (autoWheelOnBoom) {
        let cleanupSpin: (() => void) | undefined;
        const openModalTimer = setTimeout(() => {
          setShowPunishModal(true);
          cleanupSpin = startWheelTransition();
        }, 560);

        return () => {
          clearTimeout(shakeTimer);
          clearTimeout(openModalTimer);
          cleanupSpin?.();
        };
      } else {
        setDisplayAngle(spin.angle);
        setSettledSpin(spin);
        return () => clearTimeout(shakeTimer);
      }
    }

    return startWheelTransition();
  }, [autoWheelOnBoom, onTone, view.explodedIndex, view.lastSpin, view.mode]);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn = isLocal || view.players.length <= 1 || currentPlayer?.id === myPlayerId;
  const cols = view.gridSize <= 9 ? 3 : view.gridSize <= 16 ? 4 : 5;

  const remainingCells = Math.max(1, view.gridSize - view.revealed.length);
  const safeRemaining = Math.max(0, view.gridSize - view.bombCount - view.revealed.length);
  const riskPct =
    view.explodedIndex !== null
      ? view.explodedIndex >= 0
        ? 100
        : 0
      : Math.min(100, Math.round((view.bombCount / remainingCells) * 100));
  const isHighRisk = riskPct >= 40 && view.explodedIndex === null;

  const handleAddWedge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWedgeLabel.trim()) return;
    const updated: WheelWedge[] = [
      ...view.wedges,
      {
        id: `cw_${Date.now().toString(36)}`,
        label: newWedgeLabel.trim().slice(0, 16),
        sips: newWedgeSips,
        tone: newWedgeSips > 0 ? 'drink' : 'social',
      },
    ];
    onAction({ type: 'updateWedges', wedges: updated });
    setNewWedgeLabel('');
  };

  const handleRemoveWedge = (id: string) => {
    if (view.wedges.length <= 2) return;
    onAction({ type: 'updateWedges', wedges: view.wedges.filter((w) => w.id !== id) });
  };

  return (
    <div className="space-y-4">
      {/* Top Mode & Config Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-2.5">
        <div className="flex gap-1">
          <button
            onClick={() => {
              setShowPunishModal(false);
              onAction({ type: 'setMode', mode: 'grid' });
            }}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
              view.mode === 'grid' ? 'btn-primary' : 'text-muted hover:text-[var(--ink)]'
            }`}
          >
            雷区排雷
          </button>
          <button
            onClick={() => {
              setShowPunishModal(false);
              onAction({ type: 'setMode', mode: 'wheel' });
            }}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
              view.mode === 'wheel' ? 'btn-primary' : 'text-muted hover:text-[var(--ink)]'
            }`}
          >
            命运转盘
          </button>
        </div>

        {view.mode === 'grid' ? (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {/* Grid Size Presets */}
            <div className="flex rounded-lg bg-[var(--surface-2)] p-0.5">
              {[9, 16, 25].map((sz) => (
                <button
                  key={sz}
                  onClick={() =>
                    onAction({
                      type: 'configureGrid',
                      gridSize: sz,
                      bombCount: Math.min(view.bombCount, sz - 1),
                    })
                  }
                  className={`rounded-md px-2 py-1 ${
                    view.gridSize === sz
                      ? 'bg-[var(--surface)] font-medium text-[var(--ink)]'
                      : 'text-muted'
                  }`}
                >
                  {sz}格
                </button>
              ))}
            </div>

            {/* Bomb Count Presets */}
            <div className="flex rounded-lg bg-[var(--surface-2)] p-0.5">
              {[1, 2, 3].map((cnt) => (
                <button
                  key={cnt}
                  onClick={() =>
                    onAction({ type: 'configureGrid', gridSize: view.gridSize, bombCount: cnt })
                  }
                  className={`rounded-md px-2 py-1 ${
                    view.bombCount === cnt
                      ? 'bg-[var(--surface)] font-medium text-[var(--accent)]'
                      : 'text-muted'
                  }`}
                >
                  {cnt}雷
                </button>
              ))}
            </div>

            <button
              onClick={() => setAutoWheelOnBoom((v) => !v)}
              className={`rounded-lg px-2.5 py-1 transition ${
                autoWheelOnBoom
                  ? 'bg-[var(--accent)]/16 font-medium text-[var(--accent)]'
                  : 'bg-[var(--surface-2)] text-muted'
              }`}
              title="踩中炸弹后自动弹出惩罚转盘"
            >
              踩雷转盘{autoWheelOnBoom ? '开' : '关'}
            </button>
          </div>
        ) : (
          <button
            onClick={() => setEditingWheel((v) => !v)}
            className="btn-ghost flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>自定义转盘</span>
          </button>
        )}
      </div>

      {view.mode === 'grid' ? (
        <div className={`card-surface rounded-2xl p-5 ${shakingGrid ? 'animate-cup-shake' : ''}`}>
          {/* Escalating Risk Gauge */}
          <div className="mb-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted">
                {isLocal ? (
                  '手机放桌面，大家自由轮流点格 · 谁点炸谁转盘'
                ) : (
                  <>
                    当前轮到：<strong className="text-[var(--ink)]">{currentPlayer?.name}</strong>
                  </>
                )}
              </span>

              <div className="flex items-center gap-2">
                <span className="text-muted">余 {safeRemaining} 安全格</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-xs font-semibold ${
                    isHighRisk || view.explodedIndex !== null
                      ? 'bg-[var(--danger)]/15 text-[var(--danger)]'
                      : 'bg-[var(--accent)]/15 text-[var(--accent)]'
                  }`}
                >
                  {isHighRisk && <Flame className="h-3 w-3" />}
                  中雷率 {riskPct}%
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${riskPct}%`,
                  backgroundColor:
                    riskPct >= 40 ? 'var(--danger)' : riskPct >= 22 ? 'var(--accent)' : 'var(--sage)',
                }}
              />
            </div>
          </div>

          {/* Mine Grid */}
          <div
            className={`mx-auto grid gap-2.5 ${view.gridSize === 9 ? 'max-w-xs' : 'max-w-sm'}`}
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: view.gridSize }).map((_, idx) => {
              const isRevealed = view.revealed.includes(idx);
              const isBomb = view.revealedBombs.includes(idx);
              const isExplodedCell = view.explodedIndex === idx;

              return (
                <button
                  key={idx}
                  disabled={!isMyTurn || isRevealed || view.explodedIndex !== null}
                  onClick={() => {
                    onTone('tap');
                    onAction({ type: 'tapCell', index: idx });
                  }}
                  className={`flex aspect-square items-center justify-center rounded-xl border text-sm font-medium transition ${
                    isExplodedCell
                      ? 'scale-105 border-[var(--danger)] bg-[var(--danger)] text-white shadow-lg'
                      : isBomb
                        ? 'border-[var(--danger)]/50 bg-[var(--danger)]/15 text-[var(--danger)]'
                        : isRevealed
                          ? 'border-[var(--sage)]/30 bg-[var(--sage)]/10 text-[var(--sage)]'
                          : isHighRisk
                            ? 'border-[var(--danger)]/35 bg-[var(--surface-2)] hover:border-[var(--danger)] active:scale-95'
                            : 'border-subtle bg-[var(--surface-2)] hover:border-[var(--accent)]/60 active:scale-95'
                  }`}
                >
                  {isBomb ? (
                    <Bomb className="h-5 w-5" />
                  ) : isRevealed ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <span className="font-mono text-xs text-muted">{idx + 1}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Exploded / Cleared Footer */}
          {view.explodedIndex !== null && (
            <div className="animate-pop mt-5 space-y-3 text-center">
              {view.explodedIndex === -1 ? (
                <div className="text-sm font-semibold text-[var(--sage)]">
                  🎉 所有安全格全部排完，全场安全过关！
                </div>
              ) : (
                !isSpinning &&
                settledSpin && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2 text-xs">
                    <span className="text-muted">踩雷惩罚：</span>
                    <strong className="text-sm text-[var(--danger)]">
                      {settledSpin.wedge.label}
                    </strong>
                  </div>
                )
              )}

              <div className="flex justify-center gap-2.5">
                <button
                  onClick={() => {
                    setShowPunishModal(false);
                    onAction({ type: 'resetGrid' });
                  }}
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>重新埋雷</span>
                </button>
                {view.explodedIndex >= 0 && (
                  <button
                    onClick={() => setShowPunishModal(true)}
                    className="btn-ghost rounded-xl px-4 py-2.5 text-xs"
                  >
                    查看惩罚转盘
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Standalone Fate Wheel Stage */
        <div className="card-surface flex flex-col items-center rounded-2xl p-6">
          <div className="mb-5">
            <RouletteWheelSvg
              wedges={view.wedges}
              angle={displayAngle}
              spinning={isSpinning}
            />
          </div>

          {/* Zero-Spoiler Result Area */}
          <div className="mb-5 flex min-h-16 items-center justify-center">
            {isSpinning ? (
              <div className="rounded-xl card-elevated px-5 py-3 text-xs text-[var(--accent)]">
                指针飞速旋转中，命运即将揭晓…
              </div>
            ) : settledSpin ? (
              <div className="animate-pop rounded-2xl border border-[var(--accent)]/45 bg-[var(--accent)]/10 px-6 py-3 text-center">
                <div className="text-[11px] text-muted">
                  {isLocal ? '本轮转出结果' : `${settledSpin.actorName} 转出结果`}
                </div>
                <div className="mt-0.5 text-lg font-bold text-[var(--accent)]">
                  {settledSpin.wedge.label}
                </div>
              </div>
            ) : (
              <div className="text-xs text-muted">点击下方按钮启动命运转盘</div>
            )}
          </div>

          <button
            disabled={isSpinning}
            onClick={() => onAction({ type: 'spinWheel' })}
            className="btn-primary flex items-center gap-2 rounded-xl px-8 py-3 text-sm"
          >
            <Sparkles className="h-4 w-4" />
            <span>{isSpinning ? '正在旋转…' : '转动命运转盘'}</span>
          </button>

          {/* Legend */}
          <div className="mt-5 flex flex-wrap justify-center gap-3 text-[11px] text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#b78345]" /> 轻饮
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#a8443d]" /> 重罚
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#3b7a57]" /> 幸运免喝
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#474038]" /> 社交挑战
            </span>
          </div>

          {/* Custom Wheel Editor */}
          {editingWheel && (
            <div className="mt-6 w-full border-t border-subtle pt-4 text-xs">
              <div className="mb-2 font-medium">编辑转盘条目（2–12 项）</div>
              <div className="mb-3 space-y-1.5">
                {view.wedges.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-3 py-2"
                  >
                    <span>
                      {w.label}
                      {w.sips > 0 && (
                        <span className="ml-2 text-[11px] text-[var(--accent)]">{w.sips} 口</span>
                      )}
                    </span>
                    <button
                      onClick={() => handleRemoveWedge(w.id)}
                      className="text-muted hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <form onSubmit={handleAddWedge} className="flex gap-2">
                <input
                  value={newWedgeLabel}
                  onChange={(e) => setNewWedgeLabel(e.target.value)}
                  placeholder="新增惩罚项，如：模仿一种动物"
                  className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                />
                <select
                  value={newWedgeSips}
                  onChange={(e) => setNewWedgeSips(Number(e.target.value))}
                  className="rounded-xl border border-subtle bg-[var(--surface-2)] px-2 text-xs"
                >
                  <option value={0}>不记口</option>
                  <option value={1}>1 口</option>
                  <option value={2}>2 口</option>
                  <option value={3}>半杯</option>
                </select>
                <button type="submit" className="btn-ghost rounded-xl px-3">
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Bomb -> Auto Punishment Wheel Modal */}
      {showPunishModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-xs"
          onClick={() => {
            if (!isSpinning) setShowPunishModal(false);
          }}
        >
          <div
            className="card-surface animate-pop flex w-full max-w-sm flex-col items-center rounded-2xl p-6 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex w-full items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--danger)]">
                <Bomb className="h-4 w-4" />
                <span>踩中炸弹 · 惩罚轮盘</span>
              </span>
              {!isSpinning && (
                <button
                  onClick={() => setShowPunishModal(false)}
                  className="p-1 text-muted hover:text-[var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="my-3">
              <RouletteWheelSvg
                wedges={view.wedges}
                angle={displayAngle}
                spinning={isSpinning}
                sizeClass="h-64 w-64"
              />
            </div>

            <div className="my-3 flex min-h-14 items-center justify-center">
              {isSpinning ? (
                <span className="text-xs text-[var(--accent)]">惩罚转盘正在减速…</span>
              ) : settledSpin ? (
                <div className="animate-pop rounded-xl border border-[var(--danger)]/45 bg-[var(--danger)]/12 px-5 py-2.5">
                  <div className="text-[11px] text-muted">最终惩罚</div>
                  <div className="text-lg font-bold text-[var(--danger)]">
                    {settledSpin.wedge.label}
                  </div>
                </div>
              ) : null}
            </div>

            {!isSpinning && (
              <div className="mt-2 flex w-full gap-2">
                <button
                  onClick={() => onAction({ type: 'spinWheel' })}
                  className="btn-ghost flex-1 rounded-xl py-2.5 text-xs"
                >
                  不服再转一次
                </button>
                <button
                  onClick={() => {
                    setShowPunishModal(false);
                    onAction({ type: 'resetGrid' });
                  }}
                  className="btn-primary flex-1 rounded-xl py-2.5 text-xs"
                >
                  重新埋雷
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
