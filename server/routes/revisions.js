const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// GET /api/revisions/by-date/:date — revisions due on a specific date
router.get('/by-date/:date', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, q.name, q.difficulty, q.topic, q.algorithm, q.date_solved, q.is_weak
       FROM revisions r
       JOIN questions q ON q.id = r.question_id
       WHERE r.user_id = $1 AND r.revision_date = $2
       ORDER BY r.is_overdue DESC, q.name`,
      [req.user.id, req.params.date]
    );
    res.json({ revisions: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch revisions' });
  }
});

// GET /api/revisions/overdue — all overdue revisions
router.get('/overdue', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, q.name, q.difficulty, q.topic, q.algorithm, q.date_solved, q.is_weak
       FROM revisions r
       JOIN questions q ON q.id = r.question_id
       WHERE r.user_id = $1 AND r.is_overdue = true AND r.is_completed = false
       ORDER BY r.revision_date ASC`,
      [req.user.id]
    );
    res.json({ revisions: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch overdue revisions' });
  }
});

// GET /api/revisions/calendar/:year/:month — all revision dots for a calendar month
router.get('/calendar/:year/:month', async (req, res) => {
  const { year, month } = req.params;
  const startDate = `${year}-${month.padStart(2, '0')}-01`;
  const endDate = new Date(year, month, 0).toISOString().split('T')[0]; // last day of month
  try {
    const result = await pool.query(
      `SELECT r.revision_date, r.is_completed, r.is_overdue, q.is_weak
       FROM revisions r
       JOIN questions q ON q.id = r.question_id
       WHERE r.user_id = $1 AND r.revision_date BETWEEN $2 AND $3`,
      [req.user.id, startDate, endDate]
    );
    res.json({ revisions: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch calendar revisions' });
  }
});

// PUT /api/revisions/:id/complete — mark revision as done
router.put('/:id/complete', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE revisions SET is_completed = true, is_overdue = false
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Revision not found' });
    res.json({ revision: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to complete revision' });
  }
});

// PUT /api/revisions/:id/uncomplete — unmark revision as done
router.put('/:id/uncomplete', async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE revisions SET is_completed = false
       WHERE id = $1 AND user_id = $2 RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0)
      return res.status(404).json({ error: 'Revision not found' });
    res.json({ revision: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to uncomplete revision' });
  }
});

// Internal: recalculate overdue for a user (called by cron)
async function recalculateOverdue(userId) {
  const today = new Date().toISOString().split('T')[0];
  await pool.query(
    `UPDATE revisions SET is_overdue = true
     WHERE user_id = $1 AND revision_date < $2 AND is_completed = false`,
    [userId || null, today]
  );
}

// Internal: recalculate overdue for ALL users (cron job)
async function recalculateAllOverdue() {
  const today = new Date().toISOString().split('T')[0];
  const result = await pool.query(
    `UPDATE revisions SET is_overdue = true
     WHERE revision_date < $1 AND is_completed = false AND is_overdue = false
     RETURNING id`,
    [today]
  );
  console.log(`⏰ Overdue recalc: marked ${result.rowCount} revision(s) overdue`);
}

module.exports = router;
module.exports.recalculateAllOverdue = recalculateAllOverdue;
