import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import type { DrinkConfig, DrinkEvent, GameId } from '@desktopgame/shared';
import { PartyManager, type InternalPartyRoom } from './party-manager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json());

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
  pingInterval: 15_000,
  pingTimeout: 25_000,
});

// Track playerId <-> sockets for personalized state projection
const roomSockets = new Map<string, Map<string, string>>(); // code -> (socketId -> playerId)

function broadcastRoom(room: InternalPartyRoom, newDrinkEvents?: DrinkEvent[]): void {
  const pubState = partyManager.toPublicState(room);
  io.to(room.code).emit('party:state', pubState);

  if (newDrinkEvents && newDrinkEvents.length > 0) {
    io.to(room.code).emit('party:drinkEvents', newDrinkEvents);
  }

  const socketsMap = roomSockets.get(room.code);
  if (!socketsMap) return;

  if (room.activeGame && room.gameState != null) {
    for (const [socketId, playerId] of socketsMap.entries()) {
      const view = partyManager.projectGameForPlayer(room, playerId);
      io.to(socketId).emit('game:state', {
        gameId: room.activeGame.gameId,
        view,
      });
    }
  } else {
    io.to(room.code).emit('game:state', null);
  }
}

const partyManager = new PartyManager(broadcastRoom);

function registerSocketInRoom(code: string, socketId: string, playerId: string) {
  // Remove from any previous room mapping
  for (const [oldCode, map] of roomSockets.entries()) {
    if (map.has(socketId)) {
      map.delete(socketId);
      if (map.size === 0) roomSockets.delete(oldCode);
    }
  }
  let map = roomSockets.get(code);
  if (!map) {
    map = new Map();
    roomSockets.set(code, map);
  }
  map.set(socketId, playerId);
}

function unregisterSocket(socketId: string) {
  for (const [code, map] of roomSockets.entries()) {
    if (map.has(socketId)) {
      map.delete(socketId);
      if (map.size === 0) roomSockets.delete(code);
    }
  }
}

// REST Endpoints
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: 'juyiju-desktopgame',
    rooms: partyManager.getRoomCount(),
    uptimeSec: Math.round(process.uptime()),
  });
});

app.get('/api/party/public', (_req, res) => {
  res.json({ rooms: partyManager.getPublicRooms() });
});

app.get('/api/party/:code', (req, res) => {
  const room = partyManager.getRoom(req.params.code);
  if (!room) {
    res.status(404).json({ ok: false, error: '房间不存在' });
    return;
  }
  res.json({
    ok: true,
    code: room.code,
    title: room.title,
    playerCount: room.players.length,
    activeGameId: room.activeGame?.gameId ?? null,
  });
});

// Socket.IO Handlers
io.on('connection', (socket) => {
  socket.on(
    'party:create',
    (
      payload: { playerId: string; playerName: string; title?: string },
      ack?: (res: unknown) => void,
    ) => {
      if (!payload?.playerId) {
        ack?.({ ok: false, error: '缺少玩家标识' });
        return;
      }
      const room = partyManager.createRoom(socket.id, payload.playerId, payload.playerName, payload.title);
      socket.join(room.code);
      registerSocketInRoom(room.code, socket.id, payload.playerId);
      broadcastRoom(room);
      ack?.({ ok: true, code: room.code, state: partyManager.toPublicState(room) });
    },
  );

  socket.on(
    'party:join',
    (
      payload: { code: string; playerId: string; playerName: string },
      ack?: (res: unknown) => void,
    ) => {
      if (!payload?.code || !payload?.playerId) {
        ack?.({ ok: false, error: '请输入有效的房间号' });
        return;
      }
      const { room, error } = partyManager.joinRoom(
        socket.id,
        payload.code,
        payload.playerId,
        payload.playerName,
      );
      if (error || !room) {
        ack?.({ ok: false, error: error || '加入失败' });
        return;
      }
      socket.join(room.code);
      registerSocketInRoom(room.code, socket.id, payload.playerId);
      broadcastRoom(room);
      ack?.({
        ok: true,
        code: room.code,
        state: partyManager.toPublicState(room),
        game: room.activeGame
          ? {
              gameId: room.activeGame.gameId,
              view: partyManager.projectGameForPlayer(room, payload.playerId),
            }
          : null,
      });
    },
  );

  socket.on('party:leave', (ack?: (res: unknown) => void) => {
    const member = partyManager.getMemberBySocket(socket.id);
    if (member) socket.leave(member.room.code);
    unregisterSocket(socket.id);
    partyManager.leaveRoom(socket.id);
    ack?.({ ok: true });
  });

  socket.on(
    'party:settings',
    (
      patch: { title?: string; isPublic?: boolean; drinkConfig?: Partial<DrinkConfig> },
      ack?: (res: unknown) => void,
    ) => {
      const res = partyManager.updateSettings(socket.id, patch);
      ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
    },
  );

  socket.on('party:moveSeat', (payload: { seat: number }, ack?: (res: unknown) => void) => {
    const res = partyManager.moveSeat(socket.id, payload?.seat);
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on('party:addBot', (ack?: (res: unknown) => void) => {
    const res = partyManager.addBot(socket.id);
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on('party:removeBot', (payload: { botId: string }, ack?: (res: unknown) => void) => {
    const res = partyManager.removeBot(socket.id, payload?.botId);
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on(
    'party:addCustomPlayer',
    (payload: { name: string; asBot?: boolean }, ack?: (res: unknown) => void) => {
      const res = partyManager.addCustomPlayer(socket.id, payload?.name || '', Boolean(payload?.asBot));
      ack?.(
        res.error
          ? { ok: false, error: res.error }
          : { ok: true, pendingRestart: Boolean(res.pendingRestart) },
      );
    },
  );

  socket.on(
    'party:renamePlayer',
    (payload: { playerId: string; name: string }, ack?: (res: unknown) => void) => {
      const res = partyManager.renamePlayer(socket.id, payload?.playerId || '', payload?.name || '');
      ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
    },
  );

  socket.on(
    'party:removeCustomPlayer',
    (payload: { playerId: string }, ack?: (res: unknown) => void) => {
      const res = partyManager.removeCustomPlayer(socket.id, payload?.playerId || '');
      ack?.(
        res.error
          ? { ok: false, error: res.error }
          : { ok: true, pendingRestart: Boolean(res.pendingRestart) },
      );
    },
  );

  socket.on('party:restartGame', (ack?: (res: unknown) => void) => {
    const res = partyManager.restartActiveGame(socket.id);
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on('party:chat', (payload: { text: string }, ack?: (res: unknown) => void) => {
    const res = partyManager.sendChat(socket.id, payload?.text || '');
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on('party:cheers', (payload: { sips?: number }, ack?: (res: unknown) => void) => {
    const res = partyManager.recordManualDrink(socket.id, payload?.sips ?? 1);
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on('party:rulesReady', (payload: { ready: boolean }, ack?: (res: unknown) => void) => {
    const res = partyManager.setRulesReady(socket.id, Boolean(payload?.ready));
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on(
    'party:startGame',
    (
      payload: { gameId: GameId; options?: Record<string, unknown>; autoFillBots?: boolean },
      ack?: (res: unknown) => void,
    ) => {
      const res = partyManager.startGame(
        socket.id,
        payload.gameId,
        payload.options,
        payload.autoFillBots,
      );
      ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
    },
  );

  socket.on('party:returnToParty', (ack?: (res: unknown) => void) => {
    const res = partyManager.returnToParty(socket.id);
    ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
  });

  socket.on(
    'game:action',
    (action: Record<string, unknown>, ack?: (res: unknown) => void) => {
      const res = partyManager.handleGameAction(socket.id, action);
      ack?.(res.error ? { ok: false, error: res.error } : { ok: true });
    },
  );

  socket.on('disconnect', () => {
    unregisterSocket(socket.id);
    partyManager.handleDisconnect(socket.id);
  });
});

// Serve built SPA in production if apps/web/dist exists
const webDistPath = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(webDistPath)) {
  app.use(
    express.static(webDistPath, {
      maxAge: '1y',
      immutable: true,
      setHeaders(res, filePath) {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-store');
        }
      },
    }),
  );
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(webDistPath, 'index.html'));
  });
}

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[聚一局 Server] listening on http://0.0.0.0:${PORT}`);
});
