import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { pickRandom, shuffle } from '../rng.js';

export type DouNiuSuit = '♠' | '♥' | '♣' | '♦';
export type DouNiuRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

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
  baseThreeIds: string[]; // 3 cards summing to multiple of 10 (if applicable)
  pointTwoIds: string[];  // remaining 2 cards
  highCardWeight: number; // for tie-breaking
}

export interface DouNiuSettlement {
  playerId: string;
  playerName: string;
  isBanker: boolean;
  bet: number;
  hand: EvaluatedNiuHand;
  delta: number; // chip change this round
  totalChips: number;
}

export interface DouNiuState {
  players: GamePlayer[];
  hands: Record<string, DouNiuCard[]>;
  chips: Record<string, number>;
  round: number;
  baseStake: number;
  specialHands: boolean; // 五花/炸弹/五小牛
  phase: 'rob_banker' | 'betting' | 'arrange' | 'settle';
  robBids: Record<string, number>; // 0 = 不抢, 1/2/3 = 抢庄倍数
  bankerId: string | null;
  bankerMultiplier: number;
  bets: Record<string, number>; // non-banker bet multiplier (1/2/3/5)
  shownHands: Record<string, EvaluatedNiuHand>; // players who finished arranging/revealing
  settlements: DouNiuSettlement[];
  lastMessage: string;
}

export interface DouNiuView extends Omit<DouNiuState, 'hands'> {
  myCards: DouNiuCard[]; // 4 cards visible in rob_banker/betting; 5 cards in arrange/settle
  revealedHands: Record<string, DouNiuCard[]> | null; // all 5 cards visible on settle
  handCounts: Record<string, number>;
  myBestEval: EvaluatedNiuHand | null; // hint available once 5th card is revealed
}

export type DouNiuAction =
  | { type: 'rob'; multiplier: 0 | 1 | 2 | 3 }
  | { type: 'bet'; multiplier: 1 | 2 | 3 | 5 }
  | { type: 'showHand'; selectedThreeIds?: string[] }
  | { type: 'nextRound' }
  | { type: 'restart' };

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
    // 1. 五小牛: all ranks <= 4 and total points <= 10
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

    // 2. 炸弹牛: four of a kind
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

    // 3. 五花牛: all J/Q/K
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

  // If player manually selected 3 cards that sum to a multiple of 10, honor their choice if valid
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

  // Search all C(5,3) = 10 combinations for best Niu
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
  chips: Record<string, number>,
  round: number,
  specialHands: boolean,
): DouNiuState {
  const safePlayers =
    players.length >= 2
      ? players
      : [
          ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
          { id: 'bot_niu', name: '牌桌人机', isBot: true },
        ];
  const deck = createDeck();
  const hands: Record<string, DouNiuCard[]> = {};
  for (const p of safePlayers) {
    hands[p.id] = deck.splice(0, 5);
    if (chips[p.id] === undefined) chips[p.id] = 1000;
  }

  return {
    players: safePlayers,
    hands,
    chips,
    round,
    baseStake: 10,
    specialHands,
    phase: 'rob_banker',
    robBids: {},
    bankerId: null,
    bankerMultiplier: 1,
    bets: {},
    shownHands: {},
    settlements: [],
    lastMessage: `第 ${round} 局已发前 4 张明牌，请决定是否抢庄！`,
  };
}

function settleRound(state: DouNiuState): GameActionResult<DouNiuState> {
  const bankerId = state.bankerId || state.players[0].id;
  const bankerEval =
    state.shownHands[bankerId] || evaluateDouNiuHand(state.hands[bankerId], state.specialHands);

  let bankerDelta = 0;
  const settlements: DouNiuSettlement[] = [];
  const drinkPenalties: Array<{ playerId: string; sips: number; reason: string }> = [];

  for (const p of state.players) {
    if (p.id === bankerId) continue;
    const pEval =
      state.shownHands[p.id] || evaluateDouNiuHand(state.hands[p.id], state.specialHands);
    const bet = state.bets[p.id] || 1;
    const cmp = compareNiuHands(pEval, bankerEval);
    const playerWins = cmp > 0;
    const winMult = playerWins ? pEval.multiplier : bankerEval.multiplier;
    const amount = state.baseStake * state.bankerMultiplier * bet * winMult;

    const delta = playerWins ? amount : -amount;
    state.chips[p.id] = (state.chips[p.id] ?? 1000) + delta;
    bankerDelta -= delta;

    settlements.push({
      playerId: p.id,
      playerName: p.name,
      isBanker: false,
      bet,
      hand: pEval,
      delta,
      totalChips: state.chips[p.id],
    });

    if (!playerWins) {
      drinkPenalties.push({
        playerId: p.id,
        sips: Math.min(3, bankerEval.multiplier),
        reason: `斗牛不敌庄家「${bankerEval.label}」`,
      });
    }
  }

  state.chips[bankerId] = (state.chips[bankerId] ?? 1000) + bankerDelta;
  const bankerPlayer = state.players.find((p) => p.id === bankerId)!;
  settlements.unshift({
    playerId: bankerId,
    playerName: bankerPlayer.name,
    isBanker: true,
    bet: state.bankerMultiplier,
    hand: bankerEval,
    delta: bankerDelta,
    totalChips: state.chips[bankerId],
  });

  if (bankerDelta < 0) {
    drinkPenalties.push({
      playerId: bankerId,
      sips: bankerDelta <= -state.baseStake * 4 ? 2 : 1,
      reason: `斗牛坐庄净输 ${Math.abs(bankerDelta)} 分`,
    });
  }

  state.settlements = settlements;
  state.phase = 'settle';
  state.lastMessage =
    bankerDelta > 0
      ? `庄家 ${bankerPlayer.name}（${bankerEval.label}）通吃净赢 +${bankerDelta} 分！`
      : bankerDelta < 0
        ? `闲家逆袭！庄家 ${bankerPlayer.name}（${bankerEval.label}）净输 ${Math.abs(bankerDelta)} 分`
        : `第 ${state.round} 局结算完毕，庄闲平分秋色`;

  return { state, drinkPenalties };
}

export const douNiuPlugin: GamePlugin<DouNiuState, DouNiuView, DouNiuAction> = {
  id: 'dou-niu',

  createInitialState(players, options) {
    const specialHands = options?.specialHands !== false;
    return dealNewRound(players, {}, 1, specialHands);
  },

  applyAction(state, playerId, action): GameActionResult<DouNiuState> {
    const next = structuredClone(state);

    if (action.type === 'restart') {
      return { state: dealNewRound(next.players, {}, 1, next.specialHands) };
    }

    if (action.type === 'nextRound') {
      if (next.phase !== 'settle') return { state, error: '当前对局尚未结算' };
      return { state: dealNewRound(next.players, next.chips, next.round + 1, next.specialHands) };
    }

    if (!next.players.some((p) => p.id === playerId)) {
      return { state, error: '你不在本局牌桌中' };
    }

    if (action.type === 'rob') {
      if (next.phase !== 'rob_banker') return { state, error: '当前不在抢庄阶段' };
      if (![0, 1, 2, 3].includes(action.multiplier)) return { state, error: '无效的抢庄倍数' };
      next.robBids[playerId] = action.multiplier;

      if (Object.keys(next.robBids).length >= next.players.length) {
        const maxBid = Math.max(...Object.values(next.robBids));
        const candidates = next.players.filter((p) => next.robBids[p.id] === maxBid);
        const banker = pickRandom(candidates);
        next.bankerId = banker.id;
        next.bankerMultiplier = maxBid > 0 ? maxBid : 1;
        next.phase = 'betting';
        next.lastMessage =
          maxBid > 0
            ? `${banker.name} 以 ${maxBid} 倍抢庄成功！请闲家选择下注倍数`
            : `无人抢庄，随机指定 ${banker.name} 坐庄（1 倍），请闲家下注`;
      } else {
        next.lastMessage = `抢庄中（${Object.keys(next.robBids).length}/${next.players.length} 人已表态）`;
      }
      return { state: next };
    }

    if (action.type === 'bet') {
      if (next.phase !== 'betting') return { state, error: '当前不在闲家下注阶段' };
      if (playerId === next.bankerId) return { state, error: '庄家无需下注' };
      if (![1, 2, 3, 5].includes(action.multiplier)) return { state, error: '无效的下注倍数' };
      next.bets[playerId] = action.multiplier;

      const nonBankers = next.players.filter((p) => p.id !== next.bankerId);
      if (Object.keys(next.bets).length >= nonBankers.length) {
        next.phase = 'arrange';
        next.lastMessage = '第 5 张牌已揭晓！选 3 张凑 10 拼牛，或直接一键摊牌';
      } else {
        next.lastMessage = `闲家下注中（${Object.keys(next.bets).length}/${nonBankers.length}）`;
      }
      return { state: next };
    }

    if (action.type === 'showHand') {
      if (next.phase !== 'arrange') return { state, error: '当前不在拼牛摊牌阶段' };
      const cards = next.hands[playerId];
      const evaluated = evaluateDouNiuHand(cards, next.specialHands, action.selectedThreeIds);
      next.shownHands[playerId] = evaluated;

      if (Object.keys(next.shownHands).length >= next.players.length) {
        return settleRound(next);
      }

      const actor = next.players.find((p) => p.id === playerId);
      next.lastMessage = `${actor?.name || '玩家'} 已亮牌（${Object.keys(next.shownHands).length}/${next.players.length}）`;
      return { state: next };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): DouNiuView {
    const fullHand = state.hands[playerId] || [];
    const showAllFive = state.phase === 'arrange' || state.phase === 'settle';
    const myCards = showAllFive ? fullHand : fullHand.slice(0, 4);

    const handCounts: Record<string, number> = {};
    for (const [pid, h] of Object.entries(state.hands)) {
      handCounts[pid] = h.length;
    }

    const { hands, ...rest } = state;
    return {
      ...rest,
      myCards,
      revealedHands: state.phase === 'settle' ? hands : null,
      handCounts,
      myBestEval: showAllFive && fullHand.length === 5 ? evaluateDouNiuHand(fullHand, state.specialHands) : null,
    };
  },

  getBotAction(state, botId) {
    if (state.phase === 'rob_banker' && state.robBids[botId] === undefined) {
      const four = (state.hands[botId] || []).slice(0, 4);
      const tenCount = four.filter((c) => cardNiuPoint(c.rank) === 10).length;
      const hasThreeTen =
        four.length === 4 &&
        [
          [0, 1, 2],
          [0, 1, 3],
          [0, 2, 3],
          [1, 2, 3],
        ].some(
          ([a, b, c]) =>
            (cardNiuPoint(four[a].rank) + cardNiuPoint(four[b].rank) + cardNiuPoint(four[c].rank)) %
              10 ===
            0,
        );

      if (tenCount >= 3) return { type: 'rob', multiplier: 3 };
      if (hasThreeTen) return { type: 'rob', multiplier: Math.random() < 0.6 ? 2 : 1 };
      return { type: 'rob', multiplier: Math.random() < 0.35 ? 1 : 0 };
    }

    if (state.phase === 'betting' && botId !== state.bankerId && state.bets[botId] === undefined) {
      const four = (state.hands[botId] || []).slice(0, 4);
      const tenCount = four.filter((c) => cardNiuPoint(c.rank) === 10).length;
      if (tenCount >= 3) return { type: 'bet', multiplier: 3 };
      if (tenCount >= 2) return { type: 'bet', multiplier: 2 };
      return { type: 'bet', multiplier: 1 };
    }

    if (state.phase === 'arrange' && !state.shownHands[botId]) {
      return { type: 'showHand' };
    }

    return null;
  },
};
