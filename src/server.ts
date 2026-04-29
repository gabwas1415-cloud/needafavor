import 'dotenv/config';
import app from './app';
import { createSchema } from './db/schema';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3001;

async function start() {
  await createSchema();
  console.log('Database schema ready');

  app.listen(PORT, () => {
    console.log(`NeedaFavor API running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});