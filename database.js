const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

// Usar carpeta /data en Render, o local si no
const dataDir = process.env.RENDER ? '/data' : '.';
if (!fs.existsSync(dataDir)) {
  try { fs.mkdirSync(dataDir); } catch (e) {}
}
const dbPath = path.join(dataDir, 'jcpro.db');

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    cedula TEXT,
    telefono TEXT,
    referred_by INTEGER,
    activo INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (referred_by) REFERENCES users(id)
  )`);

  db.get('SELECT * FROM users WHERE email = ?', ['admin@jcpro.com'], (err, row) => {
    if (!row) {
      const adminPassword = bcrypt.hashSync('admin123', 10);
      db.run('INSERT INTO users (email, password, name, referred_by) VALUES (?, ?, ?, ?)',
        ['admin@jcpro.com', adminPassword, 'Administrador JC PRO', null],
        (err) => { if (!err) console.log('✅ Admin creado: admin@jcpro.com / admin123'); }
      );
    }
  });
});

module.exports = db;