import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

const predictionSchema = z.object({
  over_num: z.number().int().min(0).max(50),
  predicted_runs: z.number().int().min(0).max(36),
  predicted_wicket: z.boolean().default(false),
});

router.post('/:id/predictions', requireAuth, async (req, res) => {
  const matchId = req.params.id;
  const parsed = predictionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid prediction payload', details: parsed.error.flatten() });
  }

  const { over_num, predicted_runs, predicted_wicket } = parsed.data;

  try {
    const matchCheck = await pool.query('SELECT id FROM matches WHERE id = $1', [matchId]);
    if (!matchCheck.rows[0]) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const result = await pool.query(
      `INSERT INTO predictions (match_id, user_id, over_num, predicted_runs, predicted_wicket)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (match_id, user_id, over_num)
       DO UPDATE SET
         predicted_runs = EXCLUDED.predicted_runs,
         predicted_wicket = EXCLUDED.predicted_wicket,
         updated_at = NOW()
       RETURNING *`,
      [matchId, req.user.id, over_num, predicted_runs, predicted_wicket]
    );

    return res.status(201).json({ prediction: result.rows[0] });
  } catch (err) {
    console.error('Prediction error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id/leaderboard', async (req, res) => {
  const matchId = req.params.id;
  try {
    const result = await pool.query(
      `SELECT
         u.id AS user_id,
         u.name,
         COUNT(p.id)::int AS total_predictions,
         0::int AS points
       FROM predictions p
       JOIN users u ON u.id = p.user_id
       WHERE p.match_id = $1
       GROUP BY u.id, u.name
       ORDER BY total_predictions DESC, u.name ASC
       LIMIT 20`,
      [matchId]
    );

    return res.json({ leaderboard: result.rows });
  } catch (err) {
    console.error('Leaderboard error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;