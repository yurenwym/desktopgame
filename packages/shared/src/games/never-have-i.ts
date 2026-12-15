import type { GameActionResult, GamePlayer, GamePlugin } from '../types.js';
import { shuffle } from '../rng.js';

export type PromptMode = 'never' | 'most-likely';
export type PromptDeckKey = 'friends' | 'daily' | 'love' | 'work';

export const PROMPT_DECK_LABELS: Record<PromptDeckKey, string> = {
  friends: '朋友聚会',
  daily: '日常松弛',
  love: '情感微醺',
  work: '打工上学',
};

export const NEVER_HAVE_I_PROMPTS: Record<PromptDeckKey, string[]> = {
  friends: [
    '我从来没有在聚会中途偷偷溜回家过',
    '我从来没有喝完酒给不该发消息的人发过微信',
    '我从来没有在KTV抢过别人麦还唱跑调',
    '我从来没有假装手机没电来躲避聚会或电话',
    '我从来没有在朋友家借宿却把人家闹钟按掉睡过头',
    '我从来没有和朋友约定健身结果只去了一次',
    '我从来没有在合照时专门只P自己不P别人',
    '我从来没有嘴上说“我就喝一杯”结果喝到散场',
    '我从来没有因为嘴馋半夜三点点过烧烤外卖',
    '我从来没有把朋友的秘密不小心说漏嘴过',
    '我从来没有在桌游局里靠瞎编规则糊弄过新手',
    '我从来没有跟朋友出门旅游结果全程靠对方做攻略',
  ],
  daily: [
    '我从来没有连续三天没出门全靠外卖续命',
    '我从来没有在电梯里不小心放过屁还假装淡定',
    '我从来没有把洗发水当沐浴露（或反过来）用过',
    '我从来没有对着空气或者镜子演过吵架戏',
    '我从来没有发完朋友圈十分钟内后悔删掉过',
    '我从来没有买过一样很贵的东西却拆封后吃灰至今',
    '我从来没有在电影院看电影睡着过',
    '我从来没有忘记别人名字只能全程喊“哎/哥们/宝”',
    '我从来没有一边刷手机一边把手机掉砸在自己脸上',
    '我从来没有为了凑满减买过一堆完全不需要的东西',
    '我从来没有定过五个闹钟但一个都没听见',
    '我从来没有在公共场合戴着耳机却忘了插紧/连蓝牙',
  ],
  love: [
    '我从来没有偷偷视奸过前任或暗恋对象的社交主页',
    '我从来没有因为吃醋嘴上说“没事”心里气到睡不着',
    '我从来没有把发给对象的撒娇消息错发到群里',
    '我从来没有一见钟情过但不好意思开口要联系方式',
    '我从来没有在KTV点一首苦情歌边唱边代入自己',
    '我从来没有为某个人学过一道菜或一项新技能',
    '我从来没有凌晨两点还在和心动的人打字聊天',
    '我从来没有在朋友圈发过仅一人可见的动态',
    '我从来没有因为太害羞故意对喜欢的人装冷漠',
    '我从来没有在相亲或约会中途想找借口提前撤退',
  ],
  work: [
    '我从来没有在开线上会议时一边开着麦/忘关麦摸鱼',
    '我从来没有在微信群里把吐槽老板/老师的话差点发错群',
    '我从来没有临近截止日期前两小时才开始疯狂赶工',
    '我从来没有假装生病请过一天假只为了在家躺平',
    '我从来没有在上班/上课时偷偷逛购物网站下单',
    '我从来没有对着电脑发呆二十分钟假装在认真思考',
    '我从来没有把“收到”回复完就立刻彻底忘了这件事',
    '我从来没有说过“干完这个月就离职”结果又干了一年',
    '我从来没有在周日晚上十一点陷入深深的周一焦虑',
    '我从来没有在同事/同学问“这题/需求简单吧”时强颜欢笑',
  ],
};

export const MOST_LIKELY_PROMPTS: Record<PromptDeckKey, string[]> = {
  friends: [
    '在场谁最可能喝两杯就开始讲人生大道理？',
    '在场谁最可能下次聚会迟到超过半小时？',
    '在场谁最可能喝微醺后疯狂给朋友点外卖/买单？',
    '在场谁最可能在旅行时把身份证或充电宝弄丢？',
    '在场谁最可能嘴上说早睡结果凌晨三点还在群里发梗图？',
    '在场谁最可能玩真心话时编出一个比真的还像的故事？',
    '在场谁最可能突然某天一声不吭跑去环球旅行？',
    '在场谁最可能成为大家朋友圈里第一个暴富的人？',
    '在场谁最可能在鬼屋里叫得比工作人员还大声？',
    '在场谁最可能买彩票中大奖后第一件事是先辞职？',
  ],
  daily: [
    '在场谁最可能点外卖纠结四十分钟最后还是点了老三样？',
    '在场谁最可能手机常年电量低于 15% 却毫不慌张？',
    '在场谁最可能在超市试吃区吃出半顿晚饭？',
    '在场谁最可能收藏了 500 个教程但一个都没点开练过？',
    '在场谁最可能看喜剧片笑到拍旁边人大腿？',
    '在场谁最可能周末一觉睡到下午三点才吃第一顿饭？',
    '在场谁最可能被网红店种草排队两小时结果说“也就那样”？',
    '在场谁最可能家里囤了一堆快递拆到忘记里面是什么？',
  ],
  love: [
    '在场谁最可能表面高冷其实谈起恋爱超级黏人？',
    '在场谁最可能帮朋友出恋爱主意一套套，轮到自己就卡壳？',
    '在场谁最可能因为对方声音好听或字好看就心动？',
    '在场谁最可能纪念日记得比谁都清楚，仪式感拉满？',
    '在场谁最可能吵架时气势汹汹但三分钟就被一顿美食哄好？',
    '在场谁最可能偷偷写过很文艺的备忘录从不给人看？',
    '在场谁最可能在婚礼上比新人哭得还早？',
    '在场谁最可能最晚回复暧昧对象消息只为“显得不那么急”？',
  ],
  work: [
    '在场谁最可能工位/书桌最整洁像样板间？',
    '在场谁最可能在会议上微笑点头但其实一句没听进去？',
    '在场谁最可能成为下班踩点打卡的世界冠军？',
    '在场谁最可能一边吐槽工作一边把活干得最漂亮？',
    '在场谁最可能靠一杯冰美式续命撑过整个下午？',
    '在场谁最可能副业比主业还先火起来？',
    '在场谁最可能发工作消息前反复修改十遍标点符号？',
    '在场谁最可能退休后依然是小区棋牌室的绝对核心？',
  ],
};

export interface NeverHaveIState {
  players: GamePlayer[];
  mode: PromptMode;
  selectedDecks: PromptDeckKey[];
  queue: string[];
  currentPrompt: string;
  round: number;
  confessedIds: string[]; // for 'never' mode
  passedIds: string[]; // for 'never' mode
  votes: Record<string, string>; // voterId -> targetId for 'most-likely'
  revealed: boolean;
  topTargets: string[];
  customPrompts: string[];
  lastMessage: string;
}

export interface NeverHaveIView extends Omit<NeverHaveIState, 'queue' | 'votes'> {
  remainingCount: number;
  votedPlayerIds: string[];
  myVote: string | null;
  voteCounts: Record<string, number> | null; // revealed only after reveal
  votesDetail: Record<string, string> | null;
}

export type NeverHaveIAction =
  | { type: 'setMode'; mode: PromptMode }
  | { type: 'toggleDeck'; deck: PromptDeckKey }
  | { type: 'confess'; didIt: boolean }
  | { type: 'vote'; targetId: string }
  | { type: 'reveal' }
  | { type: 'nextPrompt' }
  | { type: 'addCustomPrompt'; text: string };

function buildQueue(mode: PromptMode, decks: PromptDeckKey[], customPrompts: string[]): string[] {
  const bank = mode === 'never' ? NEVER_HAVE_I_PROMPTS : MOST_LIKELY_PROMPTS;
  const activeDecks = decks.length > 0 ? decks : (['friends'] as PromptDeckKey[]);
  const list: string[] = [...customPrompts];
  for (const d of activeDecks) {
    list.push(...(bank[d] || []));
  }
  return shuffle(list);
}

export const neverHaveIPlugin: GamePlugin<NeverHaveIState, NeverHaveIView, NeverHaveIAction> = {
  id: 'never-have-i',

  createInitialState(players, options) {
    const mode = (options?.mode as PromptMode) || 'never';
    const selectedDecks: PromptDeckKey[] = ['friends', 'daily', 'love'];
    const queue = buildQueue(mode, selectedDecks, []);
    const first = queue.pop() || '我从来没有在聚会中途偷偷溜走过';
    const safePlayers = players.length > 0 ? players : [{ id: 'local', name: '桌友', isBot: false }];
    return {
      players: safePlayers,
      mode,
      selectedDecks,
      queue,
      currentPrompt: first,
      round: 1,
      confessedIds: [],
      passedIds: [],
      votes: {},
      revealed: false,
      topTargets: [],
      customPrompts: [],
      lastMessage: mode === 'never' ? '做过的人诚实点「我做过」小酌一口' : '选出你心中最符合描述的那位朋友',
    };
  },

  applyAction(state, playerId, action): GameActionResult<NeverHaveIState> {
    const next = structuredClone(state);
    const actor = next.players.find((p) => p.id === playerId) || next.players[0];

    if (action.type === 'setMode') {
      next.mode = action.mode;
      next.queue = buildQueue(next.mode, next.selectedDecks, next.customPrompts);
      next.currentPrompt = next.queue.pop() || '';
      next.confessedIds = [];
      next.passedIds = [];
      next.votes = {};
      next.revealed = false;
      next.topTargets = [];
      next.round = 1;
      next.lastMessage =
        action.mode === 'never' ? '已切换为「我有你没有」' : '已切换为「谁最可能」匿名投票';
      return { state: next };
    }

    if (action.type === 'toggleDeck') {
      const exists = next.selectedDecks.includes(action.deck);
      if (exists && next.selectedDecks.length === 1) {
        return { state, error: '至少保留一个题库' };
      }
      next.selectedDecks = exists
        ? next.selectedDecks.filter((d) => d !== action.deck)
        : [...next.selectedDecks, action.deck];
      next.queue = buildQueue(next.mode, next.selectedDecks, next.customPrompts);
      next.lastMessage = `已更新题库（共 ${next.queue.length} 题待抽）`;
      return { state: next };
    }

    if (action.type === 'addCustomPrompt') {
      const text = action.text.trim();
      if (!text) return { state, error: '题目不能为空' };
      const clipped = text.slice(0, 60);
      next.customPrompts.push(clipped);
      next.currentPrompt = clipped;
      next.confessedIds = [];
      next.passedIds = [];
      next.votes = {};
      next.revealed = false;
      next.topTargets = [];
      next.lastMessage = `${actor?.name || '玩家'} 现场出了一道自定义题目`;
      return { state: next };
    }

    if (action.type === 'nextPrompt') {
      if (next.queue.length === 0) {
        next.queue = buildQueue(next.mode, next.selectedDecks, next.customPrompts);
      }
      next.currentPrompt = next.queue.pop() || '';
      next.round += 1;
      next.confessedIds = [];
      next.passedIds = [];
      next.votes = {};
      next.revealed = false;
      next.topTargets = [];
      next.lastMessage = `第 ${next.round} 题已翻开`;
      return { state: next };
    }

    if (action.type === 'confess') {
      if (next.mode !== 'never') return { state, error: '当前为「谁最可能」模式' };
      const pid = actor?.id || playerId;
      next.confessedIds = next.confessedIds.filter((id) => id !== pid);
      next.passedIds = next.passedIds.filter((id) => id !== pid);
      if (action.didIt) {
        next.confessedIds.push(pid);
        next.lastMessage = `${actor?.name || '玩家'} 诚实认领「我做过」`;
        return {
          state: next,
          drinkPenalties: [{ playerId: pid, sips: 1, reason: `我有你没有中招：${next.currentPrompt.slice(0, 14)}…` }],
        };
      } else {
        next.passedIds.push(pid);
        next.lastMessage = `${actor?.name || '玩家'} 表示没做过`;
        return { state: next };
      }
    }

    if (action.type === 'vote') {
      if (next.mode !== 'most-likely') return { state, error: '当前为「我有你没有」模式' };
      if (next.revealed) return { state, error: '本题已开票，请切下一题' };
      if (!next.players.some((p) => p.id === action.targetId)) {
        return { state, error: '无效的投票对象' };
      }
      const voterId = actor?.id || playerId;
      next.votes[voterId] = action.targetId;
      const votedCount = Object.keys(next.votes).length;
      next.lastMessage = `已有 ${votedCount}/${next.players.length} 人完成匿名投票`;

      if (votedCount >= next.players.length) {
        return settleMostLikely(next);
      }
      return { state: next };
    }

    if (action.type === 'reveal') {
      if (next.mode !== 'most-likely') return { state, error: '当前模式无需开票' };
      if (next.revealed) return { state };
      return settleMostLikely(next);
    }

    return { state, error: '未知操作' };
  },

  projectForPlayer(state, playerId): NeverHaveIView {
    const { queue, votes, ...rest } = state;
    let voteCounts: Record<string, number> | null = null;
    if (state.revealed) {
      voteCounts = {};
      for (const targetId of Object.values(votes)) {
        voteCounts[targetId] = (voteCounts[targetId] || 0) + 1;
      }
    }
    return {
      ...rest,
      remainingCount: queue.length,
      votedPlayerIds: Object.keys(votes),
      myVote: votes[playerId] || null,
      voteCounts,
      votesDetail: state.revealed ? votes : null,
    };
  },
};

function settleMostLikely(state: NeverHaveIState): GameActionResult<NeverHaveIState> {
  const counts: Record<string, number> = {};
  for (const targetId of Object.values(state.votes)) {
    counts[targetId] = (counts[targetId] || 0) + 1;
  }
  const maxVotes = Math.max(0, ...Object.values(counts));
  const winners =
    maxVotes > 0 ? Object.keys(counts).filter((pid) => counts[pid] === maxVotes) : [];

  state.revealed = true;
  state.topTargets = winners;

  if (winners.length === 0) {
    state.lastMessage = '本轮无人投票，直接切下一题吧';
    return { state };
  }

  const names = winners
    .map((id) => state.players.find((p) => p.id === id)?.name || id)
    .join('、');
  state.lastMessage = `开票！${names} 获得最高 ${maxVotes} 票成为本轮票王`;

  return {
    state,
    drinkPenalties: winners.map((pid) => ({
      playerId: pid,
      sips: 2,
      reason: `「谁最可能」票王（${maxVotes} 票）`,
    })),
  };
}
