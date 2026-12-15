import type { GameId, GamePlayer, GamePlugin } from '../types.js';
import { missCardPlugin, type MissCardState } from './miss-card.js';
import { liarsDicePlugin } from './liars-dice.js';
import { bombRoulettePlugin, type BombRouletteState } from './bomb-roulette.js';
import { neverHaveIPlugin, type NeverHaveIState } from './never-have-i.js';
import { colorClashPlugin } from './color-clash.js';
import { liarsTavernPlugin } from './liars-tavern.js';
import { wordMahjongPlugin } from './word-mahjong.js';
import { douNiuPlugin } from './dou-niu.js';
import { texasHoldemPlugin } from './texas-holdem.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_PLUGINS: Record<GameId, GamePlugin<any, any, any>> = {
  'miss-card': missCardPlugin,
  'liars-dice': liarsDicePlugin,
  'bomb-roulette': bombRoulettePlugin,
  'never-have-i': neverHaveIPlugin,
  'color-clash': colorClashPlugin,
  'liars-tavern': liarsTavernPlugin,
  'word-mahjong': wordMahjongPlugin,
  'dou-niu': douNiuPlugin,
  'texas-holdem': texasHoldemPlugin,
};

/** Games that support adding/removing players mid-game without resetting progress */
export const HOT_ROSTER_GAMES = new Set<GameId>([
  'miss-card',
  'bomb-roulette',
  'never-have-i',
]);

/**
 * Synchronize player renames (all games) and hot-roster add/remove (party drinking games)
 * directly into an active game state without interrupting current progress.
 */
export function syncGamePlayers<TState>(
  gameId: GameId,
  state: TState,
  roster: GamePlayer[],
): TState {
  if (!state || typeof state !== 'object') return state;
  const next = structuredClone(state) as Record<string, unknown>;
  const nameById = new Map(roster.map((p) => [p.id, p.name]));
  const idSet = new Set(roster.map((p) => p.id));

  if (gameId === 'miss-card') {
    const s = next as unknown as MissCardState;
    s.players = roster.length > 0 ? [...roster] : [{ id: 'local', name: '桌友', isBot: false }];
    s.turnIndex = s.turnIndex % s.players.length;
    if (s.missHolder) {
      if (!idSet.has(s.missHolder.id)) s.missHolder = null;
      else s.missHolder.name = nameById.get(s.missHolder.id) || s.missHolder.name;
    }
    if (s.crazyHolder) {
      if (!idSet.has(s.crazyHolder.id)) s.crazyHolder = null;
      else s.crazyHolder.name = nameById.get(s.crazyHolder.id) || s.crazyHolder.name;
    }
    s.heldProps = s.heldProps
      .filter((p) => idSet.has(p.ownerId))
      .map((p) => ({ ...p, ownerName: nameById.get(p.ownerId) || p.ownerName }));
    if (s.current && nameById.has(s.current.drawerId)) {
      s.current.drawerName = nameById.get(s.current.drawerId)!;
    }
    s.history = s.history.map((h) =>
      nameById.has(h.drawerId) ? { ...h, drawerName: nameById.get(h.drawerId)! } : h,
    );
    return next as TState;
  }

  if (gameId === 'bomb-roulette') {
    const s = next as unknown as BombRouletteState;
    s.players = roster.length > 0 ? [...roster] : [{ id: 'local', name: '桌友', isBot: false }];
    s.turnIndex = s.turnIndex % s.players.length;
    return next as TState;
  }

  if (gameId === 'never-have-i') {
    const s = next as unknown as NeverHaveIState;
    s.players = roster.length > 0 ? [...roster] : [{ id: 'local', name: '桌友', isBot: false }];
    s.confessedIds = s.confessedIds.filter((id) => idSet.has(id));
    s.passedIds = s.passedIds.filter((id) => idSet.has(id));
    s.topTargets = s.topTargets.filter((id) => idSet.has(id));
    const cleanedVotes: Record<string, string> = {};
    for (const [voter, target] of Object.entries(s.votes)) {
      if (idSet.has(voter) && idSet.has(target)) cleanedVotes[voter] = target;
    }
    s.votes = cleanedVotes;
    return next as TState;
  }

  // For dealt card/dice games: safely propagate live player renames without breaking hands
  if (Array.isArray(next.players)) {
    next.players = (next.players as Array<Record<string, unknown>>).map((p) => {
      const pid = String(p.id || '');
      const updatedName = nameById.get(pid);
      return updatedName ? { ...p, name: updatedName } : p;
    });
  }

  return next as TState;
}

export * from './miss-card.js';
export * from './liars-dice.js';
export * from './bomb-roulette.js';
export * from './never-have-i.js';
export * from './color-clash.js';
export * from './liars-tavern.js';
export * from './word-mahjong.js';
export * from './dou-niu.js';
export * from './texas-holdem.js';
