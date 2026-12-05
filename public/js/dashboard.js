const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user'));

if (!token) { window.location.href = '/login.html'; }

document.getElementById('userName').textContent = user.name;
document.getElementById('userDisplayName').textContent = user.name;
document.getElementById('userAvatar').textContent = user.name.charAt(0).toUpperCase();

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login.html';
});

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    const section = item.dataset.section;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    document.querySelectorAll('.section-content').forEach(s => s.style.display = 'none');
    document.getElementById(`section-${section}`).style.display = 'block';
    const titles = {
      dashboard: [`Bienvenido, ${user.name}`, 'Resumen de tu red de mercadeo'],
      equipo: ['Mi Equipo', 'Todos los miembros de tu red'],
      ganancias: ['Mis Ganancias', 'Historial y resumen de comisiones'],
      logros: ['Mis Logros', 'Medallas y reconocimientos']
    };
    document.getElementById('pageTitle').innerHTML = titles[section][0];
    document.getElementById('pageSubtitle').textContent = titles[section][1];
  });
});

let currentRankIndex = 0;
let rankData = null;

async function loadDashboard() {
  try {
    const response = await fetch('/api/user/data', { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await response.json();
    document.getElementById('referidos').textContent = data.referidos;
    document.getElementById('rango').textContent = data.rango;
    document.getElementById('comision').textContent = `$${data.comision}`;
    document.getElementById('comisionDirecta').textContent = `$${data.comisionDirecta}`;
    document.getElementById('comisionIndirecta').textContent = `$${data.comisionIndirecta}`;
    document.getElementById('comisionActivacion').textContent = `$${data.comisionActivacion}`;
    document.getElementById('comisionTotal').textContent = `$${data.comision}`;
    document.getElementById('gananciasMes').textContent = `$${data.comision}`;
    document.getElementById('gananciasTotal').textContent = `$${data.comision}`;

    const rankResponse = await fetch('/api/user/rank-progress', { headers: { 'Authorization': `Bearer ${token}` } });
    rankData = await rankResponse.json();
    currentRankIndex = rankData.rangoIndex;
    updateRuletaDisplay();

    const ref = data.referidos;
    ['plata', 'oro', 'diamante', 'elite'].forEach(r => {
      const el = document.getElementById(`rank-${r}`);
      const logro = document.getElementById(`logro-${r}`);
      const thresholds = { plata: 3, oro: 10, diamante: 20, elite: 50 };
      if (ref >= thresholds[r]) {
        el.classList.add('active'); el.classList.remove('locked');
        if (logro) { logro.classList.add('active'); logro.classList.remove('locked'); }
      } else {
        el.classList.add('locked'); el.classList.remove('active');
        if (logro) { logro.classList.add('locked'); logro.classList.remove('active'); }
      }
    });

    await loadReferidos();
  } catch (error) { console.error('Error:', error); }
}

function updateRuletaDisplay() {
  if (!rankData) return;
  const rank = rankData.rangos[currentRankIndex];
  document.getElementById('rankNameDisplay').textContent = rank.nombre;
  document.getElementById('valorRangoDisplay').textContent = `$${rank.valor}`;

  let progreso, faltan;
  if (currentRankIndex === 0) {
    progreso = (rankData.referidos / rank.maximo) * 100;
    faltan = rank.maximo - rankData.referidos;
  } else if (rank.maximo === 999) {
    progreso = 100; faltan = 0;
  } else {
    progreso = ((rankData.referidos - rank.minimo) / (rank.maximo - rank.minimo)) * 100;
    faltan = rank.maximo - rankData.referidos;
  }
  progreso = Math.min(100, Math.max(0, progreso));

  document.getElementById('porcentaje').textContent = `${Math.round(progreso)}%`;
  if (faltan > 0) {
    document.getElementById('faltaTexto').textContent = `Faltan ${faltan} personas para alcanzar este rango`;
  } else {
    document.getElementById('faltaTexto').textContent = '¡Rango alcanzado!';
  }

  const circle = document.getElementById('progressCircle');
  const circumference = 2 * Math.PI * 120;
  circle.style.strokeDasharray = circumference;
  const offset = circumference - (progreso / 100) * circumference;
  circle.style.strokeDashoffset = offset;
}

document.getElementById('prevRank').addEventListener('click', () => {
  if (currentRankIndex > 0) { currentRankIndex--; updateRuletaDisplay(); }
});

document.getElementById('nextRank').addEventListener('click', () => {
  if (rankData && currentRankIndex < rankData.rangos.length - 1) { currentRankIndex++; updateRuletaDisplay(); }
});

async function loadReferidos() {
  try {
    const response = await fetch('/api/user/referidos', { headers: { 'Authorization': `Bearer ${token}` } });
    const referidos = await response.json();
    const list = document.getElementById('referidosList');
    const equipoList = document.getElementById('equipoList');
    if (referidos.length === 0) {
      list.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><p>Aún no tienes referidos</p></div>';
      equipoList.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><p>Aún no tienes miembros en tu equipo</p></div>';
      return;
    }
    const html = referidos.map(r => {
      const initials = r.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      return `
        <div class="referido-item">
          <div class="referido-avatar">${initials}</div>
          <div class="referido-info">
            <h4>${r.name}</h4>
            <p>${r.email} | ${r.telefono}</p>
          </div>
          <div class="referido-date">${new Date(r.created_at).toLocaleDateString()}</div>
        </div>
      `;
    }).join('');
    list.innerHTML = html;
    equipoList.innerHTML = html;
  } catch (error) { console.error('Error:', error); }
}

loadDashboard();