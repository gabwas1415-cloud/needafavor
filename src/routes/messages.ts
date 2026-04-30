import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db/index';
import { requireAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { MessageRow } from '../types/index';
import { sendToUser } from '../ws';

function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

const router = Router();

// GET /api/messages  — list conversation partners (inbox overview)
router.get('/', requireAuth, async (req: Request, res: Response) => {
  const uid = req.user!.userId;

  // Get distinct conversation partners
  const partners = await all<{
    partner_id: string;
    partner_name: string;
    partner_initials: string;
    last_msg: string;
    last_time: string;
    unread: number;
  }>(
    `SELECT
       partner_id,
       u.name AS partner_name,
       u.initials AS partner_initials,
       last_msg,
       last_time,
       unread
     FROM (
       SELECT
         CASE WHEN sender_id = ? THEN receiver_id ELSE sender_id END AS partner_id,
         (SELECT text FROM messages m2
          WHERE (m2.sender_id = ? AND m2.receiver_id = partner_id)
             OR (m2.sender_id = partner_id AND m2.receiver_id = ?)
          ORDER BY m2.created_at DESC LIMIT 1) AS last_msg,
         MAX(created_at) AS last_time,
         SUM(CASE WHEN receiver_id = ? AND read = 0 THEN 1 ELSE 0 END) AS unread
       FROM messages
       WHERE sender_id = ? OR receiver_id = ?
       GROUP BY partner_id
     ) t
     JOIN users u ON u.id = t.partner_id
     ORDER BY last_time DESC`,
    [uid, uid, uid, uid, uid, uid]
  );

  res.json(partners);
});

// GET /api/messages/:userId  — conversation thread
router.get('/:userId', requireAuth, async (req: Request, res: Response) => {
  const me = req.user!.userId;
  const other = req.params.userId;

  const other_user = await get('SELECT id, name, initials, handle FROM users WHERE id = ?', [other]);
  if (!other_user) { res.status(404).json({ error: 'User not found' }); return; }

  const msgs = await all<MessageRow>(
    `SELECT * FROM messages
     WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
     ORDER BY created_at ASC`,
    [me, other, other, me]
  );

  // mark as read
  await run(
    "UPDATE messages SET read = 1 WHERE sender_id = ? AND receiver_id = ? AND read = 0",
    [other, me]
  );

  res.json({
    partner: other_user,
    messages: msgs.map((m) => ({
      id: m.id,
      from: m.sender_id === me ? 'me' : 'them',
      text: m.text,
      time: m.created_at,
      read: Boolean(m.read),
    })),
  });
});

// POST /api/messages/:userId  — send a message
const sendSchema = z.object({
  text: z.string().min(1).max(2000),
});

router.post('/:userId', requireAuth, validate(sendSchema), async (req: Request, res: Response) => {
  const me = req.user!.userId;
  const other = req.params.userId;

  if (me === other) { res.status(400).json({ error: 'Cannot message yourself' }); return; }

  const recipient = await get('SELECT id FROM users WHERE id = ?', [other]);
  if (!recipient) { res.status(404).json({ error: 'Recipient not found' }); return; }

  const id = `msg_${genId()}`;
  await run(
    'INSERT INTO messages (id, sender_id, receiver_id, text) VALUES (?, ?, ?, ?)',
    [id, me, other, req.body.text]
  );

  const msg = await get<MessageRow>('SELECT * FROM messages WHERE id = ?', [id]);
  const sender = await get<{ name: string; initials: string; handle: string }>(
    'SELECT name, initials, handle FROM users WHERE id = ?',
    [me]
  );

  // Push to recipient if connected. From their perspective they are "them" -> "me".
  sendToUser(other, {
    type: 'message',
    data: {
      id: msg!.id,
      from: 'them',
      text: msg!.text,
      time: msg!.created_at,
      read: false,
      partnerId: me,
      partner: sender,
    },
  });

  res.status(201).json({
    id: msg!.id,
    from: 'me',
    text: msg!.text,
    time: msg!.created_at,
    read: false,
  });
});

export default router;