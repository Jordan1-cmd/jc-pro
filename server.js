const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'jc_pro_secret_2026';

// --- CONFIGURACIÓN PROFESIONAL DE CORS Y SEGURIDAD ---
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.set('trust proxy', 1);
app.use(express.static(path.join(__dirname, 'public')));

// Middleware de autenticación
function authenticateToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token requerido' });
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.status(403).json({ error: 'Token inválido o expirado' });
    req.user = user;
    next();
  });
}

// --- LOGIN ---
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
    if (err || !user) return res.status(401).json({ error: 'Credenciales inválidas' });
    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) return res.status(401).json({ error: 'Credenciales inválidas' });
    
    const token = jwt.sign(
      { id: user.id, email: user.email, name: user.name }, 
      SECRET_KEY, 
      { expiresIn: '24h' }
    );
    
    res.json({ 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        name: user.name, 
        isAdmin: user.email === 'admin@jcpro.com' 
      } 
    });
  });
});

// --- REGISTRO (Solo Admin) ---
app.post('/api/register', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  
  const { email, password, name, cedula, telefono } = req.body;
  const hashedPassword = bcrypt.hashSync(password, 10);
  
  db.run(
    'INSERT INTO users (email, password, name, cedula, telefono, referred_by) VALUES (?, ?, ?, ?, ?, ?)',
    [email, hashedPassword, name, cedula || '', telefono || '', req.user.id],
    function(err) {
      if (err) {
        if (err.message && err.message.includes('UNIQUE')) 
          return res.status(400).json({ error: 'El correo ya está registrado' });
        return res.status(500).json({ error: 'Error al registrar usuario' });
      }
      res.json({ message: 'Usuario registrado exitosamente', userId: this.lastID });
    }
  );
});

// --- DATOS DEL USUARIO (LÓGICA FINANCIERA Y RANGOS EXACTA) ---
app.get('/api/user/data', authenticateToken, (req, res) => {
  const userId = req.user.id;
  
  // 1. Obtener conteo de referidos directos
  db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [userId], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error de base de datos' });
    
    const referidosDirectos = result.count;
    let comisionDirecta = referidosDirectos * 25; // $25 por directo
    
    // Variables para comisiones de nivel 2
    let comisionIndirecta = 0;
    let comisionActivacion = 0;
    
    // 2. Calcular comisiones de Nivel 2 (Indirectos y Activaciones)
    db.all('SELECT id FROM users WHERE referred_by = ?', [userId], (err, directos) => {
      if (!directos || directos.length === 0) {
        return enviarRespuestaFinal(referidosDirectos, comisionDirecta, 0, 0);
      }
      
      const idsDirectos = directos.map(d => d.id);
      const placeholders = idsDirectos.map(() => '?').join(',');
      
      // Contar indirectos (Nivel 2)
      db.get(`SELECT COUNT(*) as count FROM users WHERE referred_by IN (${placeholders})`, idsDirectos, (err, resInd) => {
        const countIndirectos = resInd ? resInd.count : 0;
        comisionIndirecta = countIndirectos * 10; // $10 por indirecto
        
        // Contar activaciones en Nivel 2
        db.get(`SELECT COUNT(*) as count FROM users WHERE referred_by IN (${placeholders}) AND activo = 1`, idsDirectos, (err, resAct) => {
          const countActivaciones = resAct ? resAct.count : 0;
          comisionActivacion = countActivaciones * 4; // $4 por activación
          
          enviarRespuestaFinal(referidosDirectos, comisionDirecta, comisionIndirecta, comisionActivacion);
        });
      });
    });
    
    // Función para calcular rangos y enviar respuesta final estructurada
    function enviarRespuestaFinal(refs, cd, ci, ca) {
      // Definición exacta de rangos según tus reglas
      let rangoActual = 'Sin Rango';
      let bonoRango = 0;
      let siguienteRango = 'Plata';
      let faltanParaSiguiente = 3;
      let progresoRango = 0; // Porcentaje 0-100 dentro del rango actual

      if (refs >= 50) {
        rangoActual = 'Elite';
        bonoRango = 1500;
        siguienteRango = 'Máximo';
        faltanParaSiguiente = 0;
        progresoRango = 100;
      } else if (refs >= 20) {
        rangoActual = 'Diamante';
        bonoRango = 500;
        siguienteRango = 'Elite';
        faltanParaSiguiente = 50 - refs;
        // Progreso dentro de Diamante (20 a 49 son 30 niveles)
        progresoRango = ((refs - 20) / 30) * 100;
      } else if (refs >= 10) {
        rangoActual = 'Oro';
        bonoRango = 200;
        siguienteRango = 'Diamante';
        faltanParaSiguiente = 20 - refs;
        // Progreso dentro de Oro (10 a 19 son 10 niveles)
        progresoRango = ((refs - 10) / 10) * 100;
      } else if (refs >= 3) {
        rangoActual = 'Plata';
        bonoRango = 50;
        siguienteRango = 'Oro';
        faltanParaSiguiente = 10 - refs;
        // Progreso dentro de Plata (3 a 9 son 7 niveles)
        progresoRango = ((refs - 3) / 7) * 100;
      } else {
        // Sin Rango (0 a 2)
        progresoRango = (refs / 3) * 100;
      }

      const totalComisiones = cd + ci + ca + bonoRango;

      // Respuesta JSON super detallada para el frontend
      res.json({
        estadisticas: {
          referidosDirectos: refs,
          rangoActual: rangoActual,
          progresoRango: Math.round(progresoRango),
          siguienteRango: siguienteRango,
          faltanParaSiguiente: faltanParaSiguiente
        },
        desgloseFinanciero: {
          comisionDirecta: cd,       // $25 x Directos
          comisionIndirecta: ci,     // $10 x Indirectos
          bonoActivacion: ca,        // $4 x Activaciones
          bonoRango: bonoRango,      // Pago fijo por nivel
          totalPagar: totalComisiones // SUMA TOTAL
        }
      });
    }
  });
});

// --- PROGRESO DE RANGO (Para la gráfica circular) ---
app.get('/api/user/rank-progress', authenticateToken, (req, res) => {
  const userId = req.user.id;
  db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [userId], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error' });
    const refs = result.count;
    
    // Mismos rangos para mantener consistencia visual
    const rangos = [
      { nombre: 'Sin Rango', min: 0, max: 3, color: '#888' },
      { nombre: 'Plata', min: 3, max: 10, color: '#C0C0C0' },
      { nombre: 'Oro', min: 10, max: 20, color: '#FFD700' },
      { nombre: 'Diamante', min: 20, max: 50, color: '#89CFF0' },
      { nombre: 'Elite', min: 50, max: 999, color: '#D4AF37' }
    ];
    
    let idx = 0;
    for(let i=0; i<rangos.length; i++) { if(refs >= rangos[i].min) idx = i; }
    const r = rangos[idx];
    
    let prog = 0;
    if(r.max === 999) prog = 100;
    else prog = ((refs - r.min) / (r.max - r.min)) * 100;
    
    res.json({
      rango: r.nombre,
      progreso: Math.min(100, Math.round(prog)),
      color: r.color,
      faltan: r.max === 999 ? 0 : r.max - refs
    });
  });
});

// --- LISTA DE REFERIDOS DIRECTOS ---
app.get('/api/user/referidos', authenticateToken, (req, res) => {
  db.all(
    'SELECT id, name, email, cedula, telefono, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC', 
    [req.user.id], 
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Error' });
      res.json(rows);
    }
  );
});

// --- ADMIN: ÁRBOL DE LA RED ---
app.get('/api/admin/tree', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  
  db.all('SELECT id, name, email, cedula, telefono, referred_by, created_at FROM users WHERE email != ?', ['admin@jcpro.com'], (err, users) => {
    if (err) return res.status(500).json({ error: 'Error' });
    
    const tree = [];
    const map = {};
    users.forEach(u => { map[u.id] = { ...u, children: [] }; });
    users.forEach(u => {
      if (u.referred_by && map[u.referred_by]) map[u.referred_by].children.push(map[u.id]);
      else tree.push(map[u.id]);
    });
    res.json(tree);
  });
});

// --- ADMIN: LISTA DE USUARIOS CON PAGOS ---
app.get('/api/admin/users', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  
  db.all(`
    SELECT u.id, u.email, u.name, u.cedula, u.telefono, u.created_at, 
           (SELECT COUNT(*) FROM users WHERE referred_by = u.id) as referidos 
    FROM users u 
    WHERE u.email != 'admin@jcpro.com' 
    ORDER BY u.created_at DESC
  `, (err, users) => {
    if (err) return res.status(500).json({ error: 'Error' });
    
    // Procesar pagos para cada usuario
    const procesados = users.map(u => {
      let bono = 0;
      if (u.referidos >= 50) bono = 1500;
      else if (u.referidos >= 20) bono = 500;
      else if (u.referidos >= 10) bono = 200;
      else if (u.referidos >= 3) bono = 50;
      
      return { 
        ...u, 
        bonoRango: bono, 
        comisionDirecta: u.referidos * 25,
        comisionIndirecta: 0, // Se calcula abajo
        total: bono + (u.referidos * 25)
      };
    });
    
    // Calcular indirectos en segundo paso para no bloquear
    const promesas = procesados.map(u => {
      return new Promise(resolve => {
        db.all('SELECT id FROM users WHERE referred_by = ?', [u.id], (e, dirs) => {
          if(!dirs || dirs.length === 0) return resolve();
          const ids = dirs.map(d=>d.id).join(',');
          db.get(`SELECT COUNT(*) as c FROM users WHERE referred_by IN (${ids})`, (e2, ind) => {
            if(ind) {
              u.comisionIndirecta = ind.c * 10;
              u.total += u.comisionIndirecta;
            }
            resolve();
          });
        });
      });
    });
    
    Promise.all(promesas).then(() => res.json(procesados));
  });
});

// --- ADMIN: DETALLE DE USUARIO ---
app.get('/api/admin/users/:id', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  
  db.get('SELECT * FROM users WHERE id = ?', [req.params.id], (err, user) => {
    if (!user) return res.status(404).json({ error: 'No encontrado' });
    
    db.get('SELECT COUNT(*) as c FROM users WHERE referred_by = ?', [req.params.id], (e, r) => {
      const refs = r.c;
      let bono = 0;
      if(refs>=50) bono=1500; else if(refs>=20) bono=500; else if(refs>=10) bono=200; else if(refs>=3) bono=50;
      
      db.all('SELECT id, name, email, created_at FROM users WHERE referred_by = ? ORDER BY created_at DESC', [req.params.id], (e2, lista) => {
        res.json({ ...user, referidos: refs, bonoRango: bono, listaReferidos: lista || [] });
      });
    });
  });
});

// --- ADMIN: AGREGAR REFERIDO MANUALMENTE ---
app.post('/api/admin/users/:id/referido', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  const { name, email, password, cedula, telefono } = req.body;
  const hash = bcrypt.hashSync(password, 10);
  
  db.run('INSERT INTO users (email, password, name, cedula, telefono, referred_by) VALUES (?,?,?,?,?,?)',
    [email, hash, name, cedula||'', telefono||'', req.params.id], 
    function(e){
      if(e) return res.status(500).json({error: e.message});
      res.json({message: 'Añadido', id: this.lastID});
    }
  );
});

// --- ADMIN: ELIMINAR USUARIO ---
app.delete('/api/admin/users/:id', authenticateToken, (req, res) => {
  if (req.user.email !== 'admin@jcpro.com') return res.status(403).json({ error: 'Acceso denegado' });
  db.run('UPDATE users SET referred_by = NULL WHERE referred_by = ?', [req.params.id]);
  db.run('DELETE FROM users WHERE id = ? AND email != ?', [req.params.id, 'admin@jcpro.com'], function(e){
    if(this.changes === 0) return res.status(404).json({error: 'No encontrado'});
    res.json({message: 'Eliminado'});
  });
});

app.listen(PORT, () => {
  console.log(`\n✅ JC PRO SYSTEM ONLINE | Port: ${PORT}`);
});