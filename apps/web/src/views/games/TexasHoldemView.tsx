import { useEffect, useState } from 'react';
import { Coins, Eye, EyeOff, Flame, RotateCcw, SlidersHorizontal, Sparkles, Wine } from 'lucide-react';
import type { HoldemCard, HoldemPenaltyMode, TexasHoldemView as HoldemViewType } from '@desktopgame/shared';
import type { SoundTone } from '../../lib/sound';

interface TexasHoldemViewProps {
  view: HoldemViewType;
  myPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: SoundTone) => void;
}

const PHASE_LABELS: Record<HoldemViewType['phase'], string> = {
  preflop: '翻牌前',
  flop: '翻牌圈',
  turn: '转牌圈',
  river: '河牌圈',
  showdown: '摊牌结算',
};

function HoldemCardTile({
  card,
  size = 'md',
  highlight = false,
}: {
  card: HoldemCard;
  size?: 'sm' | 'md' | 'lg';
  highlight?: boolean;
}) {
  const isRed = card.suit === '♥' || card.suit === '♦';
  const dim =
    size === 'sm'
      ? 'h-14 w-10 rounded-lg p-1 text-[11px]'
      : size === 'lg'
        ? 'h-28 w-[74px] rounded-xl p-2 text-sm sm:h-32 sm:w-20'
        : 'h-20 w-14 rounded-xl p-1.5 text-xs sm:h-24 sm:w-16';

  return (
    <div
      className={`animate-pop flex flex-col justify-between border bg-[#f8f5ef] text-[#181613] shadow-sm select-none ${dim} ${
        highlight ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/60' : 'border-[#d6ccbc]'
      }`}
    >
      <div className={`text-left font-bold leading-none ${isRed ? 'text-[#b83f39]' : ''}`}>
        <div>{card.rank}</div>
        <div className={size === 'sm' ? 'text-[9px]' : 'text-[11px]'}>{card.suit}</div>
      </div>
      <div
        className={`text-center ${
          size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-lg'
        } ${isRed ? 'text-[#b83f39]' : ''}`}
      >
        {card.suit}
      </div>
      <div className="h-1" />
    </div>
  );
}

export function TexasHoldemView({ view, myPlayerId, onAction, onTone }: TexasHoldemViewProps) {
  const [hiddenHole, setHiddenHole] = useState(false);
  const [raiseValue, setRaiseValue] = useState(view.minRaiseTo);
  const [showPenaltyConfig, setShowPenaltyConfig] = useState(false);
  const [customInput, setCustomInput] = useState(view.customPenaltyText || '');

  useEffect(() => {
    setRaiseValue(view.minRaiseTo);
  }, [view.minRaiseTo, view.turnIndex, view.phase]);

  useEffect(() => {
    setCustomInput(view.customPenaltyText || '');
  }, [view.customPenaltyText]);

  const mySeat = view.players.find((p) => p.id === myPlayerId);
  const currentActor = view.players[view.turnIndex];
  const isMyTurn =
    view.phase !== 'showdown' &&
    currentActor?.id === myPlayerId &&
    Boolean(mySeat?.inHand) &&
    !mySeat?.folded &&
    !mySeat?.allIn;

  const canRaise = isMyTurn && view.maxRaiseTo > view.currentBet && view.minRaiseTo <= view.maxRaiseTo;
  const halfPotTarget = Math.min(
    view.maxRaiseTo,
    Math.max(view.minRaiseTo, view.currentBet + Math.round(view.pot * 0.5)),
  );
  const fullPotTarget = Math.min(
    view.maxRaiseTo,
    Math.max(view.minRaiseTo, view.currentBet + view.pot),
  );

  // Highlight winning 5 cards during showdown
  const winningIds = new Set<string>(
    view.phase === 'showdown'
      ? view.showdownResults
          .filter((r) => r.wonAmount > 0)
          .flatMap((r) => r.hand?.bestFiveIds || [])
      : [],
  );

  const savePenaltyMode = (mode: HoldemPenaltyMode, text = customInput) => {
    onTone('tap');
    onAction({ type: 'setPenaltyMode', mode, customText: text });
  };

  return (
    <div className="space-y-4">
      {/* Top Info & Penalty Mode Strip */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span>第 {view.round} 手</span>
          <span className="rounded-md bg-[var(--accent)]/15 px-2 py-0.5 font-medium text-[var(--accent)]">
            {PHASE_LABELS[view.phase]}
          </span>
          <span className="text-muted">
            盲注 {view.smallBlind}/{view.bigBlind}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowPenaltyConfig((v) => !v)}
            className="btn-ghost flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px]"
          >
            <SlidersHorizontal className="h-3 w-3 text-[var(--accent)]" />
            <span>
              {view.penaltyMode === 'standard' ? '标准酒局（弃1/摊2）' : '线下自定惩罚'}
            </span>
          </button>
        </div>
      </div>

      {/* Collapsible Penalty Mode Config Panel */}
      {showPenaltyConfig && (
        <div className="card-surface animate-pop space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">本桌惩罚规则（随时可切）</span>
            <div className="flex rounded-lg bg-[var(--surface-2)] p-0.5 text-[11px]">
              <button
                onClick={() => savePenaltyMode('standard')}
                className={`rounded-md px-2.5 py-1 ${
                  view.penaltyMode === 'standard'
                    ? 'bg-[var(--surface)] font-medium text-[var(--ink)]'
                    : 'text-muted'
                }`}
              >
                标准酒局（弃1/摊2/爆3）
              </button>
              <button
                onClick={() => savePenaltyMode('custom')}
                className={`rounded-md px-2.5 py-1 ${
                  view.penaltyMode === 'custom'
                    ? 'bg-[var(--surface)] font-medium text-[var(--ink)]'
                    : 'text-muted'
                }`}
              >
                线下自定惩罚
              </button>
            </div>
          </div>

          {view.penaltyMode === 'custom' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                savePenaltyMode('custom', customInput);
                setShowPenaltyConfig(false);
              }}
              className="flex gap-2"
            >
              <input
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="输入线下约定惩罚，如：输家喝半杯 / 做 10 个深蹲（可留空）"
                className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
              />
              <button type="submit" className="btn-primary shrink-0 rounded-xl px-4 py-2 text-xs">
                应用
              </button>
            </form>
          ) : (
            <p className="text-[11px] text-muted">
              当前开启自动记酒：普通弃牌喝 1 口 · 摊牌落败喝 2 口 · All-in 爆仓喝半杯（3 口）。
            </p>
          )}
        </div>
      )}

      {/* Players Table Seats */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {view.players.map((p, idx) => {
          const isTurn = view.phase !== 'showdown' && idx === view.turnIndex;
          const isDealer = idx === view.dealerIndex;
          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 text-xs transition ${
                p.folded
                  ? 'card-surface opacity-45'
                  : isTurn
                    ? 'border border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'card-surface'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  {isDealer && (
                    <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] font-mono text-[10px] font-bold text-[var(--accent-ink)]">
                      D
                    </span>
                  )}
                  <span className="truncate font-medium">
                    {p.name} {p.id === myPlayerId ? '(我)' : ''}
                  </span>
                </div>
                <span className="font-mono text-[var(--accent)]">{p.chips}</span>
              </div>

              <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
                <span className="truncate">
                  {p.lastActionLabel || (isTurn ? '思考中…' : p.inHand ? '在局' : '待补码')}
                </span>
                {p.streetBet > 0 && (
                  <span className="ml-1 shrink-0 font-mono text-[var(--ink)]">
                    下注 {p.streetBet}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Felt Board: Pot + 5 Community Cards + Showdown */}
      <div className="card-surface rounded-2xl p-5 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[var(--surface-2)] px-4 py-1 text-xs">
          <Coins className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span className="text-muted">当前底池</span>
          <strong className="font-mono text-base text-[var(--accent)]">{view.pot}</strong>
        </div>

        <p className="mb-4 text-xs text-muted">{view.lastMessage}</p>

        {/* 5 Community Card Slots */}
        <div className="mx-auto flex max-w-md flex-wrap items-center justify-center gap-2 rounded-2xl bg-[radial-gradient(circle_at_center,_rgba(212,163,106,0.07)_0%,_rgba(18,16,14,0.45)_80%)] px-3 py-5 sm:gap-2.5">
          {Array.from({ length: 5 }).map((_, i) => {
            const card = view.community[i];
            if (!card) {
              return (
                <div
                  key={i}
                  className="flex h-20 w-14 items-center justify-center rounded-xl border border-dashed border-subtle bg-[var(--surface)]/40 text-[10px] text-muted sm:h-24 sm:w-16"
                >
                  {i < 3 ? '翻牌' : i === 3 ? '转牌' : '河牌'}
                </div>
              );
            }
            return (
              <HoldemCardTile
                key={card.id}
                card={card}
                size="md"
                highlight={winningIds.has(card.id)}
              />
            );
          })}
        </div>

        {/* Showdown Breakdown */}
        {view.phase === 'showdown' && (
          <div className="animate-pop mt-5 space-y-2.5 text-left">
            {view.showdownResults.map((r) => {
              const isWinner = r.wonAmount > 0;
              return (
                <div
                  key={r.playerId}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs ${
                    isWinner
                      ? 'border border-[var(--accent)]/55 bg-[var(--accent)]/10'
                      : 'card-elevated'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {r.cards.length > 0 ? (
                      <div className="flex gap-1">
                        {r.cards.map((c) => (
                          <HoldemCardTile
                            key={c.id}
                            card={c}
                            size="sm"
                            highlight={winningIds.has(c.id)}
                          />
                        ))}
                      </div>
                    ) : (
                      <span className="rounded-md bg-[var(--surface)] px-2 py-1 text-[10px] text-muted">
                        已弃牌
                      </span>
                    )}

                    <div>
                      <div className="flex items-center gap-2 font-semibold">
                        <span>{r.playerName}</span>
                        {r.hand && (
                          <span className="rounded-md bg-[var(--accent)]/18 px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                            {r.hand.label}
                          </span>
                        )}
                      </div>
                      {r.penaltyNote && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-[var(--danger)]">
                          <Wine className="h-3 w-3" />
                          <span>{r.penaltyNote}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="font-mono text-right">
                    <div
                      className={`text-sm font-semibold ${
                        r.netDelta > 0
                          ? 'text-[var(--sage)]'
                          : r.netDelta < 0
                            ? 'text-[var(--danger)]'
                            : 'text-muted'
                      }`}
                    >
                      {r.netDelta > 0 ? `+${r.netDelta}` : r.netDelta}
                    </div>
                    {r.wonAmount > 0 && (
                      <div className="text-[10px] text-muted">赢池 {r.wonAmount}</div>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap justify-center gap-2.5 pt-3">
              {mySeat && mySeat.chips === 0 && (
                <button
                  onClick={() => {
                    onTone('tap');
                    onAction({ type: 'rebuy' });
                  }}
                  className="btn-ghost flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-medium text-[var(--accent)]"
                >
                  <Coins className="h-4 w-4" />
                  <span>补充 {view.startingChips} 筹码</span>
                </button>
              )}

              <button
                onClick={() => {
                  onTone('card');
                  onAction({ type: 'nextHand' });
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-7 py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>发下一手牌</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* My 2 Hole Cards & Betting Controls */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium">我的暗手牌</span>
            {view.myCurrentHand && !hiddenHole && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                <Sparkles className="h-3 w-3" />
                当前：{view.myCurrentHand.label}
              </span>
            )}
          </div>

          <button
            onClick={() => setHiddenHole((h) => !h)}
            className="btn-ghost flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px]"
          >
            {hiddenHole ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            <span>{hiddenHole ? '查看手牌' : '盖牌防窥'}</span>
          </button>
        </div>

        <div className="my-3 flex items-center justify-center gap-3">
          {view.myCards.length === 0 ? (
            <div className="py-5 text-xs text-muted">本手观战中（点击补码后下一手入局）</div>
          ) : hiddenHole ? (
            <div className="flex gap-3">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="flex h-28 w-[74px] items-center justify-center rounded-xl border border-[var(--accent)]/40 bg-[var(--surface-2)] font-mono text-lg text-[var(--accent)] sm:h-32 sm:w-20"
                >
                  ?
                </div>
              ))}
            </div>
          ) : (
            view.myCards.map((c) => (
              <HoldemCardTile
                key={c.id}
                card={c}
                size="lg"
                highlight={winningIds.has(c.id)}
              />
            ))
          )}
        </div>

        {/* Turn Action Controls */}
        {isMyTurn && (
          <div className="animate-pop mt-4 space-y-3 border-t border-subtle pt-4">
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => {
                  onTone('tap');
                  onAction({ type: 'fold' });
                }}
                className="btn-ghost rounded-xl py-2.5 text-xs font-medium hover:text-[var(--danger)]"
              >
                弃牌{view.penaltyMode === 'standard' ? '（喝1口）' : ''}
              </button>

              {view.callAmount === 0 ? (
                <button
                  onClick={() => {
                    onTone('tap');
                    onAction({ type: 'check' });
                  }}
                  className="btn-primary rounded-xl py-2.5 text-xs font-semibold"
                >
                  过牌
                </button>
              ) : (
                <button
                  onClick={() => {
                    onTone('card');
                    onAction({ type: 'call' });
                  }}
                  className="btn-primary rounded-xl py-2.5 text-xs font-semibold"
                >
                  跟注 {Math.min(view.callAmount, mySeat?.chips ?? view.callAmount)}
                </button>
              )}

              <button
                onClick={() => {
                  onTone('boom');
                  onAction({ type: 'allIn' });
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-[var(--danger)] py-2.5 text-xs font-semibold text-white transition hover:opacity-90"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>All-in</span>
              </button>
            </div>

            {canRaise && (
              <div className="rounded-xl card-elevated p-3 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muted">加注总额</span>
                  <div className="flex gap-1.5 text-[11px]">
                    <button
                      onClick={() => setRaiseValue(view.minRaiseTo)}
                      className="btn-ghost rounded-lg px-2 py-1"
                    >
                      最小 ({view.minRaiseTo})
                    </button>
                    <button
                      onClick={() => setRaiseValue(halfPotTarget)}
                      className="btn-ghost rounded-lg px-2 py-1"
                    >
                      半池 ({halfPotTarget})
                    </button>
                    <button
                      onClick={() => setRaiseValue(fullPotTarget)}
                      className="btn-ghost rounded-lg px-2 py-1"
                    >
                      满池 ({fullPotTarget})
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={view.minRaiseTo}
                    max={view.maxRaiseTo}
                    step={Math.max(5, view.smallBlind)}
                    value={raiseValue}
                    onChange={(e) => setRaiseValue(Number(e.target.value))}
                    className="flex-1 accent-[var(--accent)]"
                  />
                  <button
                    onClick={() => {
                      onTone('card');
                      onAction({ type: 'raise', raiseTo: raiseValue });
                    }}
                    className="btn-primary shrink-0 rounded-xl px-4 py-2 text-xs"
                  >
                    加注至 {raiseValue}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
