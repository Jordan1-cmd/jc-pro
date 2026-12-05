// dashboard.js - Versión Blindada Anti-Errores

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ Dashboard cargado correctamente');
    
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    // 1. Verificación de sesión segura
    if (!token || !user) {
        console.warn('⚠️ No hay sesión activa, redirigiendo...');
        window.location.href = '/login.html';
        return; // DETENER ejecución aquí
    }

    // 2. Inicializar perfil (con verificación de elementos)
    const userNameEl = document.getElementById('userName');
    const userAvatarEl = document.getElementById('userAvatar');
    
    if(userNameEl) userNameEl.textContent = user.name || 'Usuario';
    if(userAvatarEl) userAvatarEl.textContent = (user.name || 'U').charAt(0).toUpperCase();

    // 3. Cargar datos iniciales
    loadAllData();
});

// Función principal de carga de datos
async function loadAllData() {
    const token = localStorage.getItem('token');
    try {
        console.log('📡 Cargando datos del usuario...');
        
        // Obtener datos financieros y de rango
        const res = await fetch('/api/user/data', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (!res.ok) throw new Error(`Error HTTP: ${res.status}`);
        const data = await res.json();
        
        console.log('✅ Datos recibidos:', data);
        updateDashboardUI(data);
        
        // Cargar referidos inmediatamente
        await loadReferidos();
        
    } catch (err) {
        console.error('❌ Error cargando datos:', err);
        alert('No se pudieron cargar los datos. Por favor recarga la página.');
    }
}

// Actualizar toda la interfaz con los datos recibidos
function updateDashboardUI(data) {
    // Rango
    safeSetText('rankName', data.stats.rango.toUpperCase());
    safeSetText('rankPct', data.stats.progreso + '%');
    safeSetText('nextRankInfo', `Faltan ${data.stats.faltan} para ${data.stats.siguiente.toUpperCase()}`);
    
    // Animar círculo
    const circle = document.getElementById('progCircle');
    if(circle) {
        const circumference = 2 * Math.PI * 45;
        const offset = circumference - (data.stats.progreso / 100) * circumference;
        circle.style.strokeDashoffset = offset;
    }

    // Finanzas
    const fmt = (n) => '$' + n.toLocaleString('en-US');
    safeSetText('valDirecta', fmt(data.money.directa));
    safeSetText('valIndirecta', fmt(data.money.indirecta));
    safeSetText('valActivacion', fmt(data.money.activacion));
    safeSetText('valRango', fmt(data.money.rango));
    safeSetText('valTotal', fmt(data.money.total));
    
    // Detalle financiero
    safeSetText('countDirectos', data.stats.referidos.toString());
    safeSetText('subDirectos', fmt(data.money.directa));
    safeSetText('subIndirectos', fmt(data.money.indirecta));
    safeSetText('valRangoDetail', fmt(data.money.rango));
    safeSetText('valTotalDetail', fmt(data.money.total));
}

// Cargar lista de referidos
async function loadReferidos() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch('/api/user/referidos', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (!res.ok) throw new Error('Error al obtener referidos');
        const referidos = await res.json();
        
        const tbody = document.getElementById('referidosList');
        if(!tbody) return; // Si no existe la tabla, salir
        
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
                    <td><b>${r.name || 'Sin nombre'}</b></td>
                    <td>${r.email || '-'}</td>
                    <td>${r.telefono || '-'}</td>
                    <td>${date}</td>
                </tr>
            `;
        }).join('');
        
    } catch (error) { 
        console.error('❌ Error cargando referidos:', error);
        const tbody = document.getElementById('referidosList');
        if(tbody) tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:red">Error al cargar equipo</td></tr>';
    }
}

// --- SISTEMA DE NAVEGACIÓN ROBUSTO ---
function showSection(sectionId, menuElement) {
    console.log(`🔄 Cambiando a sección: ${sectionId}`);
    
    // Ocultar TODAS las secciones
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Mostrar la sección objetivo
    const targetSection = document.getElementById(sectionId);
    if(targetSection) {
        targetSection.classList.add('active');
    } else {
        console.error(`❌ Sección no encontrada: #${sectionId}`);
        return;
    }
    
    // Actualizar estado activo del menú
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    
    if(menuElement) {
        menuElement.classList.add('active');
    }
    
    // Actualizar título de página
    const titles = { 
        'dashboard': 'Mi Resumen', 
        'team': 'Mi Equipo', 
        'finance': 'Mis Ganancias' 
    };
    
    const titleEl = document.getElementById('pageTitle');
    if(titleEl && titles[sectionId]) {
        titleEl.textContent = titles[sectionId];
    }
}

// Función auxiliar segura para setText
function safeSetText(elementId, text) {
    const el = document.getElementById(elementId);
    if(el) {
        el.textContent = text;
    } else {
        console.warn(`⚠️ Elemento no encontrado: #${elementId}`);
    }
}

// Cerrar sesión
function logout() {
    console.log('🔒 Cerrando sesión...');
    localStorage.clear();
    window.location.href = '/login.html';
}