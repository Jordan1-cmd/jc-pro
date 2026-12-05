document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    if (!token || !user) return window.location.href = '/login.html';

    // Inicializar Perfil
    document.getElementById('userName').textContent = user.name;
    document.getElementById('userAvatar').textContent = user.name.charAt(0).toUpperCase();

    try {
        // 1. Cargar Datos Financieros y de Rango
        const res = await fetch('/api/user/data', { headers: { 'Authorization': `Bearer ${token}` } });
        if (!res.ok) throw new Error('Sesión expirada');
        const data = await res.json();

        // Actualizar UI Rango
        document.getElementById('rankName').textContent = data.stats.rango.toUpperCase();
        document.getElementById('rankPct').textContent = data.stats.progreso + '%';
        document.getElementById('nextRankInfo').textContent = `Faltan ${data.stats.faltan} para ${data.stats.siguiente.toUpperCase()}`;
        
        // Animar Círculo
        const circle = document.getElementById('progCircle');
        const circumference = 2 * Math.PI * 45;
        circle.style.strokeDashoffset = circumference - (data.stats.progreso / 100) * circumference;

        // Actualizar Finanzas (Resumen)
        const fmt = (n) => '$' + n.toLocaleString('en-US');
        document.getElementById('valDirecta').textContent = fmt(data.money.directa);
        document.getElementById('valIndirecta').textContent = fmt(data.money.indirecta);
        document.getElementById('valActivacion').textContent = fmt(data.money.activacion);
        document.getElementById('valRango').textContent = fmt(data.money.rango);
        document.getElementById('valTotal').textContent = fmt(data.money.total);

        // Actualizar Finanzas (Detalle)
        document.getElementById('countDirectos').textContent = data.stats.referidos;
        document.getElementById('subDirectos').textContent = fmt(data.money.directa);
        document.getElementById('subIndirectos').textContent = fmt(data.money.indirecta);
        document.getElementById('valRangoDetail').textContent = fmt(data.money.rango);
        document.getElementById('valTotalDetail').textContent = fmt(data.money.total);

        // 2. Cargar Lista de Referidos (Mi Equipo)
        loadReferidos();

    } catch (err) {
        console.error(err);
        localStorage.clear();
        window.location.href = '/login.html';
    }
});

async function loadReferidos() {
    try {
        const res = await fetch('/api/user/referidos', { headers: { 'Authorization': `Bearer ${token}` } });
        const referidos = await res.json();
        
        const tbody = document.getElementById('referidosList');
        
        if (!referidos || referidos.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:30px; color:#666">Aún no tienes referidos directos. ¡Empieza a invitar!</td></tr>';
            return;
        }
        
        tbody.innerHTML = referidos.map(r => {
            const date = r.created_at ? new Date(r.created_at).toLocaleDateString() : '-';
            return `
                <tr>
                    <td><b>${r.name}</b></td>
                    <td>${r.email}</td>
                    <td>${r.telefono || '-'}</td>
                    <td>${date}</td>
                </tr>
            `;
        }).join('');
        
    } catch (error) { 
        console.error('Error cargando referidos:', error); 
    }
}

// Navegación entre pestañas
function showSection(id, element) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    
    document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
    element.classList.add('active');

    const titles = { 
        'dashboard': 'Mi Resumen', 
        'team': 'Mi Equipo', 
        'finance': 'Mis Ganancias' 
    };
    document.getElementById('pageTitle').textContent = titles[id];
}

function logout() {
    localStorage.clear();
    window.location.href = '/login.html';
}