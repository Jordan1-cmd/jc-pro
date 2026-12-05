const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;
const SECRET_KEY = 'jc_pro_secret_2026';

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

// ... (Mantén tus rutas de login, register, admin tree, etc. igual que antes) ...
// SOLO CAMBIA LA RUTA /api/user/data POR ESTA VERSIÓN PROFESIONAL:

app.get('/api/user/data', authenticateToken, (req, res) => {
  const userId = req.user.id;
  
  db.get('SELECT COUNT(*) as count FROM users WHERE referred_by = ?', [userId], (err, result) => {
    if (err) return res.status(500).json({ error: 'Error DB' });
    const refs = result.count;
    
    // Calcular comisiones básicas
    let comisionDirecta = refs * 25;
    let comisionIndirecta = 0;
    let comisionActivacion = 0;
    
    // Calcular Nivel 2
    db.all('SELECT id FROM users WHERE referred_by = ?', [userId], (err, directos) => {
      if (directos && directos.length > 0) {
        const ids = directos.map(d => d.id);
        const ph = ids.map(() => '?').join(',');
        
        db.get(`SELECT COUNT(*) as c FROM users WHERE referred_by IN (${ph})`, ids, (e, ind) => {
          comisionIndirecta = (ind ? ind.c : 0) * 10;
          
          db.get(`SELECT COUNT(*) as c FROM users WHERE referred_by IN (${ph}) AND activo = 1`, ids, (e2, act) => {
            comisionActivacion = (act ? act.c : 0) * 4;
            enviarRespuestaFinal(refs, comisionDirecta, comisionIndirecta, comisionActivacion);
          });
        });
      } else {
        enviarRespuestaFinal(refs, comisionDirecta, 0, 0);
      }
    });

    function enviarRespuestaFinal(r, cd, ci, ca) {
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

// ... (Mantén el resto de tus rutas admin y listen igual) ...
app.listen(PORT, () => console.log(`JC PRO System Online: ${PORT}`));