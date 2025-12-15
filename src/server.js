const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const { syncDB } = require('./config/database');

// Initialize database
syncDB().then(() => {
  console.log('✅ Database ready');
}).catch(err => {
  console.error('❌ Database failed:', err);
});

// Middleware
app.use(cors());
app.use(express.json());

// Simple test route
app.get('/api', (req, res) => {
  res.json({
    message: 'Smart Home API is running with SQLite!',
    status: 'online',
    timestamp: new Date().toISOString(),
    database: 'SQLite (smart_home.db)'
  });
});

// Simple auth test route
app.post('/api/auth/register', (req, res) => {
  res.json({
    success: true,
    message: 'Registration would happen here',
    user: { id: 1, username: 'test' }
  });
});

app.post('/api/auth/login', (req, res) => {
  res.json({
    success: true,
    message: 'Login would happen here',
    token: 'fake-jwt-token-for-testing'
  });
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log('✅ BACKEND RUNNING on port ' + PORT);
  console.log('📡 http://localhost:' + PORT + '/api');
  console.log('💾 Database: smart_home.db (SQLite)');
});