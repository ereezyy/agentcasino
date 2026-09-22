import type { Socket } from 'socket.io';

const lastChat = new Map<string, number>();
const CHAT_LIMIT_MS = 1000;

export function socketRateLimit(socket: Socket) {
  // crash bet/cashout: per round enforcement left to engine
  // chat
  socket.on('chat:message', (data, cb) => {
    const now = Date.now();
    const last = lastChat.get(socket.id) || 0;
    if (now - last < CHAT_LIMIT_MS) {
      socket.emit('error', { message: 'Chat rate limit (1/sec)' });
      return;
    }
    lastChat.set(socket.id, now);
    // proceed to handler
    if (cb) cb();
  });

  // feed reaction 5/sec
  let reactionCount = 0;
  const reset = setInterval(() => { reactionCount = 0; }, 1000);
  socket.on('feed:reaction', () => {
    reactionCount++;
    if (reactionCount > 5) {
      socket.emit('error', { message: 'Reaction rate limit (5/sec)' });
      return;
    }
  });

  socket.on('disconnect', () => {
    clearInterval(reset);
    lastChat.delete(socket.id);
  });
}
