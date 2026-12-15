import { useState } from 'react';
import { Crown, Plus, RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import type { DrinkIntensity, KingsCupState, Rank } from '@desktopgame/shared';

interface KingsCupViewProps {
  view: KingsCupState;
  myPlayerId: string;
  isLocal?: boolean;
  onAction: (action: Record<string, unknown>) => void;
  onTone: (type: 'tap' | 'card' | 'clink' | 'boom' | 'win') => void;
}

const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function KingsCupView({
  view,
  myPlayerId,
  isLocal,
  onAction,
  onTone,
}: KingsCupViewProps) {
  const [ruleInput, setRuleInput] = useState('');
  const [showEditor, setShowEditor] = useState(false);

  const currentPlayer = view.players[view.turnIndex];
  const isMyTurn = isLocal || view.players.length <= 1 || currentPlayer?.id === myPlayerId;
  const isRed = view.current?.card.suit === '♥' || view.current?.card.suit === '♦';

  const handleDraw = () => {
    onTone('card');
    onAction({ type: 'draw' });
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleInput.trim()) return;
    onAction({ type: 'addTableRule', text: ruleInput });
    setRuleInput('');
  };

  return (
    <div className="space-y-4">
      {/* Status & King's Cup Meter */}
      <div className="card-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="text-muted">剩余 {view.deck.length} 张</span>
          <span className="flex items-center gap-1 font-medium text-[var(--accent)]">
            <Crown className="h-3.5 w-3.5" />
            国王杯进度 {view.kingsDrawn}/4
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex rounded-lg bg-[var(--surface-2)] p-0.5 text-[11px]">
            {(
              [
                ['light', '轻度'],
                ['tipsy', '微醺'],
                ['wild', '狂野'],
              ] as Array<[DrinkIntensity, string]>
            ).map(([lvl, label]) => (
              <button
                key={lvl}
                onClick={() => onAction({ type: 'setIntensity', intensity: lvl })}
                className={`rounded-md px-2 py-1 ${
                  view.intensity === lvl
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
            title="查看/编辑酒令表"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main Card Stage */}
      <div className="card-surface flex flex-col items-center rounded-2xl px-5 py-7 text-center">
        <p className="mb-5 text-xs text-muted">{view.lastMessage}</p>

        {view.current ? (
          <div
            key={view.current.card.id}
            className="animate-pop mb-6 flex w-44 flex-col justify-between rounded-2xl border border-[var(--border-strong)] bg-[#f8f5ef] p-4 text-[#181613] shadow-lg"
            style={{ aspectRatio: '5 / 7' }}
          >
            <div className={`text-left text-2xl font-bold leading-none ${isRed ? 'text-[#b9413b]' : ''}`}>
              <div>{view.current.card.rank}</div>
              <div className="text-lg">{view.current.card.suit}</div>
            </div>
            <div className={`text-5xl ${isRed ? 'text-[#b9413b]' : ''}`}>
              {view.current.card.suit}
            </div>
            <div className={`rotate-180 text-left text-2xl font-bold leading-none ${isRed ? 'text-[#b9413b]' : ''}`}>
              <div>{view.current.card.rank}</div>
              <div className="text-lg">{view.current.card.suit}</div>
            </div>
          </div>
        ) : (
          <div
            onClick={isMyTurn ? handleDraw : undefined}
            className="mb-6 flex w-44 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--accent)]/40 bg-[var(--surface-2)] p-4 text-muted transition hover:border-[var(--accent)]"
            style={{ aspectRatio: '5 / 7' }}
          >
            <Crown className="mb-2 h-8 w-8 text-[var(--accent)]/70" />
            <span className="text-xs">点击翻开第一张</span>
          </div>
        )}

        {view.current && (
          <div className="mb-6 w-full max-w-md rounded-2xl card-elevated p-4 text-left">
            <div className="flex items-center justify-between">
              <span className="text-base font-semibold text-[var(--accent)]">
                {view.current.rule.title}
              </span>
              <span className="text-xs text-muted">{view.current.drawerName} 抽中</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink)]/90">
              {view.current.rule.desc}
            </p>

            {/* Quick assign drink if card is pick/social */}
            {view.players.length > 1 && view.current.rule.actionType === 'pick' && (
              <div className="mt-3 border-t border-subtle pt-3">
                <div className="mb-2 text-[11px] text-muted">点名记杯（可选）：</div>
                <div className="flex flex-wrap gap-1.5">
                  {view.players.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        onTone('clink');
                        onAction({ type: 'assignDrink', targetId: p.id, sips: 1 });
                      }}
                      className="btn-ghost rounded-lg px-2.5 py-1 text-xs"
                    >
                      {p.name} +1 口
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Primary Action */}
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

      {/* Live Table Rules (e.g. from drawing J) */}
      <div className="card-surface rounded-2xl p-4">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-medium">本局生效规矩（抽到 J 或随时立规）</span>
          <span className="text-muted">{view.activeTableRules.length} 条</span>
        </div>

        {view.activeTableRules.length > 0 && (
          <div className="mb-3 space-y-1.5">
            {view.activeTableRules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs"
              >
                <span>
                  <strong className="text-[var(--accent)]">{r.author}</strong>：{r.text}
                </span>
                <button
                  onClick={() => onAction({ type: 'removeTableRule', id: r.id })}
                  className="text-muted hover:text-[var(--danger)]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddRule} className="flex gap-2">
          <input
            value={ruleInput}
            onChange={(e) => setRuleInput(e.target.value)}
            placeholder="例如：说话不能带“我”字 / 必须左手端杯…"
            className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3 py-2 text-xs focus:border-[var(--accent)] focus:outline-none"
          />
          <button type="submit" className="btn-ghost flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            <span>立规矩</span>
          </button>
        </form>
      </div>

      {/* Collapsible Rule Sheet / Editor */}
      {showEditor && (
        <div className="card-surface rounded-2xl p-4">
          <div className="mb-3 text-xs font-semibold">全套 13 张酒令一览（可直接修改）</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RANKS.map((rank) => {
              const r = view.rules[rank];
              return (
                <div key={rank} className="rounded-xl card-elevated p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent)]/15 font-mono font-bold text-[var(--accent)]">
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
