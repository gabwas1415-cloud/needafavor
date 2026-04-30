import { IncomingMessage, Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import jwt from 'jsonwebtoken';
import { URL } from 'url';
import { AuthPayload } from './types/index';

interface AuthedSocket extends WebSocket {
  userId?: string;
  handle?: string;
  isAlive?: boolean;
}

const sockets = new Map<string, Set<AuthedSocket>>();

function add(userId: string, ws: AuthedSocket) {
  if (!sockets.has(userId)) sockets.set(userId, new Set());
  sockets.get(userId)!.add(ws);
}

function remove(userId: string, ws: AuthedSocket) {
  const set = sockets.get(userId);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) sockets.delete(userId);
}

export function sendToUser(userId: string, payload: unknown): void {
  const set = sockets.get(userId);
  if (!set) return;
  const data = JSON.stringify(payload);
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) ws.send(data);
  }
}

export function isOnline(userId: string): boolean {
  return sockets.has(userId);
}

export function attachWebSocket(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const token = url.searchParams.get('token');
    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    let payload: AuthPayload;
    try {
      const secret = process.env.JWT_SECRET ?? 'dev-secret';
      payload = jwt.verify(token, secret) as AuthPayload;
    } catch {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      const authed = ws as AuthedSocket;
      authed.userId = payload.userId;
      authed.handle = payload.handle;
      authed.isAlive = true;
      wss.emit('connection', authed, req);
    });
  });

  wss.on('connection', (ws: AuthedSocket, _req: IncomingMessage) => {
    if (!ws.userId) { ws.close(); return; }
    add(ws.userId, ws);

    ws.send(JSON.stringify({ type: 'ready', userId: ws.userId }));

    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('message', (raw) => {
      let parsed: { type?: string; to?: string };
      try {
        parsed = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (parsed.type === 'typing' && typeof parsed.to === 'string' && ws.userId) {
        sendToUser(parsed.to, { type: 'typing', from: ws.userId });
      }
    });

    ws.on('close', () => {
      if (ws.userId) remove(ws.userId, ws);
    });
  });

  // heartbeat to drop dead connections
  const interval = setInterval(() => {
    for (const set of sockets.values()) {
      for (const ws of set) {
        if (ws.isAlive === false) { ws.terminate(); continue; }
        ws.isAlive = false;
        ws.ping();
      }
    }
  }, 30000);

  wss.on('close', () => clearInterval(interval));

  return wss;
}
