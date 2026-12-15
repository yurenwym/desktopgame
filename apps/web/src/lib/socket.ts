import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
    });
  }
  return socket;
}

export function emitAck<T = { ok: boolean; error?: string }>(
  event: string,
  payload?: unknown,
): Promise<T> {
  return new Promise((resolve) => {
    const s = getSocket();
    if (payload === undefined) {
      s.emit(event, (res: T) => resolve(res));
    } else {
      s.emit(event, payload, (res: T) => resolve(res));
    }
  });
}
