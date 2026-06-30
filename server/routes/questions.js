const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth); // All question routes require auth

// Auto-generate revision dates: +4, +8, +16 days from date_solved
async function createRevisions(client, questionId, userId, dateSolved) {
  const offsets = [4, 8, 16];
  for (const offset of offsets) {
    const revDate = new Date(dateSolved);
    revDate.setDate(revDate.getDate() + offset);
    await client.query(
      'INSERT INTO revisions (question_id, user_id, revision_date) VALUES ($1, $2, $3)',
      [questionId, userId, revDate.toISOString().split('T')[0]]
    );
  }
}

// GET /api/questions — all questions for user
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT q.*, 
        json_agg(json_build_object(
          'id', r.id, 'revision_date', r.revision_date,
          'is_completed', r.is_completed, 'is_overdue', r.is_overdue
        ) ORDER BY r.revision_date) AS revisions
       FROM questions q
       LEFT JOIN revisions r ON r.question_id = q.id
       WHERE q.user_id = $1
       GROUP BY q.id
       ORDER BY q.date_solved DESC, q.created_at DESC`,
      [req.user.id]
    );
    res.json({ questions: result.rows });
  } catch (err) {
    console.error('Get questions error:', err);
    res.status(500).json({ error: 'Failed to fetch questions' });
  }
});

// GET /api/questions/by-date/:date — questions solved on a specific date
router.get('/by-date/:date', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT q.*, 
        json_agg(json_build_object(
          'id', r.id, 'revision_date', r.revision_date,
          'is_completed', r.is_completed, 'is_overdue', r.is_overdue
        ) ORDER BY r.revision_date) AS revisions
       FROM questions q
       LEFT JOIN revisions r ON r.question_id = q.id
       WHERE q.user_id = $1 AND q.date_solved = $2
       GROUP BY q.id
       ORDER BY q.created_at`,
      [req.user.id, req.params.date]
    );
    res.json({ questions: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch questions by date' });
  }
});

// POST /api/questions — add new question + auto-generate revisions
router.post('/', async (req, res) => {
  const { name, leetcode_url, difficulty, topic, algorithm, date_solved, notes, is_weak } = req.body;
  if (!name || !topic || !difficulty)
    return res.status(400).json({ error: 'name, topic, and difficulty are required' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const solvedDate = date_solved || new Date().toISOString().split('T')[0];
    const result = await client.query(
      `INSERT INTO questions (user_id, name, leetcode_url, difficulty, topic, algorithm, date_solved, notes, is_weak)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [req.user.id, name, leetcode_url || '', difficulty, topic, algorithm || '', solvedDate, notes || '', is_weak || false]
    );
    const question = result.rows[0];
    await createRevisions(client, question.id, req.user.id, solvedDate);
    await client.query('COMMIT');

    // Fetch with revisions
    const full = await pool.query(
      `SELECT q.*, json_agg(json_build_object('id', r.id, 'revision_date', r.revision_date,
        'is_completed', r.is_completed, 'is_overdue', r.is_overdue) ORDER BY r.revision_date) AS revisions
       FROM questions q LEFT JOIN revisions r ON r.question_id = q.id
       WHERE q.id = $1 GROUP BY q.id`,
      [question.id]
    );
    res.status(201).json({ question: full.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Add question error:', err);
    res.status(500).json({ error: 'Failed to add question' });
  } finally {
    client.release();
  }
});

// PUT /api/questions/:id — update question fields
router.put('/:id', async (req, res) => {
  const { algorithm, notes, is_weak, difficulty, topic, name } = req.body;
  try {
    const result = await pool.query(
      `UPDATE questions SET
        algorithm = COALESCE($1, algorithm),
        notes = COALESCE($2, notes),
        is_weak = COALESCE($3, is_weak),
        difficulty = COALESCE($4, difficulty),
        topic = COALESCE($5, topic),
        name = COALESCE($6, name)
       WHERE id = $7 AND user_id = $8
       RETURNING *`,
      [algorithm, notes, is_weak, difficulty, topic, name, req.params.id, req.user.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Question not found' });
    res.json({ question: result.rows[0] });
  } catch (err) {
    console.error('Update question error:', err);
    res.status(500).json({ error: 'Failed to update question' });
  }
});

// DELETE /api/questions/:id — delete question (cascades revisions)
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM questions WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Question not found' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete question' });
  }
});

module.exports = router;
