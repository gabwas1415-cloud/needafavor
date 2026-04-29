import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index';
import { InValue } from '@libsql/client';
import { requireAuth, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { FavorRow } from '../types/index';

function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const router = Router();

async function enrichFavor(favor: FavorRow, requesterId?: string) {
  const [person, offers, ndaSigned] = await Promise.all([
    get<{ id: string; name: string; initials: string; handle: string }>(
      'SELECT id, name, initials, handle FROM users WHERE id = ?',
      [favor.person_id]
    ),
    all<{ count: number }>(
      'SELECT COUNT(*) as count FROM favor_offers WHERE favor_id = ?',
      [favor.id]
    ),
    requesterId
      ? get('SELECT id FROM nda_signatures WHERE favor_id = ? AND user_id = ?', [favor.id, requesterId])
      : Promise.resolve(null),
  ]);

  return {
    id: favor.id,
    title: favor.title,
    description: favor.nda && !ndaSigned ? null : favor.description,
    category: favor.category,
    subcategory: favor.subcategory,
    urgency: favor.urgency,
    visibility: favor.visibility,
    nda: Boolean(favor.nda),
    ndaSigned: Boolean(ndaSigned),
    status: favor.status,
    createdAt: favor.created_at,
    person,
    offerCount: offers[0]?.count ?? 0,
  };
}

// GET /api/favors
router.get('/', optionalAuth, async (req: Request, res: Response) => {
  const { category, status = 'open', visibility } = req.query as Record<string, string>;

  let sql = 'SELECT * FROM favors WHERE 1=1';
  const args: InValue[] = [];

  if (status) { sql += ' AND status = ?'; args.push(status); }
  if (category) { sql += ' AND category = ?'; args.push(category); }

  // non-authed users only see public favors
  if (!req.user) {
    sql += " AND visibility = 'public'";
  } else if (visibility) {
    sql += ' AND visibility = ?';
    args.push(visibility);
  }

  sql += ' ORDER BY created_at DESC';
  const rows = await all<FavorRow>(sql, args);
  const result = await Promise.all(rows.map((f) => enrichFavor(f, req.user?.userId)));
  res.json(result);
});

// GET /api/favors/:id
router.get('/:id', optionalAuth, async (req: Request, res: Response) => {
  const favor = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  if (!favor) { res.status(404).json({ error: 'Favor not found' }); return; }
  res.json(await enrichFavor(favor, req.user?.userId));
});

// POST /api/favors
const createFavorSchema = z.object({
  title: z.string().min(5).max(90),
  description: z.string().max(1000).optional(),
  category: z.string().min(1),
  subcategory: z.string().max(100).optional(),
  urgency: z.enum(['relaxed', 'soon', 'urgent']).default('relaxed'),
  visibility: z.enum(['public', 'network']).default('public'),
  nda: z.boolean().default(false),
});

router.post('/', requireAuth, validate(createFavorSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof createFavorSchema>;
  const id = `f_${genId()}`;

  await run(
    `INSERT INTO favors (id, title, description, category, subcategory, person_id, urgency, visibility, nda)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      body.title,
      body.description ?? null,
      body.category,
      body.subcategory ?? null,
      req.user!.userId,
      body.urgency,
      body.visibility,
      body.nda ? 1 : 0,
    ]
  );

  const favor = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [id]);
  res.status(201).json(await enrichFavor(favor!, req.user!.userId));
});

// PUT /api/favors/:id  — update (owner only)
const updateFavorSchema = z.object({
  title: z.string().min(5).max(90).optional(),
  description: z.string().max(1000).nullable().optional(),
  urgency: z.enum(['relaxed', 'soon', 'urgent']).optional(),
  visibility: z.enum(['public', 'network']).optional(),
  status: z.enum(['open', 'closed', 'fulfilled']).optional(),
});

router.put('/:id', requireAuth, validate(updateFavorSchema), async (req: Request, res: Response) => {
  const favor = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  if (!favor) { res.status(404).json({ error: 'Favor not found' }); return; }
  if (favor.person_id !== req.user!.userId) { res.status(403).json({ error: 'Not the owner' }); return; }

  const body = req.body as z.infer<typeof updateFavorSchema>;
  const fields: string[] = [];
  const args: InValue[] = [];

  if (body.title !== undefined)       { fields.push('title = ?');       args.push(body.title); }
  if (body.description !== undefined) { fields.push('description = ?'); args.push(body.description); }
  if (body.urgency !== undefined)     { fields.push('urgency = ?');     args.push(body.urgency); }
  if (body.visibility !== undefined)  { fields.push('visibility = ?');  args.push(body.visibility); }
  if (body.status !== undefined)      { fields.push('status = ?');      args.push(body.status); }

  if (fields.length === 0) { res.status(422).json({ error: 'No fields to update' }); return; }
  args.push(req.params.id);
  await run(`UPDATE favors SET ${fields.join(', ')} WHERE id = ?`, args);

  const updated = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  res.json(await enrichFavor(updated!, req.user!.userId));
});

// DELETE /api/favors/:id  — owner only
router.delete('/:id', requireAuth, async (req: Request, res: Response) => {
  const favor = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  if (!favor) { res.status(404).json({ error: 'Favor not found' }); return; }
  if (favor.person_id !== req.user!.userId) { res.status(403).json({ error: 'Not the owner' }); return; }
  await run('DELETE FROM favors WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

// POST /api/favors/:id/offer  — offer to help
router.post('/:id/offer', requireAuth, async (req: Request, res: Response) => {
  const favor = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  if (!favor) { res.status(404).json({ error: 'Favor not found' }); return; }
  if (favor.person_id === req.user!.userId) { res.status(400).json({ error: 'Cannot offer on your own favor' }); return; }
  if (favor.status !== 'open') { res.status(400).json({ error: 'Favor is not open' }); return; }

  const existing = await get('SELECT id FROM favor_offers WHERE favor_id = ? AND user_id = ?', [favor.id, req.user!.userId]);
  if (existing) { res.status(409).json({ error: 'Already offered' }); return; }

  const offerId = `o_${genId()}`;
  await run('INSERT INTO favor_offers (id, favor_id, user_id) VALUES (?, ?, ?)', [offerId, favor.id, req.user!.userId]);

  // increment counters
  await run('UPDATE users SET favors_given = favors_given + 1 WHERE id = ?', [req.user!.userId]);
  await run('UPDATE users SET favors_received = favors_received + 1 WHERE id = ?', [favor.person_id]);

  res.status(201).json({ message: 'Offer sent' });
});

// POST /api/favors/:id/nda  — sign NDA
const ndaSchema = z.object({
  signature: z.string().min(2).max(100),
});

router.post('/:id/nda', requireAuth, validate(ndaSchema), async (req: Request, res: Response) => {
  const favor = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  if (!favor) { res.status(404).json({ error: 'Favor not found' }); return; }
  if (!favor.nda) { res.status(400).json({ error: 'This favor does not require an NDA' }); return; }

  const existing = await get('SELECT id FROM nda_signatures WHERE favor_id = ? AND user_id = ?', [favor.id, req.user!.userId]);
  if (existing) { res.status(409).json({ error: 'Already signed' }); return; }

  const id = `nda_${genId()}`;
  await run(
    'INSERT INTO nda_signatures (id, favor_id, user_id, signature) VALUES (?, ?, ?, ?)',
    [id, favor.id, req.user!.userId, req.body.signature]
  );

  const updated = await get<FavorRow>('SELECT * FROM favors WHERE id = ?', [req.params.id]);
  res.json(await enrichFavor(updated!, req.user!.userId));
});

export default router;