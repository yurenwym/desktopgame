import { useState } from 'react';
import { RotateCcw, ShieldAlert, Skull } from 'lucide-react';
import type { LiarsTavernView as TavernViewType } from '@desktopgame/shared';

interface LiarsTavernViewProps {
  view: TavernViewType;
  myPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}

export function LiarsTavernView({ view, myPlayerId, onAction, onTone }: LiarsTavernViewProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn = view.phase === 'playing' && currentPlayer?.id === myPlayerId;

  const toggleCard = (id: string) => {
    if (!isMyTurn || view.mustChallenge) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const submitPlay = () => {
    if (selectedIds.length === 0) return;
    onTone('card');
    onAction({ type: 'playCards', cardIds: selectedIds });
    setSelectedIds([]);
  };

  return (
    <div className="space-y-4">
      {/* Players & Revolver Status */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {view.players.map((p, idx) => {
          const rev = view.revolverPublic[p.id];
          const isTurn = view.phase === 'playing' && idx === view.turnIndex;
          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 text-xs transition ${
                rev?.eliminated
                  ? 'card-surface opacity-45'
                  : isTurn
                    ? 'border border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'card-surface'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate font-medium">
                  {p.name} {p.id === myPlayerId ? '(我)' : ''}
                </span>
                {rev?.eliminated ? (
                  <Skull className="h-3.5 w-3.5 text-[var(--danger)]" />
                ) : (
                  <span className="font-mono text-muted">{view.handCounts[p.id]} 张</span>
                )}
              </div>
              <div className="mt-1.5 flex items-center gap-1">
                {Array.from({ length: 6 }).map((_, c) => (
                  <span
                    key={c}
                    className={`h-1.5 w-1.5 rounded-full ${
                      c < (rev?.chambersUsed || 0)
                        ? rev?.eliminated && c === rev.chambersUsed - 1
                          ? 'bg-[var(--danger)]'
                          : 'bg-[var(--accent)]'
                        : 'bg-[var(--surface-2)]'
                    }`}
                  />
                ))}
                <span className="ml-1 font-mono text-[10px] text-muted">
                  {rev?.chambersUsed || 0}/6
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Tavern Table Center */}
      <div className="card-surface rounded-2xl p-6 text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[var(--accent)]/14 px-4 py-1 text-xs font-medium text-[var(--accent)]">
          <span>第 {view.round} 轮目标牌</span>
          <span className="font-mono text-base font-bold">【{view.targetRank}】</span>
          <span className="text-[11px] opacity-80">· JOKER 百搭</span>
        </div>

        <p className="text-xs text-muted">{view.lastMessage}</p>

        {view.phase === 'playing' && (
          <div className="my-6">
            {view.lastClaimPublic ? (
              <div className="inline-flex flex-col items-center rounded-2xl card-elevated px-6 py-4">
                <span className="text-xs text-muted">{view.lastClaimPublic.playerName} 刚刚暗出</span>
                <div className="mt-2 flex gap-2">
                  {Array.from({ length: view.lastClaimPublic.count }).map((_, i) => (
                    <div
                      key={i}
                      className="flex h-16 w-12 items-center justify-center rounded-xl border border-[var(--accent)]/40 bg-[var(--surface)] font-mono text-sm font-semibold text-[var(--accent)]"
                    >
                      ?
                    </div>
                  ))}
                </div>
                <span className="mt-2 text-xs">
                  宣称：<strong>{view.lastClaimPublic.count} 张「{view.targetRank}」</strong>
                </span>
              </div>
            ) : (
              <div className="py-5 text-sm text-muted">
                牌桌空空，等待 {currentPlayer?.name} 暗出 1–3 张牌
              </div>
            )}
          </div>
        )}

        {(view.phase === 'reveal' || view.phase === 'finished') && view.revealInfo && (
          <div className="animate-pop my-5 space-y-4">
            <div className="flex justify-center gap-2.5">
              {view.revealInfo.cards.map((c) => {
                const valid = c.rank === view.targetRank || c.rank === 'JOKER';
                return (
                  <div
                    key={c.id}
                    className={`flex h-24 w-16 flex-col items-center justify-center rounded-xl border text-lg font-bold ${
                      valid
                        ? 'border-[var(--sage)] bg-[var(--sage)]/15 text-[var(--sage)]'
                        : 'border-[var(--danger)] bg-[var(--danger)]/15 text-[var(--danger)]'
                    }`}
                  >
                    <span>{c.rank === 'JOKER' ? '★' : c.rank}</span>
                    <span className="mt-1 text-[10px] font-normal">
                      {c.rank === 'JOKER' ? '百搭' : valid ? '真牌' : '假牌'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl card-elevated px-4 py-3 text-xs">
              <div className="font-semibold text-[var(--ink)]">
                {view.revealInfo.wasLie
                  ? `${view.revealInfo.claimerName} 吹牛被抓！`
                  : `${view.revealInfo.claimerName} 全是真牌，${view.revealInfo.challengerName} 质疑失败！`}
              </div>
              <div className="mt-1 text-muted">
                {view.revealInfo.loserName} 扣动扳机（第 {view.revealInfo.chambersUsed}/6 发）：
                <span
                  className={
                    view.revealInfo.hitBullet
                      ? 'font-semibold text-[var(--danger)]'
                      : 'text-[var(--accent)]'
                  }
                >
                  {view.revealInfo.hitBullet ? ' 💥 实弹淘汰！' : ' 咔哒，惊险空弹'}
                </span>
              </div>
            </div>

            {view.phase === 'finished' ? (
              <div className="space-y-3">
                <div className="text-lg font-semibold text-[var(--accent)]">
                  🏆 {view.winnerName} 成为最后幸存赢家！
                </div>
                <button
                  onClick={() => onAction({ type: 'restart' })}
                  className="btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>再来一局</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  onTone('card');
                  onAction({ type: 'nextRound' });
                }}
                className="btn-primary rounded-xl px-7 py-2.5 text-sm"
              >
                发下一轮牌
              </button>
            )}
          </div>
        )}
      </div>

      {/* My Hand & Actions */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="font-medium">
            我的手牌（选 1–3 张暗出）
          </span>
          {isMyTurn && (
            <span className="text-[var(--accent)]">
              {view.mustChallenge ? '其余人已空手，你必须质疑！' : '轮到你出牌或质疑'}
            </span>
          )}
        </div>

        <div className="mb-4 flex flex-wrap justify-center gap-2.5">
          {view.myHand.length === 0 ? (
            <div className="py-5 text-xs text-muted">你当前没有手牌</div>
          ) : (
            view.myHand.map((card) => {
              const selected = selectedIds.includes(card.id);
              const isMatch = card.rank === view.targetRank || card.rank === 'JOKER';
              return (
                <button
                  key={card.id}
                  disabled={!isMyTurn || view.mustChallenge}
                  onClick={() => toggleCard(card.id)}
                  className={`flex h-28 w-20 flex-col items-center justify-center rounded-2xl border transition ${
                    selected
                      ? '-translate-y-2 border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] shadow-lg'
                      : 'border-[var(--border-strong)] bg-[#f7f4ee] text-[#1a1815] hover:-translate-y-1'
                  } disabled:opacity-50`}
                >
                  <span className="text-2xl font-bold">
                    {card.rank === 'JOKER' ? '★' : card.rank}
                  </span>
                  <span
                    className={`mt-1 text-[10px] ${
                      selected
                        ? 'opacity-80'
                        : isMatch
                          ? 'text-[#3c7e5c]'
                          : 'text-[#8c847a]'
                    }`}
                  >
                    {card.rank === 'JOKER' ? '万能牌' : isMatch ? '真目标' : '可吹牛'}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {isMyTurn && (
          <div className="flex gap-2.5">
            {!view.mustChallenge && (
              <button
                disabled={selectedIds.length === 0}
                onClick={submitPlay}
                className="btn-primary flex-1 rounded-xl py-2.5 text-sm"
              >
                暗出 {selectedIds.length || ''} 张「{view.targetRank}」
              </button>
            )}
            {view.lastClaimPublic && (
              <button
                onClick={() => {
                  onTone('boom');
                  setSelectedIds([]);
                  onAction({ type: 'challenge' });
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--danger)] py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>质疑 {view.lastClaimPublic.playerName} 吹牛！</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
