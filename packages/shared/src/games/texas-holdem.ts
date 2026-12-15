import type { DrinkPenalty, GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { shuffle } from '../rng.js';

export type HoldemSuit = '♠' | '♥' | '♣' | '♦';
export type HoldemRank =
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K'
  | 'A';

export interface HoldemCard {
  id: string;
  suit: HoldemSuit;
  rank: HoldemRank;
}

export type HoldemPenaltyMode = 'standard' | 'custom';

export type HoldemHandCategory =
  | 'royal_flush'
  | 'straight_flush'
  | 'four_of_a_kind'
  | 'full_house'
  | 'flush'
  | 'straight'
  | 'three_of_a_kind'
  | 'two_pair'
  | 'one_pair'
  | 'high_card';

export interface EvaluatedHoldemHand {
  category: HoldemHandCategory;
  categoryRank: number; // 0..9
  label: string;
  tiebreakers: number[]; // descending comparison tuple
  bestFiveIds: string[];
}

export interface HoldemPlayerSeat {
  id: string;
  name: string;
  isBot: boolean;
  chips: number;
  rebuys: number;
  inHand: boolean; // false if sitting out (0 chips at deal)
  folded: boolean;
  allIn: boolean;
  streetBet: number; // bet placed on current street
  totalContrib: number; // total chips put in pot this hand
  actedThisStreet: boolean;
  lastActionLabel: string;
}

export interface HoldemShowdownEntry {
  playerId: string;
  playerName: string;
  cards: HoldemCard[];
  hand: EvaluatedHoldemHand | null; // null if won by everyone else folding
  wonAmount: number;
  netDelta: number;
  folded: boolean;
  allInLost: boolean;
  penaltyNote: string | null;
}

export interface TexasHoldemState {
  players: HoldemPlayerSeat[];
  holeCards: Record<string, HoldemCard[]>;
  deck: HoldemCard[];
  community: HoldemCard[];
  dealerIndex: number;
  turnIndex: number;
  round: number;
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  penaltyMode: HoldemPenaltyMode;
  customPenaltyText: string;
  phase: 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
  pot: number;
  currentBet: number;
  minRaise: number;
  showdownResults: HoldemShowdownEntry[];
  lastMessage: string;
}

export interface TexasHoldemView extends Omit<TexasHoldemState, 'holeCards' | 'deck'> {
  myCards: HoldemCard[];
  myCurrentHand: EvaluatedHoldemHand | null;
  revealedHoleCards: Record<string, HoldemCard[]> | null;
  callAmount: number;
  minRaiseTo: number;
  maxRaiseTo: number;
}

export type TexasHoldemAction =
  | { type: 'fold' }
  | { type: 'check' }
  | { type: 'call' }
  | { type: 'raise'; raiseTo: number }
  | { type: 'allIn' }
  | { type: 'rebuy' }
  | { type: 'setPenaltyMode'; mode: HoldemPenaltyMode; customText?: string }
  | { type: 'nextHand' };

const SUITS: HoldemSuit[] = ['♠', '♥', '♣', '♦'];
const RANKS: HoldemRank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

const RANK_VAL: Record<HoldemRank, number> = {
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
  A: 14,
};

const CATEGORY_LABELS: Record<HoldemHandCategory, string> = {
  royal_flush: '皇家同花顺',
  straight_flush: '同花顺',
  four_of_a_kind: '四条',
  full_house: '葫芦',
  flush: '同花',
  straight: '顺子',
  three_of_a_kind: '三条',
  two_pair: '两对',
  one_pair: '一对',
  high_card: '高牌',
};

function createDeck(): HoldemCard[] {
  const deck: HoldemCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${suit}${rank}`, suit, rank });
    }
  }
  return shuffle(deck);
}

export function compareEvaluatedHoldem(a: EvaluatedHoldemHand, b: EvaluatedHoldemHand): number {
  if (a.categoryRank !== b.categoryRank) return a.categoryRank - b.categoryRank;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreakers[i] ?? 0) - (b.tiebreakers[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function evaluateFiveCards(cards: HoldemCard[]): EvaluatedHoldemHand {
  const vals = cards.map((c) => RANK_VAL[c.rank]).sort((a, b) => b - a);
  const isFlush = cards.every((c) => c.suit === cards[0].suit);

  // Check straight (including A-2-3-4-5 wheel)
  const uniqueVals = Array.from(new Set(vals));
  let isStraight = false;
  let straightHigh = 0;
  if (uniqueVals.length === 5) {
    if (uniqueVals[0] - uniqueVals[4] === 4) {
      isStraight = true;
      straightHigh = uniqueVals[0];
    } else if (
      uniqueVals[0] === 14 &&
      uniqueVals[1] === 5 &&
      uniqueVals[2] === 4 &&
      uniqueVals[3] === 3 &&
      uniqueVals[4] === 2
    ) {
      isStraight = true;
      straightHigh = 5;
    }
  }

  const counts = new Map<number, number>();
  for (const v of vals) counts.set(v, (counts.get(v) || 0) + 1);
  // Sort groups by (count desc, rank desc)
  const groups = Array.from(counts.entries()).sort((a, b) =>
    b[1] !== a[1] ? b[1] - a[1] : b[0] - a[0],
  );
  const bestFiveIds = cards.map((c) => c.id);

  if (isFlush && isStraight) {
    const cat: HoldemHandCategory = straightHigh === 14 ? 'royal_flush' : 'straight_flush';
    return {
      category: cat,
      categoryRank: cat === 'royal_flush' ? 9 : 8,
      label: CATEGORY_LABELS[cat],
      tiebreakers: [straightHigh],
      bestFiveIds,
    };
  }
  if (groups[0][1] === 4) {
    return {
      category: 'four_of_a_kind',
      categoryRank: 7,
      label: CATEGORY_LABELS.four_of_a_kind,
      tiebreakers: [groups[0][0], groups[1][0]],
      bestFiveIds,
    };
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return {
      category: 'full_house',
      categoryRank: 6,
      label: CATEGORY_LABELS.full_house,
      tiebreakers: [groups[0][0], groups[1][0]],
      bestFiveIds,
    };
  }
  if (isFlush) {
    return {
      category: 'flush',
      categoryRank: 5,
      label: CATEGORY_LABELS.flush,
      tiebreakers: vals,
      bestFiveIds,
    };
  }
  if (isStraight) {
    return {
      category: 'straight',
      categoryRank: 4,
      label: CATEGORY_LABELS.straight,
      tiebreakers: [straightHigh],
      bestFiveIds,
    };
  }
  if (groups[0][1] === 3) {
    return {
      category: 'three_of_a_kind',
      categoryRank: 3,
      label: CATEGORY_LABELS.three_of_a_kind,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      bestFiveIds,
    };
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    return {
      category: 'two_pair',
      categoryRank: 2,
      label: CATEGORY_LABELS.two_pair,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0]],
      bestFiveIds,
    };
  }
  if (groups[0][1] === 2) {
    return {
      category: 'one_pair',
      categoryRank: 1,
      label: CATEGORY_LABELS.one_pair,
      tiebreakers: [groups[0][0], groups[1][0], groups[2][0], groups[3][0]],
      bestFiveIds,
    };
  }
  return {
    category: 'high_card',
    categoryRank: 0,
    label: CATEGORY_LABELS.high_card,
    tiebreakers: vals,
    bestFiveIds,
  };
}

export function evaluateHoldemCards(cards: HoldemCard[]): EvaluatedHoldemHand | null {
  if (cards.length < 2) return null;
  if (cards.length < 5) {
    // Pre-flop quick preview (pair vs high card)
    const vals = cards.map((c) => RANK_VAL[c.rank]).sort((a, b) => b - a);
    if (vals[0] === vals[1]) {
      return {
        category: 'one_pair',
        categoryRank: 1,
        label: `口袋对子（${cards[0].rank}）`,
        tiebreakers: [vals[0]],
        bestFiveIds: cards.map((c) => c.id),
      };
    }
    return {
      category: 'high_card',
      categoryRank: 0,
      label: cards[0].suit === cards[1].suit ? '同花起手' : '高牌起手',
      tiebreakers: vals,
      bestFiveIds: cards.map((c) => c.id),
    };
  }

  let best: EvaluatedHoldemHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || compareEvaluatedHoldem(candidate, best) > 0) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best;
}

function nextIndexWhere(
  players: HoldemPlayerSeat[],
  fromIdx: number,
  predicate: (p: HoldemPlayerSeat) => boolean,
): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIdx + step) % n;
    if (predicate(players[idx])) return idx;
  }
  return -1;
}

function postChips(seat: HoldemPlayerSeat, amount: number): number {
  const actual = Math.max(0, Math.min(seat.chips, Math.round(amount)));
  seat.chips -= actual;
  seat.streetBet += actual;
  seat.totalContrib += actual;
  if (seat.chips === 0) seat.allIn = true;
  return actual;
}

function dealNewHand(
  seats: HoldemPlayerSeat[],
  dealerIndex: number,
  round: number,
  startingChips: number,
  smallBlind: number,
  bigBlind: number,
  penaltyMode: HoldemPenaltyMode,
  customPenaltyText: string,
): TexasHoldemState {
  // Auto-rebuy busted bots so rooms never stall
  for (const s of seats) {
    if (s.isBot && s.chips <= 0) {
      s.chips = startingChips;
      s.rebuys += 1;
    }
  }
  // If fewer than 2 humans/bots have chips, auto-rebuy busted seats
  if (seats.filter((s) => s.chips > 0).length < 2) {
    for (const s of seats) {
      if (s.chips <= 0) {
        s.chips = startingChips;
        s.rebuys += 1;
      }
    }
  }

  const deck = createDeck();
  const holeCards: Record<string, HoldemCard[]> = {};

  for (const s of seats) {
    s.inHand = s.chips > 0;
    s.folded = !s.inHand;
    s.allIn = false;
    s.streetBet = 0;
    s.totalContrib = 0;
    s.actedThisStreet = false;
    s.lastActionLabel = s.inHand ? '' : '等待补码';
    holeCards[s.id] = s.inHand ? deck.splice(0, 2) : [];
  }

  const activeIndices = seats
    .map((s, idx) => (s.inHand ? idx : -1))
    .filter((idx) => idx >= 0);

  // Ensure dealer sits on an active player
  let btnIdx = dealerIndex % seats.length;
  if (!seats[btnIdx]?.inHand) {
    btnIdx = nextIndexWhere(seats, btnIdx, (p) => p.inHand);
  }

  let sbIdx: number;
  let bbIdx: number;
  if (activeIndices.length === 2) {
    // Heads-up rule: Dealer posts SB and acts first preflop
    sbIdx = btnIdx;
    bbIdx = nextIndexWhere(seats, btnIdx, (p) => p.inHand);
  } else {
    sbIdx = nextIndexWhere(seats, btnIdx, (p) => p.inHand);
    bbIdx = nextIndexWhere(seats, sbIdx, (p) => p.inHand);
  }

  const sbPosted = postChips(seats[sbIdx], smallBlind);
  seats[sbIdx].lastActionLabel = seats[sbIdx].allIn ? `小盲全下 ${sbPosted}` : `小盲 ${sbPosted}`;
  const bbPosted = postChips(seats[bbIdx], bigBlind);
  seats[bbIdx].lastActionLabel = seats[bbIdx].allIn ? `大盲全下 ${bbPosted}` : `大盲 ${bbPosted}`;

  const pot = sbPosted + bbPosted;
  const currentBet = Math.max(sbPosted, bbPosted);

  const firstToAct = nextIndexWhere(seats, bbIdx, (p) => p.inHand && !p.folded && !p.allIn);

  const state: TexasHoldemState = {
    players: seats,
    holeCards,
    deck,
    community: [],
    dealerIndex: btnIdx,
    turnIndex: firstToAct >= 0 ? firstToAct : btnIdx,
    round,
    startingChips,
    smallBlind,
    bigBlind,
    penaltyMode,
    customPenaltyText,
    phase: 'preflop',
    pot,
    currentBet,
    minRaise: bigBlind,
    showdownResults: [],
    lastMessage: `第 ${round} 手发牌完毕（盲注 ${smallBlind}/${bigBlind}），由 ${seats[firstToAct >= 0 ? firstToAct : btnIdx].name} 先行动`,
  };

  // Edge case: blinds put everyone all-in immediately
  const canActCount = seats.filter((p) => p.inHand && !p.folded && !p.allIn).length;
  if (canActCount <= 1 && seats.filter((p) => p.inHand && !p.folded).length >= 2) {
    runOutToShowdown(state);
  }

  return state;
}

function advanceStreetOrShowdown(state: TexasHoldemState): DrinkPenalty[] {
  const contenders = state.players.filter((p) => p.inHand && !p.folded);
  if (contenders.length <= 1) {
    return settleFoldWin(state, contenders[0]);
  }

  const actionable = contenders.filter((p) => !p.allIn);
  const allMatched = actionable.every((p) => p.actedThisStreet && p.streetBet === state.currentBet);
  if (!allMatched) {
    return [];
  }

  // If 0 or 1 players can still bet, run out remaining community cards directly to showdown!
  if (actionable.length <= 1) {
    return runOutToShowdown(state);
  }

  // Advance to next street
  for (const p of state.players) {
    p.streetBet = 0;
    p.actedThisStreet = false;
    if (!p.folded && !p.allIn && p.inHand) p.lastActionLabel = '';
  }
  state.currentBet = 0;
  state.minRaise = state.bigBlind;

  if (state.phase === 'preflop') {
    state.community.push(...state.deck.splice(0, 3));
    state.phase = 'flop';
    state.lastMessage = '翻牌圈（Flop）：亮出 3 张公共牌';
  } else if (state.phase === 'flop') {
    state.community.push(...state.deck.splice(0, 1));
    state.phase = 'turn';
    state.lastMessage = '转牌圈（Turn）：亮出第 4 张公共牌';
  } else if (state.phase === 'turn') {
    state.community.push(...state.deck.splice(0, 1));
    state.phase = 'river';
    state.lastMessage = '河牌圈（River）：亮出第 5 张公共牌';
  } else {
    return settleShowdown(state);
  }

  const nextActor = nextIndexWhere(
    state.players,
    state.dealerIndex,
    (p) => p.inHand && !p.folded && !p.allIn,
  );
  state.turnIndex = nextActor >= 0 ? nextActor : state.dealerIndex;
  return [];
}

function runOutToShowdown(state: TexasHoldemState): DrinkPenalty[] {
  while (state.community.length < 5 && state.deck.length > 0) {
    state.community.push(state.deck.pop()!);
  }
  return settleShowdown(state);
}

function settleFoldWin(state: TexasHoldemState, winner: HoldemPlayerSeat): DrinkPenalty[] {
  winner.chips += state.pot;
  state.phase = 'showdown';
  state.showdownResults = state.players
    .filter((p) => p.inHand)
    .map((p) => {
      const won = p.id === winner.id ? state.pot : 0;
      return {
        playerId: p.id,
        playerName: p.name,
        cards: p.id === winner.id ? [] : [],
        hand: null,
        wonAmount: won,
        netDelta: won - p.totalContrib,
        folded: p.folded,
        allInLost: false,
        penaltyNote:
          p.folded && state.penaltyMode === 'custom'
            ? state.customPenaltyText || '已弃牌 · 按线下约定受罚'
            : p.folded
              ? '弃牌已记 1 口'
              : null,
      };
    });
  state.lastMessage = `其余玩家均已弃牌，${winner.name} 直接收下底池 +${state.pot}！`;
  return [];
}

function settleShowdown(state: TexasHoldemState): DrinkPenalty[] {
  const contenders = state.players.filter((p) => p.inHand && !p.folded);
  const evals = new Map<string, EvaluatedHoldemHand>();
  for (const c of contenders) {
    const ev = evaluateHoldemCards([...(state.holeCards[c.id] || []), ...state.community]);
    if (ev) evals.set(c.id, ev);
  }

  // Build exact Side Pots from unique contribution tiers
  const levels = Array.from(
    new Set(state.players.filter((p) => p.totalContrib > 0).map((p) => p.totalContrib)),
  ).sort((a, b) => a - b);

  const payouts: Record<string, number> = {};
  for (const p of state.players) payouts[p.id] = 0;

  let prevLevel = 0;
  for (const level of levels) {
    const slice = level - prevLevel;
    const contributors = state.players.filter((p) => p.totalContrib >= level);
    const potSlice = slice * contributors.length;
    const eligible = contenders.filter((p) => p.totalContrib >= level);

    if (eligible.length > 0 && potSlice > 0) {
      let bestEval = evals.get(eligible[0].id)!;
      let winners: HoldemPlayerSeat[] = [eligible[0]];
      for (let i = 1; i < eligible.length; i++) {
        const curEval = evals.get(eligible[i].id)!;
        const cmp = compareEvaluatedHoldem(curEval, bestEval);
        if (cmp > 0) {
          bestEval = curEval;
          winners = [eligible[i]];
        } else if (cmp === 0) {
          winners.push(eligible[i]);
        }
      }
      const share = Math.floor(potSlice / winners.length);
      let remainder = potSlice - share * winners.length;
      for (const w of winners) {
        payouts[w.id] += share + (remainder > 0 ? 1 : 0);
        if (remainder > 0) remainder -= 1;
      }
    }
    prevLevel = level;
  }

  const penalties: DrinkPenalty[] = [];
  const results: HoldemShowdownEntry[] = [];

  for (const p of state.players) {
    if (!p.inHand) continue;
    const won = payouts[p.id] || 0;
    p.chips += won;
    const netDelta = won - p.totalContrib;
    const hand = !p.folded ? evals.get(p.id) || null : null;
    const lostShowdown = !p.folded && netDelta < 0;
    const allInLost = lostShowdown && (p.allIn || p.chips === 0);

    let penaltyNote: string | null = null;
    if (lostShowdown) {
      if (state.penaltyMode === 'standard') {
        const sips = allInLost ? 3 : 2;
        penaltyNote = allInLost ? 'All-in 爆仓 · 喝半杯（3 口）' : '摊牌落败 · 喝 2 口';
        penalties.push({
          playerId: p.id,
          sips,
          reason: allInLost ? '德州扑克 All-in 爆仓' : '德州扑克摊牌落败',
        });
      } else {
        penaltyNote = state.customPenaltyText || '摊牌落败 · 按线下约定受罚';
      }
    } else if (p.folded) {
      penaltyNote =
        state.penaltyMode === 'custom'
          ? state.customPenaltyText || '已弃牌 · 按线下约定受罚'
          : '弃牌已记 1 口';
    }

    results.push({
      playerId: p.id,
      playerName: p.name,
      cards: p.folded ? [] : state.holeCards[p.id] || [],
      hand,
      wonAmount: won,
      netDelta,
      folded: p.folded,
      allInLost,
      penaltyNote,
    });
  }

  results.sort((a, b) => b.wonAmount - a.wonAmount || b.netDelta - a.netDelta);
  state.showdownResults = results;
  state.phase = 'showdown';

  const topWinners = results.filter((r) => r.wonAmount > 0);
  const winNames = topWinners.map((w) => `${w.playerName}（${w.hand?.label || ''}）`).join('、');
  state.lastMessage = `摊牌结算！${winNames} 赢得本手底池（共 ${state.pot}）`;
  return penalties;
}

export const texasHoldemPlugin: GamePlugin<
  TexasHoldemState,
  TexasHoldemView,
  TexasHoldemAction
> = {
  id: 'texas-holdem',

  createInitialState(players, options) {
    const safePlayers: GamePlayer[] =
      players.length >= 2
        ? players
        : [
            ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
            { id: 'bot_th_1', name: '牌桌人机', isBot: true },
          ];
    const startingChips = Number(options?.startingChips) || 1000;
    const bigBlind = Number(options?.bigBlind) || 20;
    const smallBlind = Math.max(5, Math.floor(bigBlind / 2));
    const penaltyMode: HoldemPenaltyMode =
      options?.penaltyMode === 'custom' ? 'custom' : 'standard';
    const customPenaltyText =
      typeof options?.customPenaltyText === 'string'
        ? options.customPenaltyText.trim().slice(0, 48)
        : '';

    const seats: HoldemPlayerSeat[] = safePlayers.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      chips: startingChips,
      rebuys: 0,
      inHand: true,
      folded: false,
      allIn: false,
      streetBet: 0,
      totalContrib: 0,
      actedThisStreet: false,
      lastActionLabel: '',
    }));

    return dealNewHand(
      seats,
      0,
      1,
      startingChips,
      smallBlind,
      bigBlind,
      penaltyMode,
      customPenaltyText,
    );
  },

  applyAction(state, playerId, action): GameActionResult<TexasHoldemState> {
    const next = structuredClone(state);

    if (action.type === 'setPenaltyMode') {
      next.penaltyMode = action.mode;
      if (typeof action.customText === 'string') {
        next.customPenaltyText = action.customText.trim().slice(0, 48);
      }
      next.lastMessage =
        action.mode === 'standard'
          ? '惩罚模式已切换：标准酒局（弃牌 1 口 / 摊牌输 2 口 / 爆仓半杯）'
          : `惩罚模式已切换：线下自定惩罚${next.customPenaltyText ? `（${next.customPenaltyText}）` : ''}`;
      return { state: next };
    }

    if (action.type === 'rebuy') {
      const seat = next.players.find((p) => p.id === playerId);
      if (!seat) return { state, error: '找不到该玩家' };
      if (seat.chips > 0) return { state, error: '筹码归零后才需要补充筹码' };
      seat.chips = next.startingChips;
      seat.rebuys += 1;
      seat.lastActionLabel = `已补码 +${next.startingChips}`;
      next.lastMessage = `${seat.name} 补充了 ${next.startingChips} 筹码（累计第 ${seat.rebuys} 次）`;
      return { state: next };
    }

    if (action.type === 'nextHand') {
      if (next.phase !== 'showdown') return { state, error: '当前手牌尚未结束' };
      const nextDealer = (next.dealerIndex + 1) % next.players.length;
      return {
        state: dealNewHand(
          next.players,
          nextDealer,
          next.round + 1,
          next.startingChips,
          next.smallBlind,
          next.bigBlind,
          next.penaltyMode,
          next.customPenaltyText,
        ),
      };
    }

    if (next.phase === 'showdown') {
      return { state, error: '本手已结束，请点击发下一手' };
    }

    const actor = next.players[next.turnIndex];
    if (!actor || actor.id !== playerId) {
      return { state, error: `现在轮到 ${actor?.name ?? '其他玩家'} 行动` };
    }

    const toCall = Math.max(0, next.currentBet - actor.streetBet);
    const foldPenalties: DrinkPenalty[] = [];

    if (action.type === 'fold') {
      actor.folded = true;
      actor.actedThisStreet = true;
      actor.lastActionLabel = '弃牌';
      next.lastMessage =
        next.penaltyMode === 'standard'
          ? `${actor.name} 选择弃牌（喝 1 口）`
          : `${actor.name} 选择弃牌`;
      if (next.penaltyMode === 'standard') {
        foldPenalties.push({
          playerId: actor.id,
          sips: 1,
          reason: '德州扑克弃牌',
        });
      }
    } else if (action.type === 'check') {
      if (toCall > 0) return { state, error: `当前需跟注 ${toCall}，不能过牌` };
      actor.actedThisStreet = true;
      actor.lastActionLabel = '过牌';
      next.lastMessage = `${actor.name} 过牌`;
    } else if (action.type === 'call') {
      if (toCall <= 0) {
        actor.actedThisStreet = true;
        actor.lastActionLabel = '过牌';
        next.lastMessage = `${actor.name} 过牌`;
      } else {
        const paid = postChips(actor, toCall);
        next.pot += paid;
        actor.actedThisStreet = true;
        actor.lastActionLabel = actor.allIn ? `全下跟注 ${paid}` : `跟注 ${paid}`;
        next.lastMessage = `${actor.name} ${actor.lastActionLabel}`;
      }
    } else if (action.type === 'allIn') {
      const paid = postChips(actor, actor.chips);
      next.pot += paid;
      actor.actedThisStreet = true;
      if (actor.streetBet > next.currentBet) {
        const raiseDelta = actor.streetBet - next.currentBet;
        if (raiseDelta >= next.minRaise) next.minRaise = raiseDelta;
        next.currentBet = actor.streetBet;
        for (const p of next.players) {
          if (p.id !== actor.id && p.inHand && !p.folded && !p.allIn) {
            p.actedThisStreet = false;
          }
        }
      }
      actor.lastActionLabel = `全下 ${actor.streetBet}`;
      next.lastMessage = `🔥 ${actor.name} All-in 全下至 ${actor.streetBet}！`;
    } else if (action.type === 'raise') {
      const target = Math.round(Number(action.raiseTo));
      const maxTotal = actor.streetBet + actor.chips;
      const minTotal = Math.min(maxTotal, Math.max(next.bigBlind, next.currentBet + next.minRaise));
      if (!Number.isFinite(target) || target < minTotal || target > maxTotal) {
        return { state, error: `加注总额需在 ${minTotal} 到 ${maxTotal} 之间` };
      }
      const need = target - actor.streetBet;
      const paid = postChips(actor, need);
      next.pot += paid;
      const raiseDelta = actor.streetBet - next.currentBet;
      if (raiseDelta > next.minRaise) next.minRaise = raiseDelta;
      next.currentBet = actor.streetBet;
      actor.actedThisStreet = true;
      for (const p of next.players) {
        if (p.id !== actor.id && p.inHand && !p.folded && !p.allIn) {
          p.actedThisStreet = false;
        }
      }
      actor.lastActionLabel = actor.allIn ? `全下至 ${actor.streetBet}` : `加注至 ${actor.streetBet}`;
      next.lastMessage = `${actor.name} ${actor.lastActionLabel}`;
    } else {
      return { state, error: '未知操作' };
    }

    // Check if round/street ends, otherwise advance turn
    const contenders = next.players.filter((p) => p.inHand && !p.folded);
    if (contenders.length <= 1) {
      const extra = settleFoldWin(next, contenders[0]);
      return { state: next, drinkPenalties: [...foldPenalties, ...extra] };
    }

    const streetPenalties = advanceStreetOrShowdown(next);
    const updatedPhase = next.phase as TexasHoldemState['phase'];
    if (updatedPhase === 'showdown') {
      return { state: next, drinkPenalties: [...foldPenalties, ...streetPenalties] };
    }

    // If street did NOT advance (still same betting round), move turn to next actionable player
    const stillSameStreet = updatedPhase === state.phase;
    if (stillSameStreet) {
      const nextIdx = nextIndexWhere(
        next.players,
        next.turnIndex,
        (p) => p.inHand && !p.folded && !p.allIn,
      );
      if (nextIdx >= 0) {
        next.turnIndex = nextIdx;
      }
    }

    return { state: next, drinkPenalties: [...foldPenalties, ...streetPenalties] };
  },

  projectForPlayer(state, playerId): TexasHoldemView {
    const myCards = state.holeCards[playerId] || [];
    const mySeat = state.players.find((p) => p.id === playerId);
    const callAmount = mySeat ? Math.max(0, state.currentBet - mySeat.streetBet) : 0;
    const maxRaiseTo = mySeat ? mySeat.streetBet + mySeat.chips : 0;
    const minRaiseTo = Math.min(
      maxRaiseTo,
      Math.max(state.bigBlind, state.currentBet + state.minRaise),
    );

    const revealedHoleCards: Record<string, HoldemCard[]> | null =
      state.phase === 'showdown'
        ? Object.fromEntries(
            state.players
              .filter((p) => p.inHand && !p.folded)
              .map((p) => [p.id, state.holeCards[p.id] || []]),
          )
        : null;

    const myCurrentHand =
      myCards.length === 2 ? evaluateHoldemCards([...myCards, ...state.community]) : null;

    const { holeCards, deck, ...rest } = state;
    return {
      ...rest,
      myCards,
      myCurrentHand,
      revealedHoleCards,
      callAmount,
      minRaiseTo,
      maxRaiseTo,
    };
  },

  getBotAction(state, botId) {
    if (state.phase === 'showdown') return null;
    const actor = state.players[state.turnIndex];
    if (!actor || actor.id !== botId) return null;

    const myCards = state.holeCards[botId] || [];
    const toCall = Math.max(0, state.currentBet - actor.streetBet);
    const ev = evaluateHoldemCards([...myCards, ...state.community]);
    const strength = ev ? ev.categoryRank : 0;
    const highVal = myCards.length === 2 ? Math.max(RANK_VAL[myCards[0].rank], RANK_VAL[myCards[1].rank]) : 7;
    const pairedHole = myCards.length === 2 && myCards[0].rank === myCards[1].rank;

    if (toCall === 0) {
      // Can check or value-bet
      const shouldBet =
        (state.phase === 'preflop' && (pairedHole || highVal >= 12) && Math.random() < 0.45) ||
        (state.phase !== 'preflop' && strength >= 2 && Math.random() < 0.55) ||
        Math.random() < 0.1;
      if (shouldBet && actor.chips > state.bigBlind) {
        const minTo = Math.min(
          actor.streetBet + actor.chips,
          Math.max(state.bigBlind, state.currentBet + state.minRaise),
        );
        const target = Math.min(
          actor.streetBet + actor.chips,
          Math.max(minTo, state.currentBet + Math.round(state.pot * 0.5)),
        );
        return { type: 'raise', raiseTo: target };
      }
      return { type: 'check' };
    }

    // Facing a bet
    const potRatio = toCall / Math.max(1, state.pot);
    if (state.phase === 'preflop') {
      if (pairedHole && highVal >= 10 && actor.chips > toCall + state.minRaise && Math.random() < 0.4) {
        return {
          type: 'raise',
          raiseTo: Math.min(actor.streetBet + actor.chips, state.currentBet + state.minRaise),
        };
      }
      if (pairedHole || highVal >= 10 || potRatio <= 0.35 || Math.random() < 0.25) {
        return { type: 'call' };
      }
      return { type: 'fold' };
    }

    // Post-flop decision
    if (strength >= 3 && actor.chips > toCall + state.minRaise && Math.random() < 0.45) {
      return {
        type: 'raise',
        raiseTo: Math.min(actor.streetBet + actor.chips, state.currentBet + state.minRaise),
      };
    }
    if (strength >= 1 || potRatio <= 0.28 || Math.random() < 0.15) {
      return { type: 'call' };
    }
    return { type: 'fold' };
  },
};
