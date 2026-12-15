import { useEffect, useState } from 'react';
import { Check, Crown, RotateCcw, Sparkles } from 'lucide-react';
import {
  cardNiuPoint,
  type DouNiuCard,
  type DouNiuView as DouNiuViewType,
} from '@desktopgame/shared';

type ToneType = 'tap' | 'card' | 'clink' | 'boom' | 'win' | 'dice';

interface DouNiuViewProps {
  view: DouNiuViewType;
  myPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: ToneType) => void;
}

function PokerCard({
  card,
  selected,
  grouped,
  size = 'md',
  onClick,
}: {
  card: DouNiuCard;
  selected?: boolean;
  grouped?: 'base' | 'point';
  size?: 'sm' | 'md';
  onClick?: () => void;
}) {
  const isRed = card.suit === '♥' || card.suit === '♦';
  const dim =
    size === 'sm'
      ? 'h-16 w-11 rounded-lg p-1.5 text-xs'
      : 'h-28 w-[74px] rounded-xl p-2 text-sm sm:h-32 sm:w-20';

  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className={`relative flex flex-col justify-between border bg-[#f8f5ef] text-[#181613] shadow-sm transition select-none ${dim} ${
        selected
          ? '-translate-y-2.5 border-[var(--accent)] ring-2 ring-[var(--accent)]/60 shadow-lg'
          : grouped === 'base'
            ? 'border-[var(--accent)]/70'
            : 'border-[#d6ccbc]'
      } ${onClick ? 'cursor-pointer hover:-translate-y-1' : 'cursor-default'}`}
    >
      <div className={`text-left font-bold leading-none ${isRed ? 'text-[#b83f39]' : ''}`}>
        <div>{card.rank}</div>
        <div className={size === 'sm' ? 'text-[10px]' : 'text-xs'}>{card.suit}</div>
      </div>
      <div
        className={`text-center ${size === 'sm' ? 'text-base' : 'text-2xl'} ${
          isRed ? 'text-[#b83f39]' : ''
        }`}
      >
        {card.suit}
      </div>
      <div className="text-right text-[9px] font-mono text-[#7c7469]">
        {cardNiuPoint(card.rank)}点
      </div>
    </button>
  );
}

function CardBack() {
  return (
    <div className="flex h-28 w-[74px] flex-col items-center justify-center rounded-xl border border-[var(--accent)]/40 bg-gradient-to-br from-[#27231e] to-[#171512] text-[var(--accent)] sm:h-32 sm:w-20">
      <span className="font-mono text-xl font-semibold opacity-80">?</span>
      <span className="mt-1 text-[10px] text-muted">暗牌</span>
    </div>
  );
}

export function DouNiuView({ view, myPlayerId, onAction, onTone }: DouNiuViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds([]);
  }, [view.round, view.phase]);

  const isBanker = view.bankerId === myPlayerId;
  const myRobDone = view.robBids[myPlayerId] !== undefined;
  const myBetDone = view.bets[myPlayerId] !== undefined;
  const myShown = Boolean(view.shownHands[myPlayerId]);

  const toggleSelect = (id: string) => {
    if (view.phase !== 'arrange' || myShown) return;
    onTone('tap');
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const selectedCards = view.myCards.filter((c) => selectedIds.includes(c.id));
  const selectedSum = selectedCards.reduce((s, c) => s + cardNiuPoint(c.rank), 0);
  const manualThreeValid = selectedIds.length === 3 && selectedSum % 10 === 0;

  const phaseTitle =
    view.phase === 'rob_banker'
      ? '阶段 1 · 明牌抢庄'
      : view.phase === 'betting'
        ? '阶段 2 · 闲家下注'
        : view.phase === 'arrange'
          ? '阶段 3 · 拼牛摊牌'
          : '阶段 4 · 比牌结算';

  return (
    <div className="space-y-4">
      {/* Top Status Strip */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span>第 {view.round} 局</span>
          <span className="rounded-md bg-[var(--accent)]/15 px-2 py-0.5 font-medium text-[var(--accent)]">
            {phaseTitle}
          </span>
        </div>
        <div className="text-muted">
          底分 {view.baseStake} · {view.specialHands ? '含五花/炸弹/五小牛' : '经典牛牛'}
        </div>
      </div>

      {/* Players & Chips Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {view.players.map((p) => {
          const pIsBanker = view.bankerId === p.id;
          const pRob = view.robBids[p.id];
          const pBet = view.bets[p.id];
          const pShown = Boolean(view.shownHands[p.id]);
          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 text-xs ${
                pIsBanker
                  ? 'border border-[var(--accent)]/60 bg-[var(--accent)]/10'
                  : 'card-surface'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 truncate font-medium">
                  {pIsBanker && <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />}
                  {p.name} {p.id === myPlayerId ? '(我)' : ''}
                </span>
                <span className="font-mono text-[var(--accent)]">{view.chips[p.id] ?? 1000}</span>
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {view.phase === 'rob_banker' &&
                  (pRob === undefined ? '考虑抢庄…' : pRob === 0 ? '不抢' : `抢庄 ×${pRob}`)}
                {view.phase === 'betting' &&
                  (pIsBanker
                    ? `庄家 ×${view.bankerMultiplier}`
                    : pBet === undefined
                      ? '选择倍数…'
                      : `下注 ×${pBet}`)}
                {view.phase === 'arrange' &&
                  (pShown
                    ? '已亮牌 ✓'
                    : pIsBanker
                      ? `庄家 ×${view.bankerMultiplier} · 拼牛中`
                      : `下注 ×${pBet || 1} · 拼牛中`)}
                {view.phase === 'settle' &&
                  (pIsBanker ? `庄家 ×${view.bankerMultiplier}` : `闲家 ×${pBet || 1}`)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Center Message / Settlement Table */}
      <div className="card-surface rounded-2xl p-5">
        <p className="text-center text-xs text-muted">{view.lastMessage}</p>

        {view.phase === 'settle' && (
          <div className="animate-pop mt-4 space-y-3">
            {view.settlements.map((s) => {
              const cards = view.revealedHands?.[s.playerId] || [];
              const baseSet = new Set(s.hand.baseThreeIds);
              const baseCards = cards.filter((c) => baseSet.has(c.id));
              const pointCards = cards.filter((c) => !baseSet.has(c.id));
              const positive = s.delta > 0;
              const negative = s.delta < 0;

              return (
                <div
                  key={s.playerId}
                  className={`rounded-2xl p-3.5 ${
                    s.isBanker
                      ? 'border border-[var(--accent)]/45 bg-[var(--accent)]/8'
                      : 'card-elevated'
                  }`}
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      {s.isBanker && <Crown className="h-3.5 w-3.5 text-[var(--accent)]" />}
                      <span className="font-semibold">{s.playerName}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          s.hand.tier === 'no_niu'
                            ? 'bg-[var(--surface)] text-muted'
                            : s.hand.multiplier >= 3
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : 'bg-[var(--accent)]/18 text-[var(--accent)]'
                        }`}
                      >
                        {s.hand.label}
                        {s.hand.multiplier > 1 ? ` ×${s.hand.multiplier}` : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono">
                      <span
                        className={`font-semibold ${
                          positive
                            ? 'text-[var(--sage)]'
                            : negative
                              ? 'text-[var(--danger)]'
                              : 'text-muted'
                        }`}
                      >
                        {positive ? `+${s.delta}` : s.delta}
                      </span>
                      <span className="text-[11px] text-muted">余 {s.totalChips}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    {baseCards.length > 0 && (
                      <div className="flex gap-1">
                        {baseCards.map((c) => (
                          <PokerCard key={c.id} card={c} grouped="base" size="sm" />
                        ))}
                      </div>
                    )}
                    {baseCards.length > 0 && pointCards.length > 0 && (
                      <span className="text-xs text-muted">+</span>
                    )}
                    <div className="flex gap-1">
                      {pointCards.map((c) => (
                        <PokerCard key={c.id} card={c} grouped="point" size="sm" />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex justify-center gap-2.5 pt-2">
              <button
                onClick={() => {
                  onTone('card');
                  onAction({ type: 'nextRound' });
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-7 py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>发下一局</span>
              </button>
              <button
                onClick={() => onAction({ type: 'restart' })}
                className="btn-ghost rounded-xl px-4 py-2.5 text-xs text-muted"
              >
                重置筹码
              </button>
            </div>
          </div>
        )}
      </div>

      {/* My Hand & Interactive Controls (Phases 1–3) */}
      {view.phase !== 'settle' && (
        <div className="card-surface rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium">
              我的手牌
              {view.phase === 'arrange' && !myShown && (
                <span className="ml-2 text-muted">（可任选 3 张凑 10，或直接一键摊牌）</span>
              )}
            </span>

            {view.phase === 'arrange' && selectedIds.length > 0 && (
              <span
                className={`font-mono text-xs ${
                  manualThreeValid ? 'text-[var(--sage)] font-semibold' : 'text-[var(--accent)]'
                }`}
              >
                已选 {selectedIds.length} 张 · 合计 {selectedSum} 点
                {manualThreeValid ? '（凑十成功！）' : ''}
              </span>
            )}
          </div>

          {/* 5 Cards Row */}
          <div className="my-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {view.myCards.map((card) => (
              <PokerCard
                key={card.id}
                card={card}
                selected={selectedIds.includes(card.id)}
                onClick={
                  view.phase === 'arrange' && !myShown ? () => toggleSelect(card.id) : undefined
                }
              />
            ))}
            {view.myCards.length === 4 && <CardBack />}
          </div>

          {/* Phase 1: Rob Banker */}
          {view.phase === 'rob_banker' && (
            <div className="mt-5">
              {myRobDone ? (
                <div className="text-center text-xs text-muted">
                  你已选择「{view.robBids[myPlayerId] === 0 ? '不抢' : `抢庄 ×${view.robBids[myPlayerId]}`}」，等待其他玩家…
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {([0, 1, 2, 3] as const).map((mult) => (
                    <button
                      key={mult}
                      onClick={() => {
                        onTone('tap');
                        onAction({ type: 'rob', multiplier: mult });
                      }}
                      className={`rounded-xl py-2.5 text-xs font-semibold transition ${
                        mult === 0 ? 'btn-ghost' : 'btn-primary'
                      }`}
                    >
                      {mult === 0 ? '不抢' : `抢庄 ×${mult}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Phase 2: Non-banker Betting */}
          {view.phase === 'betting' && (
            <div className="mt-5">
              {isBanker ? (
                <div className="text-center text-xs text-[var(--accent)]">
                  你是本局庄家（×{view.bankerMultiplier}），等待闲家下注…
                </div>
              ) : myBetDone ? (
                <div className="text-center text-xs text-muted">
                  已下注 ×{view.bets[myPlayerId]}，等待其他闲家…
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {([1, 2, 3, 5] as const).map((mult) => (
                    <button
                      key={mult}
                      onClick={() => {
                        onTone('tap');
                        onAction({ type: 'bet', multiplier: mult });
                      }}
                      className="btn-primary rounded-xl py-2.5 text-xs font-semibold"
                    >
                      下注 ×{mult}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Phase 3: Arrange & Reveal */}
          {view.phase === 'arrange' && (
            <div className="mt-5">
              {myShown ? (
                <div className="text-center text-xs text-[var(--sage)]">
                  你已亮牌（{view.shownHands[myPlayerId]?.label}），等待其他玩家摊牌…
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    onClick={() => {
                      onTone('win');
                      onAction({ type: 'showHand' });
                    }}
                    className="btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      智能拼牛摊牌
                      {view.myBestEval
                        ? `（${view.myBestEval.label}${
                            view.myBestEval.multiplier > 1 ? ` ×${view.myBestEval.multiplier}` : ''
                          }）`
                        : ''}
                    </span>
                  </button>

                  {manualThreeValid && (
                    <button
                      onClick={() => {
                        onTone('card');
                        onAction({ type: 'showHand', selectedThreeIds: selectedIds });
                      }}
                      className="btn-ghost flex items-center justify-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-medium text-[var(--sage)]"
                    >
                      <Check className="h-4 w-4" />
                      <span>按已选 3 张摊牌</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
