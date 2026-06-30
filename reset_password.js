require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    const hash = '$2a$12$vwKEMukMzGnBA47a1hGko.8gLpen7oPxphDcnVdhzT7Psfn/fP9Mq'; // temp123456
    const email = 'anishakhandelwal1111@gmail.com';
    
    await pool.query('UPDATE users SET password_hash = $1 WHERE email = $2', [hash, email]);
    console.log('✅ Temporary password set to: temp123456');
  } catch (err) {
    console.error('Error resetting password:', err);
  } finally {
    await pool.end();
  }
}

run();
