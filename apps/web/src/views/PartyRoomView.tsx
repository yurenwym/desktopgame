import { useState } from 'react';
import {
  Bot,
  Crown,
  CupSoda,
  Globe,
  Lock,
  LogOut,
  Play,
  QrCode,
  Send,
  Trash2,
  Wine,
} from 'lucide-react';
import {
  GAME_CATALOG,
  type DrinkConfig,
  type DrinkIntensity,
  type GameCatalogItem,
  type GameId,
  type PartyRoomState,
} from '@desktopgame/shared';
import { GameGlyph, getGameCoverUrl } from '../components/GameCard';

interface PartyRoomViewProps {
  room: PartyRoomState;
  myPlayerId: string;
  onOpenQr: () => void;
  onOpenDrinkBoard: () => void;
  onLeave: () => void;
  onMoveSeat: (seat: number) => void;
  onAddBot: () => void;
  onRemoveBot: (botId: string) => void;
  onUpdateSettings: (patch: {
    title?: string;
    isPublic?: boolean;
    drinkConfig?: Partial<DrinkConfig>;
  }) => void;
  onSendChat: (text: string) => void;
  onCheers: () => void;
  onStartGame: (gameId: GameId, options: Record<string, unknown>, autoFillBots: boolean) => void;
}

export function PartyRoomView({
  room,
  myPlayerId,
  onOpenQr,
  onOpenDrinkBoard,
  onLeave,
  onMoveSeat,
  onAddBot,
  onRemoveBot,
  onUpdateSettings,
  onSendChat,
  onCheers,
  onStartGame,
}: PartyRoomViewProps) {
  const [chatInput, setChatInput] = useState('');
  const [pickingGame, setPickingGame] = useState<GameCatalogItem | null>(null);
  const [autoFillBots, setAutoFillBots] = useState(true);
  // Per-game launch options
  const [mahjongSize, setMahjongSize] = useState<8 | 14>(8);
  const [clashStack, setClashStack] = useState(true);
  const [clashSevenZero, setClashSevenZero] = useState(false);
  const [diceOnesWild, setDiceOnesWild] = useState(true);
  const [dicePerPlayer, setDicePerPlayer] = useState(5);
  const [douNiuSpecial, setDouNiuSpecial] = useState(true);
  const [douNiuMode, setDouNiuMode] = useState<'all_compare' | 'rotating_banker'>('all_compare');
  const [holdemChips, setHoldemChips] = useState<500 | 1000 | 2000>(1000);
  const [holdemBigBlind, setHoldemBigBlind] = useState<20 | 40>(20);
  const [holdemPenaltyMode, setHoldemPenaltyMode] = useState<'standard' | 'custom'>('standard');
  const [holdemCustomPenalty, setHoldemCustomPenalty] = useState('');

  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const playerCount = room.players.length;

  const readyNow = GAME_CATALOG.filter(
    (g) => playerCount >= g.minPlayers && playerCount <= g.maxPlayers,
  );
  const botFillable = GAME_CATALOG.filter(
    (g) => playerCount < g.minPlayers && g.supportsBot,
  );
  const needMoreHumans = GAME_CATALOG.filter(
    (g) => playerCount < g.minPlayers && !g.supportsBot,
  );

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  const launchPickedGame = () => {
    if (!pickingGame) return;
    let options: Record<string, unknown> = {};
    if (pickingGame.id === 'word-mahjong') {
      options = { handSize: mahjongSize };
    } else if (pickingGame.id === 'color-clash') {
      options = { stackDraw: clashStack, sevenZero: clashSevenZero };
    } else if (pickingGame.id === 'liars-dice') {
      options = { onesWild: diceOnesWild, dicePerPlayer };
    } else if (pickingGame.id === 'dou-niu') {
      options = { specialHands: douNiuSpecial, mode: douNiuMode };
    } else if (pickingGame.id === 'texas-holdem') {
      options = {
        startingChips: holdemChips,
        bigBlind: holdemBigBlind,
        penaltyMode: holdemPenaltyMode,
        customPenaltyText: holdemCustomPenalty,
      };
    }
    onStartGame(pickingGame.id, options, autoFillBots);
    setPickingGame(null);
  };

  return (
    <div className="space-y-5 pb-16">
      {/* Room Header Card */}
      <section className="card-surface rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold">{room.title}</h1>
              <button
                onClick={onOpenQr}
                className="rounded-lg bg-[var(--accent)]/15 px-2.5 py-0.5 font-mono text-sm font-semibold tracking-widest text-[var(--accent)]"
              >
                {room.code}
              </button>
            </div>
            <p className="mt-1 text-xs text-muted">
              {room.players.length}/{room.maxSeats} 人在座 · 点击空位可换座
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenQr}
              className="btn-primary flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>扫码邀请</span>
            </button>
            <button
              onClick={onOpenDrinkBoard}
              className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs"
            >
              {room.drinkConfig.beverageMode ? (
                <CupSoda className="h-3.5 w-3.5 text-[var(--accent)]" />
              ) : (
                <Wine className="h-3.5 w-3.5 text-[var(--accent)]" />
              )}
              <span>酒水榜</span>
            </button>
            <button
              onClick={onLeave}
              className="btn-ghost rounded-xl p-2 text-muted hover:text-[var(--danger)]"
              title="离开房间"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Seats Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: room.maxSeats }).map((_, seatIdx) => {
            const occupant = room.players.find((p) => p.seat === seatIdx);
            if (!occupant) {
              return (
                <button
                  key={seatIdx}
                  onClick={() => onMoveSeat(seatIdx)}
                  className="flex h-16 items-center justify-center rounded-xl border border-dashed border-subtle text-xs text-muted transition hover:border-[var(--accent)]/50 hover:text-[var(--ink)]"
                >
                  空位 {seatIdx + 1}
                </button>
              );
            }
            const isMe = occupant.id === myPlayerId;
            return (
              <div
                key={occupant.id}
                className={`relative flex h-16 items-center justify-between rounded-xl px-3 ${
                  isMe
                    ? 'border border-[var(--accent)]/45 bg-[var(--accent)]/8'
                    : 'card-elevated'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {occupant.isHost && (
                      <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    )}
                    {occupant.isBot && <Bot className="h-3.5 w-3.5 shrink-0 text-muted" />}
                    <span className="truncate text-sm font-medium">{occupant.name}</span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                    <span className={occupant.online ? 'text-[var(--sage)]' : ''}>
                      {occupant.isBot ? '人机' : occupant.online ? '在线' : '离线'}
                    </span>
                    {occupant.drinkCount > 0 && (
                      <span className="text-[var(--accent)]">· {occupant.drinkCount} 口</span>
                    )}
                  </div>
                </div>

                {isHost && occupant.isBot && (
                  <button
                    onClick={() => onRemoveBot(occupant.id)}
                    className="p-1 text-muted hover:text-[var(--danger)]"
                    title="移除人机"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Host Controls: Bot + Visibility + Drinking Mode */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {isHost && (
              <>
                <button
                  onClick={onAddBot}
                  disabled={room.players.length >= room.maxSeats}
                  className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-1.5 disabled:opacity-40"
                >
                  <Bot className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>加一个人机</span>
                </button>
                <button
                  onClick={() => onUpdateSettings({ isPublic: !room.isPublic })}
                  className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-1.5"
                >
                  {room.isPublic ? (
                    <Globe className="h-3.5 w-3.5 text-[var(--sage)]" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-muted" />
                  )}
                  <span>{room.isPublic ? '公开大厅可见' : '仅凭房号进入'}</span>
                </button>
              </>
            )}
          </div>

          {/* Drinking Mode Strip */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              disabled={!isHost}
              onClick={() =>
                onUpdateSettings({
                  drinkConfig: { enabled: !room.drinkConfig.enabled },
                })
              }
              className={`rounded-xl px-3 py-1.5 font-medium transition ${
                room.drinkConfig.enabled
                  ? 'bg-[var(--accent)]/16 text-[var(--accent)]'
                  : 'bg-[var(--surface-2)] text-muted'
              } disabled:cursor-default`}
            >
              {room.drinkConfig.enabled
                ? room.drinkConfig.beverageMode
                  ? '🥤 饮料惩罚已开'
                  : '🍺 喝酒惩罚已开'
                : '惩罚记录已关'}
            </button>

            {isHost && room.drinkConfig.enabled && (
              <>
                <button
                  onClick={() =>
                    onUpdateSettings({
                      drinkConfig: { beverageMode: !room.drinkConfig.beverageMode },
                    })
                  }
                  className="btn-ghost rounded-xl px-2.5 py-1.5 text-[11px]"
                >
                  切{room.drinkConfig.beverageMode ? '酒水' : '无酒精'}
                </button>
                <div className="flex rounded-xl bg-[var(--surface-2)] p-0.5 text-[11px]">
                  {(
                    [
                      ['light', '轻度'],
                      ['tipsy', '微醺'],
                      ['wild', '狂野'],
                    ] as Array<[DrinkIntensity, string]>
                  ).map(([lvl, label]) => (
                    <button
                      key={lvl}
                      onClick={() => onUpdateSettings({ drinkConfig: { intensity: lvl } })}
                      className={`rounded-lg px-2 py-1 ${
                        room.drinkConfig.intensity === lvl
                          ? 'bg-[var(--surface)] font-medium text-[var(--ink)]'
                          : 'text-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Main Split: Game Selector + Compact Party Chat */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Game Picker */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">
              {isHost ? '选一款游戏，带大家直接开局' : '等待房主选择游戏'}
            </h2>
            <span className="text-xs text-muted">打完可一键回到此房换下一款</span>
          </div>

          {readyNow.length > 0 && (
            <GameGroup
              title="人数刚好"
              games={readyNow}
              isHost={isHost}
              onPick={setPickingGame}
            />
          )}

          {botFillable.length > 0 && (
            <GameGroup
              title="可加人机补位"
              games={botFillable}
              isHost={isHost}
              onPick={setPickingGame}
              tagBuilder={(g) => `补 ${g.minPlayers - playerCount} 人机`}
            />
          )}

          {needMoreHumans.length > 0 && (
            <GameGroup
              title="还需好友加入"
              games={needMoreHumans}
              isHost={false}
              onPick={() => {}}
              tagBuilder={(g) => `还差 ${g.minPlayers - playerCount} 人`}
            />
          )}
        </section>

        {/* Compact Party Chat */}
        <section className="card-surface flex h-[380px] flex-col rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between border-b border-subtle pb-2.5">
            <span className="text-xs font-semibold">房间闲聊</span>
            <button
              onClick={onCheers}
              className="rounded-lg bg-[var(--accent)]/14 px-2.5 py-1 text-[11px] font-medium text-[var(--accent)] hover:bg-[var(--accent)]/22"
            >
              🍻 干杯
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
            {room.chat.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.isSystem
                    ? 'rounded-lg bg-[var(--surface-2)]/70 px-2.5 py-1.5 text-center text-[11px] text-muted'
                    : 'rounded-xl bg-[var(--surface-2)] px-3 py-2'
                }
              >
                {!msg.isSystem && (
                  <span className="mr-1.5 font-medium text-[var(--accent)]">
                    {msg.senderName}:
                  </span>
                )}
                <span>{msg.text}</span>
              </div>
            ))}
          </div>

          <form onSubmit={handleSendChat} className="mt-3 flex gap-1.5">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="发一句话…"
              className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
            />
            <button type="submit" className="btn-primary rounded-xl px-3 py-2">
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </section>
      </div>

      {/* Game Launch Config Modal */}
      {pickingGame && isHost && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setPickingGame(null)}
        >
          <div
            className="card-surface animate-pop w-full max-w-md rounded-t-2xl p-6 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--accent)]">
                <GameGlyph id={pickingGame.id} />
              </div>
              <div>
                <h3 className="text-base font-semibold">{pickingGame.name}</h3>
                <p className="text-xs text-muted">{pickingGame.subtitle}</p>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              {playerCount < pickingGame.minPlayers && pickingGame.supportsBot && (
                <label className="flex items-center justify-between rounded-xl card-elevated px-3.5 py-3">
                  <span>自动用人机补满最少人数（{pickingGame.minPlayers} 人）</span>
                  <input
                    type="checkbox"
                    checked={autoFillBots}
                    onChange={(e) => setAutoFillBots(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                </label>
              )}

              {pickingGame.id === 'word-mahjong' && (
                <div className="rounded-xl card-elevated p-3.5">
                  <div className="mb-2 font-medium">成胡手牌字数</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setMahjongSize(8)}
                      className={`rounded-xl py-2 font-medium ${
                        mahjongSize === 8 ? 'btn-primary' : 'btn-ghost'
                      }`}
                    >
                      8 字快局（推荐）
                    </button>
                    <button
                      onClick={() => setMahjongSize(14)}
                      className={`rounded-xl py-2 font-medium ${
                        mahjongSize === 14 ? 'btn-primary' : 'btn-ghost'
                      }`}
                    >
                      14 字标准麻将
                    </button>
                  </div>
                </div>
              )}

              {pickingGame.id === 'color-clash' && (
                <div className="space-y-2 rounded-xl card-elevated p-3.5">
                  <label className="flex items-center justify-between">
                    <span>允许叠加 +2 / +4 罚牌</span>
                    <input
                      type="checkbox"
                      checked={clashStack}
                      onChange={(e) => setClashStack(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                  </label>
                  <label className="flex items-center justify-between">
                    <span>开启「7 换手 / 0 传手」房规</span>
                    <input
                      type="checkbox"
                      checked={clashSevenZero}
                      onChange={(e) => setClashSevenZero(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                  </label>
                </div>
              )}

              {pickingGame.id === 'liars-dice' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl card-elevated p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-medium">每人骰子数量</span>
                      <span className="font-mono text-[var(--accent)]">{dicePerPlayer} 颗</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[3, 4, 5, 6].map((cnt) => (
                        <button
                          key={cnt}
                          onClick={() => setDicePerPlayer(cnt)}
                          className={`rounded-lg py-1.5 font-medium ${
                            dicePerPlayer === cnt ? 'btn-primary' : 'btn-ghost'
                          }`}
                        >
                          {cnt} 颗
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center justify-between rounded-xl card-elevated px-3.5 py-3">
                    <span>1 点万能（叫 1 点后自动破斋）</span>
                    <input
                      type="checkbox"
                      checked={diceOnesWild}
                      onChange={(e) => setDiceOnesWild(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                  </label>
                </div>
              )}

              {pickingGame.id === 'dou-niu' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl card-elevated p-3.5">
                    <div className="mb-2 font-medium">酒桌比牌模式</div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setDouNiuMode('all_compare')}
                        className={`rounded-xl py-2 font-medium ${
                          douNiuMode === 'all_compare' ? 'btn-primary' : 'btn-ghost'
                        }`}
                      >
                        通比垫底喝（推荐）
                      </button>
                      <button
                        onClick={() => setDouNiuMode('rotating_banker')}
                        className={`rounded-xl py-2 font-medium ${
                          douNiuMode === 'rotating_banker' ? 'btn-primary' : 'btn-ghost'
                        }`}
                      >
                        轮流坐庄比大小
                      </button>
                    </div>
                  </div>
                  <label className="flex items-center justify-between rounded-xl card-elevated px-3.5 py-3">
                    <span>开启特殊牌型（五花牛 / 炸弹牛 / 五小牛）</span>
                    <input
                      type="checkbox"
                      checked={douNiuSpecial}
                      onChange={(e) => setDouNiuSpecial(e.target.checked)}
                      className="accent-[var(--accent)]"
                    />
                  </label>
                </div>
              )}

              {pickingGame.id === 'texas-holdem' && (
                <div className="space-y-2.5">
                  <div className="rounded-xl card-elevated p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-medium">初始筹码 & 盲注</span>
                      <span className="font-mono text-[var(--accent)]">
                        {holdemChips} · {holdemBigBlind / 2}/{holdemBigBlind}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([500, 1000, 2000] as const).map((c) => (
                        <button
                          key={c}
                          onClick={() => setHoldemChips(c)}
                          className={`rounded-lg py-1.5 font-medium ${
                            holdemChips === c ? 'btn-primary' : 'btn-ghost'
                          }`}
                        >
                          {c} 码
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {([20, 40] as const).map((bb) => (
                        <button
                          key={bb}
                          onClick={() => setHoldemBigBlind(bb)}
                          className={`rounded-lg py-1.5 font-medium ${
                            holdemBigBlind === bb ? 'btn-primary' : 'btn-ghost'
                          }`}
                        >
                          盲注 {bb / 2}/{bb}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl card-elevated p-3.5 space-y-2">
                    <div className="font-medium">输家惩罚模式</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setHoldemPenaltyMode('standard')}
                        className={`rounded-lg py-1.5 font-medium ${
                          holdemPenaltyMode === 'standard' ? 'btn-primary' : 'btn-ghost'
                        }`}
                      >
                        弃1口 / 摊牌2口
                      </button>
                      <button
                        onClick={() => setHoldemPenaltyMode('custom')}
                        className={`rounded-lg py-1.5 font-medium ${
                          holdemPenaltyMode === 'custom' ? 'btn-primary' : 'btn-ghost'
                        }`}
                      >
                        线下自定惩罚
                      </button>
                    </div>
                    {holdemPenaltyMode === 'custom' && (
                      <input
                        value={holdemCustomPenalty}
                        onChange={(e) => setHoldemCustomPenalty(e.target.value)}
                        placeholder="可填约定惩罚，如：输家做深蹲（留空则口头约定）"
                        className="w-full rounded-lg border border-subtle bg-[var(--surface)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                onClick={() => setPickingGame(null)}
                className="btn-ghost flex-1 rounded-xl py-2.5 text-sm"
              >
                取消
              </button>
              <button
                onClick={launchPickedGame}
                className="btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm"
              >
                <Play className="h-4 w-4" />
                <span>带大家进入</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GameGroup({
  title,
  games,
  isHost,
  onPick,
  tagBuilder,
}: {
  title: string;
  games: GameCatalogItem[];
  isHost: boolean;
  onPick: (g: GameCatalogItem) => void;
  tagBuilder?: (g: GameCatalogItem) => string;
}) {
  return (
    <div className="space-y-2">
      <div className="text-xs text-muted">{title}</div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {games.map((g) => (
          <button
            key={g.id}
            disabled={!isHost}
            onClick={() => onPick(g)}
            className={`group relative aspect-[16/10] overflow-hidden rounded-2xl border border-subtle bg-[#1a1815] text-left transition ${
              isHost
                ? 'cursor-pointer hover:border-[var(--accent)]/60'
                : 'cursor-default opacity-75'
            }`}
          >
            <img
              src={getGameCoverUrl(g.id)}
              alt={g.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#11100e]/92 via-[#11100e]/25 to-transparent" />
            {tagBuilder && (
              <span className="absolute right-2.5 top-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] text-[#e8e2d8] backdrop-blur-xs">
                {tagBuilder(g)}
              </span>
            )}
            <div className="absolute inset-x-3 bottom-2.5">
              <div className="truncate text-sm font-semibold text-[#f5f0e8]">{g.name}</div>
              <div className="text-[10px] text-[#c7bfb3]">
                {g.minPlayers}–{g.maxPlayers} 人
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
