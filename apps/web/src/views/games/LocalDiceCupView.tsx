import { useState } from 'react';
import { Dices, Eye, EyeOff, Minus, Plus } from 'lucide-react';
import { randomInt } from '@desktopgame/shared';
import { RealisticDie } from '../../components/RealisticDie';

type ToneType = 'tap' | 'card' | 'clink' | 'boom' | 'win' | 'dice';

function rollMany(count: number): number[] {
  return Array.from({ length: count }, () => randomInt(1, 6));
}

export function LocalDiceCupView({ onTone }: { onTone: (type: ToneType) => void }) {
  const [diceCount, setDiceCount] = useState<number>(5);
  const [cupMode, setCupMode] = useState<'open' | 'cup'>('open');
  const [dice, setDice] = useState<number[]>(() => rollMany(5));
  const [rollNonce, setRollNonce] = useState<number>(0);
  const [peeking, setPeeking] = useState(false);
  const [revealed, setRevealed] = useState(true);
  const [shaking, setShaking] = useState(false);

  const changeCount = (nextCount: number) => {
    const clamped = Math.max(1, Math.min(8, nextCount));
    if (clamped === diceCount) return;
    onTone('tap');
    setDiceCount(clamped);
    setDice(rollMany(clamped));
    setRollNonce((n) => n + 1);
    if (cupMode === 'cup') {
      setRevealed(false);
      setPeeking(false);
    }
  };

  const switchMode = (mode: 'open' | 'cup') => {
    setCupMode(mode);
    onTone('tap');
    if (mode === 'open') {
      setRevealed(true);
      setPeeking(false);
    } else {
      setRevealed(false);
      setPeeking(false);
    }
  };

  const shake = () => {
    if (shaking) return;
    onTone('dice');
    setShaking(true);

    if (cupMode === 'cup') {
      setRevealed(false);
      setPeeking(false);
      setTimeout(() => {
        setDice(rollMany(diceCount).sort((a, b) => a - b));
        setRollNonce((n) => n + 1);
        setShaking(false);
      }, 560);
    } else {
      setDice(rollMany(diceCount));
      setRollNonce((n) => n + 1);
      setTimeout(() => {
        setShaking(false);
      }, 820);
    }
  };

  const diceVisible = cupMode === 'open' || peeking || revealed;
  const sum = dice.reduce((acc, v) => acc + v, 0);

  return (
    <div className="space-y-4">
      {/* Top Controls: Mode & Dice Count */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5">
        <div className="flex rounded-xl bg-[var(--surface-2)] p-1 text-xs">
          <button
            onClick={() => switchMode('open')}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              cupMode === 'open' ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs' : 'text-muted'
            }`}
          >
            桌面明摇
          </button>
          <button
            onClick={() => switchMode('cup')}
            className={`rounded-lg px-3 py-1.5 font-medium transition ${
              cupMode === 'cup' ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs' : 'text-muted'
            }`}
          >
            盖盅暗摇
          </button>
        </div>

        {/* Dice Count Selector */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted">骰子数</span>
          <div className="flex items-center gap-1 rounded-xl bg-[var(--surface-2)] p-1">
            <button
              onClick={() => changeCount(diceCount - 1)}
              disabled={diceCount <= 1}
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[var(--surface)] disabled:opacity-35"
              aria-label="减少一颗骰子"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="w-9 text-center font-mono text-sm font-semibold text-[var(--accent)]">
              {diceCount} 颗
            </span>
            <button
              onClick={() => changeCount(diceCount + 1)}
              disabled={diceCount >= 8}
              className="flex h-7 w-7 items-center justify-center rounded-lg hover:bg-[var(--surface)] disabled:opacity-35"
              aria-label="增加一颗骰子"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="hidden items-center gap-1 sm:flex">
            {[1, 3, 5, 6].map((preset) => (
              <button
                key={preset}
                onClick={() => changeCount(preset)}
                className={`rounded-lg px-2 py-1 text-[11px] transition ${
                  diceCount === preset
                    ? 'bg-[var(--accent)]/18 font-medium text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] text-muted hover:text-[var(--ink)]'
                }`}
              >
                {preset}颗
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Felt Tray + Dice Cup Stage */}
      <div className="card-surface rounded-2xl p-6 text-center">
        <h2 className="text-base font-semibold">
          {cupMode === 'open' ? '真实 3D 摇骰桌' : '随身骰盅（大话骰暗摇）'}
        </h2>
        <p className="mt-1 text-xs text-muted">
          {cupMode === 'open'
            ? '点击下方按钮直接翻滚 3D 骰子，自由切换 1–8 颗数量'
            : '摇完自动扣盖防窥，按住偷看或点击亮盅揭晓'}
        </p>

        {/* Felt Tray */}
        <div className="relative mx-auto my-6 flex min-h-56 max-w-lg flex-col items-center justify-center overflow-hidden rounded-3xl border border-[var(--border-strong)] bg-[radial-gradient(circle_at_center,_rgba(212,163,106,0.08)_0%,_rgba(20,18,15,0.65)_75%)] p-6 shadow-inner">
          {/* 3D Dice Layer */}
          <div
            className={`flex flex-wrap items-center justify-center gap-4 transition duration-300 ${
              diceVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-90 pointer-events-none'
            }`}
          >
            {dice.map((d, idx) => (
              <RealisticDie
                key={`${diceCount}_${idx}`}
                value={d}
                rollNonce={rollNonce}
                index={idx}
                size={diceCount <= 3 ? 'lg' : 'md'}
              />
            ))}
          </div>

          {/* Total Sum Pill in Open Mode */}
          {diceVisible && !shaking && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--surface)]/80 px-3.5 py-1 text-xs text-muted backdrop-blur-xs">
              <span>{diceCount} 颗合计</span>
              <strong className="font-mono text-sm text-[var(--accent)]">{sum} 点</strong>
            </div>
          )}

          {/* Minimalist Leather & Amber Dice Cup Overlay (Cup Mode) */}
          {cupMode === 'cup' && (
            <div
              className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center transition-all duration-300 ${
                revealed
                  ? '-translate-y-24 opacity-0 scale-90'
                  : peeking
                    ? '-translate-y-12 opacity-20 scale-95'
                    : 'translate-y-0 opacity-100'
              }`}
            >
              <div className={shaking ? 'animate-cup-shake' : ''}>
                <div className="relative flex h-32 w-28 flex-col items-center justify-center rounded-t-[28px] rounded-b-[14px] border border-[var(--accent)]/45 bg-gradient-to-b from-[#2b2620] via-[#1f1c18] to-[#161411] shadow-2xl">
                  <div className="absolute inset-x-3 top-3 h-1 rounded-full bg-[var(--accent)]/35" />
                  <Dices className="h-8 w-8 text-[var(--accent)]" />
                  <span className="mt-2 font-mono text-[11px] text-muted">
                    {shaking ? '摇动中…' : `${diceCount} 颗已扣盖`}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 h-2.5 rounded-b-[14px] bg-[var(--accent)]/25" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap justify-center gap-2.5">
          <button
            onClick={shake}
            disabled={shaking}
            className="btn-primary flex items-center gap-2 rounded-xl px-6 py-2.5 text-sm"
          >
            <Dices className={`h-4 w-4 ${shaking ? 'animate-spin' : ''}`} />
            <span>{shaking ? '正在摇骰…' : cupMode === 'cup' ? '摇骰盅' : '摇骰子'}</span>
          </button>

          {cupMode === 'cup' && (
            <>
              <button
                onPointerDown={() => setPeeking(true)}
                onPointerUp={() => setPeeking(false)}
                onPointerLeave={() => setPeeking(false)}
                className="btn-ghost flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm select-none"
              >
                <Eye className="h-4 w-4 text-[var(--accent)]" />
                <span>按住偷看</span>
              </button>

              <button
                onClick={() => {
                  onTone('tap');
                  setRevealed((v) => !v);
                }}
                className="btn-ghost flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm"
              >
                {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                <span>{revealed ? '重新扣盖' : '全场亮盅'}</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
