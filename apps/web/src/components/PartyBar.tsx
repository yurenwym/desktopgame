import { ArrowLeft, CupSoda, QrCode, Users, Wine } from 'lucide-react';
import type { PartyRoomState } from '@desktopgame/shared';

interface PartyBarProps {
  room: PartyRoomState;
  isHost: boolean;
  onOpenQr: () => void;
  onOpenPlayers: () => void;
  onOpenDrinkBoard: () => void;
  onReturnToParty: () => void;
}

export function PartyBar({
  room,
  isHost,
  onOpenQr,
  onOpenPlayers,
  onOpenDrinkBoard,
  onReturnToParty,
}: PartyBarProps) {
  const totalDrinks = room.players.reduce((s, p) => s + p.drinkCount, 0);

  return (
    <header className="sticky top-0 z-30 border-b border-subtle bg-[var(--bg)]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenQr}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 font-mono text-xs tracking-widest"
            title="查看房间二维码"
          >
            <QrCode className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>{room.code}</span>
          </button>
          <span className="hidden text-xs text-muted sm:inline">
            {room.players.length} 人在局
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenPlayers}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs"
            title="管理或自定义本局玩家"
          >
            <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>玩家</span>
            <span className="font-mono text-[11px] text-muted">{room.players.length}</span>
          </button>

          <button
            onClick={onOpenDrinkBoard}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs"
          >
            {room.drinkConfig.beverageMode ? (
              <CupSoda className="h-3.5 w-3.5 text-[var(--accent)]" />
            ) : (
              <Wine className="h-3.5 w-3.5 text-[var(--accent)]" />
            )}
            <span>{room.drinkConfig.beverageMode ? '饮料' : '酒水'}</span>
            {totalDrinks > 0 && (
              <span className="rounded-md bg-[var(--accent)]/15 px-1.5 font-mono text-[11px] text-[var(--accent)]">
                {totalDrinks}
              </span>
            )}
          </button>

          {isHost && (
            <button
              onClick={onReturnToParty}
              className="btn-primary flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>派对房</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
