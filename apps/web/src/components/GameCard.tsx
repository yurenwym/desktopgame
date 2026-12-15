import {
  Bomb,
  Club,
  Crown,
  Dices,
  Grid2x2,
  Layers,
  MessageCircleQuestion,
  Spade,
  Star,
  Users,
} from 'lucide-react';
import type { GameCatalogItem, GameId } from '@desktopgame/shared';

export function GameGlyph({ id, className = 'h-5 w-5' }: { id: GameId; className?: string }) {
  switch (id) {
    case 'kings-cup':
      return <Crown className={className} />;
    case 'liars-dice':
      return <Dices className={className} />;
    case 'bomb-roulette':
      return <Bomb className={className} />;
    case 'never-have-i':
      return <MessageCircleQuestion className={className} />;
    case 'color-clash':
      return <Layers className={className} />;
    case 'liars-tavern':
      return <Spade className={className} />;
    case 'word-mahjong':
      return <Grid2x2 className={className} />;
    case 'dou-niu':
      return <Club className={className} />;
  }
}

interface GameCardProps {
  game: GameCatalogItem;
  isFavorite?: boolean;
  onToggleFavorite?: (id: GameId) => void;
  onSelect: (game: GameCatalogItem) => void;
  statusTag?: string;
}

export function GameCard({
  game,
  isFavorite,
  onToggleFavorite,
  onSelect,
  statusTag,
}: GameCardProps) {
  return (
    <div
      onClick={() => onSelect(game)}
      className="card-surface group relative flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition hover:border-[var(--border-strong)]"
    >
      <div>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--accent)]">
            <GameGlyph id={game.id} className="h-5 w-5" />
          </div>

          <div className="flex items-center gap-1.5">
            {statusTag ? (
              <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] text-muted">
                {statusTag}
              </span>
            ) : game.badge ? (
              <span className="rounded-full bg-[var(--accent)]/14 px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]">
                {game.badge}
              </span>
            ) : null}

            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(game.id);
                }}
                className="p-1 text-muted hover:text-[var(--accent)]"
                aria-label="收藏游戏"
              >
                <Star
                  className="h-3.5 w-3.5"
                  fill={isFavorite ? 'currentColor' : 'none'}
                  color={isFavorite ? 'var(--accent)' : undefined}
                />
              </button>
            )}
          </div>
        </div>

        <h3 className="text-[15px] font-semibold tracking-tight">{game.name}</h3>
        <p className="mt-0.5 text-[11px] text-muted">{game.subtitle}</p>
        <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted">{game.summary}</p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-subtle pt-3 text-[11px] text-muted">
        <span className="flex items-center gap-1">
          <Users className="h-3 w-3" />
          {game.minPlayers}–{game.maxPlayers} 人
        </span>
        <div className="flex items-center gap-1.5">
          {game.supportsOffline && (
            <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5">单机</span>
          )}
          {game.supportsBot && (
            <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5">人机</span>
          )}
        </div>
      </div>
    </div>
  );
}
