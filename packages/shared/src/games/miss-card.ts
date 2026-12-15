import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { makeId, shuffle } from '../rng.js';

export type MissSuit = '♠' | '♥' | '♣' | '♦';
export type MissRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
export type MissPreset = 'classic' | 'mild';

export interface MissPlayingCard {
  id: string;
  suit: MissSuit;
  rank: MissRank;
}

export interface MissRankRule {
  title: string;
  desc: string;
  kind: 'instant' | 'identity' | 'prop' | 'social' | 'king';
  autoSips?: number;
}

export const MISS_CARD_PRESETS: Record<MissPreset, Record<MissRank, MissRankRule>> = {
  classic: {
    A: { title: '指定牌', desc: '抽中者拥有特权，指定在场任意 1 位朋友喝一杯（1–2 口）。', kind: 'social' },
    '2': { title: '小姐牌', desc: '成为全场「小姐」！此后任何人罚酒都可以喊「小姐陪一个」，必须陪喝，直到下一张 2 出现换人。', kind: 'identity', autoSips: 1 },
    '3': { title: '逛三园', desc: '抽中者起头「星期天逛三园」（水果园/动物园/蔬菜园等），顺时针接龙，卡壳或重复者罚酒。', kind: 'social' },
    '4': { title: '摸鼻子', desc: '留作随身道具！随时悄悄把手放到鼻子上，全场最后一个跟着摸鼻子的人罚酒。', kind: 'prop' },
    '5': { title: '照相机', desc: '留作随身道具！随时喊「照相机！」，全员立刻定格不动，先动或笑出声者罚酒。', kind: 'prop' },
    '6': { title: '顺口溜', desc: '抽中者起头「一棵柳树扭一扭」，依次递增接龙（或念绕口令），卡壳或念错者罚酒。', kind: 'social' },
    '7': { title: '逢七过', desc: '顺时针快速报数，遇到含 7 或 7 的倍数拍手跳过不发声，喊错或慢半拍者罚酒。', kind: 'social' },
    '8': { title: '厕所 / 免死牌', desc: '留作随身道具！凭此牌可离席去洗手间，或在任意时刻消耗它帮自己挡掉一次罚酒。', kind: 'prop' },
    '9': { title: '自饮牌', desc: '最干脆的一张牌——抽中者爽快自饮一口！', kind: 'instant', autoSips: 1 },
    '10': { title: '神经病', desc: '成为全场「神经病」！下一张 10 出现前，任何人不能回你话或搭理你，谁搭话谁罚酒！', kind: 'identity' },
    J: { title: '左边喝', desc: '抽中者左手边的第一位朋友喝一口。', kind: 'social' },
    Q: { title: '右边喝', desc: '抽中者右手边的第一位朋友喝一口。', kind: 'social' },
    K: { title: '国王杯', desc: '前 3 张 K 往中间杯添酒（或累加惩罚）；抽到第 4 张 K 的人喝下终极国王杯！', kind: 'king' },
  },
  mild: {
    A: { title: '温柔点名', desc: '指定任意一位朋友小酌一口。', kind: 'social' },
    '2': { title: '陪喝小姐', desc: '成为本轮「小姐」，有人罚酒喊「小姐陪一个」时小酌半口，直到下一张 2 换人。', kind: 'identity', autoSips: 1 },
    '3': { title: '逛三园', desc: '轻松接龙逛三园，卡壳者小酌一口。', kind: 'social' },
    '4': { title: '摸鼻子', desc: '留手道具：随时摸鼻子，最后反应的人小酌一口。', kind: 'prop' },
    '5': { title: '照相机', desc: '留手道具：随时喊「照相机」定格 5 秒，动了就小酌一口。', kind: 'prop' },
    '6': { title: '分类接龙', desc: '任选一个轻松分类（城市/奶茶/电影），答不上来小酌一口。', kind: 'social' },
    '7': { title: '逢七过', desc: '轻松报数逢 7 拍手，失误者小酌一口。', kind: 'social' },
    '8': { title: '免死金牌', desc: '留手道具：随时用来去洗手间或抵消一次罚酒。', kind: 'prop' },
    '9': { title: '自己小酌', desc: '抽中者轻松小酌一口。', kind: 'instant', autoSips: 1 },
    '10': { title: '高冷神经病', desc: '成为全场「神经病」，下一张 10 出现前谁回你话谁小酌一口。', kind: 'identity' },
    J: { title: '左邻小酌', desc: '左手边的朋友小酌一口。', kind: 'social' },
    Q: { title: '右邻小酌', desc: '右手边的朋友小酌一口。', kind: 'social' },
    K: { title: '终极收尾杯', desc: '前 3 张 K 往杯里添一点，第 4 张 K 喝完收尾！', kind: 'king' },
  },
};

const SUITS: MissSuit[] = ['♠', '♥', '♣', '♦'];
const RANKS: MissRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export interface HeldPropCard {
  id: string;
  rank: '4' | '5' | '8';
  title: string;
  ownerId: string;
  ownerName: string;
}

export interface MissCardDrawEntry {
  card: MissPlayingCard;
  drawerId: string;
  drawerName: string;
  rule: MissRankRule;
  kingNumber?: number;
}

export interface MissCardState {
  players: GamePlayer[];
  turnIndex: number;
  preset: MissPreset;
  rules: Record<MissRank, MissRankRule>;
  deck: MissPlayingCard[];
  current: MissCardDrawEntry | null;
  history: MissCardDrawEntry[];
  missHolder: { id: string; name: string } | null;
  crazyHolder: { id: string; name: string } | null;
  heldProps: HeldPropCard[];
  kingsDrawn: number;
  finished: boolean;
  lastMessage: string;
}

export type MissCardAction =
  | { type: 'draw' }
  | { type: 'callMissDrink' }
  | { type: 'useProp'; propId: string }
  | { type: 'penalize'; targetId: string; sips?: number; includeMiss?: boolean }
  | { type: 'setPreset'; preset: MissPreset }
  | { type: 'updateRankRule'; rank: MissRank; title: string; desc: string }
  | { type: 'restart' };

function createDeck(): MissPlayingCard[] {
  const cards: MissPlayingCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push({ id: `${suit}${rank}`, suit, rank });
    }
  }
  return shuffle(cards);
}

export const missCardPlugin: GamePlugin<MissCardState, MissCardState, MissCardAction> = {
  id: 'miss-card',

  createInitialState(players, options) {
    const preset: MissPreset = options?.preset === 'mild' ? 'mild' : 'classic';
    return {
      players: players.length > 0 ? players : [{ id: 'local', name: '桌友', isBot: false }],
      turnIndex: 0,
      preset,
      rules: structuredClone(MISS_CARD_PRESETS[preset]),
      deck: createDeck(),
      current: null,
      history: [],
      missHolder: null,
      crazyHolder: null,
      heldProps: [],
      kingsDrawn: 0,
      finished: false,
      lastMessage: '点击牌堆翻开第一张牌，看看谁先当「小姐」或「神经病」',
    };
  },

  applyAction(state, playerId, action): GameActionResult<MissCardState> {
    const next = structuredClone(state);
    const actor =
      next.players.find((p) => p.id === playerId) ||
      next.players[next.turnIndex] ||
      { id: playerId, name: '桌友', isBot: false };

    if (action.type === 'setPreset') {
      next.preset = action.preset;
      next.rules = structuredClone(MISS_CARD_PRESETS[action.preset]);
      next.lastMessage = `已切换为「${action.preset === 'mild' ? '聚会温和版' : 'KTV 经典版'}」规则`;
      return { state: next };
    }

    if (action.type === 'updateRankRule') {
      if (!next.rules[action.rank]) return { state, error: '无效牌面' };
      next.rules[action.rank] = {
        ...next.rules[action.rank],
        title: action.title.trim() || next.rules[action.rank].title,
        desc: action.desc.trim() || next.rules[action.rank].desc,
      };
      next.lastMessage = `已更新 ${action.rank} 的酒令文案`;
      return { state: next };
    }

    if (action.type === 'restart') {
      return {
        state: {
          ...next,
          turnIndex: 0,
          deck: createDeck(),
          current: null,
          history: [],
          missHolder: null,
          crazyHolder: null,
          heldProps: [],
          kingsDrawn: 0,
          finished: false,
          lastMessage: '已重新洗牌，新一局「小姐牌」开始！',
        },
      };
    }

    if (action.type === 'callMissDrink') {
      if (!next.missHolder) {
        return { state, error: '目前还没有人抽到 2（小姐牌）' };
      }
      next.lastMessage = `🍻 喊小姐陪一个！${next.missHolder.name} 陪喝 1 口`;
      return {
        state: next,
        drinkPenalties: [
          {
            playerId: next.missHolder.id,
            sips: 1,
            reason: '小姐牌陪喝',
          },
        ],
      };
    }

    if (action.type === 'useProp') {
      const idx = next.heldProps.findIndex((p) => p.id === action.propId);
      if (idx < 0) return { state, error: '找不到这张道具牌' };
      const prop = next.heldProps[idx];
      if (playerId !== 'local' && next.players.length > 1 && prop.ownerId !== playerId) {
        return { state, error: `这张「${prop.title}」属于 ${prop.ownerName}` };
      }
      next.heldProps.splice(idx, 1);
      if (prop.rank === '5') {
        next.lastMessage = `📷 ${prop.ownerName} 发动「照相机」！全员立刻定格，动或笑的人喝！`;
      } else if (prop.rank === '4') {
        next.lastMessage = `👃 ${prop.ownerName} 发动「摸鼻子」！最后一个摸鼻子的人喝！`;
      } else {
        next.lastMessage = `🛡️ ${prop.ownerName} 使用「${prop.title}」离席或挡掉了一次罚酒！`;
      }
      return { state: next };
    }

    if (action.type === 'penalize') {
      const target = next.players.find((p) => p.id === action.targetId);
      if (!target) return { state, error: '找不到对应玩家' };
      const sips = Math.max(1, Math.min(4, action.sips ?? 1));
      const penalties: Array<{ playerId: string; sips: number; reason: string }> = [
        {
          playerId: target.id,
          sips,
          reason: `小姐牌受罚（${next.current?.rule.title || '酒令'}）`,
        },
      ];
      let msg = `${target.name} 记罚酒 ${sips} 口`;
      if (action.includeMiss && next.missHolder && next.missHolder.id !== target.id) {
        penalties.push({
          playerId: next.missHolder.id,
          sips: 1,
          reason: `陪 ${target.name} 喝（小姐牌）`,
        });
        msg += ` · 小姐 ${next.missHolder.name} 陪喝 1 口`;
      }
      next.lastMessage = msg;
      return { state: next, drinkPenalties: penalties };
    }

    if (action.type === 'draw') {
      if (next.finished || next.deck.length === 0) {
        return { state, error: '本局已结束，请重新洗牌' };
      }

      const currentPlayer = next.players[next.turnIndex];
      if (next.players.length > 1 && playerId !== 'local' && currentPlayer && currentPlayer.id !== playerId) {
        return { state, error: `现在轮到 ${currentPlayer.name} 翻牌` };
      }

      const card = next.deck.pop()!;
      const rule = next.rules[card.rank];
      const drawer = currentPlayer || actor;
      const penalties: Array<{ playerId: string; sips: number; reason: string }> = [];
      let kingNumber: number | undefined;

      if (card.rank === '2') {
        const prevMiss = next.missHolder;
        next.missHolder = { id: drawer.id, name: drawer.name };
        next.lastMessage = prevMiss && prevMiss.id !== drawer.id
          ? `👑 新旧小姐交接！${prevMiss.name} 卸任，${drawer.name} 成为新任「小姐」！`
          : `👑 ${drawer.name} 抽到 2，成为本局首位「小姐」并自罚 1 口！`;
        if (rule.autoSips) {
          penalties.push({ playerId: drawer.id, sips: rule.autoSips, reason: '抽到 2（上任小姐）' });
        }
      } else if (card.rank === '10') {
        const prevCrazy = next.crazyHolder;
        next.crazyHolder = { id: drawer.id, name: drawer.name };
        next.lastMessage = prevCrazy && prevCrazy.id !== drawer.id
          ? `🤪 ${prevCrazy.name} 痊愈，${drawer.name} 成为新任「神经病」，别跟TA搭话！`
          : `🤪 ${drawer.name} 抽到 10 成为「神经病」！谁跟TA说话谁喝！`;
      } else if (card.rank === '4' || card.rank === '5' || card.rank === '8') {
        next.heldProps.unshift({
          id: makeId('prop'),
          rank: card.rank,
          title: rule.title,
          ownerId: drawer.id,
          ownerName: drawer.name,
        });
        next.lastMessage = `${drawer.name} 抽到 ${card.suit}${card.rank}「${rule.title}」，已收入随身道具栏`;
      } else if (card.rank === 'K') {
        next.kingsDrawn += 1;
        kingNumber = next.kingsDrawn;
        if (next.kingsDrawn >= 4) {
          next.finished = true;
          next.lastMessage = `👑 ${drawer.name} 抽到第 4 张 K！一口喝完终极国王杯！`;
          penalties.push({ playerId: drawer.id, sips: 4, reason: '抽到第 4 张 K（终极国王杯）' });
        } else {
          next.lastMessage = `👑 ${drawer.name} 抽到第 ${next.kingsDrawn} 张 K，往国王杯里添一点！`;
        }
      } else {
        next.lastMessage = `${drawer.name} 抽到 ${card.suit}${card.rank}「${rule.title}」`;
        if (rule.autoSips && rule.autoSips > 0) {
          penalties.push({
            playerId: drawer.id,
            sips: rule.autoSips,
            reason: `小姐牌 ${card.rank}·${rule.title}`,
          });
        }
      }

      const entry: MissCardDrawEntry = {
        card,
        drawerId: drawer.id,
        drawerName: drawer.name,
        rule,
        kingNumber,
      };
      next.current = entry;
      next.history = [entry, ...next.history].slice(0, 16);

      if (next.deck.length === 0) {
        next.finished = true;
      } else if (!next.finished) {
        next.turnIndex = (next.turnIndex + 1) % next.players.length;
      }

      return { state: next, drinkPenalties: penalties };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state) {
    return {
      ...state,
      deck: state.deck.map((_, idx) => ({
        id: `hidden_${idx}`,
        suit: '♠' as MissSuit,
        rank: 'A' as MissRank,
      })),
    };
  },
};
