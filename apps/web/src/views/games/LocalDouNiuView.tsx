import { useMemo, useState } from 'react';
import { Eye, EyeOff, RotateCcw, Sparkles } from 'lucide-react';
import {
  cardNiuPoint,
  evaluateDouNiuHand,
  shuffle,
  type DouNiuCard,
  type DouNiuRank,
  type DouNiuSuit,
} from '@desktopgame/shared';

type ToneType = 'tap' | 'card' | 'clink' | 'boom' | 'win' | 'dice';

const SUITS: DouNiuSuit[] = ['♠', '♥', '♣', '♦'];
const RANKS: DouNiuRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function dealFiveCards(): DouNiuCard[] {
  const deck: DouNiuCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}${rank}`, suit, rank });
    }
  }
  return shuffle(deck).slice(0, 5);
}

function CardFace({
  card,
  selected,
  grouped,
  onClick,
}: {
  card: DouNiuCard;
  selected?: boolean;
  grouped?: 'base' | 'point';
  onClick?: () => void;
}) {
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex h-28 w-[72px] flex-col justify-between rounded-xl border bg-[#f8f5ef] p-2 text-sm text-[#181613] shadow-sm transition select-none sm:h-32 sm:w-20 ${
        selected
          ? '-translate-y-2.5 border-[var(--accent)] ring-2 ring-[var(--accent)]/60 shadow-lg'
          : grouped === 'base'
            ? 'border-[var(--accent)]/75'
            : 'border-[#d6ccbc]'
      } ${onClick ? 'cursor-pointer hover:-translate-y-1' : 'cursor-default'}`}
    >
      <div className={`text-left font-bold leading-none ${isRed ? 'text-[#b83f39]' : ''}`}>
        <div>{card.rank}</div>
        <div className="text-xs">{card.suit}</div>
      </div>
      <div className={`text-center text-2xl ${isRed ? 'text-[#b83f39]' : ''}`}>{card.suit}</div>
      <div className="text-right font-mono text-[9px] text-[#7c7469]">
        {cardNiuPoint(card.rank)}点
      </div>
    </button>
  );
}

function CardBack({ index, onClick }: { index: number; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-28 w-[72px] flex-col items-center justify-center rounded-xl border border-[var(--accent)]/40 bg-gradient-to-br from-[#27231e] to-[#161411] text-[var(--accent)] shadow-sm transition hover:-translate-y-1 hover:border-[var(--accent)] sm:h-32 sm:w-20"
    >
      <span className="font-mono text-lg font-semibold opacity-80">?</span>
      <span className="mt-1 text-[10px] text-muted">点翻 #{index + 1}</span>
    </button>
  );
}

export function LocalDouNiuView({ onTone }: { onTone: (type: ToneType) => void }) {
  const [dealMode, setDealMode] = useState<'hidden' | 'open'>('hidden');
  const [specialHands, setSpecialHands] = useState(true);
  const [cards, setCards] = useState<DouNiuCard[]>(() => dealFiveCards());
  const [flippedIds, setFlippedIds] = useState<string[]>([]);
  const [peeking, setPeeking] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [handNo, setHandNo] = useState(1);

  const bestEval = useMemo(
    () => evaluateDouNiuHand(cards, specialHands),
    [cards, specialHands],
  );

  const dealFresh = (nextMode = dealMode) => {
    onTone('card');
    setCards(dealFiveCards());
    setFlippedIds([]);
    setPeeking(false);
    setRevealed(false);
    setSelectedIds([]);
    setHandNo((n) => n + 1);
    if (nextMode === 'open') {
      setRevealed(false);
    }
  };

  const switchMode = (mode: 'hidden' | 'open') => {
    setDealMode(mode);
    onTone('tap');
    setPeeking(false);
    setFlippedIds([]);
    setSelectedIds([]);
    setRevealed(false);
  };

  const toggleFlipSingle = (id: string) => {
    onTone('card');
    setFlippedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelect = (id: string) => {
    if (revealed) return;
    onTone('tap');
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const selectedCards = cards.filter((c) => selectedIds.includes(c.id));
  const selectedSum = selectedCards.reduce((s, c) => s + cardNiuPoint(c.rank), 0);
  const manualThreeValid = selectedIds.length === 3 && selectedSum % 10 === 0;

  const baseSet = new Set(bestEval.baseThreeIds);
  const baseCards = cards.filter((c) => baseSet.has(c.id));
  const pointCards = cards.filter((c) => !baseSet.has(c.id));

  return (
    <div className="space-y-4">
      {/* Top Controls: Hidden vs Open + Special Hands */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl p-3.5 text-xs">
        <div className="flex rounded-xl bg-[var(--surface-2)] p-1">
          <button
            onClick={() => switchMode('hidden')}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              dealMode === 'hidden'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                : 'text-muted'
            }`}
          >
            暗牌防窥
          </button>
          <button
            onClick={() => switchMode('open')}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              dealMode === 'open'
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                : 'text-muted'
            }`}
          >
            明牌直发
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-muted">第 {handNo} 手</span>
          <button
            onClick={() => setSpecialHands((v) => !v)}
            className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
              specialHands
                ? 'bg-[var(--accent)]/16 text-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-muted'
            }`}
          >
            {specialHands ? '特殊牛已开' : '仅基础牛'}
          </button>
        </div>
      </div>

      {/* Main Personal 5-Card Stage */}
      <div className="card-surface rounded-2xl p-6 text-center">
        <h2 className="text-base font-semibold">随身五张牌（线下斗牛）</h2>
        <p className="mt-1 text-xs text-muted">
          {revealed
            ? '已自动按 3+2 排好牌型，直接亮给桌友比大小'
            : dealMode === 'hidden'
              ? '默认扣盖防窥：可逐张点开搓牌、按住偷看，喊 3-2-1 后点「全场亮牌」'
              : '可手动点选 3 张凑 10，或点「一键亮牌型」直接分组展示'}
        </p>

        {/* Big Hand Result Badge (Shown on Reveal) */}
        {revealed && (
          <div className="animate-pop mt-5 inline-flex items-center gap-2 rounded-2xl border border-[var(--accent)]/50 bg-[var(--accent)]/12 px-5 py-2">
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            <span className="text-2xl font-bold tracking-wider text-[var(--accent)]">
              {bestEval.label}
            </span>
          </div>
        )}

        {/* Manual Sum Helper (Open Mode before Reveal) */}
        {!revealed && dealMode === 'open' && selectedIds.length > 0 && (
          <div className="mt-4 text-xs">
            <span
              className={`rounded-lg px-3 py-1 font-mono ${
                manualThreeValid
                  ? 'bg-[var(--sage)]/15 font-semibold text-[var(--sage)]'
                  : 'bg-[var(--surface-2)] text-[var(--accent)]'
              }`}
            >
              已选 {selectedIds.length} 张 · 合计 {selectedSum} 点
              {manualThreeValid ? '（凑十成功！）' : ''}
            </span>
          </div>
        )}

        {/* Cards Tray */}
        <div className="my-6 flex min-h-40 flex-wrap items-center justify-center gap-2.5 rounded-3xl border border-subtle bg-[radial-gradient(circle_at_center,_rgba(212,163,106,0.07)_0%,_rgba(20,18,15,0.45)_80%)] px-4 py-6 sm:gap-3">
          {revealed ? (
            <div className="animate-pop flex flex-wrap items-center justify-center gap-4">
              {baseCards.length > 0 && (
                <div className="flex gap-1.5 sm:gap-2">
                  {baseCards.map((c) => (
                    <CardFace key={c.id} card={c} grouped="base" />
                  ))}
                </div>
              )}
              {baseCards.length > 0 && pointCards.length > 0 && (
                <span className="font-mono text-lg text-muted">+</span>
              )}
              <div className="flex gap-1.5 sm:gap-2">
                {pointCards.map((c) => (
                  <CardFace key={c.id} card={c} grouped="point" />
                ))}
              </div>
            </div>
          ) : (
            cards.map((c, idx) => {
              const faceUp =
                dealMode === 'open' || peeking || flippedIds.includes(c.id);
              if (!faceUp) {
                return (
                  <CardBack
                    key={c.id}
                    index={idx}
                    onClick={() => toggleFlipSingle(c.id)}
                  />
                );
              }
              return (
                <CardFace
                  key={c.id}
                  card={c}
                  selected={dealMode === 'open' && selectedIds.includes(c.id)}
                  onClick={() =>
                    dealMode === 'open' ? toggleSelect(c.id) : toggleFlipSingle(c.id)
                  }
                />
              );
            })
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            onClick={() => dealFresh()}
            className="btn-primary flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm"
          >
            <RotateCcw className="h-4 w-4" />
            <span>发一手新牌</span>
          </button>

          {dealMode === 'hidden' && !revealed && (
            <button
              onPointerDown={() => setPeeking(true)}
              onPointerUp={() => setPeeking(false)}
              onPointerLeave={() => setPeeking(false)}
              className="btn-ghost flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm select-none"
            >
              <Eye className="h-4 w-4 text-[var(--accent)]" />
              <span>按住偷看</span>
            </button>
          )}

          <button
            onClick={() => {
              onTone(revealed ? 'tap' : 'win');
              setRevealed((v) => !v);
            }}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm"
          >
            {revealed ? (
              <>
                <EyeOff className="h-4 w-4" />
                <span>重新盖牌</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                <span>{dealMode === 'hidden' ? '全场亮牌' : '一键亮牌型'}</span>
              </>
            )}
          </button>
        </div>

        <p className="mt-5 text-[11px] text-muted">
          线下单机各抽各的独立牌库；如需多人严格共用同一副 52 张牌并自动排座次记酒，请在大厅「开派对房」扫码联机
        </p>
      </div>
    </div>
  );
}
