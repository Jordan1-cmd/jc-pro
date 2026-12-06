// dashboard.js - Versión Profesional con Navegación Garantizada

document.addEventListener('DOMContentLoaded', () => {
    console.log('✅ Sistema JC PRO Cliente Iniciado');
    
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    
    // 1. Verificación de sesión
    if (!token || !user) {
        window.location.href = '/login.html';
        return;
    }

    // 2. Inicializar Perfil
    const userNameEl = document.getElementById('userName');
    const userAvatarEl = document.getElementById('userAvatar');
    if(userNameEl) userNameEl.textContent = user.name || 'Miembro';
    if(userAvatarEl) userAvatarEl.textContent = (user.name || 'M').charAt(0).toUpperCase();

    // 3. Configurar Navegación (Usando addEventListener para máxima compatibilidad)
    setupNavigation();

    // 4. Cargar Datos Iniciales
    loadAllData();
});

// Configuración de Botones de Navegación
function setupNavigation() {
    const navMap = {
        'btn-dashboard': { section: 'dashboard', title: 'Mi Resumen' },
        'btn-team': { section: 'team', title: 'Mi Equipo' },
        'btn-finance': { section: 'finance', title: 'Mis Ganancias' }
    };

    Object.keys(navMap).forEach(btnId => {
        const btn = document.getElementById(btnId);
        if(btn) {
            btn.addEventListener('click', () => {
                switchSection(navMap[btnId].section, navMap[btnId].title, btn);
            });
        }
    });

    // Botón de Logout
    const logoutBtn = document.getElementById('btn-logout');
    if(logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.clear();
            window.location.href = '/login.html';
        });
    }
}

// Función Central de Cambio de Sección
function switchSection(sectionId, titleText, activeBtn) {
    console.log(`🔄 Navegando a: ${sectionId}`);
    
    // Ocultar todas las secciones
    document.querySelectorAll('.section').forEach(sec => sec.classList.remove('active'));
    
    // Mostrar la seleccionada
    const target = document.getElementById(sectionId);
    if(target) target.classList.add('active');
    
    // Actualizar menú activo
    document.querySelectorAll('.menu-item').forEach(item => item.classList.remove('active'));
    if(activeBtn) activeBtn.classList.add('active');
    
    // Actualizar título
    const titleEl = document.getElementById('pageTitle');
    if(titleEl) titleEl.textContent = titleText;

    // Si entra a "Mi Equipo", recargar datos por seguridad
    if(sectionId === 'team') {
        loadReferidos();
    }
}

// Carga de Datos Principales
async function loadAllData() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch('/api/user/data', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (!res.ok) throw new Error('Error de autenticación');
        const data = await res.json();
        
        updateDashboardUI(data);
        await loadReferidos(); // Cargar equipo al inicio también
        
    } catch (err) {
        console.error('❌ Error cargando datos:', err);
        alert('Error de conexión. Por favor recarga la página.');
    }
}

// Actualización de Interfaz
function updateDashboardUI(data) {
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

    const fmt = (n) => '$' + n.toLocaleString('en-US');
    safeSetText('valDirecta', fmt(data.money.directa));
    safeSetText('valIndirecta', fmt(data.money.indirecta));
    safeSetText('valActivacion', fmt(data.money.activacion));
    safeSetText('valRango', fmt(data.money.rango));
    safeSetText('valTotal', fmt(data.money.total));
    
    safeSetText('countDirectos', data.stats.referidos.toString());
    safeSetText('subDirectos', fmt(data.money.directa));
    safeSetText('subIndirectos', fmt(data.money.indirecta));
    safeSetText('valRangoDetail', fmt(data.money.rango));
    safeSetText('valTotalDetail', fmt(data.money.total));
}

// Carga de Referidos
async function loadReferidos() {
    const token = localStorage.getItem('token');
    try {
        const res = await fetch('/api/user/referidos', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (!res.ok) throw new Error('Error API');
        const referidos = await res.json();
        
        const tbody = document.getElementById('referidosList');
        if(!tbody) return;
        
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
        console.error('❌ Error referidos:', error);
    }
}

// Helper seguro para evitar errores de elementos inexistentes
function safeSetText(id, text) {
    const el = document.getElementById(id);
    if(el) el.textContent = text;
}