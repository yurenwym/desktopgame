export type GameId =
  | 'miss-card'
  | 'liars-dice'
  | 'bomb-roulette'
  | 'never-have-i'
  | 'color-clash'
  | 'liars-tavern'
  | 'word-mahjong'
  | 'dou-niu'
  | 'texas-holdem';

export type GameCategory = 'drinking' | 'boardgame';
export type DrinkIntensity = 'light' | 'tipsy' | 'wild';

export interface DrinkConfig {
  enabled: boolean;
  beverageMode: boolean; // true = 无酒精饮料替代模式
  intensity: DrinkIntensity;
}

export interface DrinkPenalty {
  playerId: string;
  sips: number;
  reason: string;
}

export interface DrinkEvent {
  id: string;
  playerId: string;
  playerName: string;
  sips: number;
  label: string;
  reason: string;
  timestamp: number;
}

export interface GamePlayer {
  id: string;
  name: string;
  isBot: boolean;
  isGuest?: boolean; // 房主代管的线下同桌玩家
}

export interface PartyPlayer extends GamePlayer {
  seat: number;
  isHost: boolean;
  online: boolean;
  rulesReady: boolean;
  drinkCount: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  isSystem?: boolean;
  timestamp: number;
}

export interface ActiveGameMeta {
  gameId: GameId;
  options: Record<string, unknown>;
  startedAt: number;
}

export interface PartyRoomState {
  code: string;
  title: string;
  isPublic: boolean;
  maxSeats: number;
  players: PartyPlayer[];
  chat: ChatMessage[];
  drinkConfig: DrinkConfig;
  drinkEvents: DrinkEvent[];
  activeGame: ActiveGameMeta | null;
}

export interface PublicRoomSummary {
  code: string;
  title: string;
  hostName: string;
  playerCount: number;
  maxSeats: number;
  activeGameId: GameId | null;
  drinkEnabled: boolean;
}

export interface GameCatalogItem {
  id: GameId;
  name: string;
  subtitle: string;
  category: GameCategory;
  minPlayers: number;
  maxPlayers: number;
  durationMin: number;
  supportsBot: boolean;
  supportsOffline: boolean;
  tags: string[];
  badge?: string;
  summary: string;
  quickRules: string[];
  drinkHookSummary: string;
}

export interface GameActionResult<TState> {
  state: TState;
  drinkPenalties?: DrinkPenalty[];
  error?: string;
}

export interface GamePlugin<
  TState = unknown,
  TView = unknown,
  TAction = Record<string, unknown>,
> {
  id: GameId;
  createInitialState: (
    players: GamePlayer[],
    options?: Record<string, unknown>,
  ) => TState;
  applyAction: (
    state: TState,
    playerId: string,
    action: TAction,
  ) => GameActionResult<TState>;
  projectForPlayer: (state: TState, playerId: string) => TView;
  getBotAction?: (state: TState, botId: string) => TAction | null;
}
