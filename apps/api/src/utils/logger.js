import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carpeta de logs en la raíz de la API: apps/api/logs
const logDir = path.join(__dirname, '../../logs');

if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
}

export const logger = {
    write: (category, message) => {
        const timestamp = new Date().toLocaleString();
        const logEntry = `[${timestamp}] [${category.toUpperCase()}] ${message}\n`;

        try {
            // General log
            fs.appendFileSync(path.join(logDir, 'api_general.log'), logEntry);

            // Error log
            if (category === 'error') {
                fs.appendFileSync(path.join(logDir, 'api_errors.log'), logEntry);
            }
        } catch (err) {
            console.error('Error escribiendo log:', err);
        }
    },

    info: (msg) => logger.write('info', msg),
    warn: (msg) => logger.write('warn', msg),
    error: (msg) => logger.write('error', msg),
    http: (msg) => logger.write('http', msg),
};
