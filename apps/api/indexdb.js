import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import router from './src/routes/index.js';
import { sequelize } from './src/models/index.js'; // <--- 1. Importa la instancia de sequelize
import { migrateLegacyBansSchema } from './src/migrations/bansSchema.js';
import { seedDefaultKits } from './src/seed/kits.js';
import { logger } from './src/utils/logger.js';

dotenv.config();
const app = express();

// CORS para el panel web. Sin CORS_ORIGIN se refleja cualquier origen; en
// producción conviene limitarlo a la URL del panel (separadas por comas).
const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true
}));
app.use(express.json());

app.use('/api', router);

const PORT = 3000;

// 2. Envuelve el inicio del servidor en una función asíncrona para sincronizar la DB primero
const startServer = async () => {
    try {
        await migrateLegacyBansSchema();

        // sync({ force: false }) crea las tablas si no existen, pero no borra datos previos
        await sequelize.sync({ force: false });
        logger.info('📦 Base de datos sincronizada correctamente.');

        await seedDefaultKits();

        app.listen(PORT, () => {
            logger.info(`🚀 El Congreso está sesionando en http://localhost:${PORT}`);
        });
    } catch (error) {
        logger.error(`❌ Error al conectar con la base de datos: ${error}`);
    }
};

startServer();