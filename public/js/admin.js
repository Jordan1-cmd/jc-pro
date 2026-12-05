const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user'));

if (!token || !user?.isAdmin) { window.location.href = '/login.html'; }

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
      usuarios: ['Panel de Administración', 'Gestiona los miembros de tu red'],
      pagos: ['Pagos Pendientes', 'Monto a pagar a cada miembro'],
      arbol: ['Árbol de Red', 'Estructura jerárquica de todos los miembros'],
      estadisticas: ['Estadísticas', 'Análisis de tu red de mercadeo'],
      configuracion: ['Configuración', 'Ajustes del sistema']
    };
    document.getElementById('pageTitle').textContent = titles[section][0];
    document.getElementById('pageSubtitle').textContent = titles[section][1];
    if (section === 'estadisticas') loadStats();
    if (section === 'arbol') loadTree();
    if (section === 'pagos') loadPagos();
  });
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('name').value;
  const email = document.getElementById('email').value;
  const cedula = document.getElementById('cedula').value;
  const telefono = document.getElementById('telefono').value;
  const password = document.getElementById('password').value;
  const message = document.getElementById('registerMessage');

  if (password.length < 6) {
    message.innerHTML = '<p class="error"><i class="fas fa-exclamation-circle"></i> La contraseña debe tener mínimo 6 caracteres</p>';
    return;
  }

  try {
    const response = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ name, email, cedula, telefono, password })
    });
    const data = await response.json();
    console.log('Respuesta del servidor:', data);
    if (response.ok) {
      message.innerHTML = `<p class="success"><i class="fas fa-check-circle"></i> ¡Miembro registrado! Correo: ${email} | Contraseña: ${password}</p>`;
      document.getElementById('registerForm').reset();
      loadUsers();
    } else {
      message.innerHTML = `<p class="error"><i class="fas fa-exclamation-circle"></i> ${data.error || 'Error desconocido'}</p>`;
    }
  } catch (error) {
    message.innerHTML = `<p class="error"><i class="fas fa-exclamation-circle"></i> Error de conexión: ${error.message}</p>`;
  }
});

async function loadUsers() {
  try {
    const response = await fetch('/api/admin/users', { headers: { 'Authorization': `Bearer ${token}` } });
    const users = await response.json();
    const usersList = document.getElementById('usersList');
    document.getElementById('totalUsers').textContent = users.length;
    let eliteCount = 0, totalComisiones = 0;
    if (users.length === 0) {
      usersList.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><p>No hay miembros registrados aún</p></div>';
      return;
    }
    usersList.innerHTML = users.map(u => {
      let rango = 'Sin Rango', badgeClass = 'badge-sinrango', comision = 0;
      if (u.referidos >= 50) { rango = 'Elite'; badgeClass = 'badge-elite'; comision = 1500; eliteCount++; }
      else if (u.referidos >= 20) { rango = 'Diamante'; badgeClass = 'badge-diamante'; comision = 500; }
      else if (u.referidos >= 10) { rango = 'Oro'; badgeClass = 'badge-oro'; comision = 200; }
      else if (u.referidos >= 3) { rango = 'Plata'; badgeClass = 'badge-plata'; comision = 50; }
      totalComisiones += comision;
      const initials = u.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      return `
        <div class="user-item">
          <div class="user-info-left" style="cursor: pointer;" onclick="openUserDetail(${u.id})">
            <div class="user-avatar">${initials}</div>
            <div class="user-details">
              <h4>${u.name} <i class="fas fa-eye" style="color: var(--gold); font-size: 12px; margin-left: 8px;"></i></h4>
              <p><i class="fas fa-envelope"></i> ${u.email}</p>
              <p><i class="fas fa-id-card"></i> ${u.cedula} | <i class="fas fa-phone"></i> ${u.telefono}</p>
              <p><i class="fas fa-calendar"></i> ${new Date(u.created_at).toLocaleDateString()}</p>
            </div>
          </div>
          <div class="user-item-actions">
            <div class="user-stats">
              <div class="referidos-count">${u.referidos}</div>
              <span class="badge ${badgeClass}">${rango}</span>
            </div>
            <button class="btn-danger" onclick="deleteUser(${u.id}, '${u.name.replace(/'/g, "\\'")}')">
              <i class="fas fa-trash"></i> Eliminar
            </button>
          </div>
        </div>
      `;
    }).join('');
    document.getElementById('totalElite').textContent = eliteCount;
    document.getElementById('totalComisiones').textContent = `$${totalComisiones}`;
  } catch (error) { console.error('Error:', error); }
}

async function loadPagos() {
  try {
    const response = await fetch('/api/admin/users', { headers: { 'Authorization': `Bearer ${token}` } });
    const users = await response.json();
    const pagosList = document.getElementById('pagosList');
    
    let totalPagar = 0;
    let usuariosConPago = 0;
    
    if (users.length === 0) {
      pagosList.innerHTML = '<div class="empty-state"><i class="fas fa-money-bill-wave"></i><p>No hay miembros registrados</p></div>';
      document.getElementById('totalPagar').textContent = '$0';
      document.getElementById('usuariosConPago').textContent = '0';
      document.getElementById('pagoPromedio').textContent = '$0';
      return;
    }
    
    const pagosHtml = users.map(u => {
      const pagoTotal = u.pagoTotal || 0;
      totalPagar += pagoTotal;
      if (pagoTotal > 0) usuariosConPago++;
      
      const initials = u.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      
      let badgeClass = 'badge-sinrango';
      if (u.referidos >= 50) badgeClass = 'badge-elite';
      else if (u.referidos >= 20) badgeClass = 'badge-diamante';
      else if (u.referidos >= 10) badgeClass = 'badge-oro';
      else if (u.referidos >= 3) badgeClass = 'badge-plata';
      
      return `
        <div class="user-item" style="border-left-color: ${pagoTotal > 0 ? 'var(--red)' : 'var(--gold)'};">
          <div class="user-info-left">
            <div class="user-avatar">${initials}</div>
            <div class="user-details">
              <h4>${u.name}</h4>
              <p><i class="fas fa-envelope"></i> ${u.email}</p>
              <p><i class="fas fa-phone"></i> ${u.telefono}</p>
              <p><span class="badge ${badgeClass}">${u.referidos >= 3 ? u.referidos + ' referidos' : 'Sin rango'}</span></p>
              <div style="margin-top: 10px; font-size: 0.85em; color: var(--gray);">
                <p>💰 Venta Directa: <strong style="color: var(--green);">$${u.comisionDirecta || 0}</strong> (${u.referidos} x $25)</p>
                <p>🔗 Venta Indirecta: <strong style="color: var(--green);">$${u.comisionIndirecta || 0}</strong></p>
                <p>🏆 Bono de Rango: <strong style="color: var(--gold);">$${u.pagoRango || 0}</strong></p>
              </div>
            </div>
          </div>
          <div class="user-stats" style="text-align: right;">
            <div style="font-size: 0.8em; color: var(--gray); margin-bottom: 5px;">TOTAL A PAGAR</div>
            <div class="referidos-count" style="color: ${pagoTotal > 0 ? 'var(--red)' : 'var(--gray)'}; font-size: 2em;">$${pagoTotal}</div>
            <div style="font-size: 0.75em; color: var(--gray); margin-top: 5px;">${pagoTotal > 0 ? '⚠️ Pendiente de pago' : 'Sin pago pendiente'}</div>
          </div>
        </div>
      `;
    }).join('');
    
    pagosList.innerHTML = pagosHtml;
    
    document.getElementById('totalPagar').textContent = `$${totalPagar}`;
    document.getElementById('usuariosConPago').textContent = usuariosConPago;
    document.getElementById('pagoPromedio').textContent = usuariosConPago > 0 ? `$${Math.round(totalPagar / usuariosConPago)}` : '$0';
  } catch (error) { console.error('Error:', error); }
}

async function loadTree() {
  try {
    const response = await fetch('/api/admin/tree', { headers: { 'Authorization': `Bearer ${token}` } });
    const tree = await response.json();
    const container = document.getElementById('treeContainer');
    if (tree.length === 0) {
      container.innerHTML = '<div class="empty-state"><i class="fas fa-sitemap"></i><p>No hay miembros en la red</p></div>';
      return;
    }
    function renderNode(node, level = 0) {
      const initials = node.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
      let html = `<div class="tree-node" style="margin-left: ${level * 40}px;"><div class="tree-node-header"><div class="user-avatar" style="width: 40px; height: 40px; font-size: 14px;">${initials}</div><div class="tree-node-info"><h4>${node.name}</h4><p>${node.email} | ${node.telefono}</p></div></div>`;
      if (node.children && node.children.length > 0) {
        html += `<div class="tree-children">`;
        node.children.forEach(child => { html += renderNode(child, level + 1); });
        html += `</div>`;
      }
      html += `</div>`;
      return html;
    }
    container.innerHTML = tree.map(node => renderNode(node)).join('');
  } catch (error) { console.error('Error:', error); }
}

async function deleteUser(userId, userName) {
  if (!confirm(`¿Estás seguro de eliminar a ${userName}? Esta acción no se puede deshacer.`)) return;
  try {
    const response = await fetch(`/api/admin/users/${userId}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } });
    if (response.ok) { alert('Usuario eliminado correctamente'); loadUsers(); }
    else { const data = await response.json(); alert('Error: ' + data.error); }
  } catch (error) { alert('Error de conexión'); }
}

async function openUserDetail(userId) {
  try {
    const response = await fetch(`/api/admin/users/${userId}`, { headers: { 'Authorization': `Bearer ${token}` } });
    const userData = await response.json();
    document.getElementById('modalUserName').textContent = userData.name;
    document.getElementById('modalUserEmail').textContent = userData.email;
    document.getElementById('modalUserCedula').textContent = userData.cedula;
    document.getElementById('modalUserTelefono').textContent = userData.telefono;
    document.getElementById('modalUserDate').textContent = new Date(userData.created_at).toLocaleDateString();
    document.getElementById('modalUserReferidos').textContent = userData.referidos;
    document.getElementById('modalUserRango').textContent = userData.rango;
    document.getElementById('modalComisionDirecta').textContent = `$${userData.comisionDirecta || 0}`;
    document.getElementById('modalComisionIndirecta').textContent = `$${userData.comisionIndirecta || 0}`;
    document.getElementById('modalPagoRango').textContent = `$${userData.pagoRango || 0}`;
    document.getElementById('modalUserPago').textContent = `$${userData.pagoTotal || 0}`;
    const referidosList = document.getElementById('modalReferidosList');
    if (userData.referidosList.length === 0) {
      referidosList.innerHTML = '<div class="empty-state" style="padding: 20px;"><p>No tiene referidos aún</p></div>';
    } else {
      referidosList.innerHTML = userData.referidosList.map(r => {
        const initials = r.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        return `<div class="referido-item"><div class="referido-avatar">${initials}</div><div class="referido-info"><h4>${r.name}</h4><p>${r.email} | ${r.telefono}</p></div><div class="referido-date">${new Date(r.created_at).toLocaleDateString()}</div></div>`;
      }).join('');
    }
    document.getElementById('addReferidoForm').dataset.userId = userId;
    document.getElementById('userDetailModal').style.display = 'flex';
  } catch (error) { alert('Error al cargar detalles'); }
}

function closeModal() {
  document.getElementById('userDetailModal').style.display = 'none';
  document.getElementById('addReferidoForm').reset();
  document.getElementById('addReferidoMessage').innerHTML = '';
}

document.getElementById('addReferidoForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const userId = e.target.dataset.userId;
  const name = document.getElementById('referidoName').value;
  const email = document.getElementById('referidoEmail').value;
  const cedula = document.getElementById('referidoCedula').value;
  const telefono = document.getElementById('referidoTelefono').value;
  const password = document.getElementById('referidoPassword').value;
  const message = document.getElementById('addReferidoMessage');
  try {
    const response = await fetch(`/api/admin/users/${userId}/referido`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify({ name, email, cedula, telefono, password })
    });
    const data = await response.json();
    if (response.ok) {
      message.innerHTML = `<p class="success"><i class="fas fa-check-circle"></i> ¡Referido añadido! Correo: ${email}</p>`;
      e.target.reset();
      openUserDetail(userId);
      loadUsers();
    } else { message.innerHTML = `<p class="error"><i class="fas fa-exclamation-circle"></i> ${data.error || 'Error desconocido'}</p>`; }
  } catch (error) { message.innerHTML = `<p class="error"><i class="fas fa-exclamation-circle"></i> Error: ${error.message}</p>`; }
});

async function loadStats() {
  try {
    const response = await fetch('/api/admin/users', { headers: { 'Authorization': `Bearer ${token}` } });
    const users = await response.json();
    document.getElementById('statTotal').textContent = users.length;
    let totalComisiones = 0, totalReferidos = 0;
    users.forEach(u => {
      let comision = 0;
      if (u.referidos >= 50) comision = 1500;
      else if (u.referidos >= 20) comision = 500;
      else if (u.referidos >= 10) comision = 200;
      else if (u.referidos >= 3) comision = 50;
      totalComisiones += comision;
      totalReferidos += u.referidos;
    });
    document.getElementById('statComisiones').textContent = `$${totalComisiones}`;
    document.getElementById('statPromedio').textContent = users.length > 0 ? (totalReferidos / users.length).toFixed(1) : 0;
  } catch (error) { console.error('Error:', error); }
}

document.getElementById('userDetailModal').addEventListener('click', (e) => {
  if (e.target.id === 'userDetailModal') closeModal();
});

loadUsers();