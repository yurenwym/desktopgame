import { useState } from 'react';
import {
  Bot,
  Check,
  Crown,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GAME_MAP, HOT_ROSTER_GAMES, type GameId, type PartyPlayer } from '@desktopgame/shared';

interface PlayerManagerModalProps {
  players: PartyPlayer[];
  myPlayerId: string;
  isHost: boolean;
  isLocal?: boolean;
  activeGameId: GameId | null;
  pendingRestart?: boolean;
  onAddPlayer: (name: string, asBot: boolean) => void;
  onRenamePlayer: (playerId: string, newName: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onRestartGame?: () => void;
  onClose: () => void;
}

export function PlayerManagerModal({
  players,
  myPlayerId,
  isHost,
  isLocal = false,
  activeGameId,
  pendingRestart = false,
  onAddPlayer,
  onRenamePlayer,
  onRemovePlayer,
  onRestartGame,
  onClose,
}: PlayerManagerModalProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const gameMeta = activeGameId ? GAME_MAP[activeGameId] : null;
  const isHotRoster = !activeGameId || HOT_ROSTER_GAMES.has(activeGameId);
  const defaultAsBot = !isLocal && !isHotRoster && Boolean(gameMeta?.supportsBot);
  const [addAsBot, setAddAsBot] = useState<boolean>(defaultAsBot);

  const canAdd = isLocal || isHost;
  const maxPlayers = isLocal ? 12 : Math.max(gameMeta?.maxPlayers ?? 12, 8);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim().slice(0, 14);
    if (!clean) return;
    onAddPlayer(clean, isLocal ? false : isHotRoster ? false : addAsBot);
    setNewName('');
  };

  const startEdit = (p: PartyPlayer) => {
    setEditingId(p.id);
    setEditDraft(p.name);
  };

  const commitEdit = (playerId: string) => {
    const clean = editDraft.trim().slice(0, 14);
    if (clean) {
      onRenamePlayer(playerId, clean);
    }
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="card-surface animate-pop w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[var(--accent)]" />
            <h3 className="text-base font-semibold">本局玩家管理</h3>
            <span className="rounded-md bg-[var(--surface-2)] px-2 py-0.5 font-mono text-xs text-muted">
              {players.length}/{maxPlayers}
            </span>
          </div>
          <button onClick={onClose} className="p-1 text-muted hover:text-[var(--ink)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Add Custom Player Form */}
        {canAdd && players.length < maxPlayers && (
          <form onSubmit={handleAdd} className="mb-4 space-y-2 rounded-xl card-elevated p-3">
            <div className="flex items-center justify-between text-[11px] text-muted">
              <span className="flex items-center gap-1">
                <UserPlus className="h-3.5 w-3.5 text-[var(--accent)]" />
                {isLocal
                  ? '添加本桌自定义玩家（不中断当前牌局）'
                  : isHotRoster
                    ? '添加代管玩家（免扫码，立即加入当前牌局）'
                    : '添加自定义名字 AI 人机（下一局或重开入座）'}
              </span>
            </div>

            {!isLocal && !isHotRoster && gameMeta?.supportsBot && (
              <div className="flex gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAddAsBot(true)}
                  className={`rounded-lg px-2.5 py-1 ${
                    addAsBot ? 'btn-primary' : 'btn-ghost text-muted'
                  }`}
                >
                  自定义 AI 人机
                </button>
              </div>
            )}

            <div className="flex gap-2">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={14}
                placeholder={
                  isLocal
                    ? '输入朋友名字，如：老王'
                    : isHotRoster
                      ? '输入代管好友名字，如：阿杰'
                      : '输入自定义人机名字，如：牌神老王'
                }
                className="w-full rounded-xl border border-subtle bg-[var(--surface)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="btn-primary flex shrink-0 items-center gap-1 rounded-xl px-3.5 py-2 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>添加</span>
              </button>
            </div>
          </form>
        )}

        {/* Pending Restart Banner for Dealt Card/Dice Games */}
        {!isLocal && !isHotRoster && pendingRestart && isHost && onRestartGame && (
          <div className="mb-4 flex items-center justify-between gap-2 rounded-xl border border-[var(--accent)]/45 bg-[var(--accent)]/10 px-3.5 py-2.5 text-xs">
            <span className="text-[var(--ink)]">成员已变动，重开本局即可让新成员入座</span>
            <button
              onClick={() => {
                onRestartGame();
                onClose();
              }}
              className="btn-primary flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>立即重开</span>
            </button>
          </div>
        )}

        {/* Player List */}
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {players.map((p, idx) => {
            const isMe = !isLocal && p.id === myPlayerId;
            const canRename =
              isLocal || isMe || (isHost && (p.isBot || p.isGuest));
            const canRemove =
              (isLocal && players.length > 1) ||
              (!isLocal && isHost && (p.isBot || p.isGuest));
            const isEditing = editingId === p.id;

            return (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-xl card-elevated px-3.5 py-2.5 text-xs"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      commitEdit(p.id);
                    }}
                    className="flex flex-1 items-center gap-1.5"
                  >
                    <input
                      autoFocus
                      value={editDraft}
                      onChange={(e) => setEditDraft(e.target.value)}
                      maxLength={14}
                      className="w-full rounded-lg border border-[var(--accent)] bg-[var(--surface)] px-2.5 py-1 text-xs focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="btn-primary rounded-lg p-1.5"
                      title="保存名字"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-4 font-mono text-[11px] text-muted">{idx + 1}.</span>
                      {!isLocal && p.isHost && (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      )}
                      {p.isBot && <Bot className="h-3.5 w-3.5 shrink-0 text-muted" />}
                      <span className="truncate text-sm font-medium">{p.name}</span>
                      {isMe && (
                        <span className="rounded bg-[var(--accent)]/15 px-1.5 py-0.5 text-[10px] text-[var(--accent)]">
                          我
                        </span>
                      )}
                      {p.isGuest && (
                        <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-muted">
                          代管
                        </span>
                      )}
                      {p.isBot && (
                        <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-muted">
                          人机
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {p.drinkCount > 0 && (
                        <span className="mr-1 font-mono text-[11px] text-[var(--accent)]">
                          {p.drinkCount}口
                        </span>
                      )}
                      {canRename && (
                        <button
                          onClick={() => startEdit(p)}
                          className="rounded-lg p-1.5 text-muted hover:bg-[var(--surface)] hover:text-[var(--ink)]"
                          title="修改昵称"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {canRemove && (
                        <button
                          onClick={() => onRemovePlayer(p.id)}
                          className="rounded-lg p-1.5 text-muted hover:bg-[var(--surface)] hover:text-[var(--danger)]"
                          title="移除玩家"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-center text-[11px] text-muted">
          {isLocal
            ? '修改后实时同步到当前游戏，名单会自动记住供其他线下游戏复用'
            : '点击铅笔图标可随时改名；酒局类游戏增删成员实时生效'}
        </p>
      </div>
    </div>
  );
}
