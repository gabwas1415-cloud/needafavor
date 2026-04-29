import { getDb } from './index';

export async function createSchema(): Promise<void> {
  const db = getDb();

  await db.batch([
    {
      sql: `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        initials TEXT NOT NULL,
        handle TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'member',
        school TEXT,
        company TEXT,
        role TEXT,
        tagline TEXT,
        bio TEXT,
        favors_given INTEGER NOT NULL DEFAULT 0,
        favors_received INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS user_skills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        skill_name TEXT NOT NULL,
        UNIQUE(user_id, skill_name)
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS favors (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL,
        subcategory TEXT,
        person_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        urgency TEXT NOT NULL DEFAULT 'relaxed',
        visibility TEXT NOT NULL DEFAULT 'public',
        nda INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS favor_offers (
        id TEXT PRIMARY KEY,
        favor_id TEXT NOT NULL REFERENCES favors(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(favor_id, user_id)
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS nda_signatures (
        id TEXT PRIMARY KEY,
        favor_id TEXT NOT NULL REFERENCES favors(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        signature TEXT NOT NULL,
        signed_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(favor_id, user_id)
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS connections (
        id TEXT PRIMARY KEY,
        requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status TEXT NOT NULL DEFAULT 'pending',
        note TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(requester_id, addressee_id)
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        receiver_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        text TEXT NOT NULL,
        read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS ratings (
        id TEXT PRIMARY KEY,
        rater_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rated_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
        comment TEXT,
        skill_endorsed TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      args: [],
    },
    {
      sql: `CREATE TABLE IF NOT EXISTS ledger (
        id TEXT PRIMARY KEY,
        from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        description TEXT NOT NULL,
        category TEXT,
        subcategory TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      args: [],
    },
  ]);
}