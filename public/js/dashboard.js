// dashboard.js - Versión Definitiva para Clientes

document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    // Seguridad: Si no hay sesión, redirigir al login
    if (!token || !user) return window.location.href = '/login.html';

    // Inicializar Perfil en la barra superior
    document.getElementById('userName').textContent = user.name;
    document.getElementById('userAvatar').textContent = user.name.charAt(0).toUpperCase();

    try {
        // 1. Cargar Datos Financieros y de Rango
        const res = await fetch('/api/user/data', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (!res.ok) throw new Error('Sesión expirada o error de servidor');
        const data = await res.json();

        // Actualizar UI de Rango
        document.getElementById('rankName').textContent = data.stats.rango.toUpperCase();
        document.getElementById('rankPct').textContent = data.stats.progreso + '%';
        document.getElementById('nextRankInfo').textContent = `Faltan ${data.stats.faltan} para ${data.stats.siguiente.toUpperCase()}`;
        
        // Animar Círculo de Progreso
        const circle = document.getElementById('progCircle');
        const circumference = 2 * Math.PI * 45; // Radio 45
        const offset = circumference - (data.stats.progreso / 100) * circumference;
        circle.style.strokeDashoffset = offset;

        // Actualizar Finanzas (Resumen y Detalle)
        const fmt = (n) => '$' + n.toLocaleString('en-US');
        
        // Resumen
        document.getElementById('valDirecta').textContent = fmt(data.money.directa);
        document.getElementById('valIndirecta').textContent = fmt(data.money.indirecta);
        document.getElementById('valActivacion').textContent = fmt(data.money.activacion);
        document.getElementById('valRango').textContent = fmt(data.money.rango);
        document.getElementById('valTotal').textContent = fmt(data.money.total);

        // Detalle
        document.getElementById('countDirectos').textContent = data.stats.referidos;
        document.getElementById('subDirectos').textContent = fmt(data.money.directa);
        document.getElementById('subIndirectos').textContent = fmt(data.money.indirecta);
        document.getElementById('valRangoDetail').textContent = fmt(data.money.rango);
        document.getElementById('valTotalDetail').textContent = fmt(data.money.total);

        // 2. Cargar Lista de Referidos (Mi Equipo) INMEDIATAMENTE
        await loadReferidos();

    } catch (err) {
        console.error('Error inicial:', err);
        alert('Error al cargar datos. Por favor inicia sesión nuevamente.');
        localStorage.clear();
        window.location.href = '/login.html';
    }
});

// Función para cargar el equipo del cliente
async function loadReferidos() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch('/api/user/referidos', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (!res.ok) throw new Error('Error al obtener referidos');
        const referidos = await res.json();
        
        const tbody = document.getElementById('referidosList');
        
        if (!referidos || referidos.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center; padding:40px; color:#666">
                        <i class="fas fa-users" style="font-size:2rem; margin-bottom:10px; display:block;"></i>
                        Aún no tienes referidos directos.<br>
                        ¡Comparte tu link y empieza a crecer!
                    </td>
                </tr>`;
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
        document.getElementById('referidosList').innerHTML = '<tr><td colspan="4" style="text-align:center; color:red">Error al cargar equipo</td></tr>';
    }
}

// --- SISTEMA DE NAVEGACIÓN (PESTAÑAS) ---
function showSection(id, element) {
    // Ocultar todas las secciones
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    
    // Mostrar la seleccionada
    const target = document.getElementById(id);
    if(target) target.classList.add('active');
    
    // Actualizar menú activo
    document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));
    if(element) element.classList.add('active');

    // Cambiar título de la página
    const titles = { 
        'dashboard': 'Mi Resumen', 
        'team': 'Mi Equipo', 
        'finance': 'Mis Ganancias' 
    };
    const titleEl = document.getElementById('pageTitle');
    if(titleEl && titles[id]) titleEl.textContent = titles[id];
}

// Cerrar Sesión
function logout() {
    localStorage.clear();
    window.location.href = '/login.html';
}