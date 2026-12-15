import { useState } from 'react';
import {
  Camera,
  Crown,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Wine,
} from 'lucide-react';
import type { MissCardState, MissPreset, MissRank } from '@desktopgame/shared';
import type { SoundTone } from '../../lib/sound';

interface MissCardViewProps {
  view: MissCardState;
  myPlayerId: string;
  isHost?: boolean;
  isLocal?: boolean;
  onAction: (action: Record<string, unknown>, actorOverrideId?: string) => void;
  onTone: (type: SoundTone) => void;
}

const RANKS: MissRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function MissCardView({
  view,
  myPlayerId,
  isHost,
  isLocal,
  onAction,
  onTone,
}: MissCardViewProps) {
  const [showEditor, setShowEditor] = useState(false);
  const [includeMissOnPenalty, setIncludeMissOnPenalty] = useState(true);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn =
    isLocal ||
    view.players.length <= 1 ||
    currentPlayer?.id === myPlayerId ||
    Boolean(isHost && currentPlayer?.isGuest);
  const isRed = view.current?.card.suit === '♥' || view.current?.card.suit === '♦';

  const handleDraw = () => {
    onTone('card');
    onAction({ type: 'draw' });
  };

  return (
    <div className="space-y-4">
      {/* Top Status & Preset Bar */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-2.5 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-muted">剩余 {view.deck.length} 张</span>
          <span className="flex items-center gap-1 font-medium text-[var(--accent)]">
            <Crown className="h-3.5 w-3.5" />
            K 进度 {view.kingsDrawn}/4
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg bg-[var(--surface-2)] p-0.5 text-[11px]">
            {(
              [
                ['classic', 'KTV 经典版'],
                ['mild', '聚会温和版'],
              ] as Array<[MissPreset, string]>
            ).map(([preset, label]) => (
              <button
                key={preset}
                onClick={() => onAction({ type: 'setPreset', preset })}
                className={`rounded-md px-2.5 py-1 transition ${
                  view.preset === preset
                    ? 'bg-[var(--surface)] font-medium text-[var(--ink)]'
                    : 'text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowEditor((v) => !v)}
            className="btn-ghost rounded-lg p-1.5"
            title="查看或修改 13 张酒令"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Persistent Live Identity Bar (Miss + Crazy) */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div
          className={`flex items-center justify-between rounded-2xl px-4 py-3 text-xs ${
            view.missHolder
              ? 'border border-[var(--accent)]/50 bg-[var(--accent)]/10'
              : 'card-surface'
          }`}
        >
          <div>
            <div className="text-[11px] text-muted">当前小姐（2 · 随叫随陪）</div>
            <div className="mt-0.5 text-sm font-semibold">
              {view.missHolder ? view.missHolder.name : '虚位以待'}
            </div>
          </div>

          <button
            disabled={!view.missHolder}
            onClick={() => {
              onTone('clink');
              onAction({ type: 'callMissDrink' });
            }}
            className="btn-primary flex items-center gap-1 rounded-xl px-3 py-2 text-xs"
          >
            <Wine className="h-3.5 w-3.5" />
            <span>喊小姐陪一个</span>
          </button>
        </div>

        <div
          className={`flex items-center justify-between rounded-2xl px-4 py-3 text-xs ${
            view.crazyHolder
              ? 'border border-[var(--danger)]/45 bg-[var(--danger)]/10'
              : 'card-surface'
          }`}
        >
          <div>
            <div className="text-[11px] text-muted">当前神经病（10 · 别跟TA搭话）</div>
            <div className="mt-0.5 text-sm font-semibold">
              {view.crazyHolder ? view.crazyHolder.name : '暂无神经病'}
            </div>
          </div>
          {view.crazyHolder && (
            <span className="rounded-lg bg-[var(--danger)]/15 px-2.5 py-1 text-[11px] font-medium text-[var(--danger)]">
              搭话即喝
            </span>
          )}
        </div>
      </div>

      {/* Main Card Flip Stage */}
      <div className="card-surface flex flex-col items-center rounded-2xl px-5 py-7 text-center">
        <p className="mb-5 text-xs text-muted">{view.lastMessage}</p>

        {view.current ? (
          <div
            key={view.current.card.id}
            className="animate-pop mb-6 flex w-44 flex-col justify-between rounded-2xl border border-[var(--border-strong)] bg-[#f8f5ef] p-4 text-[#181613] shadow-lg"
            style={{ aspectRatio: '5 / 7' }}
          >
            <div
              className={`text-left text-2xl font-bold leading-none ${
                isRed ? 'text-[#b9413b]' : ''
              }`}
            >
              <div>{view.current.card.rank}</div>
              <div className="text-lg">{view.current.card.suit}</div>
            </div>
            <div className={`text-5xl ${isRed ? 'text-[#b9413b]' : ''}`}>
              {view.current.card.suit}
            </div>
            <div
              className={`rotate-180 text-left text-2xl font-bold leading-none ${
                isRed ? 'text-[#b9413b]' : ''
              }`}
            >
              <div>{view.current.card.rank}</div>
              <div className="text-lg">{view.current.card.suit}</div>
            </div>
          </div>
        ) : (
          <div
            onClick={isMyTurn ? handleDraw : undefined}
            className="mb-6 flex w-44 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--accent)]/45 bg-[var(--surface-2)] p-4 text-muted transition hover:border-[var(--accent)]"
            style={{ aspectRatio: '5 / 7' }}
          >
            <Sparkles className="mb-2 h-8 w-8 text-[var(--accent)]/75" />
            <span className="text-xs">点击翻开第一张</span>
          </div>
        )}

        {view.current && (
          <div className="mb-6 w-full max-w-md rounded-2xl card-elevated p-4 text-left">
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-[var(--accent)]">
                {view.current.card.rank} · {view.current.rule.title}
              </span>
              <span className="text-xs text-muted">{view.current.drawerName} 抽中</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink)]/90">
              {view.current.rule.desc}
            </p>

            {/* Quick Penalty + Auto-Call-Miss Helper for Social / Interactive Cards */}
            {view.players.length > 1 && (
              <div className="mt-3.5 border-t border-subtle pt-3">
                <div className="mb-2 flex items-center justify-between text-[11px] text-muted">
                  <span>快速记受罚者：</span>
                  {view.missHolder && (
                    <label className="flex cursor-pointer items-center gap-1.5 text-[var(--accent)]">
                      <input
                        type="checkbox"
                        checked={includeMissOnPenalty}
                        onChange={(e) => setIncludeMissOnPenalty(e.target.checked)}
                        className="accent-[var(--accent)]"
                      />
                      <span>连带小姐（{view.missHolder.name}）陪喝</span>
                    </label>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {view.players.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        onTone('clink');
                        onAction({
                          type: 'penalize',
                          targetId: p.id,
                          sips: 1,
                          includeMiss: includeMissOnPenalty,
                        });
                      }}
                      className="btn-ghost rounded-lg px-2.5 py-1 text-xs"
                    >
                      {p.name} 喝 1 口
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {view.finished ? (
          <button
            onClick={() => onAction({ type: 'restart' })}
            className="btn-primary flex items-center gap-2 rounded-xl px-7 py-3 text-sm"
          >
            <RotateCcw className="h-4 w-4" />
            <span>重新洗牌开新局</span>
          </button>
        ) : (
          <button
            disabled={!isMyTurn}
            onClick={handleDraw}
            className="btn-primary rounded-xl px-8 py-3 text-sm"
          >
            {isMyTurn
              ? `翻一张牌${currentPlayer ? `（${currentPlayer.name}）` : ''}`
              : `等待 ${currentPlayer?.name || '下家'} 翻牌…`}
          </button>
        )}
      </div>

      {/* Held Props Tray (4 摸鼻子 / 5 照相机 / 8 厕所免死) */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-medium">随身道具栏（4 摸鼻子 / 5 照相机 / 8 厕所免死）</span>
          <span className="text-muted">{view.heldProps.length} 张待发动</span>
        </div>

        {view.heldProps.length === 0 ? (
          <div className="rounded-xl bg-[var(--surface-2)]/60 py-4 text-center text-xs text-muted">
            抽到 4、5、8 会自动收入这里，随时点击发动或消耗
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {view.heldProps.map((prop) => {
              const ownerObj = view.players.find((pl) => pl.id === prop.ownerId);
              const canUse =
                isLocal || prop.ownerId === myPlayerId || Boolean(isHost && ownerObj?.isGuest);
              return (
                <div
                  key={prop.id}
                  className="flex items-center justify-between rounded-xl card-elevated px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {prop.rank === '5' ? (
                      <Camera className="h-4 w-4 text-[var(--accent)]" />
                    ) : prop.rank === '8' ? (
                      <Shield className="h-4 w-4 text-[var(--sage)]" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-[var(--accent)]" />
                    )}
                    <div>
                      <div className="font-medium">
                        {prop.rank} · {prop.title}
                      </div>
                      <div className="text-[11px] text-muted">持有：{prop.ownerName}</div>
                    </div>
                  </div>
                  <button
                    disabled={!canUse}
                    onClick={() => {
                      onTone('win');
                      onAction(
                        {
                          type: 'useProp',
                          propId: prop.id,
                          _guestActorId: !isLocal && ownerObj?.isGuest ? prop.ownerId : undefined,
                        },
                        isLocal ? prop.ownerId : undefined,
                      );
                    }}
                    className="btn-primary rounded-lg px-3 py-1.5 text-[11px]"
                  >
                    发动
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Editable 13-Rank Rule Sheet */}
      {showEditor && (
        <div className="card-surface rounded-2xl p-4">
          <div className="mb-3 text-xs font-semibold">全套 A–K 酒令表（点击标题可直接修改）</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RANKS.map((rank) => {
              const r = view.rules[rank];
              return (
                <div key={rank} className="rounded-xl card-elevated p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--accent)]/15 font-mono font-bold text-[var(--accent)]">
                      {rank}
                    </span>
                    <input
                      defaultValue={r.title}
                      onBlur={(e) => {
                        if (e.target.value !== r.title) {
                          onAction({
                            type: 'updateRankRule',
                            rank,
                            title: e.target.value,
                            desc: r.desc,
                          });
                        }
                      }}
                      className="w-full bg-transparent font-medium focus:outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-muted">{r.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
