import { useState } from 'react';
import { ArrowRight, Check, Plus, Vote } from 'lucide-react';
import {
  PROMPT_DECK_LABELS,
  type NeverHaveIView as NeverViewType,
  type PromptDeckKey,
} from '@desktopgame/shared';

interface NeverHaveIViewProps {
  view: NeverViewType;
  myPlayerId: string;
  isLocal?: boolean;
  onAction: (action: Record<string, unknown>, actorOverrideId?: string) => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}

const DECK_KEYS: PromptDeckKey[] = ['friends', 'daily', 'love', 'work'];

export function NeverHaveIView({
  view,
  myPlayerId,
  isLocal,
  onAction,
  onTone,
}: NeverHaveIViewProps) {
  const [customText, setCustomText] = useState('');

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customText.trim()) return;
    onAction({ type: 'addCustomPrompt', text: customText });
    setCustomText('');
  };

  const iConfessed = view.confessedIds.includes(myPlayerId);
  const iPassed = view.passedIds.includes(myPlayerId);

  return (
    <div className="space-y-4">
      {/* Mode & Deck Selector */}
      <div className="card-surface space-y-3 rounded-2xl p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            <button
              onClick={() => onAction({ type: 'setMode', mode: 'never' })}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                view.mode === 'never' ? 'btn-primary' : 'text-muted hover:text-[var(--ink)]'
              }`}
            >
              我有你没有
            </button>
            <button
              onClick={() => onAction({ type: 'setMode', mode: 'most-likely' })}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                view.mode === 'most-likely' ? 'btn-primary' : 'text-muted hover:text-[var(--ink)]'
              }`}
            >
              谁最可能
            </button>
          </div>
          <span className="text-xs text-muted">第 {view.round} 题</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-muted">题库：</span>
          {DECK_KEYS.map((dk) => {
            const active = view.selectedDecks.includes(dk);
            return (
              <button
                key={dk}
                onClick={() => onAction({ type: 'toggleDeck', deck: dk })}
                className={`rounded-lg px-2.5 py-1 transition ${
                  active
                    ? 'bg-[var(--accent)]/16 font-medium text-[var(--accent)]'
                    : 'bg-[var(--surface-2)] text-muted'
                }`}
              >
                {PROMPT_DECK_LABELS[dk]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Prompt Card */}
      <div className="card-surface rounded-2xl px-6 py-8 text-center">
        <div className="mb-3 text-[11px] uppercase tracking-widest text-[var(--accent)]">
          {view.mode === 'never' ? 'NEVER HAVE I EVER' : 'WHO IS MOST LIKELY TO'}
        </div>

        <h2
          key={view.currentPrompt}
          className="animate-pop mx-auto max-w-lg text-xl font-semibold leading-relaxed sm:text-2xl"
        >
          {view.currentPrompt}
        </h2>

        <p className="mt-4 text-xs text-muted">{view.lastMessage}</p>

        {/* Action Area */}
        {view.mode === 'never' ? (
          <div className="mt-6 space-y-4">
            {isLocal ? (
              <div>
                <div className="mb-2.5 text-xs text-muted">
                  点击做过这件事的玩家头像记一口（线下直接点名）：
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {view.players.map((p) => {
                    const hit = view.confessedIds.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          onTone('clink');
                          onAction({ type: 'confess', didIt: !hit }, p.id);
                        }}
                        className={`rounded-xl px-4 py-2 text-xs font-medium transition ${
                          hit
                            ? 'bg-[var(--danger)] text-white'
                            : 'btn-ghost'
                        }`}
                      >
                        {p.name} {hit ? '· 已认领' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex justify-center gap-3">
                <button
                  onClick={() => {
                    onTone('clink');
                    onAction({ type: 'confess', didIt: true });
                  }}
                  className={`rounded-xl px-6 py-2.5 text-sm font-medium transition ${
                    iConfessed ? 'bg-[var(--danger)] text-white' : 'btn-primary'
                  }`}
                >
                  我做过 · 喝一口
                </button>
                <button
                  onClick={() => {
                    onTone('tap');
                    onAction({ type: 'confess', didIt: false });
                  }}
                  className={`rounded-xl px-6 py-2.5 text-sm transition ${
                    iPassed ? 'border border-[var(--sage)] text-[var(--sage)]' : 'btn-ghost'
                  }`}
                >
                  没做过
                </button>
              </div>
            )}

            {view.confessedIds.length > 0 && (
              <div className="text-xs text-muted">
                本轮中招：
                <span className="text-[var(--danger)]">
                  {view.confessedIds
                    .map((id) => view.players.find((p) => p.id === id)?.name)
                    .filter(Boolean)
                    .join('、')}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {!view.revealed ? (
              <>
                <div className="text-xs text-muted">
                  {isLocal
                    ? '大家倒数 3-2-1 齐指后，点击选出票王记罚酒：'
                    : '匿名投票选出最符合的人：'}
                </div>
                <div className="mx-auto grid max-w-md grid-cols-2 gap-2 sm:grid-cols-3">
                  {view.players.map((p) => {
                    const picked = view.myVote === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => {
                          onTone('tap');
                          if (isLocal) {
                            onAction({ type: 'vote', targetId: p.id });
                            onAction({ type: 'reveal' });
                          } else {
                            onAction({ type: 'vote', targetId: p.id });
                          }
                        }}
                        className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-medium transition ${
                          picked ? 'btn-primary' : 'btn-ghost'
                        }`}
                      >
                        {picked && <Check className="h-3.5 w-3.5" />}
                        <span>{p.name}</span>
                      </button>
                    );
                  })}
                </div>

                {!isLocal && (
                  <div className="flex items-center justify-center gap-3 pt-1">
                    <span className="text-xs text-muted">
                      已投票 {view.votedPlayerIds.length}/{view.players.length}
                    </span>
                    <button
                      onClick={() => {
                        onTone('clink');
                        onAction({ type: 'reveal' });
                      }}
                      className="btn-ghost flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs"
                    >
                      <Vote className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>立即开票</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="mx-auto max-w-md space-y-2 text-left">
                {view.players
                  .map((p) => ({ player: p, votes: view.voteCounts?.[p.id] || 0 }))
                  .sort((a, b) => b.votes - a.votes)
                  .map(({ player, votes }) => {
                    const isTop = view.topTargets.includes(player.id);
                    return (
                      <div
                        key={player.id}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs ${
                          isTop
                            ? 'border border-[var(--danger)]/50 bg-[var(--danger)]/12'
                            : 'card-elevated'
                        }`}
                      >
                        <span className="font-medium">
                          {player.name} {isTop ? '👑 票王' : ''}
                        </span>
                        <span className="font-mono">{votes} 票</span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}

        <div className="mt-7">
          <button
            onClick={() => {
              onTone('card');
              onAction({ type: 'nextPrompt' });
            }}
            className="btn-primary inline-flex items-center gap-2 rounded-xl px-7 py-2.5 text-sm"
          >
            <span>下一题</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Quick Custom Prompt Injector */}
      <form onSubmit={handleAddCustom} className="card-surface flex gap-2 rounded-2xl p-3">
        <input
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          placeholder="现场即兴出一道熟人梗题目…"
          className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3.5 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
        />
        <button type="submit" className="btn-ghost flex shrink-0 items-center gap-1 rounded-xl px-3.5 text-xs">
          <Plus className="h-3.5 w-3.5" />
          <span>立即出题</span>
        </button>
      </form>
    </div>
  );
}
