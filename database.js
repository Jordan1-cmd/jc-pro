const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

// Crear carpeta data si no existe (necesario para Render/Linux)
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'jcpro.db');
const db = new sqlite3.Database(dbPath);

// Habilitar WAL mode para mejor rendimiento
db.run('PRAGMA journal_mode = WAL');

// Crear tabla users SI NO EXISTE
db.run(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  name TEXT NOT NULL,
  cedula TEXT DEFAULT '',
  telefono TEXT DEFAULT '',
  referred_by INTEGER,
  activo INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (referred_by) REFERENCES users(id)
)`, (err) => {
  if (err) {
    console.error('❌ Error creando tabla users:', err.message);
  } else {
    console.log('✅ Tabla users verificada/creada correctamente');
    
    // Verificar si el admin ya existe
    db.get('SELECT id FROM users WHERE email = ?', ['admin@jcpro.com'], (err, row) => {
      if (!row) {
        const adminPassword = bcrypt.hashSync('admin123', 10);
        db.run(
          'INSERT INTO users (email, password, name, cedula, telefono, referred_by, activo) VALUES (?, ?, ?, ?, ?, ?, ?)',
          ['admin@jcpro.com', adminPassword, 'Administrador JC PRO', '', '', null, 1],
          (err) => {
            if (err) {
              console.error('❌ Error creando admin:', err.message);
            } else {
              console.log('✅ Usuario admin creado: admin@jcpro.com / admin123');
            }
          }
        );
      } else {
        console.log('✅ Usuario admin ya existe');
      }
    });
  }
});

// Manejar errores de la base de datos
db.on('error', (err) => {
  console.error('❌ Error de base de datos:', err.message);
});

module.exports = db;