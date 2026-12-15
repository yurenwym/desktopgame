import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { shuffle } from '../rng.js';

export type MahjongThemeKey = 'daily' | 'emotion' | 'work' | 'drinks';

export const MAHJONG_THEME_LABELS: Record<MahjongThemeKey, string> = {
  daily: '日常百搭',
  emotion: '情绪恋爱',
  work: '打工上学',
  drinks: '酒桌聚会',
};

// High-usability weighted Chinese character pools so players can genuinely compose funny sentences!
const CORE_CONNECTORS = [
  '我', '我', '你', '你', '他', '她', '的', '的', '了', '了', '在', '在', '是', '是',
  '不', '不', '很', '太', '真', '都', '也', '要', '想', '去', '来', '吃', '喝', '睡',
  '好', '大', '小', '多', '少', '人', '天', '夜', '晚', '今', '明', '把', '被', '和',
  '没', '有', '能', '会', '给', '看', '说', '笑', '哭', '爱', '一', '个', '两', '三',
];

const THEME_CHARS: Record<MahjongThemeKey, string[]> = {
  daily: [
    '家', '门', '猫', '狗', '饭', '茶', '水', '车', '路', '风', '雨', '花', '月', '星',
    '梦', '床', '钱', '买', '卖', '玩', '走', '跑', '飞', '等', '找', '拿', '放', '开',
    '关', '快', '慢', '美', '帅', '胖', '瘦', '香', '辣', '甜', '苦', '冷', '热', '饿',
    '饱', '累', '爽', '疯', '傻', '笨', '神', '鬼', '手', '脚', '头', '眼', '嘴', '心',
  ],
  emotion: [
    '心', '动', '吻', '抱', '牵', '恋', '情', '甜', '酸', '醋', '醉', '迷', '撩', '宠',
    '气', '烦', '怕', '愁', '喜', '欢', '偷', '藏', '忘', '记', '念', '追', '逃', '渣',
    '纯', '坏', '乖', '暖', '冷', '野', '娇', '羞', '脸', '红', '泪', '痛', '软', '狠',
  ],
  work: [
    '班', '加', '摸', '鱼', '卷', '躺', '平', '钱', '穷', '富', '发', '财', '老', '板',
    '薪', '假', '周', '末', '早', '起', '迟', '到', '考', '试', '挂', '科', '毕', '业',
    '熬', '夜', '秃', '头', '咖', '啡', '外', '卖', '会', '议', '报', '告', '辞', '职',
  ],
  drinks: [
    '酒', '酒', '杯', '杯', '醉', '醉', '干', '碰', '倒', '满', '半', '口', '瓶', '壶',
    '啤', '红', '白', '洋', '冰', '微', '醺', '嗨', '局', '桌', '牌', '骰', '赢', '输',
    '罚', '免', '吹', '吐', '晕', '醒', '夜', '宵', '串', '烧', '烤', '友', '哥', '姐',
  ],
};

export interface WordTile {
  id: string;
  char: string;
  theme: MahjongThemeKey | 'core';
}

export interface HuProposal {
  playerId: string;
  playerName: string;
  tiles: WordTile[];
  note: string;
  claimedFromId: string | null; // non-null if won off someone's discard ("点炮")
  votes: Record<string, boolean>; // voterId -> approve
}

export interface WordMahjongState {
  players: GamePlayer[];
  hands: Record<string, WordTile[]>;
  wall: WordTile[];
  discards: Array<{ tile: WordTile; playerId: string; playerName: string }>;
  turnIndex: number;
  phase: 'draw_or_claim' | 'discard_or_hu' | 'voting' | 'round_over';
  handSize: 8 | 14;
  themes: MahjongThemeKey[];
  lastClaimedFromId: string | null;
  huProposal: HuProposal | null;
  winnerInfo: {
    playerId: string;
    playerName: string;
    sentence: string;
    note: string;
    claimedFromName: string | null;
  } | null;
  scores: Record<string, number>;
  round: number;
  lastMessage: string;
}

export interface WordMahjongView extends Omit<WordMahjongState, 'hands' | 'wall'> {
  myHand: WordTile[];
  handCounts: Record<string, number>;
  wallCount: number;
  topDiscard: { tile: WordTile; playerId: string; playerName: string } | null;
}

export type WordMahjongAction =
  | { type: 'draw' }
  | { type: 'claimDiscard' }
  | { type: 'discard'; tileId: string }
  | { type: 'reorderHand'; tileIds: string[] }
  | { type: 'declareHu'; note?: string }
  | { type: 'voteHu'; approve: boolean }
  | { type: 'nextRound'; handSize?: 8 | 14; themes?: MahjongThemeKey[] };

function createWall(themes: MahjongThemeKey[]): WordTile[] {
  const activeThemes = themes.length > 0 ? themes : (['daily', 'drinks'] as MahjongThemeKey[]);
  const tiles: WordTile[] = [];
  let seq = 0;

  for (const ch of CORE_CONNECTORS) {
    tiles.push({ id: `wm_${seq++}`, char: ch, theme: 'core' });
  }
  for (const t of activeThemes) {
    for (const ch of THEME_CHARS[t] || []) {
      tiles.push({ id: `wm_${seq++}`, char: ch, theme: t });
    }
  }
  // Ensure generous wall even for 6 players × 14 tiles
  while (tiles.length < 130) {
    for (const ch of CORE_CONNECTORS.slice(0, 24)) {
      tiles.push({ id: `wm_${seq++}`, char: ch, theme: 'core' });
    }
  }
  return shuffle(tiles);
}

function dealMahjong(
  players: GamePlayer[],
  handSize: 8 | 14,
  themes: MahjongThemeKey[],
  scores: Record<string, number>,
  round: number,
): WordMahjongState {
  const safePlayers =
    players.length >= 2
      ? players
      : [
          ...(players.length ? players : [{ id: 'p1', name: '玩家1', isBot: false }]),
          { id: 'bot_wm_1', name: '造句人机', isBot: true },
        ];
  const wall = createWall(themes);
  const hands: Record<string, WordTile[]> = {};
  const initCount = handSize - 1;
  for (const p of safePlayers) {
    hands[p.id] = wall.splice(0, initCount);
    if (scores[p.id] === undefined) scores[p.id] = 0;
  }
  return {
    players: safePlayers,
    hands,
    wall,
    discards: [],
    turnIndex: 0,
    phase: 'draw_or_claim',
    handSize,
    themes,
    lastClaimedFromId: null,
    huProposal: null,
    winnerInfo: null,
    scores,
    round,
    lastMessage: `第 ${round} 局（${handSize} 字成胡）已发牌，由 ${safePlayers[0].name} 先摸牌`,
  };
}

export const wordMahjongPlugin: GamePlugin<WordMahjongState, WordMahjongView, WordMahjongAction> = {
  id: 'word-mahjong',

  createInitialState(players, options) {
    const handSize: 8 | 14 = Number(options?.handSize) === 14 ? 14 : 8;
    const themes =
      Array.isArray(options?.themes) && options.themes.length > 0
        ? (options.themes as MahjongThemeKey[])
        : (['daily', 'emotion', 'drinks'] as MahjongThemeKey[]);
    return dealMahjong(players, handSize, themes, {}, 1);
  },

  applyAction(state, playerId, action): GameActionResult<WordMahjongState> {
    const next = structuredClone(state);

    if (action.type === 'nextRound') {
      const hs = action.handSize || next.handSize;
      const th = action.themes && action.themes.length > 0 ? action.themes : next.themes;
      return { state: dealMahjong(next.players, hs, th, next.scores, next.round + 1) };
    }

    // Players can freely reorder their hand tiles at any time!
    if (action.type === 'reorderHand') {
      const hand = next.hands[playerId];
      if (!hand) return { state, error: '找不到你的手牌' };
      if (action.tileIds.length !== hand.length) return { state, error: '排序数量不匹配' };
      const byId = new Map(hand.map((t) => [t.id, t]));
      const reordered: WordTile[] = [];
      for (const id of action.tileIds) {
        const tile = byId.get(id);
        if (!tile) return { state, error: '包含无效的牌' };
        reordered.push(tile);
      }
      next.hands[playerId] = reordered;
      return { state: next };
    }

    // Voting on Hu proposal
    if (action.type === 'voteHu') {
      if (next.phase !== 'voting' || !next.huProposal) {
        return { state, error: '当前没有待裁定的胡牌' };
      }
      if (playerId === next.huProposal.playerId) {
        return { state, error: '胡牌者不能给自己投票' };
      }
      if (!next.players.some((p) => p.id === playerId)) {
        return { state, error: '你不在本局玩家列表中' };
      }
      next.huProposal.votes[playerId] = Boolean(action.approve);

      const voters = next.players.filter((p) => p.id !== next.huProposal!.playerId);
      const votedCount = Object.keys(next.huProposal.votes).length;
      const approvals = Object.values(next.huProposal.votes).filter(Boolean).length;
      const rejections = votedCount - approvals;

      if (votedCount >= voters.length) {
        if (approvals >= rejections) {
          const winnerId = next.huProposal.playerId;
          const winnerName = next.huProposal.playerName;
          const sentence = next.huProposal.tiles.map((t) => t.char).join('');
          const claimedFromId = next.huProposal.claimedFromId;
          const claimedFromName = claimedFromId
            ? next.players.find((p) => p.id === claimedFromId)?.name || null
            : null;

          next.scores[winnerId] = (next.scores[winnerId] || 0) + 1;
          next.winnerInfo = {
            playerId: winnerId,
            playerName: winnerName,
            sentence,
            note: next.huProposal.note,
            claimedFromName,
          };
          next.phase = 'round_over';
          next.huProposal = null;
          next.lastMessage = `🎉 全桌通过！${winnerName} 成功胡牌：「${sentence}」`;

          const penalties = next.players
            .filter((p) => p.id !== winnerId)
            .map((p) => ({
              playerId: p.id,
              sips: claimedFromId && p.id === claimedFromId ? 2 : 1,
              reason:
                claimedFromId && p.id === claimedFromId
                  ? `文字麻将点炮（${winnerName} 胡「${sentence.slice(0, 8)}」）`
                  : `文字麻将 ${winnerName} 胡牌`,
            }));

          return { state: next, drinkPenalties: penalties };
        } else {
          const declName = next.huProposal.playerName;
          next.phase = 'discard_or_hu';
          next.huProposal = null;
          next.lastMessage = `大家觉得不够通顺，${declName} 胡牌未通过，请打出一张牌继续`;
          return { state: next };
        }
      }

      next.lastMessage = `胡牌裁定投票中（${votedCount}/${voters.length}，赞成 ${approvals} / 反对 ${rejections}）`;
      return { state: next };
    }

    if (next.phase === 'round_over' || next.phase === 'voting') {
      return { state, error: next.phase === 'voting' ? '正在投票裁定胡牌中' : '本局已结束' };
    }

    const currentPlayer = next.players[next.turnIndex];
    if (!currentPlayer || currentPlayer.id !== playerId) {
      return { state, error: `现在轮到 ${currentPlayer?.name ?? '其他玩家'} 操作` };
    }

    if (action.type === 'draw') {
      if (next.phase !== 'draw_or_claim') return { state, error: '请先打出一张牌或宣告胡牌' };
      if (next.wall.length === 0) {
        next.phase = 'round_over';
        next.lastMessage = '牌墙摸空，本局流局！点击开启下一局';
        return { state: next };
      }
      const tile = next.wall.pop()!;
      next.hands[playerId].push(tile);
      next.lastClaimedFromId = null;
      next.phase = 'discard_or_hu';
      next.lastMessage = `${currentPlayer.name} 从牌墙摸了一张字`;
      return { state: next };
    }

    if (action.type === 'claimDiscard') {
      if (next.phase !== 'draw_or_claim') return { state, error: '当前不能捡牌' };
      if (next.discards.length === 0) return { state, error: '牌河里还没有弃牌可捡' };
      const top = next.discards.pop()!;
      next.hands[playerId].push(top.tile);
      next.lastClaimedFromId = top.playerId === playerId ? null : top.playerId;
      next.phase = 'discard_or_hu';
      next.lastMessage = `${currentPlayer.name} 捡走了 ${top.playerName} 打出的「${top.tile.char}」`;
      return { state: next };
    }

    if (action.type === 'discard') {
      if (next.phase !== 'discard_or_hu') return { state, error: '请先摸牌或捡牌' };
      const hand = next.hands[playerId];
      const idx = hand.findIndex((t) => t.id === action.tileId);
      if (idx < 0) return { state, error: '手牌中没有这张字' };
      const [removed] = hand.splice(idx, 1);
      next.discards.push({ tile: removed, playerId, playerName: currentPlayer.name });
      next.lastClaimedFromId = null;
      next.turnIndex = (next.turnIndex + 1) % next.players.length;
      next.phase = 'draw_or_claim';
      next.lastMessage = `${currentPlayer.name} 打出了「${removed.char}」`;
      return { state: next };
    }

    if (action.type === 'declareHu') {
      if (next.phase !== 'discard_or_hu') return { state, error: '摸满手牌后才能宣告胡牌' };
      const hand = next.hands[playerId];
      if (hand.length !== next.handSize) {
        return { state, error: `需要凑满 ${next.handSize} 张字才能胡牌` };
      }
      next.huProposal = {
        playerId,
        playerName: currentPlayer.name,
        tiles: [...hand],
        note: (action.note || '').trim().slice(0, 40),
        claimedFromId: next.lastClaimedFromId,
        votes: {},
      };
      next.phase = 'voting';
      next.lastMessage = `🀄 ${currentPlayer.name} 宣告胡牌：「${hand.map((t) => t.char).join('')}」，请大家投票裁定！`;
      return { state: next };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): WordMahjongView {
    const handCounts: Record<string, number> = {};
    for (const [pid, h] of Object.entries(state.hands)) {
      handCounts[pid] = h.length;
    }
    const { hands, wall, ...rest } = state;
    return {
      ...rest,
      myHand: hands[playerId] || [],
      handCounts,
      wallCount: wall.length,
      topDiscard: state.discards.length > 0 ? state.discards[state.discards.length - 1] : null,
    };
  },

  getBotAction(state, botId) {
    if (state.phase === 'voting' && state.huProposal) {
      if (state.huProposal.playerId !== botId && state.huProposal.votes[botId] === undefined) {
        // Bots warmly approve human sentences so bot-assisted rooms flow smoothly
        return { type: 'voteHu', approve: true };
      }
      return null;
    }

    if (state.phase === 'round_over') return null;
    const current = state.players[state.turnIndex];
    if (!current || current.id !== botId) return null;

    if (state.phase === 'draw_or_claim') {
      if (state.discards.length > 0 && Math.random() < 0.18) {
        return { type: 'claimDiscard' };
      }
      return { type: 'draw' };
    }

    if (state.phase === 'discard_or_hu') {
      const hand = state.hands[botId] || [];
      if (hand.length === 0) return null;
      // Prefer discarding duplicate characters first
      const seen = new Set<string>();
      for (const t of hand) {
        if (seen.has(t.char)) return { type: 'discard', tileId: t.id };
        seen.add(t.char);
      }
      // Otherwise discard a non-core character
      const nonCore = hand.find((t) => t.theme !== 'core');
      return { type: 'discard', tileId: (nonCore || hand[hand.length - 1]).id };
    }

    return null;
  },
};
