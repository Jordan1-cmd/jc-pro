const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'jc_pro_secret_2026';

// Configuración
app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'Authorization'] }));
app.use(express.json());
app.set('trust proxy', 1);
app.use(express.static(path.join(__dirname, 'public')));

function authenticateToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token requerido' });
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token inválido' });
    req.user = user;
    next();
  });
}

// LOGIN
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'Credenciales inválidas' });
    if (!bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Credenciales inválidas' });
    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, SECRET_KEY, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, isAdmin: user.email === 'admin@jcpro.com' } });
  });
});

// REGISTRO (Solo Admin)
app.post('/api/register', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  const { email, password, name, cedula, telefono } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);
  db.run('INSERT INTO users (email, password, name, cedula, telefono, referred_by) VALUES (?, ?, ?, ?, ?, ?)',
    [email, hashedPassword, name, cedula || '', telefono || '', req.user.id],
    function(err) {
      if (err) return res.status(500).json({ error: err.message.includes('UNIQUE') ? 'Correo ya registrado' : 'Error al registrar' });
      res.json({ message: 'Usuario registrado', userId: this.lastID });
    }
  );
});

// DATOS DE USUARIO (LÓGICA FINANCIERA PROFESIONAL)
app.get('/api/user/data', authenticateToken, (req, res) => {
  const userId = req.user.id;
  
  db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [userId], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error DB' });
    const refs = result.count;
    let comisionDirecta = refs * 25;
    
    db.all('SELECT id FROM users WHERE referred_by = ?', [userId], (err, directos) => {
      let comisionIndirecta = 0;
      let comisionActivacion = 0;
      
      if (!directos || directos.length === 0) {
        return enviarRespuesta(refs, comisionDirecta, 0, 0);
      }
      
      const ids = directos.map(d => d.id);
      const ph = ids.map(() => '?').join(',');
      
      db.get(`SELECT COUNT(*) as c FROM users WHERE referred_by IN (${ph})`, ids, (e, ind) => {
        comisionIndirecta = (ind ? ind.c : 0) * 10;
        
        db.get(`SELECT COUNT(*) as c FROM users WHERE referred_by IN (${ph}) AND activo = 1`, ids, (e2, act) => {
          comisionActivacion = (act ? act.c : 0) * 4;
          enviarRespuesta(refs, comisionDirecta, comisionIndirecta, comisionActivacion);
        });
      });
    });

    function enviarRespuesta(r, cd, ci, ca) {
      let rango = 'Sin Rango', bono = 0, siguiente = 'Plata', faltan = 3, progreso = 0;
      
      if (r >= 50) { rango = 'Elite'; bono = 1500; siguiente = 'Máximo'; faltan = 0; progreso = 100; }
      else if (r >= 20) { rango = 'Diamante'; bono = 500; siguiente = 'Elite'; faltan = 50 - r; progreso = ((r-20)/30)*100; }
      else if (r >= 10) { rango = 'Oro'; bono = 200; siguiente = 'Diamante'; faltan = 20 - r; progreso = ((r-10)/10)*100; }
      else if (r >= 3) { rango = 'Plata'; bono = 50; siguiente = 'Oro'; faltan = 10 - r; progreso = ((r-3)/7)*100; }
      else { progreso = (r/3)*100; }

      res.json({
        stats: { referidos: r, rango, progreso: Math.round(progreso), siguiente, faltan },
        money: { 
          directa: cd, 
          indirecta: ci, 
          activacion: ca, 
          rango: bono, 
          total: cd + ci + ca + bono 
        }
      });
    }
  });
});

// LISTA DE REFERIDOS
app.get('/api/user/referidos', authenticateToken, (req, res) => {
  db.all('SELECT id, name, email, cedula, telefono, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC', [req.user.id], (err, rows) => {
    if (err) return res.status(500).json({ error: 'Error' });
    res.json(rows || []);
  });
});

// ADMIN: ÁRBOL
app.get('/api/admin/tree', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.all('SELECT id, name, email, cedula, telefono, referred_by, created_at FROM users WHERE email != ?', ['admin@jcpro.com'], (err, users) => {
    if (err) return res.status(500).json({ error: 'Error' });
    const tree = []; const map = {};
    (users||[]).forEach(u => { map[u.id] = { ...u, children: [] }; });
    (users||[]).forEach(u => {
      if (u.referred_by && map[u.referred_by]) map[u.referred_by].children.push(map[u.id]);
      else tree.push(map[u.id]);
    });
    res.json(tree);
  });
});

// ADMIN: USUARIOS
app.get('/api/admin/users', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.all("SELECT u.*, (SELECT COUNT(*) FROM users WHERE referred_by = u.id) as referidos FROM users u WHERE u.email != 'admin@jcpro.com' ORDER BY u.created_at DESC", (err, users) => {
    if (err) return res.status(500).json({ error: 'Error' });
    res.json(users || []);
  });
});

// ADMIN: AGREGAR REFERIDO
app.post('/api/admin/users/:id/referido', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  const { name, email, password, cedula, telefono } = req.body;
  db.run('INSERT INTO users (email, password, name, cedula, telefono, referred_by) VALUES (?,?,?,?,?,?)',
    [email, bcrypt.hashSync(password, 10), name, cedula||'', telefono||'', req.params.id], 
    function(e){ if(e) return res.status(500).json({error: e.message}); res.json({message: 'Añadido', id: this.lastID}); }
  );
});

// ADMIN: ELIMINAR
app.delete('/api/admin/users/:id', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.run('UPDATE users SET referred_by = NULL WHERE referred_by = ?', [req.params.id]);
  db.run('DELETE FROM users WHERE id = ? AND email != ?', [req.params.id, 'admin@jcpro.com'], function(e){
    if(this.changes === 0) return res.status(404).json({error: 'No encontrado'});
    res.json({message: 'Eliminado'});
  });
});

app.listen(PORT, () => console.log(`JC PRO System Online: ${PORT}`));