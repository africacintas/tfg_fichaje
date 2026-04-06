// Si usas 'var' en vez de 'const' o 'let' hoy en día, despídete.
const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors()); // Nginx ya lo maneja en pro, pero por si acaso

// Postgres es como ese compañero que siempre llega tarde. Lógica de retry.
const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
        host: process.env.DB_HOST,
        dialect: 'postgres',
        logging: false
    }
);

// Modelos ASIR-friendly
const Usuario = sequelize.define('Usuario', {
    nombre: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, unique: true, allowNull: false },
    password: { type: DataTypes.STRING, allowNull: false }, // Texto plano por simplicidad en TFG, pero en la vida real esto es cárcel.
    rol: { type: DataTypes.STRING, defaultValue: 'empleado' }
}, { timestamps: false });

const Fichaje = sequelize.define('Fichaje', {
    tipo: { type: DataTypes.STRING, allowNull: false }, // entrada, pausa, salida
    timestamp: { type: DataTypes.DATE, defaultValue: Sequelize.NOW },
    latitud: { type: DataTypes.FLOAT },
    longitud: { type: DataTypes.FLOAT }
}, { timestamps: false });

Usuario.hasMany(Fichaje, { foreignKey: 'usuario_id' });
Fichaje.belongsTo(Usuario, { foreignKey: 'usuario_id' });

// Inicialización de DB a prueba de fallos
const iniciarDB = async () => {
    let retries = 5;
    while (retries > 0) {
        try {
            await sequelize.authenticate();
            await sequelize.sync({ alter: true });
            console.log('✅ Base de datos conectada.');
            
            // Crear admin por defecto si no existe
            const admin = await Usuario.findOne({ where: { email: 'admin@empresa.com' } });
            if (!admin) {
                await Usuario.create({ nombre: 'Jefe Supremo', email: 'admin@empresa.com', password: '123', rol: 'admin' });
                await Usuario.create({ nombre: 'Currito', email: 'curro@empresa.com', password: '123', rol: 'empleado' });
            }
            break;
        } catch (error) {
            console.log(`❌ Falla la BD. Reintentando... (${retries} intentos restantes)`);
            retries -= 1;
            await new Promise(res => setTimeout(res, 5000)); // Sleep de 5 seg
        }
    }
};

iniciarDB();

// --- RUTAS RESTful (Todo cuelga de /api por culpa del proxy_pass de Nginx) ---

// Login básico
app.post('/login', async (req, res) => {
    // Evitando el Callback Hell con async/await
    const { email, password } = req.body;
    const user = await Usuario.findOne({ where: { email, password } });
    
    if (user) {
        res.json({ id: user.id, nombre: user.nombre, rol: user.rol });
    } else {
        res.status(401).json({ error: 'Credenciales incorrectas' });
    }
});

// Crear fichaje
app.post('/fichaje', async (req, res) => {
    const { usuario_id, tipo, latitud, longitud } = req.body;
    try {
        const nuevoFichaje = await Fichaje.create({ usuario_id, tipo, latitud, longitud });
        res.json(nuevoFichaje);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Obtener mis fichajes
app.get('/mis-fichajes/:id', async (req, res) => {
    const fichajes = await Fichaje.findAll({
        where: { usuario_id: req.params.id },
        order: [['timestamp', 'DESC']]
    });
    res.json(fichajes);
});

// Estado de usuarios (Para el admin)
app.get('/estado_usuarios', async (req, res) => {
    const usuarios = await Usuario.findAll({
        include: [{
            model: Fichaje,
            order: [['timestamp', 'DESC']],
            limit: 1 // Solo me importa el último evento
        }]
    });

    const estado = usuarios.map(u => {
        const ultimoFichaje = u.Fichajes[0];
        let status = '🔴 Fuera';
        let fecha = 'Sin registros';

        if (ultimoFichaje) {
            if (ultimoFichaje.tipo === 'entrada') status = '🟢 Trabajando';
            else if (ultimoFichaje.tipo === 'pausa') status = '🟡 Esquequeado';
            
            // Formatear fecha dd/mm/aaaa HH:mm:ss
            const d = new Date(ultimoFichaje.timestamp);
            fecha = `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth()+1).toString().padStart(2, '0')}/${d.getFullYear()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`;
        }

        return { id: u.id, nombre: u.nombre, status, fecha };
    });

    res.json(estado);
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`🚀 Backend corriendo en el puerto ${PORT}`));