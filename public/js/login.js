document.addEventListener('DOMContentLoaded', async () => {
    const token = localStorage.getItem('token');
    if (!token) return window.location.href = '/login.html';

    try {
        const res = await fetch('/api/user/data', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!res.ok) throw new Error('Sesión expirada');
        const data = await res.json();

        // Actualizar Rango
        document.getElementById('rankName').textContent = data.stats.rango.toUpperCase();
        document.getElementById('rankPct').textContent = data.stats.progreso + '%';
        document.getElementById('nextRankInfo').textContent = `Faltan ${data.stats.faltan} para ${data.stats.siguiente.toUpperCase()}`;
        
        // Animar Círculo
        const circle = document.getElementById('progCircle');
        const circumference = 2 * Math.PI * 45; // 283
        const offset = circumference - (data.stats.progreso / 100) * circumference;
        circle.style.strokeDashoffset = offset;

        // Actualizar Finanzas
        const fmt = (n) => '$' + n.toLocaleString('en-US');
        document.getElementById('valDirecta').textContent = fmt(data.money.directa);
        document.getElementById('valIndirecta').textContent = fmt(data.money.indirecta);
        document.getElementById('valActivacion').textContent = fmt(data.money.activacion);
        document.getElementById('valRango').textContent = fmt(data.money.rango);
        document.getElementById('valTotal').textContent = fmt(data.money.total);

    } catch (err) {
        console.error(err);
        localStorage.clear();
        window.location.href = '/login.html';
    }
});