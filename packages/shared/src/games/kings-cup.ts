import type { DrinkIntensity, GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { shuffle } from '../rng.js';

export type Suit = '♠' | '♥' | '♣' | '♦';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface PlayingCard {
  id: string;
  suit: Suit;
  rank: Rank;
}

export interface RankRule {
  title: string;
  desc: string;
  sips: number; // 0 = no auto-drink, >0 = default drink penalty for drawer
  actionType?: 'self' | 'all' | 'pick' | 'rule' | 'king';
}

export const KINGS_CUP_PRESETS: Record<DrinkIntensity, Record<Rank, RankRule>> = {
  light: {
    A: { title: '瀑布接力', desc: '从抽牌者开始顺时针喝一口，下家必须等上家停才能停。', sips: 1, actionType: 'all' },
    '2': { title: '指定一口', desc: '指定场上任意一位朋友小酌一口。', sips: 0, actionType: 'pick' },
    '3': { title: '自己小酌', desc: '抽牌者自己轻松喝一口。', sips: 1, actionType: 'self' },
    '4': { title: '摸桌面', desc: '最后把手贴到桌面（或喊慢了）的人喝一口。', sips: 0, actionType: 'pick' },
    '5': { title: '男生举杯', desc: '在场所有男生一起小酌一口。', sips: 0, actionType: 'all' },
    '6': { title: '女生举杯', desc: '在场所有女生一起小酌一口。', sips: 0, actionType: 'all' },
    '7': { title: '逢七过', desc: '从你开始报数，含 7 或 7 的倍数拍手跳过，说错喝一口。', sips: 0, actionType: 'pick' },
    '8': { title: '绑定搭档', desc: '选一位搭档，接下来本局你喝的时候对方陪喝一口。', sips: 0, actionType: 'pick' },
    '9': { title: '押韵接龙', desc: '说一个词，顺时针接押韵词，卡壳超过 5 秒喝一口。', sips: 0, actionType: 'pick' },
    '10': { title: '分类接龙', desc: '定一个分类（如水果/城市/酒名），轮流说一个，答不出喝一口。', sips: 0, actionType: 'pick' },
    J: { title: '定一条规矩', desc: '新增一条全场规矩（如不能说“我”），直到本局结束违者喝一口。', sips: 0, actionType: 'rule' },
    Q: { title: '提问大师', desc: '在下一张 Q 出现前，任何人直接回答你的问题都要喝一口。', sips: 0, actionType: 'self' },
    K: { title: '国王杯', desc: '前 3 张 K 往中间杯里倒一点；第 4 张 K 喝下整杯！', sips: 1, actionType: 'king' },
  },
  tipsy: {
    A: { title: '微醺瀑布', desc: '全员依次起喝，抽牌者不停其他人不能停，节奏自己把握。', sips: 1, actionType: 'all' },
    '2': { title: '点将罚酒', desc: '指定任意一人喝两口，或分给两个人各喝一口。', sips: 0, actionType: 'pick' },
    '3': { title: '自罚两口', desc: '命运选中了你，爽快喝两口。', sips: 2, actionType: 'self' },
    '4': { title: '照相机定格', desc: '你随时可以喊“定”，最后一个保持不动的人喝两口。', sips: 0, actionType: 'pick' },
    '5': { title: '左边喝', desc: '你左手边的玩家喝两口。', sips: 0, actionType: 'pick' },
    '6': { title: '右边喝', desc: '你右手边的玩家喝两口。', sips: 0, actionType: 'pick' },
    '7': { title: '拍七令', desc: '顺时针快速报数，逢 7 或倍数拍手不发声，失误者喝两口。', sips: 0, actionType: 'pick' },
    '8': { title: '酒搭子', desc: '选定一位同盟，接下来只要一方罚酒，另一方陪喝一口。', sips: 0, actionType: 'pick' },
    '9': { title: '我有你没有', desc: '说一件你没做过的事，在场做过的人各喝一口。', sips: 0, actionType: 'all' },
    '10': { title: '真心话一题', desc: '接受右侧玩家一个真心话问题，不答则喝两口。', sips: 0, actionType: 'self' },
    J: { title: '立新规矩', desc: '添加一条全场铁律（如用左手拿杯、不能指人），违者喝一口。', sips: 0, actionType: 'rule' },
    Q: { title: '小姐牌', desc: '成为本轮“陪酒官”，下一张 Q 出现前只要有人喝你都陪半口（或指定陪喝）。', sips: 1, actionType: 'self' },
    K: { title: '国王杯', desc: '前 3 张 K 往国王杯添酒；抽到第 4 张 K 直接喝完国王杯！', sips: 2, actionType: 'king' },
  },
  wild: {
    A: { title: '全员干杯', desc: '全场一起碰杯喝两口，抽牌者带头！', sips: 2, actionType: 'all' },
    '2': { title: '双倍点名', desc: '点名一位朋友喝半杯，或直接与其拼酒。', sips: 0, actionType: 'pick' },
    '3': { title: '直接半杯', desc: '抽牌者直接喝半杯，稳住气场。', sips: 3, actionType: 'self' },
    '4': { title: '左右护法', desc: '坐在你左右两边的两位朋友各喝两口。', sips: 0, actionType: 'all' },
    '5': { title: '手机电量最少喝', desc: '亮出手机电量，最低的那位喝两口。', sips: 0, actionType: 'pick' },
    '6': { title: '免死金牌', desc: '获得一次免喝护盾，可以抵消之后任意一次罚酒（除第 4 张 K）。', sips: 0, actionType: 'self' },
    '7': { title: '极速逛三园', desc: '抽牌者出题逛三园，卡壳或重复的人直接喝半杯。', sips: 0, actionType: 'pick' },
    '8': { title: '生死绑定', desc: '指定一人与你同喝同停，直到下一张 8 出现。', sips: 0, actionType: 'pick' },
    '9': { title: '大冒险挑战', desc: '由上家指定一个小挑战，拒绝执行则喝半杯。', sips: 0, actionType: 'self' },
    '10': { title: '谁最可能', desc: '说一个“在场谁最可能……”的问题，321 齐指，得票最高者喝两口。', sips: 0, actionType: 'pick' },
    J: { title: '魔鬼规矩', desc: '制定一条高难度规矩（如不能直呼名字、说话带尾音），违者喝两口。', sips: 0, actionType: 'rule' },
    Q: { title: '全场静默令', desc: '接下来 1 分钟内谁先笑出声就喝两口。', sips: 0, actionType: 'all' },
    K: { title: '终极国王杯', desc: '前 3 张 K 往国王杯猛添料；第 4 张 K 一口闷！', sips: 4, actionType: 'king' },
  },
};

const SUITS: Suit[] = ['♠', '♥', '♣', '♦'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export interface KingsCupHistoryEntry {
  card: PlayingCard;
  drawerId: string;
  drawerName: string;
  rule: RankRule;
  kingNumber?: number;
}

export interface KingsCupState {
  players: GamePlayer[];
  turnIndex: number;
  intensity: DrinkIntensity;
  rules: Record<Rank, RankRule>;
  deck: PlayingCard[];
  current: KingsCupHistoryEntry | null;
  history: KingsCupHistoryEntry[];
  kingsDrawn: number;
  activeTableRules: Array<{ id: string; text: string; author: string }>;
  finished: boolean;
  lastMessage: string;
}

export type KingsCupAction =
  | { type: 'draw' }
  | { type: 'addTableRule'; text: string }
  | { type: 'removeTableRule'; id: string }
  | { type: 'assignDrink'; targetId: string; sips?: number }
  | { type: 'setIntensity'; intensity: DrinkIntensity }
  | { type: 'updateRankRule'; rank: Rank; title: string; desc: string }
  | { type: 'restart' };

function createDeck(): PlayingCard[] {
  const cards: PlayingCard[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      cards.push({ id: `${suit}${rank}`, suit, rank });
    }
  }
  return shuffle(cards);
}

export const kingsCupPlugin: GamePlugin<KingsCupState, KingsCupState, KingsCupAction> = {
  id: 'kings-cup',

  createInitialState(players, options) {
    const intensity = (options?.intensity as DrinkIntensity) || 'tipsy';
    const baseRules = KINGS_CUP_PRESETS[intensity] || KINGS_CUP_PRESETS.tipsy;
    return {
      players: players.length > 0 ? players : [{ id: 'local', name: '桌友', isBot: false }],
      turnIndex: 0,
      intensity,
      rules: structuredClone(baseRules),
      deck: createDeck(),
      current: null,
      history: [],
      kingsDrawn: 0,
      activeTableRules: [],
      finished: false,
      lastMessage: '点击牌堆翻开第一张酒令牌',
    };
  },

  applyAction(state, playerId, action): GameActionResult<KingsCupState> {
    const next = structuredClone(state);

    if (action.type === 'setIntensity') {
      next.intensity = action.intensity;
      next.rules = structuredClone(KINGS_CUP_PRESETS[action.intensity]);
      next.lastMessage = `已切换为「${action.intensity === 'light' ? '轻度' : action.intensity === 'wild' ? '狂野' : '微醺'}」酒令包`;
      return { state: next };
    }

    if (action.type === 'updateRankRule') {
      if (!next.rules[action.rank]) return { state, error: '无效的牌面' };
      next.rules[action.rank] = {
        ...next.rules[action.rank],
        title: action.title.trim() || next.rules[action.rank].title,
        desc: action.desc.trim() || next.rules[action.rank].desc,
      };
      next.lastMessage = `已更新 ${action.rank} 的自定义酒令`;
      return { state: next };
    }

    if (action.type === 'addTableRule') {
      const text = action.text.trim();
      if (!text) return { state, error: '规矩内容不能为空' };
      const author = next.players.find((p) => p.id === playerId)?.name || '玩家';
      next.activeTableRules.unshift({
        id: `tr_${Date.now().toString(36)}`,
        text: text.slice(0, 48),
        author,
      });
      next.lastMessage = `${author} 立下新规矩：${text.slice(0, 48)}`;
      return { state: next };
    }

    if (action.type === 'removeTableRule') {
      next.activeTableRules = next.activeTableRules.filter((r) => r.id !== action.id);
      return { state: next };
    }

    if (action.type === 'assignDrink') {
      const target = next.players.find((p) => p.id === action.targetId);
      if (!target) return { state, error: '找不到指定玩家' };
      const sips = Math.max(1, Math.min(4, action.sips ?? 1));
      const actor = next.players.find((p) => p.id === playerId)?.name || '房主';
      next.lastMessage = `${actor} 指定 ${target.name} 喝 ${sips} 口`;
      return {
        state: next,
        drinkPenalties: [{ playerId: target.id, sips, reason: `国王杯被 ${actor} 指定` }],
      };
    }

    if (action.type === 'restart') {
      return {
        state: {
          ...next,
          turnIndex: 0,
          deck: createDeck(),
          current: null,
          history: [],
          kingsDrawn: 0,
          activeTableRules: [],
          finished: false,
          lastMessage: '已重新洗牌，新一局国王杯开始',
        },
      };
    }

    if (action.type === 'draw') {
      if (next.finished || next.deck.length === 0) {
        return { state, error: '本局已结束，请重新洗牌' };
      }

      // In online multiplayer (>1 players), enforce turn order unless single-device local mode
      const currentPlayer = next.players[next.turnIndex];
      if (next.players.length > 1 && playerId !== 'local' && currentPlayer && currentPlayer.id !== playerId) {
        return { state, error: `现在轮到 ${currentPlayer.name} 抽牌` };
      }

      const card = next.deck.pop()!;
      const rule = next.rules[card.rank];
      const drawer = currentPlayer || { id: playerId, name: '桌友', isBot: false };

      let kingNumber: number | undefined;
      const penalties: Array<{ playerId: string; sips: number; reason: string }> = [];

      if (card.rank === 'K') {
        next.kingsDrawn += 1;
        kingNumber = next.kingsDrawn;
        if (next.kingsDrawn >= 4) {
          next.finished = true;
          next.lastMessage = `👑 ${drawer.name} 抽到第 4 张 K！喝下终极国王杯！`;
          penalties.push({ playerId: drawer.id, sips: 4, reason: '抽到第 4 张 K（国王杯）' });
        } else {
          next.lastMessage = `👑 ${drawer.name} 抽到第 ${next.kingsDrawn} 张 K，往国王杯里加一点！`;
        }
      } else {
        next.lastMessage = `${drawer.name} 抽到 ${card.suit}${card.rank}「${rule.title}」`;
        if (rule.actionType === 'self' && rule.sips > 0) {
          penalties.push({ playerId: drawer.id, sips: rule.sips, reason: `国王杯 ${card.rank}·${rule.title}` });
        } else if (rule.actionType === 'all' && rule.sips > 0) {
          for (const p of next.players) {
            penalties.push({ playerId: p.id, sips: rule.sips, reason: `国王杯 ${card.rank}·${rule.title}` });
          }
        }
      }

      const entry: KingsCupHistoryEntry = {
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
    // Do not expose remaining deck order to clients
    return {
      ...state,
      deck: state.deck.map((_, idx) => ({ id: `hidden_${idx}`, suit: '♠' as Suit, rank: 'A' as Rank })),
    };
  },
};
