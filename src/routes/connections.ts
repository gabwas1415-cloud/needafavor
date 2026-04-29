import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { ConnectionRow } from '../types/index';

function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const router = Router();

// GET /api/connections  — my accepted connections
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const uid = req.user!.userId;
  const rows = await all(
    `SELECT u.id, u.name, u.initials, u.handle, u.type, u.tagline, u.bio, u.school, u.company, u.role
     FROM connections c
     JOIN users u ON (
       CASE WHEN c.requester_id = ? THEN c.addressee_id ELSE c.requester_id END = u.id
     )
     WHERE (c.requester_id = ? OR c.addressee_id = ?) AND c.status = 'accepted'`,
    [uid, uid, uid]
  );
  res.json(rows);
});

// GET /api/connections/requests  — pending requests addressed TO me
router.get('/requests', requireAuth, async (req: Request, res: Response) => {
  const rows = await all(
    `SELECT c.id, c.requester_id, c.note, c.created_at,
            u.name AS requester_name, u.initials AS requester_initials, u.handle AS requester_handle
     FROM connections c JOIN users u ON c.requester_id = u.id
     WHERE c.addressee_id = ? AND c.status = 'pending'
     ORDER BY c.created_at DESC`,
    [req.user!.userId]
  );
  res.json(rows);
});

// POST /api/connections  — send a connection request
const sendSchema = z.object({
  addresseeId: z.string().min(1),
  note: z.string().max(200).optional(),
});

router.post('/', requireAuth, validate(sendSchema), async (req: Request, res: Response) => {
  const { addresseeId, note } = req.body as z.infer<typeof sendSchema>;
  const uid = req.user!.userId;

  if (addresseeId === uid) { res.status(400).json({ error: 'Cannot connect with yourself' }); return; }

  const addressee = await get('SELECT id FROM users WHERE id = ?', [addresseeId]);
  if (!addressee) { res.status(404).json({ error: 'User not found' }); return; }

  const existing = await get<ConnectionRow>(
    `SELECT * FROM connections
     WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
    [uid, addresseeId, addresseeId, uid]
  );

  if (existing) {
    if (existing.status === 'accepted') { res.status(409).json({ error: 'Already connected' }); return; }
    if (existing.status === 'pending')  { res.status(409).json({ error: 'Request already pending' }); return; }
  }

  const id = `con_${genId()}`;
  await run(
    'INSERT INTO connections (id, requester_id, addressee_id, note) VALUES (?, ?, ?, ?)',
    [id, uid, addresseeId, note ?? null]
  );
  res.status(201).json({ message: 'Connection request sent', id });
});

// POST /api/connections/:userId/accept
router.post('/:userId/accept', requireAuth, async (req: Request, res: Response) => {
  const me = req.user!.userId;
  const conn = await get<ConnectionRow>(
    `SELECT * FROM connections
     WHERE requester_id = ? AND addressee_id = ? AND status = 'pending'`,
    [req.params.userId, me]
  );
  if (!conn) { res.status(404).json({ error: 'No pending request from that user' }); return; }
  await run("UPDATE connections SET status = 'accepted' WHERE id = ?", [conn.id]);
  res.json({ message: 'Connected!' });
});

// DELETE /api/connections/:userId  — decline pending or remove accepted
router.delete('/:userId', requireAuth, async (req: Request, res: Response) => {
  const me = req.user!.userId;
  const result = await run(
    `DELETE FROM connections
     WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
    [me, req.params.userId, req.params.userId, me]
  );
  if (result.rowsAffected === 0) { res.status(404).json({ error: 'Connection not found' }); return; }
  res.status(204).end();
});

export default router;