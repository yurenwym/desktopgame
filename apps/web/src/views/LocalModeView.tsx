import { useEffect, useState } from 'react';
import { ArrowLeft, CupSoda, Plus, Smartphone, Users, Wine, X } from 'lucide-react';
import {
  DEFAULT_DRINK_CONFIG,
  GAME_CATALOG,
  GAME_MAP,
  GAME_PLUGINS,
  applyDrinkPenalties,
  syncGamePlayers,
  type DrinkConfig,
  type DrinkEvent,
  type GameId,
  type PartyPlayer,
} from '@desktopgame/shared';
import { GameCard } from '../components/GameCard';
import { DrinkBoardModal, DrinkToastBanner } from '../components/DrinkBoard';
import { PlayerManagerModal } from '../components/PlayerManagerModal';
import { RulesBar } from '../components/RulesDrawer';
import { MissCardView } from './games/MissCardView';
import { BombRouletteView } from './games/BombRouletteView';
import { NeverHaveIView } from './games/NeverHaveIView';
import { LocalDiceCupView } from './games/LocalDiceCupView';
import { LocalDouNiuView } from './games/LocalDouNiuView';
import type { SoundTone } from '../lib/sound';

const LOCAL_ROSTER_KEY = 'juyiju_local_players_v1';

function loadInitialLocalPlayers(): PartyPlayer[] {
  const defaults: PartyPlayer[] = [
    { id: 'loc_1', name: '玩家 1', seat: 0, isHost: true, isBot: false, online: true, rulesReady: true, drinkCount: 0 },
    { id: 'loc_2', name: '玩家 2', seat: 1, isHost: false, isBot: false, online: true, rulesReady: true, drinkCount: 0 },
    { id: 'loc_3', name: '玩家 3', seat: 2, isHost: false, isBot: false, online: true, rulesReady: true, drinkCount: 0 },
  ];
  try {
    const raw = localStorage.getItem(LOCAL_ROSTER_KEY);
    if (!raw) return defaults;
    const names = JSON.parse(raw) as Array<{ id: string; name: string }>;
    if (!Array.isArray(names) || names.length === 0) return defaults;
    return names.slice(0, 12).map((item, idx) => ({
      id: item.id || `loc_${idx + 1}`,
      name: String(item.name || `玩家 ${idx + 1}`).slice(0, 14),
      seat: idx,
      isHost: idx === 0,
      isBot: false,
      online: true,
      rulesReady: true,
      drinkCount: 0,
    }));
  } catch {
    return defaults;
  }
}

interface LocalModeViewProps {
  initialGameId: GameId | null;
  onExit: () => void;
  onTone: (type: SoundTone) => void;
}

const OFFLINE_GAMES = GAME_CATALOG.filter((g) => g.supportsOffline);

export function LocalModeView({ initialGameId, onExit, onTone }: LocalModeViewProps) {
  const [players, setPlayers] = useState<PartyPlayer[]>(() => loadInitialLocalPlayers());
  const [newName, setNewName] = useState('');
  const [drinkConfig, setDrinkConfig] = useState<DrinkConfig>({ ...DEFAULT_DRINK_CONFIG });
  const [drinkEvents, setDrinkEvents] = useState<DrinkEvent[]>([]);
  const [toasts, setToasts] = useState<DrinkEvent[]>([]);
  const [showDrinkBoard, setShowDrinkBoard] = useState(false);
  const [showPlayerManager, setShowPlayerManager] = useState(false);
  const [showRules, setShowRules] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_ROSTER_KEY,
        JSON.stringify(players.map((p) => ({ id: p.id, name: p.name }))),
      );
    } catch {
      // ignore storage failures
    }
  }, [players]);

  const applyRosterUpdate = (nextPlayers: PartyPlayer[]) => {
    setPlayers(nextPlayers);
    if (activeGameId && localState != null) {
      setLocalState((prev: unknown) =>
        prev != null
          ? syncGamePlayers(
              activeGameId,
              prev,
              nextPlayers.map((p) => ({ id: p.id, name: p.name, isBot: false })),
            )
          : prev,
      );
    }
  };

  const [activeGameId, setActiveGameId] = useState<GameId | null>(initialGameId);
  const [localState, setLocalState] = useState<unknown>(() => {
    if (!initialGameId || initialGameId === 'liars-dice' || initialGameId === 'dou-niu') return null;
    const plugin = GAME_PLUGINS[initialGameId];
    return plugin ? plugin.createInitialState(players, { intensity: drinkConfig.intensity }) : null;
  });

  const startLocalGame = (id: GameId) => {
    setActiveGameId(id);
    setShowRules(false);
    if (id === 'liars-dice' || id === 'dou-niu') {
      setLocalState(null);
      return;
    }
    const plugin = GAME_PLUGINS[id];
    if (plugin) {
      setLocalState(plugin.createInitialState(players, { intensity: drinkConfig.intensity }));
    }
  };

  const dispatchLocalAction = (action: Record<string, unknown>, actorOverrideId?: string) => {
    if (!activeGameId || localState == null) return;
    const plugin = GAME_PLUGINS[activeGameId];
    if (!plugin) return;

    // In single-device tabletop mode, act on behalf of current turn player (or 'local')
    const stateObj = localState as { players?: Array<{ id: string }>; turnIndex?: number };
    const currentId =
      actorOverrideId ||
      stateObj.players?.[stateObj.turnIndex ?? 0]?.id ||
      players[0]?.id ||
      'local';

    const res = plugin.applyAction(localState, currentId, action);
    if (res.error) return;
    setLocalState(res.state);

    if (res.drinkPenalties && res.drinkPenalties.length > 0) {
      const clonedPlayers = players.map((p) => ({ ...p }));
      const evs = applyDrinkPenalties(clonedPlayers, res.drinkPenalties, drinkConfig);
      if (evs.length > 0) {
        setPlayers(clonedPlayers);
        setDrinkEvents((prev) => [...evs, ...prev].slice(0, 30));
        if (activeGameId !== 'bomb-roulette') {
          setToasts(evs);
          onTone('clink');
          setTimeout(() => setToasts([]), 3200);
        }
      }
    }
  };

  const addPlayerByName = (rawName: string) => {
    const clean = rawName.trim().slice(0, 14);
    if (!clean || players.length >= 12) return;
    const nextPlayers: PartyPlayer[] = [
      ...players,
      {
        id: `loc_${Date.now().toString(36)}`,
        name: clean,
        seat: players.length,
        isHost: false,
        isBot: false,
        online: true,
        rulesReady: true,
        drinkCount: 0,
      },
    ];
    applyRosterUpdate(nextPlayers);
  };

  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    addPlayerByName(newName);
    setNewName('');
  };

  const renameLocalPlayer = (id: string, name: string) => {
    const clean = name.trim().slice(0, 14);
    if (!clean) return;
    applyRosterUpdate(players.map((p) => (p.id === id ? { ...p, name: clean } : p)));
  };

  const removePlayer = (id: string) => {
    if (players.length <= 1) return;
    applyRosterUpdate(players.filter((p) => p.id !== id));
  };

  if (!activeGameId) {
    return (
      <div className="space-y-5 pb-24">
        <div className="card-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-5 w-5 text-[var(--accent)]" />
              <div>
                <h2 className="text-base font-semibold">线下单机 · 放桌面即玩</h2>
                <p className="text-xs text-muted">不用每人扫码，一台手机放在酒桌中间直接开局</p>
              </div>
            </div>
            <button
              onClick={() =>
                setDrinkConfig((c) => ({ ...c, beverageMode: !c.beverageMode }))
              }
              className="btn-ghost rounded-xl px-3 py-1.5 text-xs"
            >
              {drinkConfig.beverageMode ? '🥤 饮料模式' : '🍺 喝酒模式'}
            </button>
          </div>

          {/* Tabletop Player Roster */}
          <div className="mt-4 border-t border-subtle pt-4">
            <div className="mb-2 text-xs text-muted">
              本桌玩家名单（用于「小姐牌 / 我有你没有」追踪身份与记杯；大话骰、斗牛、炸弹轮盘无需名单直接玩）
            </div>
            <div className="flex flex-wrap gap-2">
              {players.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-2)] px-3 py-1.5 text-xs"
                >
                  <span>{p.name}</span>
                  {players.length > 1 && (
                    <button
                      onClick={() => removePlayer(p.id)}
                      className="text-muted hover:text-[var(--danger)]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <form onSubmit={addPlayer} className="mt-3 flex gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="输入朋友昵称，如 老王"
                className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="btn-ghost flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>添加</span>
              </button>
            </form>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {OFFLINE_GAMES.map((g) => (
            <GameCard
              key={g.id}
              game={g}
              onSelect={(selected) => startLocalGame(selected.id)}
              statusTag={
                g.id === 'liars-dice'
                  ? '3D 摇骰桌'
                  : g.id === 'dou-niu'
                    ? '随身五张牌'
                    : '单机即玩'
              }
            />
          ))}
        </div>
      </div>
    );
  }

  const meta = GAME_MAP[activeGameId];
  const projected =
    activeGameId !== 'liars-dice' && activeGameId !== 'dou-niu' && localState
      ? GAME_PLUGINS[activeGameId].projectForPlayer(localState, players[0]?.id || 'local')
      : null;

  const totalDrinks = players.reduce((s, p) => s + p.drinkCount, 0);

  return (
    <div className="space-y-4 pb-16">
      <DrinkToastBanner events={toasts} />

      <div className="flex items-center justify-between">
        <button
          onClick={() => setActiveGameId(null)}
          className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>换线下游戏</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPlayerManager(true)}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
            title="管理或自定义本局玩家"
          >
            <Users className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>玩家 {players.length}</span>
          </button>

          <button
            onClick={() => setShowDrinkBoard(true)}
            className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
          >
            {drinkConfig.beverageMode ? (
              <CupSoda className="h-3.5 w-3.5 text-[var(--accent)]" />
            ) : (
              <Wine className="h-3.5 w-3.5 text-[var(--accent)]" />
            )}
            <span>{totalDrinks} 口</span>
          </button>
          <button onClick={onExit} className="btn-ghost rounded-xl px-3 py-1.5 text-xs text-muted">
            回大厅
          </button>
        </div>
      </div>

      {meta && (
        <RulesBar
          game={meta}
          expanded={showRules}
          onToggle={() => setShowRules((v) => !v)}
        />
      )}

      {activeGameId === 'miss-card' && projected && (
        <MissCardView
          view={projected as never}
          myPlayerId="local"
          isLocal
          onAction={(a, actorId) => dispatchLocalAction(a, actorId)}
          onTone={onTone}
        />
      )}

      {activeGameId === 'bomb-roulette' && projected && (
        <BombRouletteView
          view={projected as never}
          myPlayerId="local"
          isLocal
          onAction={(a) => dispatchLocalAction(a)}
          onTone={onTone}
        />
      )}

      {activeGameId === 'never-have-i' && projected && (
        <NeverHaveIView
          view={projected as never}
          myPlayerId={players[0]?.id || 'local'}
          isLocal
          onAction={(a, actorId) => dispatchLocalAction(a, actorId)}
          onTone={onTone}
        />
      )}

      {activeGameId === 'liars-dice' && <LocalDiceCupView onTone={onTone} />}

      {activeGameId === 'dou-niu' && <LocalDouNiuView onTone={onTone} />}

      {showPlayerManager && (
        <PlayerManagerModal
          players={players}
          myPlayerId={players[0]?.id || 'local'}
          isHost
          isLocal
          activeGameId={activeGameId}
          onAddPlayer={(name) => {
            onTone('tap');
            addPlayerByName(name);
          }}
          onRenamePlayer={(id, name) => {
            onTone('tap');
            renameLocalPlayer(id, name);
          }}
          onRemovePlayer={(id) => {
            onTone('tap');
            removePlayer(id);
          }}
          onClose={() => setShowPlayerManager(false)}
        />
      )}

      {showDrinkBoard && (
        <DrinkBoardModal
          players={players}
          events={drinkEvents}
          config={drinkConfig}
          onCheers={(sips) => {
            const cloned = players.map((p) => ({ ...p }));
            const evs = applyDrinkPenalties(
              cloned,
              [{ playerId: cloned[0].id, sips, reason: '线下干杯' }],
              { ...drinkConfig, enabled: true },
            );
            setPlayers(cloned);
            setDrinkEvents((prev) => [...evs, ...prev].slice(0, 30));
            onTone('clink');
          }}
          onClose={() => setShowDrinkBoard(false)}
        />
      )}
    </div>
  );
}
