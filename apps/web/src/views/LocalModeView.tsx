import { useState } from 'react';
import { ArrowLeft, CupSoda, Plus, Smartphone, Wine, X } from 'lucide-react';
import {
  DEFAULT_DRINK_CONFIG,
  GAME_CATALOG,
  GAME_MAP,
  GAME_PLUGINS,
  applyDrinkPenalties,
  type DrinkConfig,
  type DrinkEvent,
  type GameId,
  type PartyPlayer,
} from '@desktopgame/shared';
import { GameGlyph } from '../components/GameCard';
import { DrinkBoardModal, DrinkToastBanner } from '../components/DrinkBoard';
import { RulesBar } from '../components/RulesDrawer';
import { KingsCupView } from './games/KingsCupView';
import { BombRouletteView } from './games/BombRouletteView';
import { NeverHaveIView } from './games/NeverHaveIView';
import { LocalDiceCupView } from './games/LocalDiceCupView';

interface LocalModeViewProps {
  initialGameId: GameId | null;
  onExit: () => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win' | 'dice') => void;
}

const OFFLINE_GAMES = GAME_CATALOG.filter((g) => g.supportsOffline);

export function LocalModeView({ initialGameId, onExit, onTone }: LocalModeViewProps) {
  const [players, setPlayers] = useState<PartyPlayer[]>([
    { id: 'loc_1', name: '玩家 1', seat: 0, isHost: true, isBot: false, online: true, rulesReady: true, drinkCount: 0 },
    { id: 'loc_2', name: '玩家 2', seat: 1, isHost: false, isBot: false, online: true, rulesReady: true, drinkCount: 0 },
    { id: 'loc_3', name: '玩家 3', seat: 2, isHost: false, isBot: false, online: true, rulesReady: true, drinkCount: 0 },
  ]);
  const [newName, setNewName] = useState('');
  const [drinkConfig, setDrinkConfig] = useState<DrinkConfig>({ ...DEFAULT_DRINK_CONFIG });
  const [drinkEvents, setDrinkEvents] = useState<DrinkEvent[]>([]);
  const [toasts, setToasts] = useState<DrinkEvent[]>([]);
  const [showDrinkBoard, setShowDrinkBoard] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const [activeGameId, setActiveGameId] = useState<GameId | null>(initialGameId);
  const [localState, setLocalState] = useState<unknown>(() => {
    if (!initialGameId || initialGameId === 'liars-dice') return null;
    const plugin = GAME_PLUGINS[initialGameId];
    return plugin ? plugin.createInitialState(players, { intensity: drinkConfig.intensity }) : null;
  });

  const startLocalGame = (id: GameId) => {
    setActiveGameId(id);
    setShowRules(false);
    if (id === 'liars-dice') {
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
        setToasts(evs);
        onTone('clink');
        setTimeout(() => setToasts([]), 3200);
      }
    }
  };

  const addPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim().slice(0, 12);
    if (!clean || players.length >= 12) return;
    setPlayers((prev) => [
      ...prev,
      {
        id: `loc_${Date.now().toString(36)}`,
        name: clean,
        seat: prev.length,
        isHost: false,
        isBot: false,
        online: true,
        rulesReady: true,
        drinkCount: 0,
      },
    ]);
    setNewName('');
  };

  const removePlayer = (id: string) => {
    if (players.length <= 1) return;
    setPlayers((prev) => prev.filter((p) => p.id !== id));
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
            <div className="mb-2 text-xs text-muted">本桌玩家（可自由增减，用于轮流提示与计杯）</div>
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {OFFLINE_GAMES.map((g) => (
            <button
              key={g.id}
              onClick={() => startLocalGame(g.id)}
              className="card-surface flex items-start gap-3.5 rounded-2xl p-4 text-left transition hover:border-[var(--accent)]/50"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--accent)]">
                <GameGlyph id={g.id} />
              </div>
              <div>
                <div className="text-sm font-semibold">{g.name}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {g.id === 'liars-dice'
                    ? '线下随身骰盅模式：每人用自己手机摇骰、按住偷看底骰'
                    : g.summary}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const meta = GAME_MAP[activeGameId];
  const projected =
    activeGameId !== 'liars-dice' && localState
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

      {activeGameId === 'kings-cup' && projected && (
        <KingsCupView
          view={projected as never}
          myPlayerId="local"
          isLocal
          onAction={(a) => dispatchLocalAction(a)}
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
