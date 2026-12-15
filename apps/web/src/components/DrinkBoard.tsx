import { Wine, CupSoda, X } from 'lucide-react';
import type { DrinkConfig, DrinkEvent, PartyPlayer } from '@desktopgame/shared';

interface DrinkBoardModalProps {
  players: PartyPlayer[];
  events: DrinkEvent[];
  config: DrinkConfig;
  onCheers: (sips: number) => void;
  onClose: () => void;
}

export function DrinkBoardModal({
  players,
  events,
  config,
  onCheers,
  onClose,
}: DrinkBoardModalProps) {
  const sorted = [...players].sort((a, b) => b.drinkCount - a.drinkCount);
  const unit = config.beverageMode ? '口饮料' : '口酒';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-surface animate-pop w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {config.beverageMode ? (
              <CupSoda className="h-4 w-4 text-[var(--accent)]" />
            ) : (
              <Wine className="h-4 w-4 text-[var(--accent)]" />
            )}
            <h3 className="text-base font-semibold">
              {config.beverageMode ? '本场饮料统计' : '本场酒水记账'}
            </h3>
          </div>
          <button onClick={onClose} className="text-muted hover:text-[var(--ink)] p-1">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between rounded-xl card-elevated px-3.5 py-2.5 text-xs">
          <span className="text-muted">
            当前状态：{config.enabled ? '已开启惩罚记录' : '已暂停记录'} ·{' '}
            {config.intensity === 'light' ? '轻度' : config.intensity === 'wild' ? '狂野' : '微醺'}
          </span>
          <button
            onClick={() => onCheers(1)}
            className="btn-primary rounded-lg px-3 py-1.5 text-xs"
          >
            碰杯 +1
          </button>
        </div>

        <div className="mb-4 space-y-2">
          {sorted.map((p, idx) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-xl card-elevated px-3.5 py-2.5 text-sm"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-5 text-xs text-muted">{idx + 1}.</span>
                <span className="font-medium">{p.name}</span>
                {p.isBot && <span className="text-[10px] text-muted">人机</span>}
              </div>
              <span className="font-mono text-sm text-[var(--accent)]">
                {p.drinkCount} {unit}
              </span>
            </div>
          ))}
        </div>

        <div className="mb-1 text-xs text-muted">最近记录</div>
        <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1 text-xs">
          {events.length === 0 ? (
            <div className="py-4 text-center text-muted">还没有惩罚记录，祝大家好运</div>
          ) : (
            events.slice(0, 12).map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between rounded-lg bg-[var(--surface-2)]/60 px-3 py-2"
              >
                <span className="truncate pr-2">
                  <strong className="font-medium">{ev.playerName}</strong> · {ev.reason}
                </span>
                <span className="shrink-0 text-[var(--danger)]">{ev.label}</span>
              </div>
            ))
          )}
        </div>

        <p className="mt-4 text-center text-[11px] text-muted">
          量力而行，理性聚会；可在房间设置随时切换「无酒精饮料模式」
        </p>
      </div>
    </div>
  );
}

export function DrinkToastBanner({ events }: { events: DrinkEvent[] }) {
  if (events.length === 0) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-16 z-40 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 space-y-1.5">
      {events.slice(0, 2).map((ev) => (
        <div
          key={ev.id}
          className="animate-pop card-surface flex items-center justify-between rounded-xl border-[var(--accent)]/40 px-4 py-2.5 text-xs shadow-lg"
        >
          <span className="truncate pr-2">
            <span className="font-semibold text-[var(--accent)]">{ev.playerName}</span> · {ev.reason}
          </span>
          <span className="shrink-0 rounded-md bg-[var(--danger)]/15 px-2 py-0.5 font-medium text-[var(--danger)]">
            {ev.label}
          </span>
        </div>
      ))}
    </div>
  );
}
