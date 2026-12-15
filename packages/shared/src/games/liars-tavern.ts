import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { pickRandom, randomInt, shuffle } from '../rng.js';

export type TavernRank = 'A' | 'K' | 'Q' | 'JOKER';

export interface TavernCard {
  id: string;
  rank: TavernRank;
}

export interface TavernClaim {
  playerId: string;
  playerName: string;
  count: number;
  cards: TavernCard[];
}

export interface RevolverState {
  chambersUsed: number;
  bulletSlot: number; // 1..6 (hidden from clients!)
  eliminated: boolean;
}

export interface LiarsTavernState {
  players: GamePlayer[];
  hands: Record<string, TavernCard[]>;
  revolvers: Record<string, RevolverState>;
  targetRank: 'A' | 'K' | 'Q';
  round: number;
  turnIndex: number;
  lastClaim: TavernClaim | null;
  phase: 'playing' | 'reveal' | 'finished';
  revealInfo: {
    challengerId: string;
    challengerName: string;
    claimerId: string;
    claimerName: string;
    cards: TavernCard[];
    wasLie: boolean;
    loserId: string;
    loserName: string;
    hitBullet: boolean;
    chambersUsed: number;
  } | null;
  winnerId: string | null;
  winnerName: string | null;
  lastMessage: string;
}

export interface LiarsTavernView
  extends Omit<LiarsTavernState, 'hands' | 'revolvers' | 'lastClaim'> {
  myHand: TavernCard[];
  handCounts: Record<string, number>;
  revolverPublic: Record<string, { chambersUsed: number; eliminated: boolean }>;
  lastClaimPublic: { playerId: string; playerName: string; count: number } | null;
  mustChallenge: boolean;
}

export type LiarsTavernAction =
  | { type: 'playCards'; cardIds: string[] }
  | { type: 'challenge' }
  | { type: 'nextRound' }
  | { type: 'restart' };

const TARGET_RANKS: Array<'A' | 'K' | 'Q'> = ['A', 'K', 'Q'];

function buildDeck(playerCount: number): TavernCard[] {
  // 20-card standard deck up to 4 players; scale up to 30 for 5-6 players
  const perRank = playerCount <= 4 ? 6 : 9;
  const jokers = playerCount <= 4 ? 2 : 3;
  const cards: TavernCard[] = [];
  let seq = 0;
  for (const rank of TARGET_RANKS) {
    for (let i = 0; i < perRank; i++) {
      cards.push({ id: `tv_${seq++}`, rank });
    }
  }
  for (let i = 0; i < jokers; i++) {
    cards.push({ id: `tv_${seq++}`, rank: 'JOKER' });
  }
  return shuffle(cards);
}

function dealRound(state: LiarsTavernState, startPlayerId?: string) {
  const alive = state.players.filter((p) => !state.revolvers[p.id].eliminated);
  const deck = buildDeck(alive.length);
  for (const p of state.players) {
    state.hands[p.id] = state.revolvers[p.id].eliminated ? [] : deck.splice(0, 5);
  }
  state.targetRank = pickRandom(TARGET_RANKS);
  state.lastClaim = null;
  state.revealInfo = null;
  state.phase = 'playing';

  let nextIdx = startPlayerId
    ? state.players.findIndex((p) => p.id === startPlayerId && !state.revolvers[p.id].eliminated)
    : -1;
  if (nextIdx < 0) {
    nextIdx = state.players.findIndex((p) => !state.revolvers[p.id].eliminated);
  }
  state.turnIndex = Math.max(0, nextIdx);
  state.lastMessage = `第 ${state.round} 轮目标牌为【${state.targetRank}】（JOKER 百搭），由 ${state.players[state.turnIndex].name} 先出牌`;
}

function findNextActiveTurn(state: LiarsTavernState, fromIndex: number): number {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (fromIndex + offset) % n;
    const p = state.players[idx];
    if (!state.revolvers[p.id].eliminated && (state.hands[p.id]?.length ?? 0) > 0) {
      return idx;
    }
  }
  return fromIndex;
}

function activeWithCardsCount(state: LiarsTavernState): number {
  return state.players.filter(
    (p) => !state.revolvers[p.id].eliminated && (state.hands[p.id]?.length ?? 0) > 0,
  ).length;
}

function initGame(players: GamePlayer[]): LiarsTavernState {
  const safePlayers =
    players.length >= 2
      ? players
      : [
          ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
          { id: 'bot_tv_1', name: '酒馆人机', isBot: true },
        ];
  const revolvers: Record<string, RevolverState> = {};
  const hands: Record<string, TavernCard[]> = {};
  for (const p of safePlayers) {
    revolvers[p.id] = { chambersUsed: 0, bulletSlot: randomInt(1, 6), eliminated: false };
    hands[p.id] = [];
  }
  const state: LiarsTavernState = {
    players: safePlayers,
    hands,
    revolvers,
    targetRank: 'A',
    round: 1,
    turnIndex: 0,
    lastClaim: null,
    phase: 'playing',
    revealInfo: null,
    winnerId: null,
    winnerName: null,
    lastMessage: '',
  };
  dealRound(state);
  return state;
}

export const liarsTavernPlugin: GamePlugin<LiarsTavernState, LiarsTavernView, LiarsTavernAction> = {
  id: 'liars-tavern',

  createInitialState(players) {
    return initGame(players);
  },

  applyAction(state, playerId, action): GameActionResult<LiarsTavernState> {
    const next = structuredClone(state);

    if (action.type === 'restart') {
      return { state: initGame(next.players) };
    }

    if (action.type === 'nextRound') {
      if (next.phase !== 'reveal') return { state, error: '当前无需进入下一轮' };
      next.round += 1;
      dealRound(next, next.revealInfo?.loserId);
      return { state: next };
    }

    if (next.phase !== 'playing') {
      return { state, error: '当前不在出牌阶段' };
    }

    const currentPlayer = next.players[next.turnIndex];
    if (!currentPlayer || currentPlayer.id !== playerId) {
      return { state, error: `现在轮到 ${currentPlayer?.name ?? '其他玩家'} 操作` };
    }

    const mustChallenge = next.lastClaim !== null && activeWithCardsCount(next) <= 1;

    if (action.type === 'playCards') {
      if (mustChallenge) {
        return { state, error: '其余玩家已出完手牌，你必须质疑上家！' };
      }
      const uniqueIds = Array.from(new Set(action.cardIds));
      if (uniqueIds.length < 1 || uniqueIds.length > 3) {
        return { state, error: '每次只能暗出 1 到 3 张牌' };
      }
      const hand = next.hands[playerId] || [];
      const chosen: TavernCard[] = [];
      for (const cid of uniqueIds) {
        const found = hand.find((c) => c.id === cid);
        if (!found) return { state, error: '选择的牌不在你的手牌中' };
        chosen.push(found);
      }
      next.hands[playerId] = hand.filter((c) => !uniqueIds.includes(c.id));
      next.lastClaim = {
        playerId,
        playerName: currentPlayer.name,
        count: chosen.length,
        cards: chosen,
      };
      next.turnIndex = findNextActiveTurn(next, next.turnIndex);
      next.lastMessage = `${currentPlayer.name} 暗出了 ${chosen.length} 张「${next.targetRank}」`;
      return { state: next };
    }

    if (action.type === 'challenge') {
      if (!next.lastClaim) {
        return { state, error: '还没有人出牌，无法质疑' };
      }
      const claim = next.lastClaim;
      const wasLie = claim.cards.some((c) => c.rank !== next.targetRank && c.rank !== 'JOKER');
      const loserId = wasLie ? claim.playerId : currentPlayer.id;
      const loserName = wasLie ? claim.playerName : currentPlayer.name;

      const rev = next.revolvers[loserId];
      rev.chambersUsed += 1;
      const hitBullet = rev.chambersUsed >= rev.bulletSlot;
      if (hitBullet) {
        rev.eliminated = true;
      }

      next.revealInfo = {
        challengerId: currentPlayer.id,
        challengerName: currentPlayer.name,
        claimerId: claim.playerId,
        claimerName: claim.playerName,
        cards: claim.cards,
        wasLie,
        loserId,
        loserName,
        hitBullet,
        chambersUsed: rev.chambersUsed,
      };

      const survivors = next.players.filter((p) => !next.revolvers[p.id].eliminated);
      if (survivors.length <= 1) {
        next.phase = 'finished';
        next.winnerId = survivors[0]?.id ?? null;
        next.winnerName = survivors[0]?.name ?? null;
        next.lastMessage = `💥 ${loserName} 中弹倒下！${next.winnerName || ''} 成为最后赢家！`;
      } else {
        next.phase = 'reveal';
        const lieText = wasLie ? `${claim.playerName} 确实在吹牛！` : `${claim.playerName} 说的是真话！`;
        const shotText = hitBullet
          ? `💥 砰！${loserName} 中弹出局！`
          : `咔哒（${rev.chambersUsed}/6）！${loserName} 空弹惊险存活`;
        next.lastMessage = `${lieText}${shotText}`;
      }

      return {
        state: next,
        drinkPenalties: [
          {
            playerId: loserId,
            sips: hitBullet ? 3 : 1,
            reason: hitBullet ? '酒馆吹牛触发左轮实弹' : '酒馆吹牛落败·空弹小酌',
          },
        ],
      };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): LiarsTavernView {
    const handCounts: Record<string, number> = {};
    for (const [pid, h] of Object.entries(state.hands)) {
      handCounts[pid] = h.length;
    }
    const revolverPublic: Record<string, { chambersUsed: number; eliminated: boolean }> = {};
    for (const [pid, r] of Object.entries(state.revolvers)) {
      revolverPublic[pid] = { chambersUsed: r.chambersUsed, eliminated: r.eliminated };
    }
    const mustChallenge =
      state.phase === 'playing' &&
      state.lastClaim !== null &&
      state.players[state.turnIndex]?.id === playerId &&
      activeWithCardsCount(state) <= 1;

    const { hands, revolvers, lastClaim, ...rest } = state;
    return {
      ...rest,
      myHand: hands[playerId] || [],
      handCounts,
      revolverPublic,
      lastClaimPublic: lastClaim
        ? { playerId: lastClaim.playerId, playerName: lastClaim.playerName, count: lastClaim.count }
        : null,
      mustChallenge,
    };
  },

  getBotAction(state, botId) {
    if (state.phase !== 'playing') return null;
    const current = state.players[state.turnIndex];
    if (!current || current.id !== botId) return null;

    const hand = state.hands[botId] || [];
    const mustChallenge = state.lastClaim !== null && activeWithCardsCount(state) <= 1;
    if (mustChallenge) return { type: 'challenge' };

    const matching = hand.filter((c) => c.rank === state.targetRank || c.rank === 'JOKER');

    // Consider challenging previous claim
    if (state.lastClaim) {
      const suspicion =
        state.lastClaim.count >= 3
          ? 0.58
          : state.lastClaim.count === 2
            ? matching.length >= 3
              ? 0.48
              : 0.22
            : 0.12;
      if (Math.random() < suspicion) {
        return { type: 'challenge' };
      }
    }

    if (matching.length > 0 && Math.random() < 0.78) {
      const take = matching.slice(0, Math.min(2, matching.length));
      return { type: 'playCards', cardIds: take.map((c) => c.id) };
    }

    // Bluff 1 or 2 cards
    const bluffCount = Math.min(hand.length, Math.random() < 0.7 ? 1 : 2);
    return { type: 'playCards', cardIds: hand.slice(0, bluffCount).map((c) => c.id) };
  },
};
