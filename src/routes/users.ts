import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index';
import { InValue } from '@libsql/client';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { UserRow } from '../types/index';

const router = Router();

function sanitizeUser(u: UserRow, withEmail = false) {
  return {
    id: u.id,
    name: u.name,
    initials: u.initials,
    handle: u.handle,
    ...(withEmail ? { email: u.email } : {}),
    type: u.type,
    school: u.school,
    company: u.company,
    role: u.role,
    tagline: u.tagline,
    bio: u.bio,
    favorsGiven: u.favors_given,
    favorsReceived: u.favors_received,
    createdAt: u.created_at,
  };
}

async function attachUserExtras(user: ReturnType<typeof sanitizeUser>, userId: string) {
  const skills = await all<{ skill_name: string }>(
    'SELECT skill_name FROM user_skills WHERE user_id = ?',
    [userId]
  );
  const ratings = await all<{ rating: number }>(
    'SELECT rating FROM ratings WHERE rated_id = ?',
    [userId]
  );
  const connections = await all<{ addressee_id: string; requester_id: string }>(
    `SELECT requester_id, addressee_id FROM connections
     WHERE (requester_id = ? OR addressee_id = ?) AND status = 'accepted'`,
    [userId, userId]
  );
  const endorsements = await all<{ skill_endorsed: string; cnt: number }>(
    `SELECT skill_endorsed, COUNT(*) as cnt FROM ratings
     WHERE rated_id = ? AND skill_endorsed IS NOT NULL
     GROUP BY skill_endorsed`,
    [userId]
  );

  const avg =
    ratings.length > 0
      ? +(ratings.reduce((a, r) => a + r.rating, 0) / ratings.length).toFixed(1)
      : null;

  const connIds = connections.map((c) =>
    c.requester_id === userId ? c.addressee_id : c.requester_id
  );

  const endorseMap: Record<string, number> = {};
  for (const e of endorsements) {
    if (e.skill_endorsed) endorseMap[e.skill_endorsed] = e.cnt;
  }

  return {
    ...user,
    skills: skills.map((s) => s.skill_name),
    ratings: ratings.map((r) => r.rating),
    reputation: avg,
    connections: connIds,
    endorsements: endorseMap,
  };
}

// GET /api/users  — list all users
router.get('/', optionalAuth, async (_req: Request, res: Response) => {
  const users = await all<UserRow>('SELECT * FROM users ORDER BY created_at DESC');
  const result = await Promise.all(
    users.map((u) => attachUserExtras(sanitizeUser(u), u.id))
  );
  res.json(result);
});

// GET /api/users/me  — current user full profile
router.get('/me', requireAuth, async (req: Request, res: Response) => {
  const user = await get<UserRow>('SELECT * FROM users WHERE id = ?', [req.user!.userId]);
  if (!user) { res.status(404).json({ error: 'User not found' }); return; }
  const result = await attachUserExtras(sanitizeUser(user, true), user.id);
  res.json(result);
});

// GET /api/users/:id  — public profile
router.get('/:id', optionalAuth, async (req: Request, res: Response) => {
  const user = await get<UserRow>('SELECT * FROM users WHERE id = ?', [req.params.id]);
  if (!user) { res.status(404).json({ error: 'User not found' }); return; }
  const result = await attachUserExtras(sanitizeUser(user), user.id);
  res.json(result);
});

// PUT /api/users/me  — update own profile
const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  tagline: z.string().max(160).optional(),
  bio: z.string().max(500).optional(),
  type: z.enum(['student', 'professional', 'freelancer', 'community', 'member']).optional(),
  school: z.string().max(100).nullable().optional(),
  company: z.string().max(100).nullable().optional(),
  role: z.string().max(100).nullable().optional(),
});

router.put('/me', requireAuth, validate(updateProfileSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof updateProfileSchema>;
  const fields: string[] = [];
  const args: InValue[] = [];

  for (const [key, val] of Object.entries(body)) {
    if (val !== undefined) {
      const col = key === 'name' ? 'name'
        : key === 'tagline' ? 'tagline'
        : key === 'bio' ? 'bio'
        : key === 'type' ? 'type'
        : key === 'school' ? 'school'
        : key === 'company' ? 'company'
        : key === 'role' ? 'role'
        : null;
      if (col) { fields.push(`${col} = ?`); args.push(val); }
    }
  }

  if (fields.length === 0) { res.status(422).json({ error: 'No fields to update' }); return; }
  args.push(req.user!.userId);
  await run(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, args);

  const updated = await get<UserRow>('SELECT * FROM users WHERE id = ?', [req.user!.userId]);
  const result = await attachUserExtras(sanitizeUser(updated!, true), updated!.id);
  res.json(result);
});

// PUT /api/users/me/skills  — replace skill list
const skillsSchema = z.object({
  skills: z.array(z.string().min(1).max(100)).max(50),
});

router.put('/me/skills', requireAuth, validate(skillsSchema), async (req: Request, res: Response) => {
  const { skills } = req.body as z.infer<typeof skillsSchema>;
  const uid = req.user!.userId;

  await run('DELETE FROM user_skills WHERE user_id = ?', [uid]);

  if (skills.length > 0) {
    const placeholders = skills.map(() => '(?, ?)').join(', ');
    const args = skills.flatMap((s) => [uid, s]);
    await run(`INSERT OR IGNORE INTO user_skills (user_id, skill_name) VALUES ${placeholders}`, args);
  }

  res.json({ skills });
});

// GET /api/users/:id/ratings  — ratings received by a user
router.get('/:id/ratings', async (req: Request, res: Response) => {
  const ratings = await all(
    `SELECT r.*, u.name AS rater_name, u.initials AS rater_initials
     FROM ratings r JOIN users u ON r.rater_id = u.id
     WHERE r.rated_id = ? ORDER BY r.created_at DESC`,
    [req.params.id]
  );
  res.json(ratings);
});

export default router;