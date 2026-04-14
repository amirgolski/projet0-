const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function initDB() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  try {
    console.log('Reading database.sql...');
    const schemaFile = path.join(__dirname, 'config', 'database.sql');
    const schema = fs.readFileSync(schemaFile, 'utf8');
    
    // Split by semicolon, but be careful with semicolons inside strings or comments
    // For this simple script, a regex split on ;\s*\n or just ; should work if there are no triggers/procs
    const queries = schema
      .split(';')
      .map(q => q.trim())
      .filter(q => q.length > 0);

    console.log(`Executing ${queries.length} queries...`);
    
    for (let i = 0; i < queries.length; i++) {
        const query = queries[i];
        console.log(`Query ${i+1}/${queries.length}: ${query.substring(0, 50)}...`);
        await connection.query(query);
    }
    
    console.log('✅ Database initialized successfully with all tables!');
  } catch (err) {
    console.error('❌ Error initializing database:', err.message);
    console.error('Stack:', err.stack);
  } finally {
    await connection.end();
  }
}

initDB();
