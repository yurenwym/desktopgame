import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Plus,
  Search,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { GAME_CATALOG, type GameCatalogItem, type GameCategory, type GameId } from '@desktopgame/shared';
import { GameCard, getGameCoverUrl } from '../components/GameCard';

interface HallViewProps {
  favorites: GameId[];
  lastRoomCode: string | null;
  onToggleFavorite: (id: GameId) => void;
  onCreateParty: (autoStartGameId?: GameId) => void;
  onJoinParty: (code: string) => void;
  onStartLocal: (gameId: GameId) => void;
}

export function HallView({
  favorites,
  lastRoomCode,
  onToggleFavorite,
  onCreateParty,
  onJoinParty,
  onStartLocal,
}: HallViewProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | GameCategory>('all');
  const [playerFilter, setPlayerFilter] = useState<number | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [selectedGame, setSelectedGame] = useState<GameCatalogItem | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = GAME_CATALOG.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (playerFilter !== null && (playerFilter < g.minPlayers || playerFilter > g.maxPlayers)) {
        return false;
      }
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    // Pin favorites first
    return [...list].sort((a, b) => {
      const af = favorites.includes(a.id) ? 1 : 0;
      const bf = favorites.includes(b.id) ? 1 : 0;
      return bf - af;
    });
  }, [category, favorites, playerFilter, query]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim().length >= 4) {
      onJoinParty(joinCode.trim().toUpperCase());
    }
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Minimalist Hero + Quick Party Bar */}
      <section className="card-surface rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">聚一局</h1>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              朋友小聚的桌游与酒局合集 · 免登录，扫码或建房即玩
            </p>
          </div>
          <button
            onClick={() => onCreateParty()}
            className="btn-primary flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>开派对房</span>
          </button>
        </div>

        <form onSubmit={handleJoinSubmit} className="mt-4 flex gap-2">
          <input
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
            placeholder="输入 4 位房间号加入，如 A3B4"
            className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3.5 py-2.5 font-mono text-sm tracking-widest placeholder:font-sans placeholder:tracking-normal placeholder:text-muted focus:border-[var(--accent)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={joinCode.trim().length < 4}
            className="btn-ghost shrink-0 rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-40"
          >
            加入
          </button>
        </form>

        {lastRoomCode && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--accent)]/10 px-3.5 py-2 text-xs">
            <span className="text-muted">
              上次的派对房 <strong className="font-mono text-[var(--accent)]">{lastRoomCode}</strong> 可能还在开着
            </span>
            <button
              onClick={() => onJoinParty(lastRoomCode)}
              className="flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
            >
              <span>回去看看</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Filter & Search Strip */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', '全部'],
                ['drinking', '酒局聚会'],
                ['boardgame', '朋友桌游'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setCategory(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  category === key
                    ? 'bg-[var(--ink)] text-[var(--bg)]'
                    : 'card-surface text-muted hover:text-[var(--ink)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜游戏名或标签…"
              className="w-full rounded-xl border border-subtle bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs placeholder:text-muted focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          <span className="shrink-0 text-muted">人数：</span>
          {[null, 2, 3, 4, 6, 8].map((n) => (
            <button
              key={String(n)}
              onClick={() => setPlayerFilter(n)}
              className={`shrink-0 rounded-lg px-2.5 py-1 transition ${
                playerFilter === n
                  ? 'bg-[var(--accent)]/18 text-[var(--accent)] font-medium'
                  : 'text-muted hover:bg-[var(--surface)]'
              }`}
            >
              {n === null ? '不限' : `${n} 人`}
            </button>
          ))}
        </div>
      </section>

      {/* Game Grid */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((game) => (
          <GameCard
            key={game.id}
            game={game}
            isFavorite={favorites.includes(game.id)}
            onToggleFavorite={onToggleFavorite}
            onSelect={setSelectedGame}
          />
        ))}
      </section>

      {filtered.length === 0 && (
        <div className="card-surface rounded-2xl py-12 text-center text-sm text-muted">
          没有匹配当前筛选的游戏，试试清空搜索或切换人数
        </div>
      )}

      {/* Game Detail Modal */}
      {selectedGame && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedGame(null)}
        >
          <div
            className="card-surface animate-pop w-full max-w-md overflow-hidden rounded-t-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cover Banner Header */}
            <div className="relative aspect-[16/9] w-full bg-[#1a1815]">
              <img
                src={getGameCoverUrl(selectedGame.id)}
                alt={selectedGame.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] via-black/25 to-transparent" />
              <button
                onClick={() => setSelectedGame(null)}
                className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-[#f5f0e8] backdrop-blur-xs hover:bg-black/70"
              >
                <X className="h-4 w-4" />
              </button>
              <div className="absolute bottom-3 left-5">
                <h2 className="text-xl font-semibold text-[#f5f0e8]">{selectedGame.name}</h2>
                <p className="text-xs text-[#cfc7bb]">{selectedGame.subtitle}</p>
              </div>
            </div>

            <div className="p-5 pt-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="flex items-center gap-1 rounded-lg bg-[var(--surface-2)] px-2.5 py-1">
                <Users className="h-3.5 w-3.5" />
                {selectedGame.minPlayers}–{selectedGame.maxPlayers} 人
              </span>
              <span className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1">
                约 {selectedGame.durationMin} 分钟
              </span>
              {selectedGame.supportsBot && (
                <span className="rounded-lg bg-[var(--surface-2)] px-2.5 py-1">支持人机补位</span>
              )}
              {selectedGame.supportsOffline && (
                <span className="rounded-lg bg-[var(--accent)]/15 px-2.5 py-1 text-[var(--accent)]">
                  支持线下单机
                </span>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[var(--ink)]/90">
              {selectedGame.summary}
            </p>

            <div className="mt-4 space-y-1.5 rounded-xl card-elevated p-3.5 text-xs text-muted">
              <div className="font-medium text-[var(--ink)]">玩法速览</div>
              {selectedGame.quickRules.map((rule, idx) => (
                <div key={idx} className="flex gap-2 leading-relaxed">
                  <span className="text-[var(--accent)]">{idx + 1}.</span>
                  <span>{rule}</span>
                </div>
              ))}
              <div className="mt-2 flex items-start gap-1.5 border-t border-subtle pt-2 text-[var(--accent)]">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{selectedGame.drinkHookSummary}</span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                onClick={() => {
                  const id = selectedGame.id;
                  setSelectedGame(null);
                  onCreateParty(id);
                }}
                className="btn-primary flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
              >
                <Users className="h-4 w-4" />
                <span>开房间联机玩</span>
              </button>

              {selectedGame.supportsOffline && (
                <button
                  onClick={() => {
                    const id = selectedGame.id;
                    setSelectedGame(null);
                    onStartLocal(id);
                  }}
                  className="btn-ghost flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
                >
                  <Smartphone className="h-4 w-4 text-[var(--accent)]" />
                  <span>单机放桌面玩</span>
                </button>
              )}
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
