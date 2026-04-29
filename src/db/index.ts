import { createClient, Client, ResultSet, InValue } from '@libsql/client';
import path from 'path';
import fs from 'fs';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(dataDir, 'needafavor.db');

let _client: Client | null = null;

export function getDb(): Client {
  if (!_client) {
    _client = createClient({ url: `file:${dbPath}` });
  }
  return _client;
}

export async function run(sql: string, args: InValue[] = []): Promise<ResultSet> {
  return getDb().execute({ sql, args });
}

export async function all<T = Record<string, unknown>>(
  sql: string,
  args: InValue[] = []
): Promise<T[]> {
  const result = await getDb().execute({ sql, args });
  return result.rows as unknown as T[];
}

export async function get<T = Record<string, unknown>>(
  sql: string,
  args: InValue[] = []
): Promise<T | null> {
  const rows = await all<T>(sql, args);
  return rows[0] ?? null;
}