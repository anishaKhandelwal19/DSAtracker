const express = require('express');
const { pool } = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// GET /api/stats — dashboard stats for the current user
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const today = new Date().toISOString().split('T')[0];

    // Total solved
    const totalResult = await pool.query(
      'SELECT COUNT(*) AS count FROM questions WHERE user_id = $1',
      [userId]
    );

    // Weak questions count
    const weakResult = await pool.query(
      'SELECT COUNT(*) AS count FROM questions WHERE user_id = $1 AND is_weak = true',
      [userId]
    );

    // Revisions due today
    const dueTodayResult = await pool.query(
      `SELECT COUNT(*) AS count FROM revisions
       WHERE user_id = $1 AND revision_date = $2 AND is_completed = false`,
      [userId, today]
    );

    // Overdue count
    const overdueResult = await pool.query(
      `SELECT COUNT(*) AS count FROM revisions
       WHERE user_id = $1 AND is_overdue = true AND is_completed = false`,
      [userId]
    );

    // Solve streak: count consecutive days ending today
    const streakResult = await pool.query(
      `SELECT DISTINCT date_solved FROM questions
       WHERE user_id = $1 ORDER BY date_solved DESC`,
      [userId]
    );
    let streak = 0;
    const dates = streakResult.rows.map(r => r.date_solved.toISOString().split('T')[0]);
    let checkDate = today;
    for (const d of dates) {
      if (d === checkDate) {
        streak++;
        const prev = new Date(checkDate);
        prev.setDate(prev.getDate() - 1);
        checkDate = prev.toISOString().split('T')[0];
      } else {
        break;
      }
    }

    // Questions solved per topic (for category counts)
    const topicResult = await pool.query(
      `SELECT topic, algorithm, COUNT(*) AS count
       FROM questions WHERE user_id = $1
       GROUP BY topic, algorithm ORDER BY topic, algorithm`,
      [userId]
    );

    res.json({
      totalSolved: parseInt(totalResult.rows[0].count),
      weakCount: parseInt(weakResult.rows[0].count),
      revisionsDueToday: parseInt(dueTodayResult.rows[0].count),
      overdueCount: parseInt(overdueResult.rows[0].count),
      streak,
      topicAlgorithmCounts: topicResult.rows,
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;
