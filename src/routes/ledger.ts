import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const router = Router();

// GET /api/ledger  — full ledger with per-person balance
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const uid = req.user!.userId;

  // All ledger entries involving me
  const entries = await all(
    `SELECT l.*,
            fu.name AS from_name, fu.initials AS from_initials,
            tu.name AS to_name, tu.initials AS to_initials
     FROM ledger l
     JOIN users fu ON l.from_user_id = fu.id
     JOIN users tu ON l.to_user_id = tu.id
     WHERE l.from_user_id = ? OR l.to_user_id = ?
     ORDER BY l.created_at DESC`,
    [uid, uid]
  );

  // Compute balance per partner
  const balanceMap: Record<string, { given: number; received: number; name: string; initials: string; id: string }> = {};

  for (const e of entries as Array<Record<string, unknown>>) {
    const isFrom = e.from_user_id === uid;
    const partnerId = isFrom ? e.to_user_id as string : e.from_user_id as string;
    const partnerName = isFrom ? e.to_name as string : e.from_name as string;
    const partnerInitials = isFrom ? e.to_initials as string : e.from_initials as string;

    if (!balanceMap[partnerId]) {
      balanceMap[partnerId] = { id: partnerId, name: partnerName, initials: partnerInitials, given: 0, received: 0 };
    }
    if (isFrom) balanceMap[partnerId].given++;
    else balanceMap[partnerId].received++;
  }

  res.json({
    entries,
    balances: Object.values(balanceMap).map((b) => ({
      ...b,
      net: b.given - b.received, // positive = I've given more (they owe me)
    })),
  });
});

// POST /api/ledger  — record a favor given
const createSchema = z.object({
  toUserId: z.string().min(1),
  description: z.string().min(1).max(500),
  category: z.string().max(50).optional(),
  subcategory: z.string().max(100).optional(),
});

router.post('/', requireAuth, validate(createSchema), async (req: Request, res: Response) => {
  const body = req.body as z.infer<typeof createSchema>;
  const me = req.user!.userId;

  if (body.toUserId === me) { res.status(400).json({ error: 'Cannot log a favor to yourself' }); return; }

  const recipient = await get('SELECT id FROM users WHERE id = ?', [body.toUserId]);
  if (!recipient) { res.status(404).json({ error: 'User not found' }); return; }

  const id = `led_${genId()}`;
  await run(
    `INSERT INTO ledger (id, from_user_id, to_user_id, description, category, subcategory)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, me, body.toUserId, body.description, body.category ?? null, body.subcategory ?? null]
  );

  // update counters
  await run('UPDATE users SET favors_given = favors_given + 1 WHERE id = ?', [me]);
  await run('UPDATE users SET favors_received = favors_received + 1 WHERE id = ?', [body.toUserId]);

  res.status(201).json({ message: 'Favor logged', id });
});

export default router;