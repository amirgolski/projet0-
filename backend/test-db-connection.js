const mysql = require('mysql2/promise');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function test() {
  console.log('Environment:');
  console.log('DB_NAME:', process.env.DB_NAME);
  console.log('DB_USER:', process.env.DB_USER);
  
  try {
    const pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'medilib_db',
    });

    console.log('Connecting to pool...');
    const [rows] = await pool.query('SELECT DATABASE() as db');
    console.log('Connected to:', rows[0].db);

    const [tables] = await pool.query('SHOW TABLES');
    console.log('Tables:', tables);

    const [columns] = await pool.query('DESCRIBE medecins');
    console.log('Medecins columns:', columns);

    await pool.end();
  } catch (err) {
    console.error('Test failed:', err);
  }
}

test();
