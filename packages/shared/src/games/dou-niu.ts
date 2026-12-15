import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { shuffle } from '../rng.js';

export type DouNiuSuit = '♠' | '♥' | '♣' | '♦';
export type DouNiuRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
export type DouNiuMode = 'all_compare' | 'rotating_banker';

export interface DouNiuCard {
  id: string;
  suit: DouNiuSuit;
  rank: DouNiuRank;
}

export type NiuTier =
  | 'wu_xiao'   // 五小牛 ×6
  | 'zha_dan'   // 炸弹牛 ×5
  | 'wu_hua'    // 五花牛 ×4
  | 'niu_niu'   // 牛牛 ×3
  | 'niu_9'     // 牛九 ×2
  | 'niu_8'     // 牛八 ×2
  | 'niu_7'     // 牛七 ×2
  | 'niu_6'     // 牛六 ×1
  | 'niu_5'     // 牛五 ×1
  | 'niu_4'     // 牛四 ×1
  | 'niu_3'     // 牛三 ×1
  | 'niu_2'     // 牛二 ×1
  | 'niu_1'     // 牛一 ×1
  | 'no_niu';   // 没牛 ×1

export interface EvaluatedNiuHand {
  tier: NiuTier;
  tierWeight: number; // 0..13
  label: string;
  multiplier: number;
  baseThreeIds: string[];
  pointTwoIds: string[];
  highCardWeight: number;
}

export interface DouNiuRankingEntry {
  playerId: string;
  playerName: string;
  rank: number; // 1 = strongest
  isBanker: boolean;
  hand: EvaluatedNiuHand;
  drinkSips: number; // 0 if safe, >0 if drinks this round
  verdict: string;
}

export interface DouNiuState {
  players: GamePlayer[];
  hands: Record<string, DouNiuCard[]>;
  round: number;
  mode: DouNiuMode;
  specialHands: boolean;
  bankerId: string | null; // non-null in rotating_banker mode
  phase: 'arrange' | 'settle';
  shownHands: Record<string, EvaluatedNiuHand>;
  rankings: DouNiuRankingEntry[];
  winCounts: Record<string, number>;
  lastMessage: string;
}

export interface DouNiuView extends Omit<DouNiuState, 'hands'> {
  myCards: DouNiuCard[];
  revealedHands: Record<string, DouNiuCard[]> | null; // revealed per shown player in settle (or local flip)
  handCounts: Record<string, number>;
  myBestEval: EvaluatedNiuHand | null;
}

export type DouNiuAction =
  | { type: 'showHand'; selectedThreeIds?: string[]; targetPlayerId?: string }
  | { type: 'revealAll' }
  | { type: 'setMode'; mode: DouNiuMode }
  | { type: 'toggleSpecialHands' }
  | { type: 'nextRound' };

const SUITS: DouNiuSuit[] = ['♠', '♥', '♣', '♦'];
const RANKS: DouNiuRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const SUIT_POWER: Record<DouNiuSuit, number> = {
  '♠': 4,
  '♥': 3,
  '♣': 2,
  '♦': 1,
};

const RANK_POWER: Record<DouNiuRank, number> = {
  A: 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
};

export function cardNiuPoint(rank: DouNiuRank): number {
  if (rank === 'A') return 1;
  if (rank === '10' || rank === 'J' || rank === 'Q' || rank === 'K') return 10;
  return Number(rank);
}

function cardCompareWeight(card: DouNiuCard): number {
  return RANK_POWER[card.rank] * 10 + SUIT_POWER[card.suit];
}

function highestCardWeight(cards: DouNiuCard[]): number {
  return Math.max(...cards.map(cardCompareWeight));
}

const NIU_META: Record<number, { tier: NiuTier; label: string; multiplier: number; weight: number }> = {
  0: { tier: 'niu_niu', label: '牛牛', multiplier: 3, weight: 10 },
  9: { tier: 'niu_9', label: '牛九', multiplier: 2, weight: 9 },
  8: { tier: 'niu_8', label: '牛八', multiplier: 2, weight: 8 },
  7: { tier: 'niu_7', label: '牛七', multiplier: 2, weight: 7 },
  6: { tier: 'niu_6', label: '牛六', multiplier: 1, weight: 6 },
  5: { tier: 'niu_5', label: '牛五', multiplier: 1, weight: 5 },
  4: { tier: 'niu_4', label: '牛四', multiplier: 1, weight: 4 },
  3: { tier: 'niu_3', label: '牛三', multiplier: 1, weight: 3 },
  2: { tier: 'niu_2', label: '牛二', multiplier: 1, weight: 2 },
  1: { tier: 'niu_1', label: '牛一', multiplier: 1, weight: 1 },
};

export function evaluateDouNiuHand(
  cards: DouNiuCard[],
  specialHands = true,
  manualThreeIds?: string[],
): EvaluatedNiuHand {
  const highWeight = highestCardWeight(cards);

  if (specialHands && cards.length === 5) {
    const pts = cards.map((c) => cardNiuPoint(c.rank));
    const sumAll = pts.reduce((a, b) => a + b, 0);
    if (cards.every((c) => RANK_POWER[c.rank] <= 4) && sumAll <= 10) {
      return {
        tier: 'wu_xiao',
        tierWeight: 13,
        label: '五小牛',
        multiplier: 6,
        baseThreeIds: cards.slice(0, 3).map((c) => c.id),
        pointTwoIds: cards.slice(3).map((c) => c.id),
        highCardWeight: highWeight,
      };
    }

    const rankCounts = new Map<DouNiuRank, DouNiuCard[]>();
    for (const c of cards) {
      const list = rankCounts.get(c.rank) || [];
      list.push(c);
      rankCounts.set(c.rank, list);
    }
    for (const [rank, group] of rankCounts.entries()) {
      if (group.length === 4) {
        const kicker = cards.find((c) => c.rank !== rank)!;
        return {
          tier: 'zha_dan',
          tierWeight: 12,
          label: '炸弹牛',
          multiplier: 5,
          baseThreeIds: group.slice(0, 3).map((c) => c.id),
          pointTwoIds: [group[3].id, kicker.id],
          highCardWeight: RANK_POWER[rank] * 100 + cardCompareWeight(kicker),
        };
      }
    }

    if (cards.every((c) => c.rank === 'J' || c.rank === 'Q' || c.rank === 'K')) {
      return {
        tier: 'wu_hua',
        tierWeight: 11,
        label: '五花牛',
        multiplier: 4,
        baseThreeIds: cards.slice(0, 3).map((c) => c.id),
        pointTwoIds: cards.slice(3).map((c) => c.id),
        highCardWeight: highWeight,
      };
    }
  }

  if (manualThreeIds && manualThreeIds.length === 3) {
    const threeSet = new Set(manualThreeIds);
    const three = cards.filter((c) => threeSet.has(c.id));
    const two = cards.filter((c) => !threeSet.has(c.id));
    if (three.length === 3 && two.length === 2) {
      const sum3 = three.reduce((s, c) => s + cardNiuPoint(c.rank), 0);
      if (sum3 % 10 === 0) {
        const rem = two.reduce((s, c) => s + cardNiuPoint(c.rank), 0) % 10;
        const meta = NIU_META[rem];
        return {
          tier: meta.tier,
          tierWeight: meta.weight,
          label: meta.label,
          multiplier: meta.multiplier,
          baseThreeIds: three.map((c) => c.id),
          pointTwoIds: two.map((c) => c.id),
          highCardWeight: highWeight,
        };
      }
    }
  }

  let best: EvaluatedNiuHand | null = null;
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      for (let k = j + 1; k < cards.length; k++) {
        const sum3 =
          cardNiuPoint(cards[i].rank) +
          cardNiuPoint(cards[j].rank) +
          cardNiuPoint(cards[k].rank);
        if (sum3 % 10 !== 0) continue;
        const three = [cards[i], cards[j], cards[k]];
        const two = cards.filter((_, idx) => idx !== i && idx !== j && idx !== k);
        const rem = two.reduce((s, c) => s + cardNiuPoint(c.rank), 0) % 10;
        const meta = NIU_META[rem];
        if (!best || meta.weight > best.tierWeight) {
          best = {
            tier: meta.tier,
            tierWeight: meta.weight,
            label: meta.label,
            multiplier: meta.multiplier,
            baseThreeIds: three.map((c) => c.id),
            pointTwoIds: two.map((c) => c.id),
            highCardWeight: highWeight,
          };
        }
      }
    }
  }

  if (best) return best;

  return {
    tier: 'no_niu',
    tierWeight: 0,
    label: '没牛',
    multiplier: 1,
    baseThreeIds: [],
    pointTwoIds: cards.map((c) => c.id),
    highCardWeight: highWeight,
  };
}

export function compareNiuHands(a: EvaluatedNiuHand, b: EvaluatedNiuHand): number {
  if (a.tierWeight !== b.tierWeight) return a.tierWeight - b.tierWeight;
  return a.highCardWeight - b.highCardWeight;
}

function sipsForTier(hand: EvaluatedNiuHand): number {
  if (hand.tierWeight >= 10) return 3; // 牛牛 / 五花 / 炸弹 / 五小牛 -> 半杯(3口)
  if (hand.tierWeight >= 7) return 2;  // 牛七 ~ 牛九 -> 2口
  return 1;                            // 没牛 ~ 牛六 -> 1口
}

function createDeck(): DouNiuCard[] {
  const deck: DouNiuCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}${rank}`, suit, rank });
    }
  }
  return shuffle(deck);
}

function dealNewRound(
  players: GamePlayer[],
  round: number,
  mode: DouNiuMode,
  specialHands: boolean,
  winCounts: Record<string, number>,
): DouNiuState {
  const safePlayers =
    players.length >= 2
      ? players
      : [
          ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
          { id: 'bot_niu', name: '酒桌人机', isBot: true },
        ];
  const deck = createDeck();
  const hands: Record<string, DouNiuCard[]> = {};
  for (const p of safePlayers) {
    hands[p.id] = deck.splice(0, 5);
    if (winCounts[p.id] === undefined) winCounts[p.id] = 0;
  }

  const bankerId =
    mode === 'rotating_banker' ? safePlayers[(round - 1) % safePlayers.length].id : null;
  const bankerName = bankerId ? safePlayers.find((p) => p.id === bankerId)?.name : null;

  return {
    players: safePlayers,
    hands,
    round,
    mode,
    specialHands,
    bankerId,
    phase: 'arrange',
    shownHands: {},
    rankings: [],
    winCounts,
    lastMessage:
      mode === 'rotating_banker'
        ? `第 ${round} 局（${bankerName} 轮庄）：5 张牌已发好，拼牛亮牌比大小！`
        : `第 ${round} 局（通比垫底喝）：5 张牌已发好，拼牛亮牌见分晓！`,
  };
}

function settleRound(state: DouNiuState): GameActionResult<DouNiuState> {
  const evaluatedList = state.players.map((p) => ({
    player: p,
    hand: state.shownHands[p.id] || evaluateDouNiuHand(state.hands[p.id], state.specialHands),
  }));

  evaluatedList.sort((a, b) => compareNiuHands(b.hand, a.hand));

  const winner = evaluatedList[0];
  const loser = evaluatedList[evaluatedList.length - 1];
  state.winCounts[winner.player.id] = (state.winCounts[winner.player.id] || 0) + 1;

  const drinkPenalties: Array<{ playerId: string; sips: number; reason: string }> = [];
  const rankings: DouNiuRankingEntry[] = [];

  if (state.mode === 'all_compare') {
    const loserSips = sipsForTier(winner.hand);
    evaluatedList.forEach((item, idx) => {
      const isWinner = idx === 0;
      const isLoser = idx === evaluatedList.length - 1;
      const sips = isLoser ? loserSips : 0;
      rankings.push({
        playerId: item.player.id,
        playerName: item.player.name,
        rank: idx + 1,
        isBanker: false,
        hand: item.hand,
        drinkSips: sips,
        verdict: isWinner ? '本局牛王' : isLoser ? `垫底喝 ${sips} 口` : '安全过关',
      });
    });

    drinkPenalties.push({
      playerId: loser.player.id,
      sips: loserSips,
      reason: `斗牛垫底（牛王 ${winner.player.name} 出「${winner.hand.label}」）`,
    });

    state.lastMessage = `本局牛王 ${winner.player.name}（${winner.hand.label}）！垫底的 ${loser.player.name}（${loser.hand.label}）罚喝 ${loserSips} 口`;
  } else {
    // Rotating banker mode: everyone compares against the round banker
    const bankerItem = evaluatedList.find((x) => x.player.id === state.bankerId) || evaluatedList[0];
    let bankerLostCount = 0;

    for (const item of evaluatedList) {
      if (item.player.id === bankerItem.player.id) continue;
      const beatBanker = compareNiuHands(item.hand, bankerItem.hand) > 0;
      if (beatBanker) bankerLostCount += 1;
    }

    const bankerSips = bankerLostCount > 0 ? Math.min(3, bankerLostCount) : 0;

    evaluatedList.forEach((item, idx) => {
      const isBanker = item.player.id === bankerItem.player.id;
      if (isBanker) {
        rankings.push({
          playerId: item.player.id,
          playerName: item.player.name,
          rank: idx + 1,
          isBanker: true,
          hand: item.hand,
          drinkSips: bankerSips,
          verdict: bankerSips > 0 ? `庄家输 ${bankerLostCount} 家 · 喝 ${bankerSips} 口` : '庄家通吃',
        });
        if (bankerSips > 0) {
          drinkPenalties.push({
            playerId: item.player.id,
            sips: bankerSips,
            reason: `斗牛轮庄不敌 ${bankerLostCount} 位闲家`,
          });
        }
      } else {
        const beatBanker = compareNiuHands(item.hand, bankerItem.hand) > 0;
        const sips = beatBanker ? 0 : sipsForTier(bankerItem.hand);
        rankings.push({
          playerId: item.player.id,
          playerName: item.player.name,
          rank: idx + 1,
          isBanker: false,
          hand: item.hand,
          drinkSips: sips,
          verdict: beatBanker ? '赢过庄家' : `输给庄家 · 喝 ${sips} 口`,
        });
        if (sips > 0) {
          drinkPenalties.push({
            playerId: item.player.id,
            sips,
            reason: `斗牛不敌庄家「${bankerItem.hand.label}」`,
          });
        }
      }
    });

    state.lastMessage =
      bankerLostCount === 0
        ? `庄家 ${bankerItem.player.name}（${bankerItem.hand.label}）全场通吃！`
        : `庄家 ${bankerItem.player.name}（${bankerItem.hand.label}）被 ${bankerLostCount} 位闲家击败`;
  }

  state.rankings = rankings;
  state.phase = 'settle';
  return { state, drinkPenalties };
}

export const douNiuPlugin: GamePlugin<DouNiuState, DouNiuView, DouNiuAction> = {
  id: 'dou-niu',

  createInitialState(players, options) {
    const mode: DouNiuMode =
      options?.mode === 'rotating_banker' ? 'rotating_banker' : 'all_compare';
    const specialHands = options?.specialHands !== false;
    return dealNewRound(players, 1, mode, specialHands, {});
  },

  applyAction(state, playerId, action): GameActionResult<DouNiuState> {
    const next = structuredClone(state);

    if (action.type === 'setMode') {
      return { state: dealNewRound(next.players, 1, action.mode, next.specialHands, {}) };
    }

    if (action.type === 'toggleSpecialHands') {
      return {
        state: dealNewRound(next.players, next.round, next.mode, !next.specialHands, next.winCounts),
      };
    }

    if (action.type === 'nextRound') {
      return {
        state: dealNewRound(
          next.players,
          next.round + 1,
          next.mode,
          next.specialHands,
          next.winCounts,
        ),
      };
    }

    if (action.type === 'revealAll') {
      if (next.phase !== 'arrange') return { state };
      for (const p of next.players) {
        if (!next.shownHands[p.id]) {
          next.shownHands[p.id] = evaluateDouNiuHand(next.hands[p.id], next.specialHands);
        }
      }
      return settleRound(next);
    }

    if (action.type === 'showHand') {
      if (next.phase !== 'arrange') return { state, error: '本局已亮牌结算' };
      const targetId =
        action.targetPlayerId && next.hands[action.targetPlayerId]
          ? action.targetPlayerId
          : playerId;
      const cards = next.hands[targetId];
      if (!cards) return { state, error: '找不到该玩家手牌' };

      next.shownHands[targetId] = evaluateDouNiuHand(
        cards,
        next.specialHands,
        action.selectedThreeIds,
      );

      if (Object.keys(next.shownHands).length >= next.players.length) {
        return settleRound(next);
      }

      const actor = next.players.find((p) => p.id === targetId);
      next.lastMessage = `${actor?.name || '玩家'} 已亮牌（${Object.keys(next.shownHands).length}/${next.players.length}）`;
      return { state: next };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): DouNiuView {
    const fullHand = state.hands[playerId] || [];
    const handCounts: Record<string, number> = {};
    for (const [pid, h] of Object.entries(state.hands)) {
      handCounts[pid] = h.length;
    }

    const { hands, ...rest } = state;
    return {
      ...rest,
      myCards: fullHand,
      revealedHands: state.phase === 'settle' ? hands : null,
      handCounts,
      myBestEval:
        fullHand.length === 5 ? evaluateDouNiuHand(fullHand, state.specialHands) : null,
    };
  },

  getBotAction(state, botId) {
    if (state.phase === 'arrange' && !state.shownHands[botId]) {
      return { type: 'showHand' };
    }
    return null;
  },
};
