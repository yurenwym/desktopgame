import type { GameId } from '@desktopgame/shared';

const STORAGE_KEY = 'juyiju_profile_v1';

const DEFAULT_NICKNAMES = [
  '海盐', '白桃', '乌龙', '青柠', '麦芽', '晚风', '苏打', '琥珀',
  '柚子', '焦糖', '薄荷', '半糖', '微光', '山茶', '松果', '木槿',
];

export interface UserProfile {
  playerId: string;
  name: string;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  theme: 'dark' | 'light';
  favorites: GameId[];
  lastRoomCode: string | null;
}

function randomNickname(): string {
  return DEFAULT_NICKNAMES[Math.floor(Math.random() * DEFAULT_NICKNAMES.length)];
}

function createId(): string {
  return `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed.playerId && parsed.name) {
        return {
          playerId: parsed.playerId,
          name: parsed.name,
          soundEnabled: parsed.soundEnabled !== false,
          hapticsEnabled: parsed.hapticsEnabled !== false,
          theme: parsed.theme === 'light' ? 'light' : 'dark',
          favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
          lastRoomCode: parsed.lastRoomCode || null,
        };
      }
    }
  } catch {
    // ignore storage failures
  }
  const fresh: UserProfile = {
    playerId: createId(),
    name: randomNickname(),
    soundEnabled: true,
    hapticsEnabled: true,
    theme: 'dark',
    favorites: [],
    lastRoomCode: null,
  };
  saveProfile(fresh);
  return fresh;
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage failures
  }
}

export function applyTheme(theme: 'dark' | 'light'): void {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', theme === 'light' ? '#f6f4ef' : '#131210');
  }
}
