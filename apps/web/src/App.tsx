import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Compass, Gamepad2, Smartphone, User } from 'lucide-react';
import {
  GAME_MAP,
  type DrinkConfig,
  type DrinkEvent,
  type GameId,
  type PartyRoomState,
} from '@desktopgame/shared';
import { applyTheme, loadProfile, saveProfile, type UserProfile } from './lib/identity';
import { emitAck, getSocket } from './lib/socket';
import { playTone, type SoundTone } from './lib/sound';
import { HallView } from './views/HallView';
import { PublicRoomsView } from './views/PublicRoomsView';
import { ProfileView } from './views/ProfileView';
import { PartyRoomView } from './views/PartyRoomView';
import { LocalModeView } from './views/LocalModeView';
import { PartyBar } from './components/PartyBar';
import { RulesBar } from './components/RulesDrawer';
import { DrinkBoardModal, DrinkToastBanner } from './components/DrinkBoard';
import { PlayerManagerModal } from './components/PlayerManagerModal';
import { QrModal } from './components/QrModal';

// Per-game lazy code splitting (keeps initial hall load super fast)
const MissCardView = lazy(() =>
  import('./views/games/MissCardView').then((m) => ({ default: m.MissCardView })),
);
const LiarsDiceView = lazy(() =>
  import('./views/games/LiarsDiceView').then((m) => ({ default: m.LiarsDiceView })),
);
const BombRouletteView = lazy(() =>
  import('./views/games/BombRouletteView').then((m) => ({ default: m.BombRouletteView })),
);
const NeverHaveIView = lazy(() =>
  import('./views/games/NeverHaveIView').then((m) => ({ default: m.NeverHaveIView })),
);
const ColorClashView = lazy(() =>
  import('./views/games/ColorClashView').then((m) => ({ default: m.ColorClashView })),
);
const LiarsTavernView = lazy(() =>
  import('./views/games/LiarsTavernView').then((m) => ({ default: m.LiarsTavernView })),
);
const WordMahjongView = lazy(() =>
  import('./views/games/WordMahjongView').then((m) => ({ default: m.WordMahjongView })),
);
const DouNiuView = lazy(() =>
  import('./views/games/DouNiuView').then((m) => ({ default: m.DouNiuView })),
);
const TexasHoldemView = lazy(() =>
  import('./views/games/TexasHoldemView').then((m) => ({ default: m.TexasHoldemView })),
);

type NavTab = 'hall' | 'public' | 'local' | 'me';

export function App() {
  const [profile, setProfile] = useState<UserProfile>(() => {
    const p = loadProfile();
    applyTheme(p.theme);
    return p;
  });

  const [tab, setTab] = useState<NavTab>('hall');
  const [localGameId, setLocalGameId] = useState<GameId | null>(null);
  const [room, setRoom] = useState<PartyRoomState | null>(null);
  const [gameBundle, setGameBundle] = useState<{ gameId: GameId; view: unknown } | null>(null);

  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [drinkToasts, setDrinkToasts] = useState<DrinkEvent[]>([]);
  const [showQr, setShowQr] = useState(false);
  const [showDrinkBoard, setShowDrinkBoard] = useState(false);
  const [showPlayerManager, setShowPlayerManager] = useState(false);
  const [pendingRestart, setPendingRestart] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const notifyError = useCallback((msg: string) => {
    setErrorToast(msg);
    setTimeout(() => setErrorToast((curr) => (curr === msg ? null : curr)), 2800);
  }, []);

  const triggerTone = useCallback(
    (type: SoundTone) => {
      playTone(type, profile.soundEnabled, profile.hapticsEnabled);
    },
    [profile.hapticsEnabled, profile.soundEnabled],
  );

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      if (patch.theme) applyTheme(patch.theme);
      return next;
    });
  }, []);

  const setUrlParty = (code: string | null) => {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('party', code);
      url.searchParams.delete('local');
    } else {
      url.searchParams.delete('party');
    }
    window.history.replaceState({}, '', url.toString());
  };

  const joinParty = useCallback(
    async (code: string) => {
      const res = await emitAck<{
        ok: boolean;
        error?: string;
        code?: string;
        state?: PartyRoomState;
        game?: { gameId: GameId; view: unknown } | null;
      }>('party:join', {
        code,
        playerId: profile.playerId,
        playerName: profile.name,
      });

      if (!res.ok || !res.state) {
        notifyError(res.error || '加入房间失败');
        if (profile.lastRoomCode === code) {
          updateProfile({ lastRoomCode: null });
        }
        setUrlParty(null);
        return;
      }

      setRoom(res.state);
      setGameBundle(res.game || null);
      updateProfile({ lastRoomCode: res.state.code });
      setUrlParty(res.state.code);
      triggerTone('tap');
    },
    [notifyError, profile.lastRoomCode, profile.name, profile.playerId, triggerTone, updateProfile],
  );

  const createParty = useCallback(
    async (autoStartGameId?: GameId) => {
      const res = await emitAck<{
        ok: boolean;
        error?: string;
        code?: string;
        state?: PartyRoomState;
      }>('party:create', {
        playerId: profile.playerId,
        playerName: profile.name,
      });

      if (!res.ok || !res.state) {
        notifyError(res.error || '创建房间失败');
        return;
      }

      setRoom(res.state);
      setGameBundle(null);
      updateProfile({ lastRoomCode: res.state.code });
      setUrlParty(res.state.code);
      triggerTone('tap');

      if (autoStartGameId) {
        const meta = GAME_MAP[autoStartGameId];
        if (meta && (meta.minPlayers <= 1 || meta.supportsBot)) {
          await emitAck('party:startGame', {
            gameId: autoStartGameId,
            autoFillBots: true,
          });
        }
      }
    },
    [notifyError, profile.name, profile.playerId, triggerTone, updateProfile],
  );

  // Socket event bindings & URL deep-link auto-join
  useEffect(() => {
    const socket = getSocket();

    const onPartyState = (nextRoom: PartyRoomState) => {
      setRoom(nextRoom);
      if (!nextRoom.activeGame) setGameBundle(null);
    };

    const onGameState = (bundle: { gameId: GameId; view: unknown } | null) => {
      setGameBundle(bundle);
    };

    const onDrinkEvents = (events: DrinkEvent[]) => {
      if (events.length > 0) {
        const isWheelSpin = events.some(
          (e) => e.reason.includes('转盘') || e.reason.includes('踩雷'),
        );
        const show = () => {
          setDrinkToasts(events);
          playTone('clink', profile.soundEnabled, profile.hapticsEnabled);
          setTimeout(() => setDrinkToasts([]), 3200);
        };
        if (isWheelSpin) {
          setTimeout(show, 2900);
        } else {
          show();
        }
      }
    };

    socket.on('party:state', onPartyState);
    socket.on('game:state', onGameState);
    socket.on('party:drinkEvents', onDrinkEvents);

    const params = new URLSearchParams(window.location.search);
    const partyParam = params.get('party');
    const localParam = params.get('local') as GameId | null;
    if (partyParam) {
      joinParty(partyParam);
    } else if (localParam && GAME_MAP[localParam]?.supportsOffline) {
      setTab('local');
      setLocalGameId(localParam);
    }

    return () => {
      socket.off('party:state', onPartyState);
      socket.off('game:state', onGameState);
      socket.off('party:drinkEvents', onDrinkEvents);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLeaveParty = async () => {
    await emitAck('party:leave');
    setRoom(null);
    setGameBundle(null);
    setUrlParty(null);
    setTab('hall');
  };

  const dispatchGameAction = async (action: Record<string, unknown>) => {
    const res = await emitAck('game:action', action);
    if (!res.ok && res.error) notifyError(res.error);
  };

  const me = room?.players.find((p) => p.id === profile.playerId);
  const isHost = Boolean(me?.isHost);

  return (
    <div className="min-h-dvh">
      {/* Error Toast */}
      {errorToast && (
        <div className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-xl bg-[var(--danger)] px-4 py-2 text-xs font-medium text-white shadow-lg">
          {errorToast}
        </div>
      )}

      {/* Universal Drinking Penalty Toast */}
      <DrinkToastBanner events={drinkToasts} />

      {/* Active Online Party Game View */}
      {room && gameBundle ? (
        <>
          <PartyBar
            room={room}
            isHost={isHost}
            onOpenQr={() => setShowQr(true)}
            onOpenPlayers={() => setShowPlayerManager(true)}
            onOpenDrinkBoard={() => setShowDrinkBoard(true)}
            onReturnToParty={async () => {
              setPendingRestart(false);
              const res = await emitAck('party:returnToParty');
              if (!res.ok && res.error) notifyError(res.error);
            }}
          />

          <main className="mx-auto max-w-4xl space-y-4 px-4 py-4 pb-16">
            {GAME_MAP[gameBundle.gameId] && (
              <RulesBar
                game={GAME_MAP[gameBundle.gameId]}
                expanded={showRules}
                onToggle={() => setShowRules((v) => !v)}
                rulesReady={Boolean(me?.rulesReady)}
                unreadCount={room.players.filter((p) => !p.isBot && !p.rulesReady).length}
                onMarkReady={() => emitAck('party:rulesReady', { ready: !me?.rulesReady })}
              />
            )}

            <Suspense
              fallback={
                <div className="card-surface rounded-2xl py-16 text-center text-xs text-muted">
                  正在加载游戏模块…
                </div>
              }
            >
              {gameBundle.gameId === 'miss-card' && (
                <MissCardView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  isHost={isHost}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'liars-dice' && (
                <LiarsDiceView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'bomb-roulette' && (
                <BombRouletteView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'never-have-i' && (
                <NeverHaveIView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'color-clash' && (
                <ColorClashView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'liars-tavern' && (
                <LiarsTavernView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'word-mahjong' && (
                <WordMahjongView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'dou-niu' && (
                <DouNiuView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
              {gameBundle.gameId === 'texas-holdem' && (
                <TexasHoldemView
                  view={gameBundle.view as never}
                  myPlayerId={profile.playerId}
                  onAction={dispatchGameAction}
                  onTone={triggerTone}
                />
              )}
            </Suspense>
          </main>
        </>
      ) : room ? (
        /* Active Online Party Lobby */
        <main className="mx-auto max-w-4xl px-4 py-5">
          <PartyRoomView
            room={room}
            myPlayerId={profile.playerId}
            onOpenQr={() => setShowQr(true)}
            onOpenDrinkBoard={() => setShowDrinkBoard(true)}
            onLeave={handleLeaveParty}
            onMoveSeat={async (seat) => {
              const res = await emitAck('party:moveSeat', { seat });
              if (!res.ok && res.error) notifyError(res.error);
            }}
            onAddBot={async () => {
              const res = await emitAck('party:addBot');
              if (!res.ok && res.error) notifyError(res.error);
            }}
            onRemoveBot={async (botId) => {
              const res = await emitAck('party:removeBot', { botId });
              if (!res.ok && res.error) notifyError(res.error);
            }}
            onUpdateSettings={async (patch: {
              title?: string;
              isPublic?: boolean;
              drinkConfig?: Partial<DrinkConfig>;
            }) => {
              const res = await emitAck('party:settings', patch);
              if (!res.ok && res.error) notifyError(res.error);
            }}
            onSendChat={async (text) => {
              const res = await emitAck('party:chat', { text });
              if (!res.ok && res.error) notifyError(res.error);
            }}
            onCheers={async () => {
              triggerTone('clink');
              await emitAck('party:cheers', { sips: 1 });
            }}
            onStartGame={async (gameId, options, autoFillBots) => {
              setShowRules(false);
              const res = await emitAck('party:startGame', { gameId, options, autoFillBots });
              if (!res.ok && res.error) notifyError(res.error);
            }}
          />
        </main>
      ) : (
        /* Main App Shell with Floating Bottom Navigation */
        <>
          <main className="mx-auto max-w-4xl px-4 py-5">
            {tab === 'hall' && (
              <HallView
                favorites={profile.favorites}
                lastRoomCode={profile.lastRoomCode}
                onToggleFavorite={(id) => {
                  const exists = profile.favorites.includes(id);
                  updateProfile({
                    favorites: exists
                      ? profile.favorites.filter((x) => x !== id)
                      : [...profile.favorites, id],
                  });
                }}
                onCreateParty={createParty}
                onJoinParty={joinParty}
                onStartLocal={(id) => {
                  setLocalGameId(id);
                  setTab('local');
                }}
              />
            )}

            {tab === 'public' && (
              <PublicRoomsView
                onJoinParty={joinParty}
                onCreateParty={() => createParty()}
              />
            )}

            {tab === 'local' && (
              <LocalModeView
                initialGameId={localGameId}
                onExit={() => {
                  setLocalGameId(null);
                  setTab('hall');
                }}
                onTone={triggerTone}
              />
            )}

            {tab === 'me' && <ProfileView profile={profile} onUpdate={updateProfile} />}
          </main>

          {/* Minimalist Floating Bottom Nav */}
          <nav className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface)]/92 p-1.5 shadow-xl backdrop-blur-md">
            {(
              [
                ['hall', '游戏', Gamepad2],
                ['local', '线下单机', Smartphone],
                ['public', '公开房', Compass],
                ['me', '我的', User],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    if (key === 'local' && tab !== 'local') setLocalGameId(null);
                    setTab(key);
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'text-muted hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {showQr && room && <QrModal code={room.code} onClose={() => setShowQr(false)} />}

      {showPlayerManager && room && (
        <PlayerManagerModal
          players={room.players}
          myPlayerId={profile.playerId}
          isHost={isHost}
          activeGameId={room.activeGame?.gameId ?? null}
          pendingRestart={pendingRestart}
          onAddPlayer={async (name, asBot) => {
            const res = await emitAck<{ ok: boolean; error?: string; pendingRestart?: boolean }>(
              'party:addCustomPlayer',
              { name, asBot },
            );
            if (!res.ok && res.error) {
              notifyError(res.error);
              return;
            }
            triggerTone('tap');
            if (res.pendingRestart) setPendingRestart(true);
          }}
          onRenamePlayer={async (playerId, name) => {
            const res = await emitAck('party:renamePlayer', { playerId, name });
            if (!res.ok && res.error) {
              notifyError(res.error);
              return;
            }
            if (playerId === profile.playerId) {
              updateProfile({ name });
            }
            triggerTone('tap');
          }}
          onRemovePlayer={async (playerId) => {
            const res = await emitAck<{ ok: boolean; error?: string; pendingRestart?: boolean }>(
              'party:removeCustomPlayer',
              { playerId },
            );
            if (!res.ok && res.error) {
              notifyError(res.error);
              return;
            }
            triggerTone('tap');
            if (res.pendingRestart) setPendingRestart(true);
          }}
          onRestartGame={async () => {
            const res = await emitAck('party:restartGame');
            if (!res.ok && res.error) notifyError(res.error);
            else setPendingRestart(false);
          }}
          onClose={() => setShowPlayerManager(false)}
        />
      )}

      {showDrinkBoard && room && (
        <DrinkBoardModal
          players={room.players}
          events={room.drinkEvents}
          config={room.drinkConfig}
          onCheers={async (sips) => {
            triggerTone('clink');
            await emitAck('party:cheers', { sips });
          }}
          onClose={() => setShowDrinkBoard(false)}
        />
      )}
    </div>
  );
}
