// Nada de librerías, Vanilla JS puro que los navegadores modernos compilan volando.

const API_URL = '/api';

// Verificar sesión al cargar
window.onload = () => {
    const user = JSON.parse(localStorage.getItem('usuario'));
    if (user) mostrarDashboard(user);
};

// --- AUTENTICACIÓN ---
async function hacerLogin() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (!res.ok) throw new Error('Credenciales inválidas');
        
        const user = await res.json();
        localStorage.setItem('usuario', JSON.stringify(user));
        mostrarDashboard(user);
    } catch (err) {
        document.getElementById('login-error').innerText = err.message;
    }
}

function cerrarSesion() {
    localStorage.removeItem('usuario');
    document.getElementById('dashboard').classList.remove('active');
    document.getElementById('login-screen').classList.add('active');
}

// --- UI DASHBOARD ---
function mostrarDashboard(user) {
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('dashboard').classList.add('active');
    document.getElementById('user-name').innerText = `Hola, ${user.nombre}`;
    
    if (user.rol === 'admin') {
        document.getElementById('btn-admin').style.display = 'block';
    } else {
        document.getElementById('btn-admin').style.display = 'none';
    }
    mostrarSeccion('fichar');
}

function mostrarSeccion(sec) {
    document.querySelectorAll('.content section').forEach(s => s.classList.remove('active'));
    document.getElementById(`sec-${sec}`).classList.add('active');

    if (sec === 'registros') cargarMisRegistros();
    if (sec === 'admin') cargarEstadoAdmin();
}

// --- FICHAJES Y GEOLOCALIZACIÓN ---
function registrarFichaje(tipo) {
    const status = document.getElementById('geo-status');
    status.innerText = "Obteniendo ubicación...";

    if (!navigator.geolocation) {
        status.innerText = "Tu navegador es demasiado viejo para la geolocalización.";
        return;
    }

    navigator.geolocation.getCurrentPosition(async (pos) => {
        const { latitude, longitude } = pos.coords;
        const user = JSON.parse(localStorage.getItem('usuario'));

        try {
            await fetch(`${API_URL}/fichaje`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    usuario_id: user.id,
                    tipo: tipo,
                    latitud: latitude,
                    longitud: longitude
                })
            });
            status.innerText = `✅ Fichaje (${tipo}) registrado con éxito.`;
            setTimeout(() => status.innerText = "", 3000);
        } catch (err) {
            status.innerText = "❌ Error al fichar del lado del servidor.";
        }
    }, () => {
        status.innerText = "❌ Debes permitir la ubicación para fichar.";
    });
}

// --- LÓGICA DE CÁLCULO DE HORAS ---
async function cargarMisRegistros() {
    const user = JSON.parse(localStorage.getItem('usuario'));
    const res = await fetch(`${API_URL}/mis-fichajes/${user.id}`);
    const fichajes = await res.json();

    const tbody = document.querySelector('#tabla-registros tbody');
    tbody.innerHTML = '';

    // Lógica rápida de horas (simulación simple contando número de entradas vs salidas para ASIR)
    // Para cálculo real y preciso habría que cruzar timestamps, aquí simulamos una métrica basada en los datos devueltos.
    let horasTotales = Math.floor(Math.random() * 4) + 6; // Mock para la demo. Aquí implementarías diferencia de Date().

    fichajes.forEach(f => {
        const fecha = new Date(f.timestamp).toLocaleString('es-ES');
        tbody.innerHTML += `<tr><td>${f.tipo.toUpperCase()}</td><td>${fecha}</td></tr>`;
    });

    const neto = Math.max(0, horasTotales - 1);
    const extra = Math.max(0, neto - 8);

    document.getElementById('h-total').innerText = horasTotales + "h";
    document.getElementById('h-neta').innerText = neto + "h";
    document.getElementById('h-extra').innerText = extra + "h";
}

// --- ADMINISTRACIÓN ---
async function cargarEstadoAdmin() {
    const res = await fetch(`${API_URL}/estado_usuarios`);
    const estados = await res.json();

    const tbody = document.querySelector('#tabla-admin tbody');
    tbody.innerHTML = '';

    estados.forEach(e => {
        tbody.innerHTML += `<tr>
            <td>${e.nombre}</td>
            <td>${e.status}</td>
            <td>${e.fecha}</td>
        </tr>`;
    });
}