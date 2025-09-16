const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());

// Initialize SQLite database
const db = new sqlite3.Database('./donations.db', (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to SQLite database.');
    db.run(`CREATE TABLE IF NOT EXISTS donations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      amount INTEGER NOT NULL,
      cause TEXT,
      frequency TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
  }
});

// API to get current progress and recent donations
app.get('/api/donations', (req, res) => {
  db.all('SELECT name, amount FROM donations ORDER BY created_at DESC LIMIT 8', [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    db.get('SELECT SUM(amount) as total FROM donations', [], (err2, sumRow) => {
      if (err2) {
        return res.status(500).json({ error: err2.message });
      }
      const currentRaised = sumRow.total || 0;
      const goal = 1000000;
      res.json({ donations: rows, currentRaised, goal });
    });
  });
});

// API to submit a donation
app.post('/api/donate', (req, res) => {
  const { name, amount, cause, frequency } = req.body;

  if (!name || !amount || amount <= 0) {
    return res.status(400).json({ error: 'Invalid donation data' });
  }

  const stmt = db.prepare('INSERT INTO donations (name, amount, cause, frequency) VALUES (?, ?, ?, ?)');
  stmt.run(name, amount, cause || null, frequency || null, function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    // Return updated data after insert
    db.all('SELECT name, amount FROM donations ORDER BY created_at DESC LIMIT 8', [], (err2, rows) => {
      if (err2) {
        return res.status(500).json({ error: err2.message });
      }
      db.get('SELECT SUM(amount) as total FROM donations', [], (err3, sumRow) => {
        if (err3) {
          return res.status(500).json({ error: err3.message });
        }
        const currentRaised = sumRow.total || 0;
        const goal = 1000000;
        res.json({ message: 'Donation received', donations: rows, currentRaised, goal });
      });
    });
  });
  stmt.finalize();
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});