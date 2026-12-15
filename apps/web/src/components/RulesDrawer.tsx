import { BookOpen, Check, ChevronDown, ChevronUp } from 'lucide-react';
import type { GameCatalogItem } from '@desktopgame/shared';

interface RulesBarProps {
  game: GameCatalogItem;
  expanded: boolean;
  onToggle: () => void;
  rulesReady?: boolean;
  unreadCount?: number;
  onMarkReady?: () => void;
}

export function RulesBar({
  game,
  expanded,
  onToggle,
  rulesReady,
  unreadCount,
  onMarkReady,
}: RulesBarProps) {
  return (
    <div className="card-surface rounded-2xl">
      <div className="flex items-center justify-between px-4 py-2.5 text-xs">
        <button
          onClick={onToggle}
          className="flex items-center gap-1.5 text-muted hover:text-[var(--ink)]"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>规则速览</span>
          {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        <div className="flex items-center gap-2.5">
          {typeof unreadCount === 'number' && unreadCount > 0 && (
            <span className="text-[11px] text-muted">还有 {unreadCount} 人在看规则</span>
          )}
          {onMarkReady && (
            <button
              onClick={onMarkReady}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                rulesReady
                  ? 'bg-[var(--sage)]/15 text-[var(--sage)]'
                  : 'btn-ghost text-[var(--ink)]'
              }`}
            >
              {rulesReady && <Check className="h-3 w-3" />}
              {rulesReady ? '已读懂' : '我看懂了'}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-subtle px-4 py-3 text-xs leading-relaxed text-muted space-y-1.5">
          {game.quickRules.map((line, i) => (
            <div key={i} className="flex gap-2">
              <span className="text-[var(--accent)]">{i + 1}.</span>
              <span>{line}</span>
            </div>
          ))}
          <div className="pt-1 text-[11px] text-[var(--accent)]/90">
            酒局联动：{game.drinkHookSummary}
          </div>
        </div>
      )}
    </div>
  );
}
