import { useState } from 'react';
import { Dices, Eye, EyeOff } from 'lucide-react';
import { randomInt } from '@desktopgame/shared';
import { DieFace } from './LiarsDiceView';

export function LocalDiceCupView({
  onTone,
}: {
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}) {
  const [dice, setDice] = useState<number[]>(() =>
    Array.from({ length: 5 }, () => randomInt(1, 6)).sort((a, b) => a - b),
  );
  const [peeking, setPeeking] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [shaking, setShaking] = useState(false);

  const shake = () => {
    onTone('card');
    setShaking(true);
    setRevealed(false);
    setPeeking(false);
    setTimeout(() => {
      setDice(Array.from({ length: 5 }, () => randomInt(1, 6)).sort((a, b) => a - b));
      setShaking(false);
    }, 260);
  };

  const visible = peeking || revealed;

  return (
    <div className="card-surface rounded-2xl p-6 text-center">
      <h2 className="text-base font-semibold">随身骰盅（线下大话骰专用）</h2>
      <p className="mt-1 text-xs text-muted">
        同桌每人打开此页即可当实体骰盅用：摇完默认扣盖，按住偷看，开盅时点击亮牌
      </p>

      <div
        className={`my-6 flex min-h-36 flex-col items-center justify-center rounded-2xl card-elevated p-5 transition ${
          shaking ? 'scale-95 opacity-60' : ''
        }`}
      >
        {visible ? (
          <div className="animate-pop flex flex-wrap justify-center gap-3">
            {dice.map((d, i) => (
              <DieFace key={i} value={d} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center text-muted">
            <Dices className="mb-2 h-8 w-8 text-[var(--accent)]" />
            <span className="text-xs">骰盅已盖好（5 颗骰子）</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-2.5">
        <button
          onClick={shake}
          className="btn-primary flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm"
        >
          <Dices className="h-4 w-4" />
          <span>摇一摇</span>
        </button>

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
      </div>
    </div>
  );
}
