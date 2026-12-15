import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { randomInt } from '../rng.js';

export interface DiceBid {
  playerId: string;
  playerName: string;
  count: number;
  face: number; // 1..6
}

export interface LiarsDiceState {
  players: GamePlayer[];
  dicePerPlayer: number; // 1..8
  diceByPlayer: Record<string, number[]>;
  turnIndex: number;
  round: number;
  onesWild: boolean; // Initial rule setting
  onesBroken: boolean; // Becomes true if someone bids face=1
  currentBid: DiceBid | null;
  bidHistory: DiceBid[];
  phase: 'bidding' | 'reveal';
  revealResult: {
    challengerId: string;
    challengerName: string;
    bidderId: string;
    bidderName: string;
    bid: DiceBid;
    actualCount: number;
    loserId: string;
    loserName: string;
    onesCountedAsWild: boolean;
  } | null;
  lossesByPlayer: Record<string, number>;
  lastMessage: string;
}

export interface LiarsDiceView extends Omit<LiarsDiceState, 'diceByPlayer'> {
  myDice: number[];
  revealedDice: Record<string, number[]> | null;
  diceCounts: Record<string, number>;
  totalDice: number;
}

export type LiarsDiceAction =
  | { type: 'bid'; count: number; face: number }
  | { type: 'challenge' }
  | { type: 'nextRound' }
  | { type: 'toggleOnesWild' }
  | { type: 'setDiceCount'; count: number };

function clampDiceCount(raw: unknown): number {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return 5;
  return Math.max(1, Math.min(8, n));
}

function rollHand(count = 5): number[] {
  return Array.from({ length: count }, () => randomInt(1, 6)).sort((a, b) => a - b);
}

function isValidRaise(prev: DiceBid | null, count: number, face: number, totalDice: number): string | null {
  if (!Number.isInteger(count) || !Number.isInteger(face)) return '点数和数量必须为整数';
  if (face < 1 || face > 6) return '点数必须在 1 到 6 之间';
  if (count < 1 || count > totalDice) return `数量必须在 1 到 ${totalDice} 之间`;
  const minStart = totalDice >= 4 ? 2 : 1;
  if (!prev) {
    if (count < minStart) return `首次叫点至少从 ${minStart} 个开始`;
    return null;
  }
  if (count > prev.count) return null;
  if (count === prev.count && face > prev.face) return null;
  return `叫点必须大于上家的「${prev.count} 个 ${prev.face}」`;
}

export const liarsDicePlugin: GamePlugin<LiarsDiceState, LiarsDiceView, LiarsDiceAction> = {
  id: 'liars-dice',

  createInitialState(players, options) {
    const safePlayers =
      players.length >= 2
        ? players
        : [
            ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
            { id: 'bot_dice', name: '酒馆人机', isBot: true },
          ];
    const onesWild = options?.onesWild !== false;
    const dicePerPlayer = clampDiceCount(options?.dicePerPlayer ?? 5);
    const diceByPlayer: Record<string, number[]> = {};
    const lossesByPlayer: Record<string, number> = {};
    for (const p of safePlayers) {
      diceByPlayer[p.id] = rollHand(dicePerPlayer);
      lossesByPlayer[p.id] = 0;
    }
    return {
      players: safePlayers,
      dicePerPlayer,
      diceByPlayer,
      turnIndex: 0,
      round: 1,
      onesWild,
      onesBroken: false,
      currentBid: null,
      bidHistory: [],
      phase: 'bidding',
      revealResult: null,
      lossesByPlayer,
      lastMessage: `第 1 轮已摇好骰盅（每人 ${dicePerPlayer} 颗），由 ${safePlayers[0].name} 先叫点`,
    };
  },

  applyAction(state, playerId, action): GameActionResult<LiarsDiceState> {
    const next = structuredClone(state);
    const totalDice = Object.values(next.diceByPlayer).reduce((sum, d) => sum + d.length, 0);

    if (action.type === 'setDiceCount') {
      if (next.phase === 'bidding' && next.currentBid) {
        return { state, error: '本轮叫点已开始，开盅后或新轮前可修改骰子数量' };
      }
      const count = clampDiceCount(action.count);
      next.dicePerPlayer = count;
      for (const p of next.players) {
        next.diceByPlayer[p.id] = rollHand(count);
      }
      next.onesBroken = false;
      next.currentBid = null;
      next.bidHistory = [];
      next.phase = 'bidding';
      next.revealResult = null;
      next.round += 1;
      next.lastMessage = `已调整为每人 ${count} 颗骰子并重新摇盅！`;
      return { state: next };
    }

    if (action.type === 'toggleOnesWild') {
      if (next.currentBid) return { state, error: '本轮叫点已开始，下一轮前可切换' };
      next.onesWild = !next.onesWild;
      next.lastMessage = next.onesWild ? '规则切换：1 点万能（叫 1 后破斋）' : '规则切换：纯斋（1 点不当万能）';
      return { state: next };
    }

    if (action.type === 'nextRound') {
      if (next.phase !== 'reveal') return { state, error: '当前仍在叫点中' };
      const loserIdx = next.revealResult
        ? next.players.findIndex((p) => p.id === next.revealResult!.loserId)
        : 0;
      for (const p of next.players) {
        next.diceByPlayer[p.id] = rollHand(next.dicePerPlayer);
      }
      next.round += 1;
      next.turnIndex = loserIdx >= 0 ? loserIdx : 0;
      next.onesBroken = false;
      next.currentBid = null;
      next.bidHistory = [];
      next.phase = 'bidding';
      next.revealResult = null;
      next.lastMessage = `第 ${next.round} 轮重新摇盅（每人 ${next.dicePerPlayer} 颗）！由上轮落败的 ${next.players[next.turnIndex].name} 先叫点`;
      return { state: next };
    }

    if (next.phase !== 'bidding') {
      return { state, error: '本轮已开盅，请点击开始下一轮' };
    }

    const currentPlayer = next.players[next.turnIndex];
    if (!currentPlayer || currentPlayer.id !== playerId) {
      return { state, error: `现在轮到 ${currentPlayer?.name ?? '其他玩家'} 操作` };
    }

    if (action.type === 'bid') {
      const err = isValidRaise(next.currentBid, action.count, action.face, totalDice);
      if (err) return { state, error: err };

      if (action.face === 1 && next.onesWild) {
        next.onesBroken = true;
      }

      const bid: DiceBid = {
        playerId: currentPlayer.id,
        playerName: currentPlayer.name,
        count: action.count,
        face: action.face,
      };
      next.currentBid = bid;
      next.bidHistory = [bid, ...next.bidHistory].slice(0, 12);
      next.turnIndex = (next.turnIndex + 1) % next.players.length;
      next.lastMessage = `${currentPlayer.name} 叫了「${bid.count} 个 ${bid.face}」${
        action.face === 1 && next.onesWild ? '（已叫 1 点，本轮破斋！）' : ''
      }`;
      return { state: next };
    }

    if (action.type === 'challenge') {
      if (!next.currentBid) {
        return { state, error: '还没有人叫点，不能开盅' };
      }

      const bid = next.currentBid;
      const onesCountedAsWild = next.onesWild && !next.onesBroken && bid.face !== 1;
      let actualCount = 0;
      for (const hand of Object.values(next.diceByPlayer)) {
        for (const die of hand) {
          if (die === bid.face || (onesCountedAsWild && die === 1)) {
            actualCount += 1;
          }
        }
      }

      const bidderSucceeded = actualCount >= bid.count;
      const loserId = bidderSucceeded ? currentPlayer.id : bid.playerId;
      const loserName = bidderSucceeded ? currentPlayer.name : bid.playerName;
      next.lossesByPlayer[loserId] = (next.lossesByPlayer[loserId] || 0) + 1;
      next.phase = 'reveal';
      next.revealResult = {
        challengerId: currentPlayer.id,
        challengerName: currentPlayer.name,
        bidderId: bid.playerId,
        bidderName: bid.playerName,
        bid,
        actualCount,
        loserId,
        loserName,
        onesCountedAsWild,
      };
      next.lastMessage = bidderSucceeded
        ? `开盅！全场共有 ${actualCount} 个 ${bid.face}（够数），${currentPlayer.name} 开盅失败！`
        : `开盅！全场只有 ${actualCount} 个 ${bid.face}（不够 ${bid.count} 个），${bid.playerName} 吹牛被抓！`;

      return {
        state: next,
        drinkPenalties: [
          {
            playerId: loserId,
            sips: 2,
            reason: bidderSucceeded
              ? `大话骰开盅失败（实际 ${actualCount} 个 ${bid.face}）`
              : `大话骰吹牛被抓（叫 ${bid.count} 个，实际 ${actualCount} 个）`,
          },
        ],
      };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): LiarsDiceView {
    const diceCounts: Record<string, number> = {};
    let totalDice = 0;
    for (const [pid, hand] of Object.entries(state.diceByPlayer)) {
      diceCounts[pid] = hand.length;
      totalDice += hand.length;
    }
    const { diceByPlayer, ...rest } = state;
    return {
      ...rest,
      myDice: diceByPlayer[playerId] || [],
      revealedDice: state.phase === 'reveal' ? diceByPlayer : null,
      diceCounts,
      totalDice,
    };
  },

  getBotAction(state, botId) {
    if (state.phase !== 'bidding') return null;
    const current = state.players[state.turnIndex];
    if (!current || current.id !== botId) return null;

    const myDice = state.diceByPlayer[botId] || [];
    const totalDice = Object.values(state.diceByPlayer).reduce((s, d) => s + d.length, 0);
    const otherDice = Math.max(0, totalDice - myDice.length);
    const wildActive = state.onesWild && !state.onesBroken;

    const countMine = (face: number) =>
      myDice.filter((d) => d === face || (wildActive && face !== 1 && d === 1)).length;

    if (!state.currentBid) {
      // Pick strongest face from own hand (prefer 2..6 to keep wilds)
      let bestFace = 6;
      let bestCount = -1;
      for (let f = 2; f <= 6; f++) {
        const c = countMine(f);
        if (c > bestCount) {
          bestCount = c;
          bestFace = f;
        }
      }
      const minStart = totalDice >= 4 ? 2 : 1;
      const startCount = Math.max(minStart, Math.min(totalDice, bestCount + Math.floor(otherDice * 0.25)));
      return { type: 'bid', count: startCount, face: bestFace };
    }

    const prev = state.currentBid;
    const prevWild = wildActive && prev.face !== 1;
    const expectedPrev = countMine(prev.face) + otherDice * (prevWild ? 1 / 3 : 1 / 6);

    // Challenge if bid exceeds expectation significantly or already at max
    if (prev.count >= totalDice || prev.count > expectedPrev + 1.45) {
      return { type: 'challenge' };
    }

    // Try raising face at same count if supported by own hand
    for (let f = prev.face + 1; f <= 6; f++) {
      const exp = countMine(f) + otherDice * (wildActive ? 1 / 3 : 1 / 6);
      if (prev.count <= exp + 1.0) {
        return { type: 'bid', count: prev.count, face: f };
      }
    }

    // Otherwise raise count by 1 on best face
    let bestFace = 2;
    let bestScore = -1;
    for (let f = 2; f <= 6; f++) {
      const c = countMine(f);
      if (c >= bestScore) {
        bestScore = c;
        bestFace = f;
      }
    }
    const nextCount = Math.min(totalDice, prev.count + 1);
    const nextExp = bestScore + otherDice * (wildActive ? 1 / 3 : 1 / 6);
    if (nextCount > nextExp + 1.65) {
      return { type: 'challenge' };
    }
    return { type: 'bid', count: nextCount, face: bestFace };
  },
};
