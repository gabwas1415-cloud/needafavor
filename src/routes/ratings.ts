import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { get, run } from '../db/index';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const router = Router();

const ratingSchema = z.object({
  ratedId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(500).optional(),
  skillEndorsed: z.string().max(100).optional(),
});

// POST /api/ratings
router.post('/', requireAuth, validate(ratingSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof ratingSchema>;
  const me = req.user!.userId;

  if (body.ratedId === me) { res.status(400).json({ error: 'Cannot rate yourself' }); return; }

  const rated = await get('SELECT id FROM users WHERE id = ?', [body.ratedId]);
  if (!rated) { res.status(404).json({ error: 'User not found' }); return; }

  const id = `rat_${genId()}`;
  await run(
    `INSERT INTO ratings (id, rater_id, rated_id, rating, comment, skill_endorsed)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, me, body.ratedId, body.rating, body.comment ?? null, body.skillEndorsed ?? null]
  );

  res.status(201).json({ message: 'Rating submitted', id });
});

export default router;