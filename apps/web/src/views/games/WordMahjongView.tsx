import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Hand,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import {
  MAHJONG_THEME_LABELS,
  type MahjongThemeKey,
  type WordMahjongView as MahjongViewType,
} from '@desktopgame/shared';

interface WordMahjongViewProps {
  view: MahjongViewType;
  myPlayerId: string;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}

export function WordMahjongView({ view, myPlayerId, onAction, onTone }: WordMahjongViewProps) {
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [huNote, setHuNote] = useState('');
  const [showHuDialog, setShowHuDialog] = useState(false);
  const [dragFromId, setDragFromId] = useState<string | null>(null);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn =
    (view.phase === 'draw_or_claim' || view.phase === 'discard_or_hu') &&
    currentPlayer?.id === myPlayerId;

  useEffect(() => {
    if (selectedTileId && !view.myHand.some((t) => t.id === selectedTileId)) {
      setSelectedTileId(null);
    }
  }, [selectedTileId, view.myHand]);

  const moveTile = (tileId: string, delta: -1 | 1) => {
    const idx = view.myHand.findIndex((t) => t.id === tileId);
    if (idx < 0) return;
    const target = idx + delta;
    if (target < 0 || target >= view.myHand.length) return;
    const nextIds = view.myHand.map((t) => t.id);
    [nextIds[idx], nextIds[target]] = [nextIds[target], nextIds[idx]];
    onTone('tap');
    onAction({ type: 'reorderHand', tileIds: nextIds });
  };

  const swapTiles = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const ids = view.myHand.map((t) => t.id);
    const a = ids.indexOf(fromId);
    const b = ids.indexOf(toId);
    if (a < 0 || b < 0) return;
    const [moved] = ids.splice(a, 1);
    ids.splice(b, 0, moved);
    onTone('tap');
    onAction({ type: 'reorderHand', tileIds: ids });
  };

  const selectedTile = view.myHand.find((t) => t.id === selectedTileId) || null;
  const sentencePreview = view.myHand.map((t) => t.char).join('');

  return (
    <div className="space-y-4">
      {/* Top Meta Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span>第 {view.round} 局</span>
          <span className="rounded-md bg-[var(--accent)]/15 px-2 py-0.5 font-medium text-[var(--accent)]">
            {view.handSize} 字成胡
          </span>
          <span className="text-muted">牌墙余 {view.wallCount} 张</span>
        </div>
        <div className="flex flex-wrap gap-1 text-[11px] text-muted">
          {view.themes.map((t: MahjongThemeKey) => (
            <span key={t} className="rounded-md bg-[var(--surface-2)] px-2 py-0.5">
              {MAHJONG_THEME_LABELS[t]}
            </span>
          ))}
        </div>
      </div>

      {/* Players Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {view.players.map((p, idx) => {
          const active =
            (view.phase === 'draw_or_claim' || view.phase === 'discard_or_hu') &&
            idx === view.turnIndex;
          return (
            <div
              key={p.id}
              className={`rounded-xl px-3 py-2.5 text-xs transition ${
                active ? 'border border-[var(--accent)] bg-[var(--accent)]/10' : 'card-surface'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="truncate font-medium">
                  {p.name} {p.id === myPlayerId ? '(我)' : ''}
                </span>
                <span className="font-mono text-[var(--accent)]">{view.scores[p.id] || 0} 胡</span>
              </div>
              <div className="mt-0.5 text-[11px] text-muted">
                手牌 {view.handCounts[p.id]} 张 {active ? '· 当前回合' : ''}
              </div>
            </div>
          );
        })}
      </div>

      {/* Status & Voting / Winner Stage */}
      <div className="card-surface rounded-2xl p-5">
        <p className="text-center text-xs text-muted">{view.lastMessage}</p>

        {/* Hu Voting Panel */}
        {view.phase === 'voting' && view.huProposal && (
          <div className="animate-pop mt-4 rounded-2xl card-elevated p-5 text-center">
            <div className="text-xs text-[var(--accent)]">
              🀄 {view.huProposal.playerName} 宣告胡牌，请大家投票裁定是否通顺
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {view.huProposal.tiles.map((t) => (
                <div
                  key={t.id}
                  className="flex h-12 w-10 items-center justify-center rounded-xl border border-[#d6ccbc] bg-[#f6f1e6] text-lg font-bold text-[#1c1a17] shadow-xs"
                >
                  {t.char}
                </div>
              ))}
            </div>

            {view.huProposal.note && (
              <div className="mt-3 text-xs text-muted">
                断句说明：「{view.huProposal.note}」
              </div>
            )}

            {view.huProposal.playerId === myPlayerId ? (
              <div className="mt-4 text-xs text-muted">正在等待其他玩家投票裁定…</div>
            ) : view.huProposal.votes[myPlayerId] !== undefined ? (
              <div className="mt-4 text-xs text-[var(--sage)]">
                你已投票（{view.huProposal.votes[myPlayerId] ? '赞成' : '反对'}），等待其他人…
              </div>
            ) : (
              <div className="mt-5 flex justify-center gap-3">
                <button
                  onClick={() => {
                    onTone('win');
                    onAction({ type: 'voteHu', approve: true });
                  }}
                  className="btn-primary flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>认了，好句！</span>
                </button>
                <button
                  onClick={() => {
                    onTone('tap');
                    onAction({ type: 'voteHu', approve: false });
                  }}
                  className="btn-ghost flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs hover:text-[var(--danger)]"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                  <span>太牵强，不服</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Round Over Panel */}
        {view.phase === 'round_over' && (
          <div className="animate-pop mt-4 rounded-2xl card-elevated p-5 text-center">
            {view.winnerInfo ? (
              <>
                <div className="text-xs text-[var(--accent)]">
                  🎉 {view.winnerInfo.playerName} 胡牌成功
                  {view.winnerInfo.claimedFromName
                    ? `（${view.winnerInfo.claimedFromName} 点炮）`
                    : '（自摸）'}
                </div>
                <div className="mt-3 text-2xl font-bold tracking-widest">
                  「{view.winnerInfo.sentence}」
                </div>
                {view.winnerInfo.note && (
                  <div className="mt-1.5 text-xs text-muted">{view.winnerInfo.note}</div>
                )}
              </>
            ) : (
              <div className="text-base font-semibold">本局流局（牌墙已摸空）</div>
            )}

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                onClick={() => onAction({ type: 'nextRound', handSize: 8 })}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>下一局（8 字快局）</span>
              </button>
              <button
                onClick={() => onAction({ type: 'nextRound', handSize: 14 })}
                className="btn-ghost rounded-xl px-4 py-2 text-xs"
              >
                切 14 字标准局
              </button>
            </div>
          </div>
        )}

        {/* Discard River */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-[11px] text-muted">
            <span>牌河（最近打出的字）</span>
            {view.topDiscard && (
              <span>
                最新弃牌：<strong className="text-[var(--accent)]">「{view.topDiscard.tile.char}」</strong>（{view.topDiscard.playerName}）
              </span>
            )}
          </div>
          <div className="flex min-h-14 flex-wrap gap-1.5 rounded-xl bg-[var(--surface-2)]/70 p-2.5">
            {view.discards.length === 0 ? (
              <span className="m-auto text-[11px] text-muted">暂未有人打出牌</span>
            ) : (
              view.discards.slice(-28).map((d, i, arr) => {
                const isLatest = i === arr.length - 1;
                return (
                  <div
                    key={d.tile.id}
                    title={`${d.playerName} 打出`}
                    className={`flex h-9 w-8 items-center justify-center rounded-lg border text-sm font-semibold ${
                      isLatest
                        ? 'border-[var(--accent)] bg-[#f6f1e6] text-[#1c1a17]'
                        : 'border-subtle bg-[var(--surface)] text-muted'
                    }`}
                  >
                    {d.tile.char}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* My Mahjong Rack */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="font-medium">我的字牌（拖拽或点选左右移排句）</span>
          </div>
          <div className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1 text-xs text-[var(--accent)]">
            {sentencePreview || '—'}
          </div>
        </div>

        {/* Tiles Row */}
        <div className="flex flex-wrap justify-center gap-2 py-2">
          {view.myHand.map((tile) => {
            const selected = tile.id === selectedTileId;
            return (
              <button
                key={tile.id}
                draggable
                onDragStart={() => setDragFromId(tile.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragFromId) swapTiles(dragFromId, tile.id);
                  setDragFromId(null);
                }}
                onClick={() => {
                  onTone('tap');
                  setSelectedTileId((prev) => (prev === tile.id ? null : tile.id));
                }}
                className={`relative flex h-16 w-12 flex-col items-center justify-center rounded-xl border-b-4 transition select-none sm:h-[72px] sm:w-[54px] ${
                  selected
                    ? '-translate-y-2 border-[var(--accent)] bg-[#fffbf2] text-[#181613] shadow-lg ring-2 ring-[var(--accent)]/50'
                    : 'border-[#cec3b0] bg-[#f4efe4] text-[#1c1a17] hover:-translate-y-0.5'
                }`}
              >
                <span className="text-xl font-bold sm:text-2xl">{tile.char}</span>
                <span
                  className={`mt-0.5 h-1 w-3 rounded-full ${
                    tile.theme === 'core' ? 'bg-[#c5b9a5]' : 'bg-[#d4a36a]'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Tile Reorder Bar (works effortlessly on mobile) */}
        {selectedTile && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
            <button
              onClick={() => moveTile(selectedTile.id, -1)}
              className="btn-ghost flex items-center gap-1 rounded-xl px-3 py-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>左移</span>
            </button>
            <button
              onClick={() => moveTile(selectedTile.id, 1)}
              className="btn-ghost flex items-center gap-1 rounded-xl px-3 py-1.5"
            >
              <span>右移</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            {isMyTurn && view.phase === 'discard_or_hu' && (
              <button
                onClick={() => {
                  onTone('card');
                  onAction({ type: 'discard', tileId: selectedTile.id });
                  setSelectedTileId(null);
                }}
                className="rounded-xl bg-[var(--danger)] px-4 py-1.5 font-medium text-white"
              >
                打出「{selectedTile.char}」
              </button>
            )}
          </div>
        )}

        {/* Turn Action Buttons */}
        {isMyTurn && (
          <div className="mt-4 flex flex-wrap justify-center gap-2.5 border-t border-subtle pt-4">
            {view.phase === 'draw_or_claim' ? (
              <>
                <button
                  onClick={() => {
                    onTone('card');
                    onAction({ type: 'draw' });
                  }}
                  className="btn-primary flex items-center gap-1.5 rounded-xl px-6 py-2.5 text-sm"
                >
                  <Hand className="h-4 w-4" />
                  <span>从牌墙摸一张</span>
                </button>

                {view.topDiscard && (
                  <button
                    onClick={() => {
                      onTone('card');
                      onAction({ type: 'claimDiscard' });
                    }}
                    className="btn-ghost flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm"
                  >
                    <span>捡走「{view.topDiscard.tile.char}」</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={() => setShowHuDialog(true)}
                  className="btn-primary flex items-center gap-1.5 rounded-xl px-6 py-2.5 text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>宣告胡牌！</span>
                </button>
                <span className="self-center text-xs text-muted">
                  或点选上方任意一张字牌后打出
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Declare Hu Confirmation Modal */}
      {showHuDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-xs"
          onClick={() => setShowHuDialog(false)}
        >
          <div
            className="card-surface animate-pop w-full max-w-md rounded-2xl p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold">确认以当前顺序宣告胡牌？</h3>
            <div className="mt-4 rounded-xl card-elevated px-4 py-3 text-xl font-bold tracking-widest text-[var(--accent)]">
              {sentencePreview}
            </div>
            <input
              value={huNote}
              onChange={(e) => setHuNote(e.target.value)}
              placeholder="可选：加个斜杠断句或解释，帮大家秒懂（如 我今晚 / 喝醉了）"
              className="mt-3 w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3.5 py-2.5 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setShowHuDialog(false)}
                className="btn-ghost flex-1 rounded-xl py-2.5 text-xs"
              >
                再排一下
              </button>
              <button
                onClick={() => {
                  onTone('win');
                  onAction({ type: 'declareHu', note: huNote });
                  setShowHuDialog(false);
                  setHuNote('');
                }}
                className="btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs"
              >
                <Check className="h-3.5 w-3.5" />
                <span>提交全桌裁定</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
