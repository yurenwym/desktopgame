import {
  Bomb,
  Club,
  Crown,
  Diamond,
  Dices,
  Grid2x2,
  Layers,
  MessageCircleQuestion,
  Spade,
  Star,
} from 'lucide-react';
import type { GameCatalogItem, GameId } from '@desktopgame/shared';

const JPG_COVERS = new Set<GameId>(['liars-dice']);

export function getGameCoverUrl(id: GameId): string {
  return `/covers/${id}.${JPG_COVERS.has(id) ? 'jpg' : 'svg'}`;
}

export function GameGlyph({ id, className = 'h-5 w-5' }: { id: GameId; className?: string }) {
  switch (id) {
    case 'miss-card':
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
    case 'texas-holdem':
      return <Diamond className={className} />;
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
      className="group relative aspect-[16/10] cursor-pointer overflow-hidden rounded-2xl border border-subtle bg-[#1a1815] transition hover:border-[var(--accent)]/50"
    >
      {/* Bespoke Minimalist Cover Illustration */}
      <img
        src={getGameCoverUrl(game.id)}
        alt={game.name}
        loading="lazy"
        className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.04]"
      />

      {/* Subtle Gradient Scrim for Crisp Typography */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11100e]/92 via-[#11100e]/28 to-[#11100e]/10" />

      {/* Top Overlay: Minimalist Tag & Favorite Star */}
      <div className="absolute inset-x-3.5 top-3 flex items-center justify-between">
        <div>
          {statusTag ? (
            <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] text-[#e8e2d8] backdrop-blur-xs">
              {statusTag}
            </span>
          ) : game.badge ? (
            <span className="rounded-full bg-[#171512]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#d4a36a] backdrop-blur-xs">
              {game.badge}
            </span>
          ) : null}
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(game.id);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-[#e8e2d8]/80 backdrop-blur-xs transition hover:bg-black/65 hover:text-[#d4a36a]"
            aria-label="收藏游戏"
          >
            <Star
              className="h-3.5 w-3.5"
              fill={isFavorite ? 'currentColor' : 'none'}
              color={isFavorite ? '#d4a36a' : undefined}
            />
          </button>
        )}
      </div>

      {/* Bottom Overlay: Clean Minimalist Title & Meta Only */}
      <div className="absolute inset-x-4 bottom-3.5 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold tracking-tight text-[#f5f0e8]">
            {game.name}
          </h3>
          <p className="mt-0.5 text-[11px] text-[#c7bfb3]">
            {game.minPlayers}–{game.maxPlayers} 人
            {game.supportsOffline ? ' · 单机 / 联机' : ' · 联机'}
          </p>
        </div>
      </div>
    </div>
  );
}
