import type { GameId, GamePlugin } from '../types.js';
import { missCardPlugin } from './miss-card.js';
import { liarsDicePlugin } from './liars-dice.js';
import { bombRoulettePlugin } from './bomb-roulette.js';
import { neverHaveIPlugin } from './never-have-i.js';
import { colorClashPlugin } from './color-clash.js';
import { liarsTavernPlugin } from './liars-tavern.js';
import { wordMahjongPlugin } from './word-mahjong.js';
import { douNiuPlugin } from './dou-niu.js';
import { texasHoldemPlugin } from './texas-holdem.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_PLUGINS: Record<GameId, GamePlugin<any, any, any>> = {
  'miss-card': missCardPlugin,
  'liars-dice': liarsDicePlugin,
  'bomb-roulette': bombRoulettePlugin,
  'never-have-i': neverHaveIPlugin,
  'color-clash': colorClashPlugin,
  'liars-tavern': liarsTavernPlugin,
  'word-mahjong': wordMahjongPlugin,
  'dou-niu': douNiuPlugin,
  'texas-holdem': texasHoldemPlugin,
};

export * from './miss-card.js';
export * from './liars-dice.js';
export * from './bomb-roulette.js';
export * from './never-have-i.js';
export * from './color-clash.js';
export * from './liars-tavern.js';
export * from './word-mahjong.js';
export * from './dou-niu.js';
export * from './texas-holdem.js';
