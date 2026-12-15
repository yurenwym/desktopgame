import { useEffect, useRef, useState } from 'react';
import { Dices, Eye, EyeOff, Minus, Plus, RotateCcw, ShieldAlert } from 'lucide-react';
import type { LiarsDiceView } from '@desktopgame/shared';
import { RealisticDie } from '../../components/RealisticDie';

type ToneType = 'tap' | 'card' | 'clink' | 'boom' | 'win' | 'dice';

interface LiarsDiceViewProps {
  view: LiarsDiceView;
  myPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: ToneType) => void;
}

export function LiarsDiceView({ view, myPlayerId, onAction, onTone }: LiarsDiceViewProps) {
  const [hidden, setHidden] = useState(false);
  const [bidCount, setBidCount] = useState(2);
  const [bidFace, setBidFace] = useState(3);
  const [rollNonce, setRollNonce] = useState(1);
  const prevRoundRef = useRef(view.round);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn = view.phase === 'bidding' && currentPlayer?.id === myPlayerId;
  const canAdjustDiceCount = view.phase === 'reveal' || !view.currentBid;
  const minStartBid = view.totalDice >= 4 ? 2 : 1;

  // Automatically trigger 3D tumble roll animation & rattle SFX when a new round deals
  useEffect(() => {
    if (view.round !== prevRoundRef.current) {
      prevRoundRef.current = view.round;
      setRollNonce((n) => n + 1);
      onTone('dice');
    }
  }, [onTone, view.round]);

  useEffect(() => {
    if (!view.currentBid) {
      setBidCount(Math.max(minStartBid, Math.min(view.totalDice, Math.floor(view.totalDice / 4) || minStartBid)));
      setBidFace(4);
    } else if (view.currentBid.face < 6) {
      setBidCount(view.currentBid.count);
      setBidFace(view.currentBid.face + 1);
    } else {
      setBidCount(Math.min(view.totalDice, view.currentBid.count + 1));
      setBidFace(2);
    }
  }, [minStartBid, view.currentBid, view.totalDice]);

  const isBidValid = (() => {
    if (!view.currentBid) return bidCount >= minStartBid && bidCount <= view.totalDice;
    if (bidCount > view.currentBid.count) return bidCount <= view.totalDice;
    return bidCount === view.currentBid.count && bidFace > view.currentBid.face;
  })();

  const wildActive = view.onesWild && !view.onesBroken;

  return (
    <div className="space-y-4">
      {/* Top Info & Dice Count Config Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span>第 {view.round} 轮</span>
          <span className="text-muted">全场共 {view.totalDice} 颗骰子</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Adjustable Dice Per Player (when not mid-bidding) */}
          <div className="flex items-center gap-1 rounded-xl bg-[var(--surface-2)] px-1.5 py-1 text-[11px]">
            <span className="px-1 text-muted">每人</span>
            <button
              disabled={!canAdjustDiceCount || view.dicePerPlayer <= 1}
              onClick={() => onAction({ type: 'setDiceCount', count: view.dicePerPlayer - 1 })}
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[var(--surface)] disabled:opacity-35"
              title={canAdjustDiceCount ? '减少每人骰子数' : '开盅后可调整骰子数量'}
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-7 text-center font-mono font-semibold text-[var(--accent)]">
              {view.dicePerPlayer}颗
            </span>
            <button
              disabled={!canAdjustDiceCount || view.dicePerPlayer >= 8}
              onClick={() => onAction({ type: 'setDiceCount', count: view.dicePerPlayer + 1 })}
              className="flex h-6 w-6 items-center justify-center rounded-md hover:bg-[var(--surface)] disabled:opacity-35"
              title={canAdjustDiceCount ? '增加每人骰子数' : '开盅后可调整骰子数量'}
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <button
            disabled={Boolean(view.currentBid)}
            onClick={() => onAction({ type: 'toggleOnesWild' })}
            className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
              wildActive
                ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-muted'
            } disabled:cursor-default`}
          >
            {wildActive ? '1 点万能生效中' : view.onesWild ? '已叫 1 点 · 破斋' : '纯斋局'}
          </button>
        </div>
      </div>

      {/* Players Ring */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {view.players.map((p, idx) => {
          const active = view.phase === 'bidding' && idx === view.turnIndex;
          const isMe = p.id === myPlayerId;
          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 text-xs transition ${
                active ? 'border border-[var(--accent)] bg-[var(--accent)]/10' : 'card-surface'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate font-medium">
                  {p.name} {isMe ? '(我)' : ''}
                </span>
                <span className="text-[11px] text-muted">{view.diceCounts[p.id]} 骰</span>
              </div>
              <div className="mt-1 text-[11px] text-muted">
                落败 {view.lossesByPlayer[p.id] || 0} 次
              </div>
            </div>
          );
        })}
      </div>

      {/* Current Bid / Reveal Centerpiece */}
      <div className="card-surface rounded-2xl p-5 text-center">
        <p className="text-xs text-muted">{view.lastMessage}</p>

        {view.phase === 'bidding' ? (
          <div className="my-5">
            {view.currentBid ? (
              <div className="inline-flex items-center gap-5 rounded-2xl card-elevated px-6 py-4">
                <div className="text-left">
                  <div className="text-[11px] text-muted">
                    {view.currentBid.playerName} 当前叫点
                  </div>
                  <div className="mt-0.5 text-2xl font-semibold text-[var(--accent)]">
                    {view.currentBid.count} 个
                  </div>
                </div>
                <RealisticDie value={view.currentBid.face} size="md" />
              </div>
            ) : (
              <div className="py-4 text-sm text-muted">
                等待 {currentPlayer?.name} 发起首轮叫点
              </div>
            )}
          </div>
        ) : (
          view.revealResult && (
            <div className="animate-pop my-4 space-y-4">
              <div className="rounded-2xl card-elevated p-4">
                <div className="text-sm font-semibold text-[var(--accent)]">
                  全场共 {view.revealResult.actualCount} 个 {view.revealResult.bid.face}
                  {view.revealResult.onesCountedAsWild ? '（含 1 点万能）' : ''}
                </div>
                <div className="mt-1 text-xs text-muted">
                  叫点：{view.revealResult.bid.count} 个 {view.revealResult.bid.face} ·{' '}
                  <span className="font-medium text-[var(--danger)]">
                    {view.revealResult.loserName} 落败罚酒
                  </span>
                </div>
              </div>

              {view.revealedDice && (
                <div className="grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                  {view.players.map((p) => {
                    const dice = view.revealedDice![p.id] || [];
                    return (
                      <div key={p.id} className="rounded-xl card-elevated p-3">
                        <div className="mb-2 text-xs font-medium">{p.name}</div>
                        <div className="flex flex-wrap gap-2">
                          {dice.map((d, i) => {
                            const match =
                              d === view.revealResult!.bid.face ||
                              (view.revealResult!.onesCountedAsWild && d === 1);
                            return <RealisticDie key={i} value={d} highlight={match} size="sm" />;
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <button
                onClick={() => {
                  onTone('dice');
                  onAction({ type: 'nextRound' });
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>重新摇盅 · 下一轮</span>
              </button>
            </div>
          )
        )}
      </div>

      {/* My 3D Dice Cup */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-medium">
            我的骰盅（{view.myDice.length} 颗 · 仅自己可见）
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setHidden(false);
                setRollNonce((n) => n + 1);
                onTone('dice');
              }}
              className="btn-ghost flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px]"
              title="重播摇骰动画（点数不变）"
            >
              <Dices className="h-3 w-3 text-[var(--accent)]" />
              <span>晃一晃</span>
            </button>
            <button
              onClick={() => setHidden((h) => !h)}
              className="btn-ghost flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px]"
            >
              {hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              <span>{hidden ? '偷看骰子' : '盖上防窥'}</span>
            </button>
          </div>
        </div>

        <div className="flex min-h-24 flex-wrap items-center justify-center gap-3.5 rounded-2xl bg-[radial-gradient(circle_at_center,_rgba(212,163,106,0.06)_0%,_rgba(18,16,14,0.45)_80%)] px-4 py-4">
          {hidden ? (
            <div className="flex flex-col items-center py-2 text-xs text-muted">
              <Dices className="mb-1.5 h-6 w-6 text-[var(--accent)]/80" />
              <span>骰盅已扣盖，点击右上角查看点数</span>
            </div>
          ) : (
            view.myDice.map((d, idx) => (
              <RealisticDie
                key={`${view.myDice.length}_${idx}`}
                value={d}
                rollNonce={rollNonce}
                index={idx}
                size="md"
              />
            ))
          )}
        </div>
      </div>

      {/* Bidding Controls */}
      {isMyTurn && (
        <div className="card-surface animate-pop space-y-4 rounded-2xl p-4">
          <div className="text-xs font-medium text-[var(--accent)]">
            轮到你操作：提高叫点或开盅抓谎
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted">数量</span>
              <button
                onClick={() => setBidCount((c) => Math.max(minStartBid, c - 1))}
                className="btn-ghost h-9 w-9 rounded-xl text-base"
              >
                −
              </button>
              <span className="w-10 text-center font-mono text-lg font-semibold">{bidCount}</span>
              <button
                onClick={() => setBidCount((c) => Math.min(view.totalDice, c + 1))}
                className="btn-ghost h-9 w-9 rounded-xl text-base"
              >
                +
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="mr-1 text-xs text-muted">点数</span>
              {[1, 2, 3, 4, 5, 6].map((f) => (
                <button
                  key={f}
                  onClick={() => setBidFace(f)}
                  className={`h-9 w-9 rounded-xl font-mono text-sm font-semibold transition ${
                    bidFace === f
                      ? 'btn-primary'
                      : 'btn-ghost text-muted hover:text-[var(--ink)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              disabled={!isBidValid}
              onClick={() => {
                onTone('tap');
                onAction({ type: 'bid', count: bidCount, face: bidFace });
              }}
              className="btn-primary flex-1 rounded-xl py-2.5 text-sm"
            >
              叫点：{bidCount} 个 {bidFace}
            </button>

            {view.currentBid && (
              <button
                onClick={() => {
                  onTone('boom');
                  onAction({ type: 'challenge' });
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--danger)] px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>开盅！</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
