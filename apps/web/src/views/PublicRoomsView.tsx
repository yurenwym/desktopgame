import { useEffect, useState } from 'react';
import { RefreshCw, Users, Wine } from 'lucide-react';
import { GAME_MAP, type PublicRoomSummary } from '@desktopgame/shared';

interface PublicRoomsViewProps {
  onJoinParty: (code: string) => void;
  onCreateParty: () => void;
}

export function PublicRoomsView({ onJoinParty, onCreateParty }: PublicRoomsViewProps) {
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/party/public');
      const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
      setRooms(data.rooms || []);
    } catch {
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">公开派对</h2>
          <p className="text-xs text-muted">房主勾选「公开此房间」后会出现在这里</p>
        </div>
        <button
          onClick={load}
          className="btn-ghost flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>刷新</span>
        </button>
      </div>

      {rooms.length === 0 ? (
        <div className="card-surface rounded-2xl px-6 py-14 text-center">
          <p className="text-sm text-muted">暂时没有公开中的派对房</p>
          <button
            onClick={onCreateParty}
            className="btn-primary mt-4 rounded-xl px-5 py-2 text-xs"
          >
            自己开一间房
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {rooms.map((r) => (
            <div
              key={r.code}
              className="card-surface flex items-center justify-between rounded-2xl p-4"
            >
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold">{r.title}</span>
                  <span className="font-mono text-xs text-[var(--accent)]">{r.code}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {r.playerCount}/{r.maxSeats}
                  </span>
                  <span>
                    {r.activeGameId ? `正在玩 ${GAME_MAP[r.activeGameId]?.name}` : '选游戏中'}
                  </span>
                  {r.drinkEnabled && <Wine className="h-3 w-3 text-[var(--accent)]" />}
                </div>
              </div>

              <button
                onClick={() => onJoinParty(r.code)}
                className="btn-primary shrink-0 rounded-xl px-4 py-2 text-xs"
              >
                加入
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
