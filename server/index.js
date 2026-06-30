require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const cron = require('node-cron');
const path = require('path');

const { runMigrations, testConnection } = require('./db');
const authRoutes = require('./routes/auth');
const questionsRoutes = require('./routes/questions');
const revisionsRoutes = require('./routes/revisions');
const statsRoutes = require('./routes/stats');
const { recalculateAllOverdue } = require('./routes/revisions');

const app = express();
const PORT = process.env.PORT || 8080;

// ── Security & Parsing ──────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: false, // SPA needs to load external resources
}));
app.use(cors({
  origin: '*', // Chrome extension can call from any origin
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '1mb' }));

// ── Rate Limiting ───────────────────────────────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: { error: 'Too many auth attempts. Try again in 15 minutes.' },
});
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 200,
  message: { error: 'Too many requests. Slow down!' },
});

// ── Health Check (required for Cloud Run) ──────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ── API Routes ──────────────────────────────────────────────────────────────
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/questions', apiLimiter, questionsRoutes);
app.use('/api/revisions', apiLimiter, revisionsRoutes);
app.use('/api/stats', apiLimiter, statsRoutes);

// ── Serve Frontend SPA ──────────────────────────────────────────────────────
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));
app.get('*', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

// ── Cron: Recalculate overdue revisions daily at midnight UTC ───────────────
cron.schedule('0 0 * * *', async () => {
  console.log('🕛 Running daily overdue recalculation...');
  try {
    await recalculateAllOverdue();
  } catch (err) {
    console.error('Cron error:', err.message);
  }
});

// ── Startup ─────────────────────────────────────────────────────────────────
async function start() {
  try {
    await testConnection();
    await runMigrations();
    // Run overdue recalc on startup too
    await recalculateAllOverdue();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 DSABuddy server running on port ${PORT}`);
      console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
