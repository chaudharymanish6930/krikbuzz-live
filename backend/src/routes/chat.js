import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const chatSchema = z.object({
  message: z.string().trim().min(1).max(300),
});

const BLOCKED_WORDS = ['spam', 'scam', 'abuse'];

function isCleanMessage(text) {
  const lower = text.toLowerCase();
  return !BLOCKED_WORDS.some((w) => lower.includes(w));
}

export function createChatRouter(hub) {
  const router = Router();

  router.get('/:id/chat', async (req, res) => {
    const matchId = req.params.id;
    try {
      const result = await pool.query(
        `SELECT c.id, c.match_id, c.user_id, u.name AS user_name, c.message, c.created_at
         FROM chat_messages c
         JOIN users u ON u.id = c.user_id
         WHERE c.match_id = $1
         ORDER BY c.id DESC
         LIMIT 50`,
        [matchId]
      );

      return res.json({ messages: result.rows.reverse() });
    } catch (err) {
      console.error('Get chat error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/:id/chat', requireAuth, async (req, res) => {
    const matchId = req.params.id;
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Message must be 1–300 characters' });
    }

    if (!isCleanMessage(parsed.data.message)) {
      return res.status(400).json({ error: 'Message blocked by chat filter' });
    }

    try {
      const inserted = await pool.query(
        `INSERT INTO chat_messages (match_id, user_id, message)
         VALUES ($1, $2, $3)
         RETURNING id, match_id, user_id, message, created_at`,
        [matchId, req.user.id, parsed.data.message]
      );

      const userRes = await pool.query('SELECT name FROM users WHERE id = $1', [req.user.id]);
      const msg = {
        ...inserted.rows[0],
        user_name: userRes.rows[0]?.name || 'Fan',
      };

      hub.broadcast(matchId, {
        type: 'chat_message',
        message: msg,
      });

      return res.status(201).json({ message: msg });
    } catch (err) {
      console.error('Post chat error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}