import { WebSocketServer } from 'ws';

export function createMatchHub(server) {
  const wss = new WebSocketServer({ server, path: '/ws' });
  const rooms = new Map(); // matchId -> Set<WebSocket>

  function joinRoom(matchId, ws) {
    if (!rooms.has(matchId)) rooms.set(matchId, new Set());
    rooms.get(matchId).add(ws);
  }

  function leaveRoom(matchId, ws) {
    const set = rooms.get(matchId);
    if (!set) return;
    set.delete(ws);
    if (set.size === 0) rooms.delete(matchId);
  }

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = (url.searchParams.get('matchId') || 'demo').trim();

    joinRoom(matchId, ws);
    ws.send(JSON.stringify({ type: 'connected', matchId }));

    ws.on('close', () => leaveRoom(matchId, ws));
    ws.on('error', () => leaveRoom(matchId, ws));
  });

  function broadcast(matchId, payload) {
    const set = rooms.get(matchId);
    if (!set) return;
    const msg = JSON.stringify(payload);
    for (const client of set) {
      if (client.readyState === 1) {
        client.send(msg);
      }
    }
  }

  return { broadcast };
}