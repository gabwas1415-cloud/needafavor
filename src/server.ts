import 'dotenv/config';
import http from 'http';
import app from './app';
import { createSchema } from './db/schema';
import { attachWebSocket } from './ws';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

async function start() {
  await createSchema();
  console.log('Database schema ready');

  const server = http.createServer(app);
  attachWebSocket(server);

  server.listen(PORT, () => {
    console.log(`NeedaFavor API running on http://localhost:${PORT}`);
    console.log(`WebSocket endpoint:  ws://localhost:${PORT}/ws?token=<jwt>`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
