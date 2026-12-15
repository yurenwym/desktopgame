import {
  DEFAULT_DRINK_CONFIG,
  GAME_MAP,
  GAME_PLUGINS,
  HOT_ROSTER_GAMES,
  applyDrinkPenalties,
  generateRoomCode,
  makeId,
  syncGamePlayers,
  type ActiveGameMeta,
  type ChatMessage,
  type DrinkConfig,
  type DrinkEvent,
  type GameId,
  type PartyPlayer,
  type PartyRoomState,
  type PublicRoomSummary,
} from '@desktopgame/shared';

export interface InternalPartyRoom {
  code: string;
  title: string;
  isPublic: boolean;
  maxSeats: number;
  players: PartyPlayer[];
  chat: ChatMessage[];
  drinkConfig: DrinkConfig;
  drinkEvents: DrinkEvent[];
  activeGame: ActiveGameMeta | null;
  gameState: unknown | null;
  botTimer: ReturnType<typeof setTimeout> | null;
  lastActivity: number;
}

const BOT_NAMES = ['微醺阿呆', '骰盅老手', '造句大师', '酒桌狐狸', '冷静牌手', '夜猫子'];

export class PartyManager {
  private rooms = new Map<string, InternalPartyRoom>();
  private socketToMember = new Map<string, { code: string; playerId: string }>();
  private onBroadcast: (room: InternalPartyRoom, newDrinkEvents?: DrinkEvent[]) => void;

  constructor(onBroadcast: (room: InternalPartyRoom, newDrinkEvents?: DrinkEvent[]) => void) {
    this.onBroadcast = onBroadcast;
    // Periodic cleanup of abandoned empty rooms
    setInterval(() => this.cleanupStaleRooms(), 60_000).unref();
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getRoom(code: string): InternalPartyRoom | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  getPublicRooms(): PublicRoomSummary[] {
    const out: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const onlineHumans = room.players.filter((p) => !p.isBot && p.online);
      if (!room.isPublic || onlineHumans.length === 0) continue;
      const host = room.players.find((p) => p.isHost) || room.players[0];
      out.push({
        code: room.code,
        title: room.title,
        hostName: host?.name || '房主',
        playerCount: room.players.filter((p) => p.isBot || p.online).length,
        maxSeats: room.maxSeats,
        activeGameId: room.activeGame?.gameId ?? null,
        drinkEnabled: room.drinkConfig.enabled,
      });
    }
    return out;
  }

  toPublicState(room: InternalPartyRoom): PartyRoomState {
    return {
      code: room.code,
      title: room.title,
      isPublic: room.isPublic,
      maxSeats: room.maxSeats,
      players: room.players,
      chat: room.chat,
      drinkConfig: room.drinkConfig,
      drinkEvents: room.drinkEvents,
      activeGame: room.activeGame,
    };
  }

  projectGameForPlayer(room: InternalPartyRoom, playerId: string): unknown | null {
    if (!room.activeGame || room.gameState == null) return null;
    const plugin = GAME_PLUGINS[room.activeGame.gameId];
    return plugin ? plugin.projectForPlayer(room.gameState, playerId) : null;
  }

  createRoom(
    socketId: string,
    playerId: string,
    playerName: string,
    title?: string,
  ): InternalPartyRoom {
    this.detachSocket(socketId);
    let code = generateRoomCode(4);
    while (this.rooms.has(code)) {
      code = generateRoomCode(4);
    }
    const cleanName = (playerName || '桌友').trim().slice(0, 14) || '桌友';
    const room: InternalPartyRoom = {
      code,
      title: (title || `${cleanName}的聚会房`).trim().slice(0, 24),
      isPublic: false,
      maxSeats: 8,
      players: [
        {
          id: playerId,
          name: cleanName,
          seat: 0,
          isHost: true,
          isBot: false,
          online: true,
          rulesReady: false,
          drinkCount: 0,
        },
      ],
      chat: [
        {
          id: makeId('sys'),
          senderId: 'system',
          senderName: '系统',
          text: `${cleanName} 创建了派对房 ${code}`,
          isSystem: true,
          timestamp: Date.now(),
        },
      ],
      drinkConfig: { ...DEFAULT_DRINK_CONFIG },
      drinkEvents: [],
      activeGame: null,
      gameState: null,
      botTimer: null,
      lastActivity: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToMember.set(socketId, { code, playerId });
    return room;
  }

  joinRoom(
    socketId: string,
    rawCode: string,
    playerId: string,
    playerName: string,
  ): { room?: InternalPartyRoom; error?: string } {
    const code = rawCode.trim().toUpperCase();
    const room = this.rooms.get(code);
    if (!room) return { error: `找不到房间 ${code}，请确认房间号是否正确` };

    this.detachSocket(socketId);
    const cleanName = (playerName || '桌友').trim().slice(0, 14) || '桌友';
    const existing = room.players.find((p) => p.id === playerId);

    if (existing) {
      existing.online = true;
      existing.name = cleanName;
      this.socketToMember.set(socketId, { code, playerId });
      room.lastActivity = Date.now();
      this.ensureHost(room);
      this.onBroadcast(room);
      return { room };
    }

    if (room.players.length >= room.maxSeats) {
      return { error: '房间人数已满' };
    }

    const usedSeats = new Set(room.players.map((p) => p.seat));
    let openSeat = 0;
    while (usedSeats.has(openSeat) && openSeat < room.maxSeats) openSeat++;

    room.players.push({
      id: playerId,
      name: cleanName,
      seat: openSeat,
      isHost: false,
      isBot: false,
      online: true,
      rulesReady: false,
      drinkCount: 0,
    });
    room.players.sort((a, b) => a.seat - b.seat);
    this.pushSystemChat(room, `${cleanName} 加入了房间`);
    this.socketToMember.set(socketId, { code, playerId });
    room.lastActivity = Date.now();
    this.ensureHost(room);
    this.onBroadcast(room);
    return { room };
  }

  leaveRoom(socketId: string): void {
    const mapping = this.socketToMember.get(socketId);
    if (!mapping) return;
    this.socketToMember.delete(socketId);
    const room = this.rooms.get(mapping.code);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === mapping.playerId);
    if (idx >= 0) {
      const leaving = room.players[idx];
      if (room.activeGame) {
        // Keep in game roster as offline so they can reconnect seamlessly
        leaving.online = false;
        this.pushSystemChat(room, `${leaving.name} 暂时离开了房间`);
      } else {
        room.players.splice(idx, 1);
        this.pushSystemChat(room, `${leaving.name} 离开了房间`);
      }
      this.ensureHost(room);
      room.lastActivity = Date.now();
      this.onBroadcast(room);
    }
  }

  handleDisconnect(socketId: string): void {
    const mapping = this.socketToMember.get(socketId);
    if (!mapping) return;
    this.socketToMember.delete(socketId);
    const room = this.rooms.get(mapping.code);
    if (!room) return;

    const player = room.players.find((p) => p.id === mapping.playerId);
    if (player) {
      player.online = false;
      this.ensureHost(room);
      room.lastActivity = Date.now();
      this.onBroadcast(room);
    }
  }

  getMemberBySocket(socketId: string): { room: InternalPartyRoom; player: PartyPlayer } | null {
    const mapping = this.socketToMember.get(socketId);
    if (!mapping) return null;
    const room = this.rooms.get(mapping.code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === mapping.playerId);
    if (!player) return null;
    return { room, player };
  }

  updateSettings(
    socketId: string,
    patch: { title?: string; isPublic?: boolean; drinkConfig?: Partial<DrinkConfig> },
  ): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以修改房间设置' };

    if (typeof patch.title === 'string' && patch.title.trim()) {
      ctx.room.title = patch.title.trim().slice(0, 24);
    }
    if (typeof patch.isPublic === 'boolean') {
      ctx.room.isPublic = patch.isPublic;
    }
    if (patch.drinkConfig) {
      ctx.room.drinkConfig = {
        ...ctx.room.drinkConfig,
        ...patch.drinkConfig,
      };
    }
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return {};
  }

  moveSeat(socketId: string, seat: number): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (ctx.room.activeGame) return { error: '游戏进行中不能换座' };
    if (seat < 0 || seat >= ctx.room.maxSeats) return { error: '无效座位号' };
    if (ctx.room.players.some((p) => p.seat === seat)) return { error: '该座位已有人' };
    ctx.player.seat = seat;
    ctx.room.players.sort((a, b) => a.seat - b.seat);
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return {};
  }

  addBot(socketId: string): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以添加人机' };
    if (ctx.room.activeGame) return { error: '请先返回派对房再调整人数' };
    if (ctx.room.players.length >= ctx.room.maxSeats) return { error: '房间人数已满' };

    const usedSeats = new Set(ctx.room.players.map((p) => p.seat));
    let openSeat = 0;
    while (usedSeats.has(openSeat) && openSeat < ctx.room.maxSeats) openSeat++;

    const usedNames = new Set(ctx.room.players.map((p) => p.name));
    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) || `人机 ${ctx.room.players.filter((p) => p.isBot).length + 1}`;

    ctx.room.players.push({
      id: makeId('bot'),
      name: botName,
      seat: openSeat,
      isHost: false,
      isBot: true,
      online: true,
      rulesReady: true,
      drinkCount: 0,
    });
    ctx.room.players.sort((a, b) => a.seat - b.seat);
    this.pushSystemChat(ctx.room, `已添加人机：${botName}`);
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return {};
  }

  removeBot(socketId: string, botId: string): { error?: string } {
    return this.removeCustomPlayer(socketId, botId);
  }

  addCustomPlayer(
    socketId: string,
    rawName: string,
    asBot: boolean,
  ): { error?: string; pendingRestart?: boolean } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以添加自定义玩家' };

    const room = ctx.room;
    const gameMeta = room.activeGame ? GAME_MAP[room.activeGame.gameId] : null;
    const maxCap = Math.max(room.maxSeats, gameMeta?.maxPlayers ?? 12, 12);
    if (room.players.length >= maxCap) return { error: `最多支持 ${maxCap} 位玩家` };
    if (room.players.length >= room.maxSeats && room.maxSeats < 12) {
      room.maxSeats = Math.min(12, room.players.length + 1);
    }

    const cleanName = rawName.trim().slice(0, 14);
    if (!cleanName) return { error: '请输入玩家昵称' };

    const usedSeats = new Set(room.players.map((p) => p.seat));
    let openSeat = 0;
    while (usedSeats.has(openSeat)) openSeat++;

    const newPlayer: PartyPlayer = {
      id: makeId(asBot ? 'bot' : 'guest'),
      name: cleanName,
      seat: openSeat,
      isHost: false,
      isBot: Boolean(asBot),
      isGuest: !asBot,
      online: true,
      rulesReady: true,
      drinkCount: 0,
    };

    room.players.push(newPlayer);
    room.players.sort((a, b) => a.seat - b.seat);

    let pendingRestart = false;
    if (room.activeGame && room.gameState != null) {
      if (HOT_ROSTER_GAMES.has(room.activeGame.gameId)) {
        room.gameState = syncGamePlayers(
          room.activeGame.gameId,
          room.gameState,
          room.players.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot, isGuest: p.isGuest })),
        );
      } else {
        pendingRestart = true;
      }
    }

    this.pushSystemChat(
      room,
      `已添加${asBot ? '自定义人机' : '代管玩家'}：${cleanName}${pendingRestart ? '（重开本局或下局入座）' : ''}`,
    );
    room.lastActivity = Date.now();
    this.onBroadcast(room);
    return { pendingRestart };
  }

  renamePlayer(
    socketId: string,
    targetPlayerId: string,
    rawName: string,
  ): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    const cleanName = rawName.trim().slice(0, 14);
    if (!cleanName) return { error: '昵称不能为空' };

    const target = ctx.room.players.find((p) => p.id === targetPlayerId);
    if (!target) return { error: '找不到对应玩家' };

    const canEdit =
      target.id === ctx.player.id || (ctx.player.isHost && (target.isBot || target.isGuest));
    if (!canEdit) return { error: '只能修改自己的昵称，或由房主修改人机/代管玩家昵称' };

    const oldName = target.name;
    target.name = cleanName;

    if (ctx.room.activeGame && ctx.room.gameState != null) {
      ctx.room.gameState = syncGamePlayers(
        ctx.room.activeGame.gameId,
        ctx.room.gameState,
        ctx.room.players.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot, isGuest: p.isGuest })),
      );
    }

    if (oldName !== cleanName) {
      this.pushSystemChat(ctx.room, `${oldName} 已更名为 ${cleanName}`);
    }
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return {};
  }

  removeCustomPlayer(
    socketId: string,
    targetId: string,
  ): { error?: string; pendingRestart?: boolean } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以移除玩家' };
    const idx = ctx.room.players.findIndex(
      (p) => p.id === targetId && (p.isBot || p.isGuest),
    );
    if (idx < 0) return { error: '只能移除人机或代管玩家' };

    const [removed] = ctx.room.players.splice(idx, 1);
    let pendingRestart = false;
    if (ctx.room.activeGame && ctx.room.gameState != null) {
      if (HOT_ROSTER_GAMES.has(ctx.room.activeGame.gameId)) {
        ctx.room.gameState = syncGamePlayers(
          ctx.room.activeGame.gameId,
          ctx.room.gameState,
          ctx.room.players.map((p) => ({ id: p.id, name: p.name, isBot: p.isBot, isGuest: p.isGuest })),
        );
      } else {
        pendingRestart = true;
      }
    }

    this.pushSystemChat(ctx.room, `已移除：${removed.name}`);
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return { pendingRestart };
  }

  restartActiveGame(socketId: string): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以重开本局' };
    if (!ctx.room.activeGame) return { error: '当前没有正在进行的游戏' };

    const { gameId, options } = ctx.room.activeGame;
    return this.startGame(socketId, gameId, options, false);
  }

  sendChat(socketId: string, text: string): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    const clean = text.trim().slice(0, 120);
    if (!clean) return { error: '消息不能为空' };
    ctx.room.chat.push({
      id: makeId('msg'),
      senderId: ctx.player.id,
      senderName: ctx.player.name,
      text: clean,
      timestamp: Date.now(),
    });
    if (ctx.room.chat.length > 60) ctx.room.chat = ctx.room.chat.slice(-60);
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return {};
  }

  recordManualDrink(socketId: string, sips = 1): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    const safeSips = Math.max(1, Math.min(4, Math.round(sips)));
    const events = applyDrinkPenalties(
      ctx.room.players,
      [{ playerId: ctx.player.id, sips: safeSips, reason: '主动干杯' }],
      { ...ctx.room.drinkConfig, enabled: true },
    );
    ctx.room.drinkEvents = [...events, ...ctx.room.drinkEvents].slice(0, 30);
    this.pushSystemChat(
      ctx.room,
      `🍻 ${ctx.player.name} 举杯自饮（${events[0]?.label || `${safeSips} 口`}）`,
    );
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room, events);
    return {};
  }

  setRulesReady(socketId: string, ready: boolean): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    ctx.player.rulesReady = ready;
    ctx.room.lastActivity = Date.now();
    this.onBroadcast(ctx.room);
    return {};
  }

  startGame(
    socketId: string,
    gameId: GameId,
    options?: Record<string, unknown>,
    autoFillBots?: boolean,
  ): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以开启游戏' };

    const meta = GAME_MAP[gameId];
    const plugin = GAME_PLUGINS[gameId];
    if (!meta || !plugin) return { error: '未知游戏类型' };

    // Remove offline humans when starting fresh? Keep online humans + bots
    const room = ctx.room;
    this.clearBotTimer(room);

    // Optional bot fill to reach minPlayers
    if (autoFillBots && meta.supportsBot) {
      while (room.players.length < meta.minPlayers && room.players.length < room.maxSeats) {
        const usedSeats = new Set(room.players.map((p) => p.seat));
        let seat = 0;
        while (usedSeats.has(seat)) seat++;
        const usedNames = new Set(room.players.map((p) => p.name));
        const botName =
          BOT_NAMES.find((n) => !usedNames.has(n)) || `人机 ${room.players.filter((p) => p.isBot).length + 1}`;
        room.players.push({
          id: makeId('bot'),
          name: botName,
          seat,
          isHost: false,
          isBot: true,
          online: true,
          rulesReady: true,
          drinkCount: 0,
        });
      }
      room.players.sort((a, b) => a.seat - b.seat);
    }

    if (room.players.length < meta.minPlayers) {
      return { error: `《${meta.name}》至少需要 ${meta.minPlayers} 人` };
    }
    if (room.players.length > meta.maxPlayers) {
      return { error: `《${meta.name}》最多支持 ${meta.maxPlayers} 人` };
    }

    const participants = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
    }));

    for (const p of room.players) {
      p.rulesReady = p.isBot || p.id === ctx.player.id;
    }

    room.activeGame = {
      gameId,
      options: options || {},
      startedAt: Date.now(),
    };
    room.gameState = plugin.createInitialState(participants, {
      intensity: room.drinkConfig.intensity,
      ...(options || {}),
    });
    this.pushSystemChat(room, `🎮 房主开启了《${meta.name}》`);
    room.lastActivity = Date.now();
    this.onBroadcast(room);
    this.scheduleBotTurn(room);
    return {};
  }

  returnToParty(socketId: string): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    if (!ctx.player.isHost) return { error: '只有房主可以带大家返回派对房' };

    const room = ctx.room;
    this.clearBotTimer(room);
    room.activeGame = null;
    room.gameState = null;
    // Prune offline humans once back in lobby
    room.players = room.players.filter((p) => p.isBot || p.online);
    for (const p of room.players) p.rulesReady = false;
    this.pushSystemChat(room, '已回到派对房，可以切换下一款游戏');
    room.lastActivity = Date.now();
    this.onBroadcast(room);
    return {};
  }

  handleGameAction(
    socketId: string,
    action: Record<string, unknown>,
  ): { error?: string } {
    const ctx = this.getMemberBySocket(socketId);
    if (!ctx) return { error: '未加入房间' };
    const { room, player } = ctx;
    if (!room.activeGame || room.gameState == null) {
      return { error: '当前没有正在进行的游戏' };
    }

    const plugin = GAME_PLUGINS[room.activeGame.gameId];
    if (!plugin) return { error: '游戏插件未加载' };

    // Allow host to act on behalf of host-managed offline guest players in hot-roster drinking games
    let effectivePlayerId = player.id;
    if (player.isHost && HOT_ROSTER_GAMES.has(room.activeGame.gameId)) {
      const explicitGuestId =
        typeof action._guestActorId === 'string' ? action._guestActorId : null;
      if (explicitGuestId && room.players.some((p) => p.id === explicitGuestId && p.isGuest)) {
        effectivePlayerId = explicitGuestId;
      } else {
        const st = room.gameState as { players?: Array<{ id: string }>; turnIndex?: number };
        const turnPlayerId = st.players?.[st.turnIndex ?? 0]?.id;
        if (turnPlayerId && room.players.some((p) => p.id === turnPlayerId && p.isGuest)) {
          effectivePlayerId = turnPlayerId;
        }
      }
    }

    const result = plugin.applyAction(room.gameState, effectivePlayerId, action);
    if (result.error) return { error: result.error };

    room.gameState = result.state;
    const newDrinkEvents = applyDrinkPenalties(
      room.players,
      result.drinkPenalties || [],
      room.drinkConfig,
    );
    if (newDrinkEvents.length > 0) {
      room.drinkEvents = [...newDrinkEvents, ...room.drinkEvents].slice(0, 30);
    }

    room.lastActivity = Date.now();
    this.onBroadcast(room, newDrinkEvents);
    this.scheduleBotTurn(room);
    return {};
  }

  private scheduleBotTurn(room: InternalPartyRoom): void {
    this.clearBotTimer(room);
    if (!room.activeGame || room.gameState == null) return;
    const plugin = GAME_PLUGINS[room.activeGame.gameId];
    if (!plugin?.getBotAction) return;

    const bots = room.players.filter((p) => p.isBot);
    if (bots.length === 0) return;

    // Find any bot with a pending action
    let actingBot: PartyPlayer | null = null;
    let botAction: Record<string, unknown> | null = null;
    for (const bot of bots) {
      const act = plugin.getBotAction(room.gameState, bot.id);
      if (act) {
        actingBot = bot;
        botAction = act;
        break;
      }
    }
    if (!actingBot || !botAction) return;

    const botId = actingBot.id;
    const delay = 750 + Math.floor(Math.random() * 500);
    room.botTimer = setTimeout(() => {
      room.botTimer = null;
      if (!room.activeGame || room.gameState == null) return;
      const freshPlugin = GAME_PLUGINS[room.activeGame.gameId];
      if (!freshPlugin?.getBotAction) return;
      const freshAction = freshPlugin.getBotAction(room.gameState, botId);
      if (!freshAction) return;

      const res = freshPlugin.applyAction(room.gameState, botId, freshAction);
      if (res.error) return;
      room.gameState = res.state;
      const newDrinkEvents = applyDrinkPenalties(
        room.players,
        res.drinkPenalties || [],
        room.drinkConfig,
      );
      if (newDrinkEvents.length > 0) {
        room.drinkEvents = [...newDrinkEvents, ...room.drinkEvents].slice(0, 30);
      }
      room.lastActivity = Date.now();
      this.onBroadcast(room, newDrinkEvents);
      this.scheduleBotTurn(room);
    }, delay);
  }

  private clearBotTimer(room: InternalPartyRoom): void {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = null;
    }
  }

  private ensureHost(room: InternalPartyRoom): void {
    const currentHost = room.players.find((p) => p.isHost && !p.isBot && p.online);
    if (currentHost) return;
    for (const p of room.players) p.isHost = false;
    const nextHost =
      room.players.find((p) => !p.isBot && p.online) || room.players.find((p) => !p.isBot);
    if (nextHost) {
      nextHost.isHost = true;
    }
  }

  private pushSystemChat(room: InternalPartyRoom, text: string): void {
    room.chat.push({
      id: makeId('sys'),
      senderId: 'system',
      senderName: '系统',
      text,
      isSystem: true,
      timestamp: Date.now(),
    });
    if (room.chat.length > 60) room.chat = room.chat.slice(-60);
  }

  private detachSocket(socketId: string): void {
    if (this.socketToMember.has(socketId)) {
      this.leaveRoom(socketId);
    }
  }

  private cleanupStaleRooms(): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const hasOnlineHuman = room.players.some((p) => !p.isBot && p.online);
      const ttl = hasOnlineHuman ? 4 * 60 * 60_000 : 20 * 60_000;
      if (now - room.lastActivity > ttl) {
        this.clearBotTimer(room);
        this.rooms.delete(code);
      }
    }
  }
}
