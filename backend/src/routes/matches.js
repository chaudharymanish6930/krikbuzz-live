import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const ballSchema = z.object({
  seq: z.number().int().positive(),
  innings: z.number().int().min(1).max(4).optional(),
  over_num: z.number().int().min(0),
  ball_num: z.number().int().min(0),
  is_legal: z.boolean().default(true),
  runs: z.number().int().min(0).max(12).default(0),
  extras: z.number().int().min(0).max(12).default(0),
  is_wicket: z.boolean().default(false),
  batsman: z.string().min(1).max(80),
  bowler: z.string().min(1).max(80),
  commentary: z.string().max(400).optional().nullable(),
});

export function createMatchRouter(hub) {
  const router = Router();

  router.get('/:id', async (req, res) => {
    const matchId = req.params.id;
    try {
      const matchRes = await pool.query('SELECT * FROM matches WHERE id = $1', [matchId]);
      if (!matchRes.rows[0]) {
        return res.status(404).json({ error: 'Match not found' });
      }

      const ballsRes = await pool.query(
        'SELECT * FROM balls WHERE match_id = $1 ORDER BY seq DESC LIMIT 30',
        [matchId]
      );

      return res.json({
        match: matchRes.rows[0],
        recentBalls: ballsRes.rows.reverse(),
      });
    } catch (err) {
      console.error('Get match error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/:id/balls', requireAuth, requireRole('admin'), async (req, res) => {
    const matchId = req.params.id;
    const parsed = ballSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid ball payload', details: parsed.error.flatten() });
    }

    const b = parsed.data;
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const matchRes = await client.query(
        'SELECT * FROM matches WHERE id = $1 FOR UPDATE',
        [matchId]
      );
      const match = matchRes.rows[0];
      if (!match) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Match not found' });
      }

      const expectedSeq = match.last_seq + 1;
      if (b.seq !== expectedSeq) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          error: `Sequence conflict: expected seq ${expectedSeq}, got ${b.seq}`,
        });
      }

      const innings = b.innings ?? match.innings;

      const ballRes = await client.query(
        `INSERT INTO balls (
           match_id, seq, innings, over_num, ball_num, is_legal,
           runs, extras, is_wicket, batsman, bowler, commentary
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          matchId,
          b.seq,
          innings,
          b.over_num,
          b.ball_num,
          b.is_legal,
          b.runs,
          b.extras,
          b.is_wicket,
          b.batsman.trim(),
          b.bowler.trim(),
          b.commentary ?? null,
        ]
      );

      const nextRuns = match.runs + b.runs + b.extras;
      const nextWickets = Math.min(10, match.wickets + (b.is_wicket ? 1 : 0));
      const nextLegalBalls = match.legal_balls + (b.is_legal ? 1 : 0);

      const updatedMatchRes = await client.query(
        `UPDATE matches
         SET runs = $1,
             wickets = $2,
             legal_balls = $3,
             last_seq = $4,
             updated_at = NOW()
         WHERE id = $5
         RETURNING *`,
        [nextRuns, nextWickets, nextLegalBalls, b.seq, matchId]
      );

      await client.query('COMMIT');

      const ball = ballRes.rows[0];
      const updatedMatch = updatedMatchRes.rows[0];

      hub.broadcast(matchId, {
        type: 'ball_update',
        match: updatedMatch,
        ball,
      });

      return res.status(201).json({ match: updatedMatch, ball });
    } catch (err) {
      await client.query('ROLLBACK');
      if (err.code === '23505') {
        return res.status(409).json({ error: 'Duplicate ball sequence' });
      }
      console.error('Ingest ball error:', err);
      return res.status(500).json({ error: 'Internal server error' });
    } finally {
      client.release();
    }
  });

  return router;
}