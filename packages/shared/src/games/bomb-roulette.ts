import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { pickRandom, randomInt, shuffle } from '../rng.js';

export interface WheelWedge {
  id: string;
  label: string;
  sips: number; // 0 for non-drink or special
  tone: 'drink' | 'safe' | 'social';
}

export const DEFAULT_WHEEL_WEDGES: WheelWedge[] = [
  { id: 'w1', label: '小酌一口', sips: 1, tone: 'drink' },
  { id: 'w2', label: '爽快喝两口', sips: 2, tone: 'drink' },
  { id: 'w3', label: '指定一位朋友喝', sips: 0, tone: 'social' },
  { id: 'w4', label: '左邻替你喝一口', sips: 0, tone: 'social' },
  { id: 'w5', label: '幸运免喝！', sips: 0, tone: 'safe' },
  { id: 'w6', label: '真心话一题', sips: 0, tone: 'social' },
  { id: 'w7', label: '全场一起碰杯', sips: 1, tone: 'drink' },
  { id: 'w8', label: '直接半杯', sips: 3, tone: 'drink' },
];

export interface BombRouletteState {
  players: GamePlayer[];
  turnIndex: number;
  mode: 'grid' | 'wheel';
  gridSize: number; // 12, 16, 20, 25
  bombCount: number; // 1..3
  bombIndices: number[];
  revealed: number[];
  explodedIndex: number | null;
  explodedBy: string | null;
  safeStreak: number;
  wedges: WheelWedge[];
  lastSpin: {
    wedge: WheelWedge;
    angle: number;
    actorName: string;
    spinId: number;
  } | null;
  lastMessage: string;
}

export interface BombRouletteView extends Omit<BombRouletteState, 'bombIndices'> {
  revealedBombs: number[]; // Only revealed when exploded
}

export type BombRouletteAction =
  | { type: 'setMode'; mode: 'grid' | 'wheel' }
  | { type: 'configureGrid'; gridSize: number; bombCount: number }
  | { type: 'tapCell'; index: number }
  | { type: 'spinWheel' }
  | { type: 'updateWedges'; wedges: WheelWedge[] }
  | { type: 'resetGrid' };

function createBombs(gridSize: number, bombCount: number): number[] {
  const safeSize = Math.max(9, Math.min(25, gridSize));
  const safeBombs = Math.max(1, Math.min(3, bombCount, safeSize - 1));
  const indices = Array.from({ length: safeSize }, (_, i) => i);
  return shuffle(indices).slice(0, safeBombs);
}

export const bombRoulettePlugin: GamePlugin<
  BombRouletteState,
  BombRouletteView,
  BombRouletteAction
> = {
  id: 'bomb-roulette',

  createInitialState(players, options) {
    const gridSize = Number(options?.gridSize) || 16;
    const bombCount = Number(options?.bombCount) || 2;
    const safePlayers = players.length > 0 ? players : [{ id: 'local', name: '桌友', isBot: false }];
    return {
      players: safePlayers,
      turnIndex: 0,
      mode: 'grid',
      gridSize,
      bombCount,
      bombIndices: createBombs(gridSize, bombCount),
      revealed: [],
      explodedIndex: null,
      explodedBy: null,
      safeStreak: 0,
      wedges: structuredClone(DEFAULT_WHEEL_WEDGES),
      lastSpin: null,
      lastMessage: `雷区已埋好 ${bombCount} 颗炸弹，轮流点开安全格！`,
    };
  },

  applyAction(state, playerId, action): GameActionResult<BombRouletteState> {
    const next = structuredClone(state);
    const actor =
      next.players.find((p) => p.id === playerId) ||
      next.players[next.turnIndex] ||
      { id: playerId, name: '桌友', isBot: false };

    if (action.type === 'setMode') {
      next.mode = action.mode;
      next.lastMessage = action.mode === 'grid' ? '切换至「雷区排雷」模式' : '切换至「命运转盘」模式';
      return { state: next };
    }

    if (action.type === 'configureGrid') {
      next.gridSize = Math.max(9, Math.min(25, action.gridSize));
      next.bombCount = Math.max(1, Math.min(3, action.bombCount));
      next.bombIndices = createBombs(next.gridSize, next.bombCount);
      next.revealed = [];
      next.explodedIndex = null;
      next.explodedBy = null;
      next.safeStreak = 0;
      next.lastMessage = `已重置 ${next.gridSize} 格雷区（内含 ${next.bombCount} 颗炸弹）`;
      return { state: next };
    }

    if (action.type === 'resetGrid') {
      next.bombIndices = createBombs(next.gridSize, next.bombCount);
      next.revealed = [];
      next.explodedIndex = null;
      next.explodedBy = null;
      next.safeStreak = 0;
      next.lastMessage = `新一轮雷区已就绪（${next.bombCount} 颗炸弹）`;
      return { state: next };
    }

    if (action.type === 'updateWedges') {
      const cleaned = action.wedges
        .filter((w) => w.label.trim().length > 0)
        .slice(0, 12)
        .map((w, idx) => ({
          id: w.id || `cw_${idx}`,
          label: w.label.trim().slice(0, 18),
          sips: Math.max(0, Math.min(4, Math.round(w.sips || 0))),
          tone: w.tone || 'social',
        }));
      if (cleaned.length < 2) return { state, error: '转盘至少保留 2 个选项' };
      next.wedges = cleaned;
      next.lastMessage = '已更新自定义惩罚转盘';
      return { state: next };
    }

    if (action.type === 'spinWheel') {
      const wedge = pickRandom(next.wedges);
      const wedgeIdx = next.wedges.findIndex((w) => w.id === wedge.id);
      const sliceDeg = 360 / next.wedges.length;
      const targetCenter = wedgeIdx * sliceDeg + sliceDeg / 2;
      const prevAngle = next.lastSpin?.angle ?? 0;
      const extraSpins = 360 * randomInt(4, 6);
      // Pointer is at top (0deg), so rotate wheel so targetCenter lands under 0deg
      const aligned = extraSpins + (360 - targetCenter);
      const base = Math.floor(prevAngle / 360) * 360;
      const angle = base + aligned;

      next.lastSpin = {
        wedge,
        angle,
        actorName: actor.name,
        spinId: (next.lastSpin?.spinId ?? 0) + 1,
      };
      next.lastMessage = `${actor.name} 转到了「${wedge.label}」`;
      next.turnIndex = (next.turnIndex + 1) % next.players.length;

      const penalties: Array<{ playerId: string; sips: number; reason: string }> = [];
      if (wedge.sips > 0) {
        if (wedge.label.includes('全场')) {
          for (const p of next.players) {
            penalties.push({ playerId: p.id, sips: wedge.sips, reason: `命运转盘：${wedge.label}` });
          }
        } else {
          penalties.push({ playerId: actor.id, sips: wedge.sips, reason: `命运转盘：${wedge.label}` });
        }
      }
      return { state: next, drinkPenalties: penalties };
    }

    if (action.type === 'tapCell') {
      if (next.explodedIndex !== null) {
        return { state, error: '本轮炸弹已引爆，请点击重置雷区' };
      }
      if (action.index < 0 || action.index >= next.gridSize) {
        return { state, error: '无效的格子' };
      }
      if (next.revealed.includes(action.index)) {
        return { state, error: '这个格子已经翻开了' };
      }

      const currentTurnPlayer = next.players[next.turnIndex];
      if (next.players.length > 1 && playerId !== 'local' && currentTurnPlayer && currentTurnPlayer.id !== playerId) {
        return { state, error: `现在轮到 ${currentTurnPlayer.name} 排雷` };
      }

      next.revealed.push(action.index);

      if (next.bombIndices.includes(action.index)) {
        next.explodedIndex = action.index;
        next.explodedBy = actor.name;
        const punish = pickRandom(next.wedges.filter((w) => w.tone !== 'safe'));
        next.lastSpin = {
          wedge: punish,
          angle: (next.lastSpin?.angle ?? 0) + 720,
          actorName: actor.name,
          spinId: (next.lastSpin?.spinId ?? 0) + 1,
        };
        next.lastMessage = `💥 轰！${actor.name} 踩中炸弹！随机惩罚：${punish.label}`;
        next.turnIndex = (next.turnIndex + 1) % next.players.length;
        return {
          state: next,
          drinkPenalties: [
            {
              playerId: actor.id,
              sips: Math.max(1, punish.sips || 2),
              reason: `雷区踩雷（${punish.label}）`,
            },
          ],
        };
      }

      next.safeStreak += 1;
      next.turnIndex = (next.turnIndex + 1) % next.players.length;

      const safeRemaining = next.gridSize - next.bombIndices.length - next.revealed.length;
      if (safeRemaining <= 0) {
        next.explodedIndex = -1; // all cleared
        next.lastMessage = `🎉 惊险通关！所有安全格全部排完，全场举杯庆祝！`;
      } else {
        next.lastMessage = `${actor.name} 安全过关（已连排 ${next.safeStreak} 格，剩余 ${safeRemaining} 安全格）`;
      }
      return { state: next };
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state): BombRouletteView {
    const { bombIndices, ...rest } = state;
    return {
      ...rest,
      revealedBombs: state.explodedIndex !== null ? bombIndices : [],
    };
  },
};
