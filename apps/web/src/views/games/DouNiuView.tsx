import { useEffect, useState } from 'react';
import { Check, Crown, Eye, RotateCcw, Sparkles, Wine } from 'lucide-react';
import {
  cardNiuPoint,
  type DouNiuCard,
  type DouNiuMode,
  type DouNiuView as DouNiuViewType,
} from '@desktopgame/shared';

type ToneType = 'tap' | 'card' | 'clink' | 'boom' | 'win' | 'dice';

interface DouNiuViewProps {
  view: DouNiuViewType;
  myPlayerId: string;
  isLocal?: boolean;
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
      <div className="text-right font-mono text-[9px] text-[#7c7469]">
        {cardNiuPoint(card.rank)}点
      </div>
    </button>
  );
}

export function DouNiuView({
  view,
  myPlayerId,
  isLocal,
  onAction,
  onTone,
}: DouNiuViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    setSelectedIds([]);
  }, [view.round, view.phase]);

  const myShown = Boolean(view.shownHands[myPlayerId]);

  const toggleSelect = (id: string) => {
    if (view.phase !== 'arrange' || myShown || isLocal) return;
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

  return (
    <div className="space-y-4">
      {/* Top Mode & Round Strip */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-2.5">
          <span>第 {view.round} 局</span>
          <div className="flex rounded-lg bg-[var(--surface-2)] p-0.5 text-[11px]">
            {(
              [
                ['all_compare', '通比垫底喝'],
                ['rotating_banker', '轮流坐庄'],
              ] as Array<[DouNiuMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => {
                  onTone('tap');
                  onAction({ type: 'setMode', mode: m });
                }}
                className={`rounded-md px-2.5 py-1 transition ${
                  view.mode === m
                    ? 'bg-[var(--surface)] font-medium text-[var(--ink)]'
                    : 'text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => onAction({ type: 'toggleSpecialHands' })}
          className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
            view.specialHands
              ? 'bg-[var(--accent)]/15 text-[var(--accent)]'
              : 'bg-[var(--surface-2)] text-muted'
          }`}
        >
          {view.specialHands ? '特殊牛已开' : '仅基础牛'}
        </button>
      </div>

      {/* Status & Settlement / Offline Table */}
      <div className="card-surface rounded-2xl p-5">
        <p className="text-center text-xs text-muted">{view.lastMessage}</p>

        {/* OFFLINE SINGLE-DEVICE TABLETOP ARRANGE STAGE */}
        {isLocal && view.phase === 'arrange' && (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {view.players.map((p) => {
                const isBanker = view.bankerId === p.id;
                const flipped = view.shownHands[p.id];
                return (
                  <button
                    key={p.id}
                    onClick={() => {
                      onTone('card');
                      onAction({ type: 'showHand', targetPlayerId: p.id });
                    }}
                    className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-left transition ${
                      flipped
                        ? 'border border-[var(--accent)]/45 bg-[var(--accent)]/8'
                        : 'card-elevated hover:border-[var(--accent)]/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-medium">
                        {isBanker && <Crown className="h-3.5 w-3.5 text-[var(--accent)]" />}
                        <span>{p.name}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {flipped ? `已开牌：${flipped.label}` : '点击翻开 5 张牌'}
                      </div>
                    </div>
                    <span className="rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--accent)]">
                      {flipped ? flipped.label : '翻牌'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 text-center">
              <button
                onClick={() => {
                  onTone('win');
                  onAction({ type: 'revealAll' });
                }}
                className="btn-primary inline-flex items-center gap-2 rounded-xl px-7 py-2.5 text-sm"
              >
                <Eye className="h-4 w-4" />
                <span>一键全员开牌比大小</span>
              </button>
            </div>
          </div>
        )}

        {/* ONLINE WAITING STATUS CHIPS */}
        {!isLocal && view.phase === 'arrange' && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {view.players.map((p) => {
              const ready = Boolean(view.shownHands[p.id]);
              const isBanker = view.bankerId === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs ${
                    ready
                      ? 'bg-[var(--sage)]/14 text-[var(--sage)]'
                      : 'bg-[var(--surface-2)] text-muted'
                  }`}
                >
                  {isBanker && <Crown className="h-3 w-3 text-[var(--accent)]" />}
                  <span>{p.name}</span>
                  <span>{ready ? '· 已亮牌' : '· 拼牛中'}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* SETTLEMENT RANKING */}
        {view.phase === 'settle' && (
          <div className="animate-pop mt-4 space-y-3">
            {view.rankings.map((entry) => {
              const cards = view.revealedHands?.[entry.playerId] || [];
              const baseSet = new Set(entry.hand.baseThreeIds);
              const baseCards = cards.filter((c) => baseSet.has(c.id));
              const pointCards = cards.filter((c) => !baseSet.has(c.id));
              const drinks = entry.drinkSips > 0;
              const isChampion = entry.rank === 1;

              return (
                <div
                  key={entry.playerId}
                  className={`rounded-2xl p-3.5 ${
                    drinks
                      ? 'border border-[var(--danger)]/50 bg-[var(--danger)]/10'
                      : isChampion
                        ? 'border border-[var(--accent)]/50 bg-[var(--accent)]/8'
                        : 'card-elevated'
                  }`}
                >
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-muted">#{entry.rank}</span>
                      {entry.isBanker && <Crown className="h-3.5 w-3.5 text-[var(--accent)]" />}
                      <span className="font-semibold">{entry.playerName}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          entry.hand.tier === 'no_niu'
                            ? 'bg-[var(--surface)] text-muted'
                            : entry.hand.tierWeight >= 10
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                              : 'bg-[var(--accent)]/18 text-[var(--accent)]'
                        }`}
                      >
                        {entry.hand.label}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-0.5 text-[11px] font-medium ${
                        drinks
                          ? 'bg-[var(--danger)] text-white'
                          : isChampion
                            ? 'bg-[var(--accent)]/18 text-[var(--accent)]'
                            : 'text-muted'
                      }`}
                    >
                      {drinks && <Wine className="h-3 w-3" />}
                      {entry.verdict}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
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

            <div className="pt-2 text-center">
              <button
                onClick={() => {
                  onTone('card');
                  onAction({ type: 'nextRound' });
                }}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-8 py-2.5 text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>再来一局</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ONLINE MY 5 CARDS ARRANGE TRAY */}
      {!isLocal && view.phase === 'arrange' && (
        <div className="card-surface rounded-2xl p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium">
              我的 5 张牌
              {!myShown && <span className="ml-2 text-muted">点选 3 张凑 10，或直接一键拼牛</span>}
            </span>

            {selectedIds.length > 0 && (
              <span
                className={`font-mono text-xs ${
                  manualThreeValid ? 'font-semibold text-[var(--sage)]' : 'text-[var(--accent)]'
                }`}
              >
                已选 {selectedIds.length} 张 · 合计 {selectedSum} 点
                {manualThreeValid ? '（凑十成功！）' : ''}
              </span>
            )}
          </div>

          <div className="my-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {view.myCards.map((card) => (
              <PokerCard
                key={card.id}
                card={card}
                selected={selectedIds.includes(card.id)}
                onClick={!myShown ? () => toggleSelect(card.id) : undefined}
              />
            ))}
          </div>

          <div className="mt-5">
            {myShown ? (
              <div className="text-center text-xs text-[var(--sage)]">
                你已亮牌（{view.shownHands[myPlayerId]?.label}），等待其他好友亮牌…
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
                    一键拼牛亮牌
                    {view.myBestEval ? `（${view.myBestEval.label}）` : ''}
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
                    <span>按已选 3 张亮牌</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
