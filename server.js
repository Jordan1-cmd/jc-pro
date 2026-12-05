const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'jc_pro_secret_2026';

// --- AQUÍ ESTÁ LA CORRECCIÓN DE CORS ---
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
// ----------------------------------------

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

app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'Credenciales inválidas' });
    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) return res.status(401).json({ error: 'Credenciales inválidas' });
    const token = jwt.sign({ id: user.id, email: user.email, name: user.name }, SECRET_KEY, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name, isAdmin: user.email === 'admin@jcpro.com' } });
  });
});

app.post('/api/register', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Solo admin' });
  const { email, password, name, cedula, telefono } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);
  db.run('INSERT INTO users (email, password, name, cedula, telefono, referred_by) VALUES (?, ?, ?, ?, ?, ?)',
    [email, hashedPassword, name, cedula || '', telefono || '', req.user.id],
    function(err) {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) return res.status(400).json({ error: 'El correo ya está registrado' });
        return res.status(500).json({ error: 'Error al registrar' });
      }
      res.json({ message: 'Usuario registrado', userId: this.lastID });
    }
  );
});

app.get('/api/user/data', authenticateToken, (req, res) => {
  const userId = req.user.id;
  db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [userId], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error' });
    const referidos = result.count;
    let comisionDirecta = referidos * 25;
    let comisionIndirecta = 0;
    let comisionActivacion = 0;

    db.all('SELECT id FROM users WHERE referred_by = ?', [userId], (err, directos) => {
      if (!directos || directos.length === 0) {
        return enviarResultado(referidos, 0, 0, 0);
      }
      const directosIds = directos.map(d => d.id);
      const placeholders = directosIds.map(() => '?').join(',');
      
      db.get(`SELECT COUNT(*) as count FROM users WHERE referred_by IN (${placeholders})`, directosIds, (err, indirectos) => {
        comisionIndirecta = (indirectos?.count || 0) * 10;
        
        db.all(`SELECT id FROM users WHERE referred_by IN (${placeholders})`, directosIds, (err, subRef) => {
          if (!subRef || subRef.length === 0) return enviarResultado(referidos, comisionDirecta, comisionIndirecta, 0);
          const subIds = subRef.map(s => s.id);
          const subPh = subIds.map(() => '?').join(',');
          db.get(`SELECT COUNT(*) as count FROM users WHERE id IN (${subPh}) AND activo = 1`, subIds, (err, activados) => {
            comisionActivacion = (activados?.count || 0) * 4;
            enviarResultado(referidos, comisionDirecta, comisionIndirecta, comisionActivacion);
          });
        });
      });
    });

    function enviarResultado(ref, cd, ci, ca) {
      const total = cd + ci + ca;
      let rango = 'Sin Rango', porcentaje = 0, valorRango = 0;
      let siguienteRango = 'Plata', faltaParaSiguiente = 3;
      if (ref >= 50) { rango = 'Elite'; porcentaje = 100; valorRango = 1500; siguienteRango = 'Máximo'; faltaParaSiguiente = 0; }
      else if (ref >= 20) { rango = 'Diamante'; porcentaje = (ref / 50) * 100; valorRango = 500; siguienteRango = 'Elite'; faltaParaSiguiente = 50 - ref; }
      else if (ref >= 10) { rango = 'Oro'; porcentaje = (ref / 20) * 100; valorRango = 200; siguienteRango = 'Diamante'; faltaParaSiguiente = 20 - ref; }
      else if (ref >= 3) { rango = 'Plata'; porcentaje = (ref / 10) * 100; valorRango = 50; siguienteRango = 'Oro'; faltaParaSiguiente = 10 - ref; }
      else { porcentaje = (ref / 3) * 100; siguienteRango = 'Plata'; faltaParaSiguiente = 3 - ref; }
      res.json({ referidos: ref, rango, porcentaje: Math.round(porcentaje), comision: total, comisionDirecta: cd, comisionIndirecta: ci, comisionActivacion: ca, faltaParaSiguiente, siguienteRango, valorRango });
    }
  });
});

app.get('/api/user/rank-progress', authenticateToken, (req, res) => {
  const userId = req.user.id;
  db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [userId], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error' });
    const referidos = result.count;
    const rangos = [
      { nombre: 'Sin Rango', minimo: 0, maximo: 3, valor: 0, color: '#888' },
      { nombre: 'Plata', minimo: 3, maximo: 10, valor: 50, color: '#C0C0C0' },
      { nombre: 'Oro', minimo: 10, maximo: 20, valor: 200, color: '#FFD700' },
      { nombre: 'Diamante', minimo: 20, maximo: 50, valor: 500, color: '#89CFF0' },
      { nombre: 'Elite', minimo: 50, maximo: 999, valor: 1500, color: '#D4AF37' }
    ];
    let rangoActual = 0;
    for (let i = 0; i < rangos.length; i++) { if (referidos >= rangos[i].minimo) rangoActual = i; }
    const rango = rangos[rangoActual];
    const progreso = rango.maximo === 999 ? 100 : ((referidos - rango.minimo) / (rango.maximo - rango.minimo)) * 100;
    res.json({ referidos, rangoActual: rango.nombre, rangoIndex: rangoActual, progreso: Math.min(100, Math.round(progreso)), valorRango: rango.valor, color: rango.color, faltan: rango.maximo === 999 ? 0 : rango.maximo - referidos, rangos });
  });
});

app.get('/api/user/referidos', authenticateToken, (req, res) => {
  db.all('SELECT id, name, email, cedula, telefono, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC', [req.user.id], (err, referidos) => {
    if (err) return res.status(500).json({ error: 'Error' });
    res.json(referidos);
  });
});

app.get('/api/admin/tree', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.all('SELECT id, name, email, cedula, telefono, referred_by, created_at FROM users WHERE email != ?', ['admin@jcpro.com'], (err, users) => {
    if (err) return res.status(500).json({ error: 'Error' });
    const tree = [];
    const userMap = {};
    users.forEach(u => { userMap[u.id] = { ...u, children: [] }; });
    users.forEach(u => {
      if (u.referred_by && userMap[u.referred_by]) userMap[u.referred_by].children.push(userMap[u.id]);
      else tree.push(userMap[u.id]);
    });
    res.json(tree);
  });
});

app.get('/api/admin/users', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.all(`SELECT u.id, u.email, u.name, u.cedula, u.telefono, u.created_at, (SELECT COUNT(*) FROM users WHERE referred_by = u.id) as referidos FROM users u WHERE u.email != 'admin@jcpro.com' ORDER BY u.created_at DESC`, (err, users) => {
    if (err) return res.status(500).json({ error: 'Error' });
    
    const usersWithPayment = users.map(u => {
      let pagoRango = 0;
      if (u.referidos >= 50) pagoRango = 1500;
      else if (u.referidos >= 20) pagoRango = 500;
      else if (u.referidos >= 10) pagoRango = 200;
      else if (u.referidos >= 3) pagoRango = 50;
      
      let comisionDirecta = u.referidos * 25;
      let comisionIndirecta = 0;
      
      return { ...u, pagoRango, comisionDirecta, comisionIndirecta, pagoTotal: pagoRango + comisionDirecta };
    });
    
    const promises = usersWithPayment.map(u => {
      return new Promise((resolve) => {
        db.all('SELECT id FROM users WHERE referred_by = ?', [u.id], (err, directos) => {
          if (err || !directos || directos.length === 0) {
            resolve();
            return;
          }
          const directosIds = directos.map(d => d.id);
          const placeholders = directosIds.map(() => '?').join(',');
          db.get(`SELECT COUNT(*) as count FROM users WHERE referred_by IN (${placeholders})`, directosIds, (err, indirectos) => {
            if (indirectos) {
              u.comisionIndirecta = indirectos.count * 10;
              u.pagoTotal = u.pagoRango + u.comisionDirecta + u.comisionIndirecta;
            }
            resolve();
          });
        });
      });
    });
    
    Promise.all(promises).then(() => {
      res.json(usersWithPayment);
    });
  });
});

app.get('/api/admin/users/:id', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.get('SELECT id, name, email, cedula, telefono, created_at FROM users WHERE id = ?', [req.params.id], (err, user) => {
    if (err || !user) return res.status(404).json({ error: 'Usuario no encontrado' });
    db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [req.params.id], (err, result) => {
      const referidos = result.count;
      let rango = 'Sin Rango', comision = 0, pagoRango = 0;
      if (referidos >= 50) { rango = 'Elite'; comision = 1500; pagoRango = 1500; }
      else if (referidos >= 20) { rango = 'Diamante'; comision = 500; pagoRango = 500; }
      else if (referidos >= 10) { rango = 'Oro'; comision = 200; pagoRango = 200; }
      else if (referidos >= 3) { rango = 'Plata'; comision = 50; pagoRango = 50; }
      
      let comisionDirecta = referidos * 25;
      let comisionIndirecta = 0;
      
      db.all('SELECT id FROM users WHERE referred_by = ?', [req.params.id], (err, directos) => {
        if (directos && directos.length > 0) {
          const directosIds = directos.map(d => d.id);
          const placeholders = directosIds.map(() => '?').join(',');
          db.get(`SELECT COUNT(*) as count FROM users WHERE referred_by IN (${placeholders})`, directosIds, (err, indirectos) => {
            if (indirectos) {
              comisionIndirecta = indirectos.count * 10;
            }
            
            const pagoTotal = pagoRango + comisionDirecta + comisionIndirecta;
            
            db.all('SELECT id, name, email, cedula, telefono, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC', [req.params.id], (err, referidosList) => {
              res.json({ 
                ...user, 
                referidos, 
                rango, 
                comision, 
                pagoRango, 
                comisionDirecta, 
                comisionIndirecta, 
                pagoTotal,
                referidosList 
              });
            });
          });
        } else {
          const pagoTotal = pagoRango + comisionDirecta + comisionIndirecta;
          db.all('SELECT id, name, email, cedula, telefono, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC', [req.params.id], (err, referidosList) => {
            res.json({ 
              ...user, 
              referidos, 
              rango, 
              comision, 
              pagoRango, 
              comisionDirecta, 
              comisionIndirecta, 
              pagoTotal,
              referidosList 
            });
          });
        }
      });
    });
  });
});

app.post('/api/admin/users/:id/referido', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  const { name, email, password, cedula, telefono } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);
  db.run('INSERT INTO users (email, password, name, cedula, telefono, referred_by) VALUES (?, ?, ?, ?, ?, ?)',
    [email, hashedPassword, name, cedula || '', telefono || '', req.params.id],
    function(err) {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) return res.status(400).json({ error: 'El correo ya está registrado' });
        return res.status(500).json({ error: 'Error al registrar' });
      }
      res.json({ message: 'Referido añadido', userId: this.lastID });
    }
  );
});

app.delete('/api/admin/users/:id', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.run('UPDATE users SET referred_by = NULL WHERE referred_by = ?', [req.params.id]);
  db.run('DELETE FROM users WHERE id = ? AND email != ?', [req.params.id, 'admin@jcpro.com'], function(err) {
    if (err) return res.status(500).json({ error: 'Error al eliminar' });
    if (this.changes === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    res.json({ message: 'Usuario eliminado' });
  });
});

app.listen(PORT, () => {
  console.log('\n========================================');
  console.log('   JC PRO - Sistema Iniciado');
  console.log('========================================');
  console.log(`   http://localhost:${PORT}/login.html`);
  console.log('   Admin: admin@jcpro.com / admin123');
  console.log('========================================\n');
});