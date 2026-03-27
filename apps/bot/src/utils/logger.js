import fs from 'fs';
import path from 'path';

// Aseguramos que la carpeta de logs exista (útil en entornos Linux/WSL)
const logDir = './logs';
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);

export const logger = {
    write: (category, message) => {
        const timestamp = new Date().toLocaleString();
        const logEntry = `[${timestamp}] [${category.toUpperCase()}] ${message}\n`;

        // Escribimos en un archivo general y uno específico por categoría
        fs.appendFileSync(path.join(logDir, 'congreso_general.log'), logEntry);

        // Si es un error, lo mandamos a un archivo de 'emergencia'
        if (category === 'error') {
            fs.appendFileSync(path.join(logDir, 'errores.log'), logEntry);
        }
    },

    // Atajos útiles
    info: (msg) => logger.write('info', msg),
    warn: (msg) => logger.write('warn', msg),
    error: (msg) => logger.write('error', msg),
    cmd: (player, command) => logger.write('command', `${player.name} (ID: ${player.id}) ejecutó !${command}`),
    afk: (player, reason) => logger.write('afk', `${player.name} fue movido a spec por: ${reason}`),
    chat: (msg) => logger.write('chat', msg),
    sugerencia: (player, msg) => logger.write(`Sugerencia de ${player.name}`, msg)
};
