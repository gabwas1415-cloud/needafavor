import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { run, get } from '../db/index';
import { validate } from '../middleware/validate';
import { signToken } from '../middleware/auth';
import { UserRow } from '../types/index';

function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  handle: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/, 'Handle must be lowercase letters, numbers, or underscores'),
  email: z.string().email(),
  password: z.string().min(8),
  type: z.enum(['student', 'professional', 'freelancer', 'community', 'member']).default('member'),
  school: z.string().max(100).optional(),
  company: z.string().max(100).optional(),
  role: z.string().max(100).optional(),
  tagline: z.string().max(160).optional(),
  bio: z.string().max(500).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const router = Router();

router.post('/register', validate(registerSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof registerSchema>;

  const existing = await get<UserRow>(
    'SELECT id FROM users WHERE email = ? OR handle = ?',
    [body.email, body.handle]
  );
  if (existing) {
    res.status(409).json({ error: 'Email or handle already in use' });
    return;
  }

  const passwordHash = await bcrypt.hash(body.password, 12);
  const id = `u_${genId()}`;
  const initials = getInitials(body.name);

  await run(
    `INSERT INTO users (id, name, initials, handle, email, password_hash, type, school, company, role, tagline, bio)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      body.name,
      initials,
      body.handle,
      body.email,
      passwordHash,
      body.type,
      body.school ?? null,
      body.company ?? null,
      body.role ?? null,
      body.tagline ?? null,
      body.bio ?? null,
    ]
  );

  const token = signToken({ userId: id, handle: body.handle });
  res.status(201).json({
    token,
    user: { id, name: body.name, initials, handle: body.handle, type: body.type },
  });
});

router.post('/login', validate(loginSchema), async (req: Request, res: Response) => {
  const { email, password } = req.body as z.infer<typeof loginSchema>;

  const user = await get<UserRow>('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signToken({ userId: user.id, handle: user.handle });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      initials: user.initials,
      handle: user.handle,
      type: user.type,
    },
  });
});

export default router;