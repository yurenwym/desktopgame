import { useState } from 'react';
import { Moon, Sun, Volume2, VolumeX, Smartphone } from 'lucide-react';
import { GAME_CATALOG } from '@desktopgame/shared';
import type { UserProfile } from '../lib/identity';

interface ProfileViewProps {
  profile: UserProfile;
  onUpdate: (patch: Partial<UserProfile>) => void;
}

export function ProfileView({ profile, onUpdate }: ProfileViewProps) {
  const [nameInput, setNameInput] = useState(profile.name);
  const [saved, setSaved] = useState(false);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim().slice(0, 14);
    if (!trimmed) return;
    onUpdate({ name: trimmed });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const favGames = GAME_CATALOG.filter((g) => profile.favorites.includes(g.id));

  return (
    <div className="space-y-4 pb-24">
      <div className="card-surface rounded-2xl p-5">
        <h2 className="text-base font-semibold">个人设置</h2>
        <p className="mt-0.5 text-xs text-muted">无需注册，偏好保存在当前设备</p>

        <form onSubmit={handleSaveName} className="mt-4 flex gap-2">
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            maxLength={14}
            placeholder="你的聚会昵称"
            className="w-full rounded-xl border border-subtle bg-[var(--surface-2)] px-3.5 py-2 text-sm focus:border-[var(--accent)] focus:outline-none"
          />
          <button type="submit" className="btn-primary shrink-0 rounded-xl px-4 py-2 text-xs">
            {saved ? '已保存' : '改昵称'}
          </button>
        </form>
      </div>

      <div className="card-surface divide-y divide-[var(--border)] rounded-2xl">
        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-sm">
            {profile.theme === 'dark' ? (
              <Moon className="h-4 w-4 text-[var(--accent)]" />
            ) : (
              <Sun className="h-4 w-4 text-[var(--accent)]" />
            )}
            <span>界面主题</span>
          </div>
          <div className="flex rounded-xl bg-[var(--surface-2)] p-1 text-xs">
            <button
              onClick={() => onUpdate({ theme: 'dark' })}
              className={`rounded-lg px-3 py-1 transition ${
                profile.theme === 'dark' ? 'bg-[var(--surface)] font-medium shadow-xs' : 'text-muted'
              }`}
            >
              深色
            </button>
            <button
              onClick={() => onUpdate({ theme: 'light' })}
              className={`rounded-lg px-3 py-1 transition ${
                profile.theme === 'light' ? 'bg-[var(--surface)] font-medium shadow-xs' : 'text-muted'
              }`}
            >
              浅色
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-sm">
            {profile.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[var(--accent)]" />
            ) : (
              <VolumeX className="h-4 w-4 text-muted" />
            )}
            <span>轻触音效</span>
          </div>
          <button
            onClick={() => onUpdate({ soundEnabled: !profile.soundEnabled })}
            className={`rounded-full px-3.5 py-1 text-xs font-medium ${
              profile.soundEnabled
                ? 'bg-[var(--accent)]/18 text-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-muted'
            }`}
          >
            {profile.soundEnabled ? '已开启' : '已静音'}
          </button>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5 text-sm">
            <Smartphone className="h-4 w-4 text-[var(--accent)]" />
            <span>手机震动反馈</span>
          </div>
          <button
            onClick={() => onUpdate({ hapticsEnabled: !profile.hapticsEnabled })}
            className={`rounded-full px-3.5 py-1 text-xs font-medium ${
              profile.hapticsEnabled
                ? 'bg-[var(--accent)]/18 text-[var(--accent)]'
                : 'bg-[var(--surface-2)] text-muted'
            }`}
          >
            {profile.hapticsEnabled ? '已开启' : '已关闭'}
          </button>
        </div>
      </div>

      <div className="card-surface rounded-2xl p-5">
        <div className="text-sm font-semibold">我的收藏</div>
        {favGames.length === 0 ? (
          <p className="mt-2 text-xs text-muted">在大厅点亮卡片右上角星标即可置顶常玩游戏</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {favGames.map((g) => (
              <span
                key={g.id}
                className="rounded-xl bg-[var(--surface-2)] px-3 py-1.5 text-xs"
              >
                {g.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
