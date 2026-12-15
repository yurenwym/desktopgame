import { useState } from 'react';
import { Bomb, Check, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { BombRouletteView as BombViewType, WheelWedge } from '@desktopgame/shared';

interface BombRouletteViewProps {
  view: BombViewType;
  myPlayerId: string;
  isLocal?: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}

const WHEEL_COLORS = ['#2a2621', '#211e1a', '#302a23', '#25211c'];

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

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn = isLocal || view.players.length <= 1 || currentPlayer?.id === myPlayerId;
  const cols = view.gridSize <= 12 ? 4 : view.gridSize <= 16 ? 4 : 5;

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
      {/* Mode Tabs */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl p-2">
        <div className="flex gap-1">
          <button
            onClick={() => onAction({ type: 'setMode', mode: 'grid' })}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
              view.mode === 'grid' ? 'btn-primary' : 'text-muted hover:text-[var(--ink)]'
            }`}
          >
            雷区排雷
          </button>
          <button
            onClick={() => onAction({ type: 'setMode', mode: 'wheel' })}
            className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
              view.mode === 'wheel' ? 'btn-primary' : 'text-muted hover:text-[var(--ink)]'
            }`}
          >
            命运转盘
          </button>
        </div>

        {view.mode === 'grid' ? (
          <div className="flex items-center gap-1.5 pr-1 text-[11px]">
            {[1, 2, 3].map((cnt) => (
              <button
                key={cnt}
                onClick={() =>
                  onAction({ type: 'configureGrid', gridSize: view.gridSize, bombCount: cnt })
                }
                className={`rounded-lg px-2.5 py-1 ${
                  view.bombCount === cnt
                    ? 'bg-[var(--accent)]/18 text-[var(--accent)] font-medium'
                    : 'bg-[var(--surface-2)] text-muted'
                }`}
              >
                {cnt} 雷
              </button>
            ))}
          </div>
        ) : (
          <button
            onClick={() => setEditingWheel((v) => !v)}
            className="btn-ghost mr-1 flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>自定义选项</span>
          </button>
        )}
      </div>

      {/* Status Banner */}
      <div className="card-surface rounded-2xl px-4 py-3 text-center text-xs text-muted">
        {view.lastMessage}
      </div>

      {view.mode === 'grid' ? (
        <div className="card-surface rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between text-xs">
            <span className="text-muted">
              当前轮到：<strong className="text-[var(--ink)]">{currentPlayer?.name}</strong>
            </span>
            <span className="text-muted">
              连排安全：<strong className="text-[var(--accent)]">{view.safeStreak}</strong>
            </span>
          </div>

          <div
            className="mx-auto grid max-w-sm gap-2.5"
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
                      ? 'border-[var(--danger)] bg-[var(--danger)] text-white'
                      : isBomb
                        ? 'border-[var(--danger)]/50 bg-[var(--danger)]/15 text-[var(--danger)]'
                        : isRevealed
                          ? 'border-[var(--sage)]/30 bg-[var(--sage)]/10 text-[var(--sage)]'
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

          {view.explodedIndex !== null && (
            <div className="mt-5 text-center">
              <button
                onClick={() => onAction({ type: 'resetGrid' })}
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>重新埋雷</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="card-surface flex flex-col items-center rounded-2xl p-6">
          {/* Minimalist SVG Wheel */}
          <div className="relative mb-6 flex items-center justify-center">
            {/* Pointer Triangle */}
            <div className="absolute -top-2.5 z-10 h-0 w-0 border-x-8 border-t-[14px] border-x-transparent border-t-[var(--accent)]" />

            <svg
              viewBox="0 0 240 240"
              className="h-64 w-64 sm:h-72 sm:w-72"
              style={{
                transform: `rotate(${view.lastSpin?.angle ?? 0}deg)`,
                transition: 'transform 2.6s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {view.wedges.map((w, i) => {
                const count = view.wedges.length;
                const angle = 360 / count;
                const startRad = ((i * angle - 90) * Math.PI) / 180;
                const endRad = (((i + 1) * angle - 90) * Math.PI) / 180;
                const x1 = 120 + 112 * Math.cos(startRad);
                const y1 = 120 + 112 * Math.sin(startRad);
                const x2 = 120 + 112 * Math.cos(endRad);
                const y2 = 120 + 112 * Math.sin(endRad);
                const largeArc = angle > 180 ? 1 : 0;
                const midDeg = i * angle + angle / 2;

                return (
                  <g key={w.id}>
                    <path
                      d={`M120,120 L${x1},${y1} A112,112 0 ${largeArc},1 ${x2},${y2} Z`}
                      fill={WHEEL_COLORS[i % WHEEL_COLORS.length]}
                      stroke="rgba(255,248,236,0.12)"
                      strokeWidth="1"
                    />
                    <text
                      x="120"
                      y="42"
                      fill={w.tone === 'safe' ? '#6fa384' : w.tone === 'drink' ? '#d4a36a' : '#f2ede6'}
                      fontSize="9.5"
                      fontWeight="500"
                      textAnchor="middle"
                      transform={`rotate(${midDeg} 120 120)`}
                    >
                      {w.label.slice(0, 7)}
                    </text>
                  </g>
                );
              })}
              <circle cx="120" cy="120" r="22" fill="#131210" stroke="var(--accent)" strokeWidth="2" />
            </svg>
          </div>

          {view.lastSpin && (
            <div className="mb-5 rounded-xl card-elevated px-5 py-2.5 text-center">
              <div className="text-[11px] text-muted">{view.lastSpin.actorName} 转出结果</div>
              <div className="mt-0.5 text-base font-semibold text-[var(--accent)]">
                {view.lastSpin.wedge.label}
              </div>
            </div>
          )}

          <button
            onClick={() => {
              onTone('card');
              onAction({ type: 'spinWheel' });
            }}
            className="btn-primary rounded-xl px-8 py-3 text-sm"
          >
            转动命运转盘
          </button>

          {editingWheel && (
            <div className="mt-6 w-full border-t border-subtle pt-4 text-xs">
              <div className="mb-2 font-medium">编辑转盘条目（最多 12 项）</div>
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
    </div>
  );
}
