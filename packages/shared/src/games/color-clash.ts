import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { shuffle } from '../rng.js';

export type CardColor = 'red' | 'amber' | 'emerald' | 'sky';
export type WildColor = CardColor | 'wild';
export type CardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | '+2'
  | 'wild'
  | '+4';

export interface ClashCard {
  id: string;
  color: WildColor;
  value: CardValue;
}

export interface ColorClashOptions {
  stackDraw: boolean;
  sevenZero: boolean;
}

export interface ColorClashState {
  players: GamePlayer[];
  hands: Record<string, ClashCard[]>;
  drawPile: ClashCard[];
  discardPile: ClashCard[];
  activeColor: CardColor;
  turnIndex: number;
  direction: 1 | -1;
  pendingDraw: number;
  options: ColorClashOptions;
  shoutedIds: string[];
  winnerId: string | null;
  winnerName: string | null;
  lastMessage: string;
}

export interface ColorClashView
  extends Omit<ColorClashState, 'hands' | 'drawPile'> {
  myHand: ClashCard[];
  handCounts: Record<string, number>;
  drawPileCount: number;
  topCard: ClashCard;
}

export type ColorClashAction =
  | { type: 'playCard'; cardId: string; chosenColor?: CardColor; swapTargetId?: string }
  | { type: 'drawCard' }
  | { type: 'shout' }
  | { type: 'catchShout'; targetId: string }
  | { type: 'restart'; options?: Partial<ColorClashOptions> };

const COLORS: CardColor[] = ['red', 'amber', 'emerald', 'sky'];
const COLOR_LABELS: Record<CardColor, string> = {
  red: '绯红',
  amber: '琥珀',
  emerald: '松绿',
  sky: '雾蓝',
};

function createDeck(): ClashCard[] {
  const deck: ClashCard[] = [];
  let seq = 0;
  for (const color of COLORS) {
    deck.push({ id: `c_${seq++}`, color, value: '0' });
    const doubled: CardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', '+2'];
    for (const v of doubled) {
      deck.push({ id: `c_${seq++}`, color, value: v });
      deck.push({ id: `c_${seq++}`, color, value: v });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `c_${seq++}`, color: 'wild', value: 'wild' });
    deck.push({ id: `c_${seq++}`, color: 'wild', value: '+4' });
  }
  return shuffle(deck);
}

function drawFromPile(state: ColorClashState, count: number): ClashCard[] {
  const drawn: ClashCard[] = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) break;
      const top = state.discardPile.pop()!;
      state.drawPile = shuffle(state.discardPile);
      state.discardPile = [top];
    }
    const card = state.drawPile.pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

export function canPlayClashCard(
  card: ClashCard,
  topCard: ClashCard,
  activeColor: CardColor,
  pendingDraw: number,
  stackDraw: boolean,
): boolean {
  if (pendingDraw > 0) {
    if (!stackDraw) return false;
    if (topCard.value === '+2') return card.value === '+2' || card.value === '+4';
    if (topCard.value === '+4') return card.value === '+4';
    return false;
  }
  if (card.color === 'wild') return true;
  return card.color === activeColor || card.value === topCard.value;
}

function stepIndex(current: number, direction: 1 | -1, total: number, steps = 1): number {
  return (current + direction * steps + total * 10) % total;
}

function buildInitial(players: GamePlayer[], rawOptions?: Record<string, unknown>): ColorClashState {
  const safePlayers =
    players.length >= 2
      ? players
      : [
          ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
          { id: 'bot_uno_1', name: '牌桌人机', isBot: true },
        ];
  const options: ColorClashOptions = {
    stackDraw: rawOptions?.stackDraw !== false,
    sevenZero: rawOptions?.sevenZero === true,
  };
  const deck = createDeck();
  const hands: Record<string, ClashCard[]> = {};
  for (const p of safePlayers) {
    hands[p.id] = deck.splice(0, 7);
  }
  // Pick a non-wild starting card
  let startIdx = deck.findIndex((c) => c.color !== 'wild' && c.value !== '+2' && c.value !== 'skip' && c.value !== 'reverse');
  if (startIdx < 0) startIdx = 0;
  const [firstCard] = deck.splice(startIdx, 1);
  const activeColor: CardColor = firstCard.color === 'wild' ? 'red' : firstCard.color;

  return {
    players: safePlayers,
    hands,
    drawPile: deck,
    discardPile: [firstCard],
    activeColor,
    turnIndex: 0,
    direction: 1,
    pendingDraw: 0,
    options,
    shoutedIds: [],
    winnerId: null,
    winnerName: null,
    lastMessage: `发牌完毕，由 ${safePlayers[0].name} 先出牌`,
  };
}

export const colorClashPlugin: GamePlugin<ColorClashState, ColorClashView, ColorClashAction> = {
  id: 'color-clash',

  createInitialState(players, options) {
    return buildInitial(players, options);
  },

  applyAction(state, playerId, action): GameActionResult<ColorClashState> {
    const next = structuredClone(state);

    if (action.type === 'restart') {
      const merged = { ...next.options, ...(action.options || {}) };
      return { state: buildInitial(next.players, merged) };
    }

    if (next.winnerId) {
      return { state, error: '本局已分出胜负，请点击再来一局' };
    }

    if (action.type === 'shout') {
      const hand = next.hands[playerId];
      if (!hand || hand.length > 2) {
        return { state, error: '剩 1–2 张牌时才可以喊「快打宣言」' };
      }
      if (!next.shoutedIds.includes(playerId)) {
        next.shoutedIds.push(playerId);
      }
      const actor = next.players.find((p) => p.id === playerId);
      next.lastMessage = `⚡ ${actor?.name || '玩家'} 高喊：快打宣言！`;
      return { state: next };
    }

    if (action.type === 'catchShout') {
      const targetHand = next.hands[action.targetId];
      if (!targetHand || targetHand.length !== 1 || next.shoutedIds.includes(action.targetId)) {
        return { state, error: '对方当前无法被抓包' };
      }
      const drawn = drawFromPile(next, 2);
      targetHand.push(...drawn);
      const target = next.players.find((p) => p.id === action.targetId);
      const catcher = next.players.find((p) => p.id === playerId);
      next.lastMessage = `${catcher?.name || '玩家'} 抓包成功！${target?.name || '对方'} 忘喊宣言，罚摸 2 张`;
      return {
        state: next,
        drinkPenalties: [{ playerId: action.targetId, sips: 1, reason: '色彩快打忘喊宣言被抓包' }],
      };
    }

    const currentPlayer = next.players[next.turnIndex];
    if (!currentPlayer || currentPlayer.id !== playerId) {
      return { state, error: `现在轮到 ${currentPlayer?.name ?? '其他玩家'} 出牌` };
    }

    const myHand = next.hands[playerId];
    const topCard = next.discardPile[next.discardPile.length - 1];

    if (action.type === 'drawCard') {
      if (next.pendingDraw > 0) {
        const count = next.pendingDraw;
        const drawn = drawFromPile(next, count);
        myHand.push(...drawn);
        next.pendingDraw = 0;
        next.shoutedIds = next.shoutedIds.filter((id) => id !== playerId);
        next.turnIndex = stepIndex(next.turnIndex, next.direction, next.players.length, 1);
        next.lastMessage = `${currentPlayer.name} 吃下 ${count} 张罚牌！`;
        return {
          state: next,
          drinkPenalties: [
            {
              playerId,
              sips: Math.min(3, Math.max(1, Math.ceil(count / 2))),
              reason: `色彩快打吃下 +${count} 罚牌`,
            },
          ],
        };
      }

      const drawn = drawFromPile(next, 1);
      myHand.push(...drawn);
      next.shoutedIds = next.shoutedIds.filter((id) => id !== playerId);
      next.turnIndex = stepIndex(next.turnIndex, next.direction, next.players.length, 1);
      next.lastMessage = `${currentPlayer.name} 摸了一张牌`;
      return { state: next };
    }

    if (action.type === 'playCard') {
      const idx = myHand.findIndex((c) => c.id === action.cardId);
      if (idx < 0) return { state, error: '手牌中没有这张牌' };
      const card = myHand[idx];

      if (!canPlayClashCard(card, topCard, next.activeColor, next.pendingDraw, next.options.stackDraw)) {
        return { state, error: next.pendingDraw > 0 ? '当前必须叠加罚牌或摸罚牌' : '这张牌与当前颜色或数字不匹配' };
      }

      myHand.splice(idx, 1);
      next.discardPile.push(card);

      if (card.color === 'wild') {
        next.activeColor = action.chosenColor && COLORS.includes(action.chosenColor) ? action.chosenColor : 'red';
      } else {
        next.activeColor = card.color;
      }

      // Auto-clear shout if >1 cards left
      if (myHand.length > 1) {
        next.shoutedIds = next.shoutedIds.filter((id) => id !== playerId);
      }

      // Check immediate victory
      if (myHand.length === 0) {
        next.winnerId = currentPlayer.id;
        next.winnerName = currentPlayer.name;
        next.lastMessage = `🎉 ${currentPlayer.name} 清空手牌赢得本局！`;
        const losers = next.players.filter((p) => p.id !== currentPlayer.id);
        return {
          state: next,
          drinkPenalties: losers.map((l) => ({
            playerId: l.id,
            sips: 2,
            reason: `色彩快打落败（${currentPlayer.name} 获胜）`,
          })),
        };
      }

      let steps = 1;
      let extraMsg = '';

      if (card.value === 'reverse') {
        if (next.players.length === 2) {
          steps = 2; // 2-player reverse acts as skip
          extraMsg = '（两人局反转当跳过）';
        } else {
          next.direction = next.direction === 1 ? -1 : 1;
          extraMsg = '（出牌方向反转）';
        }
      } else if (card.value === 'skip') {
        steps = 2;
        extraMsg = '（跳过下家）';
      } else if (card.value === '+2') {
        next.pendingDraw += 2;
        extraMsg = `（累计罚牌 +${next.pendingDraw}）`;
      } else if (card.value === '+4') {
        next.pendingDraw += 4;
        extraMsg = `（变色${COLOR_LABELS[next.activeColor]} · 累计 +${next.pendingDraw}）`;
      } else if (card.value === 'wild') {
        extraMsg = `（变色为${COLOR_LABELS[next.activeColor]}）`;
      } else if (next.options.sevenZero && card.value === '7' && next.players.length >= 2) {
        const targetId =
          action.swapTargetId && action.swapTargetId !== playerId && next.hands[action.swapTargetId]
            ? action.swapTargetId
            : next.players[stepIndex(next.turnIndex, next.direction, next.players.length, 1)].id;
        const temp = next.hands[playerId];
        next.hands[playerId] = next.hands[targetId];
        next.hands[targetId] = temp;
        const targetName = next.players.find((p) => p.id === targetId)?.name || '对手';
        extraMsg = `（7 换手：与 ${targetName} 互换手牌！）`;
      } else if (next.options.sevenZero && card.value === '0' && next.players.length >= 2) {
        const ids = next.players.map((p) => p.id);
        const snapshot = ids.map((id) => next.hands[id]);
        for (let i = 0; i < ids.length; i++) {
          const destIdx = stepIndex(i, next.direction, ids.length, 1);
          next.hands[ids[destIdx]] = snapshot[i];
        }
        extraMsg = '（0 传手：全员按顺序传手牌！）';
      }

      next.turnIndex = stepIndex(next.turnIndex, next.direction, next.players.length, steps);
      next.lastMessage = `${currentPlayer.name} 打出 ${card.value === 'wild' ? '万能变色' : card.value}${extraMsg}`;
      return { state: next };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): ColorClashView {
    const handCounts: Record<string, number> = {};
    for (const [pid, hand] of Object.entries(state.hands)) {
      handCounts[pid] = hand.length;
    }
    const { hands, drawPile, ...rest } = state;
    return {
      ...rest,
      myHand: hands[playerId] || [],
      handCounts,
      drawPileCount: drawPile.length,
      topCard: state.discardPile[state.discardPile.length - 1],
    };
  },

  getBotAction(state, botId) {
    if (state.winnerId) return null;
    const current = state.players[state.turnIndex];
    if (!current || current.id !== botId) return null;

    const hand = state.hands[botId] || [];
    const topCard = state.discardPile[state.discardPile.length - 1];
    const playable = hand.filter((c) =>
      canPlayClashCard(c, topCard, state.activeColor, state.pendingDraw, state.options.stackDraw),
    );

    if (playable.length === 0) {
      return { type: 'drawCard' };
    }

    // Prefer non-wild first, save +4 for last
    playable.sort((a, b) => {
      const score = (c: ClashCard) => (c.value === '+4' ? 3 : c.value === 'wild' ? 2 : 1);
      return score(a) - score(b);
    });
    const chosen = playable[0];

    // Determine best wild color from remaining hand
    const counts: Record<CardColor, number> = { red: 0, amber: 0, emerald: 0, sky: 0 };
    for (const c of hand) {
      if (c.id !== chosen.id && c.color !== 'wild') counts[c.color] += 1;
    }
    const bestColor = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] as CardColor) || 'red';

    // If playing 7 with sevenZero, swap with opponent who has fewest cards
    let swapTargetId: string | undefined;
    if (state.options.sevenZero && chosen.value === '7') {
      const others = state.players
        .filter((p) => p.id !== botId)
        .sort((a, b) => (state.hands[a.id]?.length ?? 99) - (state.hands[b.id]?.length ?? 99));
      swapTargetId = others[0]?.id;
    }

    return {
      type: 'playCard',
      cardId: chosen.id,
      chosenColor: chosen.color === 'wild' ? bestColor : undefined,
      swapTargetId,
    };
  },
};
