import type { DrinkConfig, DrinkEvent, DrinkIntensity, DrinkPenalty, PartyPlayer } from './types.js';
import { makeId } from './rng.js';

export const DEFAULT_DRINK_CONFIG: DrinkConfig = {
  enabled: true,
  beverageMode: false,
  intensity: 'tipsy',
};

const INTENSITY_MULTIPLIER: Record<DrinkIntensity, number> = {
  light: 1,
  tipsy: 1,
  wild: 2,
};

export function formatSipLabel(sips: number, beverageMode: boolean): string {
  const unit = beverageMode ? '饮料' : '酒';
  if (sips <= 1) return `小酌 1 口${unit}`;
  if (sips === 2) return `喝 2 口${unit}`;
  if (sips === 3) return `半杯${unit}`;
  if (sips >= 4) return `满杯${unit}（${sips} 口）`;
  return `喝 ${sips} 口${unit}`;
}

export function scaleSips(baseSips: number, intensity: DrinkIntensity): number {
  if (baseSips <= 0) return 0;
  if (intensity === 'light') return Math.max(1, Math.min(baseSips, 2));
  return Math.max(1, Math.round(baseSips * INTENSITY_MULTIPLIER[intensity]));
}

export function applyDrinkPenalties(
  players: PartyPlayer[],
  penalties: DrinkPenalty[],
  config: DrinkConfig,
): DrinkEvent[] {
  if (!config.enabled || penalties.length === 0) return [];
  const events: DrinkEvent[] = [];
  const now = Date.now();

  for (const p of penalties) {
    const target = players.find((pl) => pl.id === p.playerId);
    if (!target) continue;
    const finalSips = scaleSips(p.sips, config.intensity);
    if (finalSips <= 0) continue;
    target.drinkCount += finalSips;
    events.push({
      id: makeId('drk'),
      playerId: target.id,
      playerName: target.name,
      sips: finalSips,
      label: formatSipLabel(finalSips, config.beverageMode),
      reason: p.reason,
      timestamp: now,
    });
  }
  return events;
}
