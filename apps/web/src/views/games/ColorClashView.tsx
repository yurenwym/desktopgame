import { useState } from 'react';
import { Bell, Layers, RotateCcw, RotateCw } from 'lucide-react';
import {
  canPlayClashCard,
  type CardColor,
  type ClashCard,
  type ColorClashView as ClashViewType,
  type WildColor,
} from '@desktopgame/shared';

interface ColorClashViewProps {
  view: ClashViewType;
  myPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}

const COLOR_STYLES: Record<WildColor, { bg: string; label: string }> = {
  red: { bg: '#b44c45', label: '绯红' },
  amber: { bg: '#c18e3b', label: '琥珀' },
  emerald: { bg: '#3c7e5c', label: '松绿' },
  sky: { bg: '#3b6f96', label: '雾蓝' },
  wild: { bg: '#282521', label: '万能' },
};

function cardDisplayLabel(v: ClashCard['value']): string {
  if (v === 'skip') return '跳过';
  if (v === 'reverse') return '反转';
  if (v === 'wild') return '变色';
  return v;
}

export function ColorClashView({ view, myPlayerId, onAction, onTone }: ColorClashViewProps) {
  const [pendingWildCard, setPendingWildCard] = useState<ClashCard | null>(null);
  const [pendingSwapCard, setPendingSwapCard] = useState<ClashCard | null>(null);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn = !view.winnerId && currentPlayer?.id === myPlayerId;

  const handleCardClick = (card: ClashCard) => {
    if (!isMyTurn) return;
    if (
      !canPlayClashCard(
        card,
        view.topCard,
        view.activeColor,
        view.pendingDraw,
        view.options.stackDraw,
      )
    ) {
      return;
    }
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    if (view.options.sevenZero && card.value === '7' && view.players.length > 2) {
      setPendingSwapCard(card);
      return;
    }
    onTone('card');
    onAction({ type: 'playCard', cardId: card.id });
  };

  const confirmWild = (color: CardColor) => {
    if (!pendingWildCard) return;
    onTone('card');
    onAction({ type: 'playCard', cardId: pendingWildCard.id, chosenColor: color });
    setPendingWildCard(null);
  };

  const confirmSwap = (targetId: string) => {
    if (!pendingSwapCard) return;
    onTone('card');
    onAction({ type: 'playCard', cardId: pendingSwapCard.id, swapTargetId: targetId });
    setPendingSwapCard(null);
  };

  const canShout =
    !view.winnerId &&
    view.myHand.length > 0 &&
    view.myHand.length <= 2 &&
    !view.shoutedIds.includes(myPlayerId);

  return (
    <div className="space-y-4">
      {/* Opponents Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {view.players.map((p, idx) => {
          const isTurn = !view.winnerId && idx === view.turnIndex;
          const count = view.handCounts[p.id] ?? 0;
          const catchable =
            !view.winnerId &&
            p.id !== myPlayerId &&
            count === 1 &&
            !view.shoutedIds.includes(p.id);
          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 text-xs transition ${
                isTurn ? 'border border-[var(--accent)] bg-[var(--accent)]/10' : 'card-surface'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-medium">
                  {p.name} {p.id === myPlayerId ? '(我)' : ''}
                </span>
                <span className="font-mono text-[var(--accent)]">{count} 张</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-muted">
                <span>{view.shoutedIds.includes(p.id) ? '⚡ 已宣言' : isTurn ? '思考中…' : '等待'}</span>
                {catchable && (
                  <button
                    onClick={() => {
                      onTone('boom');
                      onAction({ type: 'catchShout', targetId: p.id });
                    }}
                    className="rounded-md bg-[var(--danger)] px-1.5 py-0.5 text-[10px] font-medium text-white"
                  >
                    抓包 +2
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Table Center */}
      <div className="card-surface rounded-2xl p-5 text-center">
        <div className="mb-4 flex items-center justify-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1">
            {view.direction === 1 ? (
              <RotateCw className="h-3.5 w-3.5" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            {view.direction === 1 ? '顺时针' : '逆时针'}
          </span>
          <span>·</span>
          <span className="flex items-center gap-1.5">
            当前花色：
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: COLOR_STYLES[view.activeColor].bg }}
            />
            <strong className="text-[var(--ink)]">{COLOR_STYLES[view.activeColor].label}</strong>
          </span>
          {view.pendingDraw > 0 && (
            <>
              <span>·</span>
              <span className="rounded-md bg-[var(--danger)]/15 px-2 py-0.5 font-mono font-semibold text-[var(--danger)]">
                累计罚牌 +{view.pendingDraw}
              </span>
            </>
          )}
        </div>

        <p className="mb-5 text-xs text-muted">{view.lastMessage}</p>

        {view.winnerId ? (
          <div className="animate-pop py-4">
            <div className="text-xl font-semibold text-[var(--accent)]">
              🎉 {view.winnerName} 赢得本局！
            </div>
            <button
              onClick={() => onAction({ type: 'restart' })}
              className="btn-primary mt-5 rounded-xl px-7 py-2.5 text-sm"
            >
              再来一局
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-6 py-2">
            {/* Draw Pile */}
            <button
              disabled={!isMyTurn}
              onClick={() => {
                onTone('tap');
                onAction({ type: 'drawCard' });
              }}
              className="flex h-36 w-24 flex-col items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-2)] text-xs transition hover:border-[var(--accent)] disabled:opacity-50"
            >
              <Layers className="mb-2 h-5 w-5 text-[var(--accent)]" />
              <span className="font-medium">
                {view.pendingDraw > 0 ? `吃 +${view.pendingDraw}` : '摸牌'}
              </span>
              <span className="mt-1 font-mono text-[11px] text-muted">余 {view.drawPileCount}</span>
            </button>

            {/* Top Discard Card */}
            <div
              key={view.topCard.id}
              className="animate-pop flex h-36 w-24 flex-col justify-between rounded-2xl border border-white/15 p-3 text-white shadow-lg"
              style={{
                backgroundColor:
                  view.topCard.color === 'wild'
                    ? COLOR_STYLES[view.activeColor].bg
                    : COLOR_STYLES[view.topCard.color].bg,
              }}
            >
              <div className="text-left text-xs font-semibold opacity-90">
                {cardDisplayLabel(view.topCard.value)}
              </div>
              <div className="text-center text-2xl font-bold tracking-tight">
                {cardDisplayLabel(view.topCard.value)}
              </div>
              <div className="text-right text-[10px] opacity-80">
                {COLOR_STYLES[view.activeColor].label}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* My Hand */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="font-medium">
            我的手牌（{view.myHand.length} 张）
            {isMyTurn && <span className="ml-2 text-[var(--accent)]">· 轮到你出牌</span>}
          </span>
          {canShout && (
            <button
              onClick={() => {
                onTone('win');
                onAction({ type: 'shout' });
              }}
              className="btn-primary flex items-center gap-1 rounded-lg px-3 py-1 text-xs"
            >
              <Bell className="h-3 w-3" />
              <span>快打宣言！</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {view.myHand.map((card) => {
            const playable =
              isMyTurn &&
              canPlayClashCard(
                card,
                view.topCard,
                view.activeColor,
                view.pendingDraw,
                view.options.stackDraw,
              );
            return (
              <button
                key={card.id}
                disabled={!playable}
                onClick={() => handleCardClick(card)}
                style={{ backgroundColor: COLOR_STYLES[card.color].bg }}
                className={`flex h-24 w-16 flex-col justify-between rounded-xl border p-2 text-white transition sm:h-28 sm:w-[74px] ${
                  playable
                    ? 'cursor-pointer border-white/40 shadow-md hover:-translate-y-1.5'
                    : 'cursor-not-allowed border-white/10 opacity-45'
                }`}
              >
                <span className="text-left text-[10px] font-semibold">
                  {cardDisplayLabel(card.value)}
                </span>
                <span className="text-center text-base font-bold">
                  {cardDisplayLabel(card.value)}
                </span>
                <span className="text-right text-[9px] opacity-80">
                  {COLOR_STYLES[card.color].label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Wild Color Picker Modal */}
      {pendingWildCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
          onClick={() => setPendingWildCard(null)}
        >
          <div
            className="card-surface animate-pop w-full max-w-xs rounded-2xl p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 text-sm font-semibold">选择变色目标</div>
            <div className="grid grid-cols-2 gap-2.5">
              {(['red', 'amber', 'emerald', 'sky'] as CardColor[]).map((c) => (
                <button
                  key={c}
                  onClick={() => confirmWild(c)}
                  style={{ backgroundColor: COLOR_STYLES[c].bg }}
                  className="rounded-xl py-3 text-sm font-semibold text-white transition hover:opacity-90"
                >
                  {COLOR_STYLES[c].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7-Swap Target Picker */}
      {pendingSwapCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
          onClick={() => setPendingSwapCard(null)}
        >
          <div
            className="card-surface animate-pop w-full max-w-xs rounded-2xl p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 text-sm font-semibold">7 换手：选择交换手牌的对象</div>
            <div className="space-y-2">
              {view.players
                .filter((p) => p.id !== myPlayerId)
                .map((p) => (
                  <button
                    key={p.id}
                    onClick={() => confirmSwap(p.id)}
                    className="btn-ghost flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm"
                  >
                    <span>{p.name}</span>
                    <span className="text-xs text-muted">{view.handCounts[p.id]} 张</span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
