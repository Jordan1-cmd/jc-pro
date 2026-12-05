document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));
    if (!token) return window.location.href = '/login.html';

    try {
        // 1. Cargar Datos Financieros y Rango
        const res = await fetch('/api/user/data', { headers: { 'Authorization': `Bearer ${token}` } });
        const data = await res.json();

        // Actualizar UI Rango
        document.getElementById('rankName').textContent = data.stats.rango.toUpperCase();
        document.getElementById('rankPct').textContent = data.stats.progreso + '%';
        document.getElementById('nextRankInfo').textContent = `Faltan ${data.stats.faltan} para ${data.stats.siguiente.toUpperCase()}`;
        
        // Animar Círculo
        const circle = document.getElementById('progCircle');
        const circumference = 2 * Math.PI * 45;
        circle.style.strokeDashoffset = circumference - (data.stats.progreso / 100) * circumference;

        // Actualizar Finanzas
        const fmt = (n) => '$' + n.toLocaleString('en-US');
        document.getElementById('valDirecta').textContent = fmt(data.money.directa);
        document.getElementById('valIndirecta').textContent = fmt(data.money.indirecta);
        document.getElementById('valActivacion').textContent = fmt(data.money.activacion);
        document.getElementById('valRango').textContent = fmt(data.money.rango);
        document.getElementById('valTotal').textContent = fmt(data.money.total);

        // 2. Cargar Historial de Notificaciones (Simulado/Real según backend)
        // Si el backend envía 'notifications' o 'history', las mostramos.
        // Por ahora, cargamos los referidos y creamos notificaciones visuales.
        loadNotifications(user.id);

    } catch (err) {
        console.error(err);
        localStorage.clear();
        window.location.href = '/login.html';
    }
});

async function loadNotifications(userId) {
    try {
        const res = await fetch('/api/user/referidos', { headers: { 'Authorization': `Bearer ${token}` } });
        const referidos = await res.json();
        
        // Aquí podríamos crear un div de notificaciones en el HTML si existiera
        // Por ahora, logueamos en consola o podríamos inyectarlo en el DOM si agregas un contenedor
        console.log("Notificaciones: Tienes " + referidos.length + " referidos directos.");
        
        // Ejemplo de cómo se vería si inyectaras un div #notifications en dashboard.html:
        // const container = document.getElementById('notifications');
        // referidos.forEach(r => {
        //    container.innerHTML += `<div class="notif">✅ Nuevo Referido Directo: ${r.name}</div>`;
        // });
    } catch(e) {}
}